const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const Document = require("../models/Document");
const { processDocumentSafe } = require("../services/documentProcessor");

// Dedicated upload directory — outside any public web root.
const UPLOAD_DIR = path.join(__dirname, "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const PDF_MAGIC = "%PDF-";

// Multer: disk storage (no unbounded memory), server-generated filenames only.
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    cb(null, `${crypto.randomUUID()}.pdf`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed."));
    }
  },
});

// Wrap multer so upload errors return clean JSON instead of the generic handler.
const uploadMiddleware = (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          success: false,
          message: "File exceeds the 10 MB limit.",
        });
      }
      return res.status(400).json({ success: false, message: "File upload failed." });
    }
    return res.status(400).json({ success: false, message: err.message });
  });
};

// Verify the file really is a PDF by checking magic bytes, not just MIME type.
const isValidPdf = async (filePath) => {
  try {
    const fd = await fs.promises.open(filePath, "r");
    try {
      const buffer = Buffer.alloc(PDF_MAGIC.length);
      await fd.read(buffer, 0, PDF_MAGIC.length, 0);
      return buffer.toString("latin1") === PDF_MAGIC;
    } finally {
      await fd.close();
    }
  } catch {
    return false;
  }
};

const VALID_VISIBILITY = ["institution", "staff", "private"];

// Who can see a document:
//  admin      -> everything
//  faculty    -> institution + staff + own private
//  student    -> institution only
const canViewDocument = (user, doc) => {
  if (user.role === "admin") return true;
  if (doc.visibility === "institution") return true;
  if (user.role === "faculty" && doc.visibility === "staff") return true;
  return doc.uploadedBy && doc.uploadedBy.toString() === user._id.toString();
};

const canDeleteDocument = (user, doc) => {
  if (user.role === "admin") return true;
  return doc.uploadedBy && doc.uploadedBy.toString() === user._id.toString();
};

// Visibility filter for list queries.
const visibilityQuery = (user) => {
  if (user.role === "admin") return {};
  if (user.role === "faculty") {
    return {
      $or: [
        { visibility: { $in: ["institution", "staff"] } },
        { uploadedBy: user._id },
      ],
    };
  }
  return { visibility: "institution" };
};

// Never leak internal storage paths to clients.
const toPublicDoc = (doc) => ({
  id: doc._id,
  fileName: doc.fileName,
  originalName: doc.originalName,
  mimeType: doc.mimeType,
  sizeBytes: doc.sizeBytes,
  status: doc.status,
  error: doc.error || undefined,
  visibility: doc.visibility,
  uploadedBy: doc.uploadedBy,
  pageCount: doc.pageCount ?? null,
  chunkCount: doc.chunkCount ?? null,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

// @desc    Upload a PDF document (admin/faculty only)
// @route   POST /api/documents
const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "A PDF file is required (field name: file)." });
    }

    // Verify real PDF content via magic bytes — MIME type alone is not trusted.
    if (!(await isValidPdf(req.file.path))) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ success: false, message: "File is not a valid PDF." });
    }

    const visibility = VALID_VISIBILITY.includes(req.body?.visibility)
      ? req.body.visibility
      : "institution";

    const document = await Document.create({
      fileName: req.file.filename,
      originalName: String(req.file.originalname || "document.pdf").slice(0, 255),
      mimeType: "application/pdf",
      sizeBytes: req.file.size,
      storagePath: req.file.filename,
      // "ready" is reserved for fully indexed documents (Phase 4B2);
      // uploads start as "processing" until text extraction completes.
      status: "processing",
      visibility,
      uploadedBy: req.user._id,
    });

    // Kick off async text extraction via the AI service (never blocks response)
    processDocumentSafe(document);

    res.status(201).json({ success: true, data: toPublicDoc(document) });
  } catch (error) {
    // Clean up the stored file if DB creation failed
    if (req.file?.path) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    List documents visible to the current user
// @route   GET /api/documents
const getDocuments = async (req, res) => {
  try {
    const documents = await Document.find(visibilityQuery(req.user))
      .populate("uploadedBy", "name role")
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: documents.length,
      data: documents.map(toPublicDoc),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single document metadata
// @route   GET /api/documents/:id
const getDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document || !canViewDocument(req.user, document)) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }
    res.status(200).json({ success: true, data: toPublicDoc(document) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Download/preview the PDF file (visibility-checked)
// @route   GET /api/documents/:id/file
const getDocumentFile = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document || !canViewDocument(req.user, document)) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    // path.basename strips any traversal segments; join keeps it inside UPLOAD_DIR
    const filePath = path.join(UPLOAD_DIR, path.basename(document.storagePath));

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: "File is missing from storage" });
    }

    const safeName = document.originalName.replace(/[^\w.\- ]/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(filePath);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a document (uploader or admin)
// @route   DELETE /api/documents/:id
const deleteDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }
    if (!canDeleteDocument(req.user, document)) {
      return res.status(403).json({ success: false, message: "You can only delete your own documents." });
    }

    const filePath = path.join(UPLOAD_DIR, path.basename(document.storagePath));
    await fs.promises.unlink(filePath).catch(() => {});
    await document.deleteOne();

    res.status(200).json({ success: true, message: "Document deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  uploadMiddleware,
  uploadDocument,
  getDocuments,
  getDocument,
  getDocumentFile,
  deleteDocument,
};
