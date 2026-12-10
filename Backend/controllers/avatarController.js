// Profile avatar upload — own avatar only. JPEG/PNG/WebP, 2MB max.
// Filenames are server-generated UUIDs; MIME is never trusted alone —
// magic bytes are verified after multer writes the file.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

// Avatars live under <UPLOAD_DIR>/avatars — UPLOAD_DIR env var allows a
// persistent disk in deployed environments; defaults to Backend/uploads.
const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, "..", "uploads");
const AVATAR_DIR = path.join(UPLOAD_DIR, "avatars");
fs.mkdirSync(AVATAR_DIR, { recursive: true });

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB
const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const EXT_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, AVATAR_DIR),
  filename: (req, file, cb) => {
    const ext = EXT_BY_MIME[file.mimetype] || path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ALLOWED_EXT.has(ext) ? ext : ".jpg"}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (EXT_BY_MIME[file.mimetype] && ALLOWED_EXT.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG, PNG or WebP images are allowed."));
    }
  },
});

const uploadMiddleware = (req, res, next) => {
  upload.single("avatar")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ success: false, message: "Avatar exceeds the 2 MB limit." });
    }
    return res.status(400).json({ success: false, message: err.message || "File upload failed." });
  });
};

// Magic-byte verification — never trust client MIME/extension alone.
const verifyImageMagic = async (filePath) => {
  try {
    const fd = await fs.promises.open(filePath, "r");
    const buf = Buffer.alloc(12);
    await fd.read(buf, 0, 12, 0);
    await fd.close();
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isWebp = buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP";
    return isJpeg || isPng || isWebp;
  } catch {
    return false;
  }
};

// Delete an old avatar file safely — only files inside AVATAR_DIR.
const removeAvatarFile = async (avatarPath) => {
  try {
    if (!avatarPath || typeof avatarPath !== "string") return;
    const filePath = path.join(AVATAR_DIR, path.basename(avatarPath));
    if (filePath.startsWith(AVATAR_DIR)) await fs.promises.unlink(filePath).catch(() => {});
  } catch { /* best-effort cleanup */ }
};

// POST /api/settings/avatar — upload/replace own avatar.
const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No avatar file provided." });
    }
    if (!(await verifyImageMagic(req.file.path))) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ success: false, message: "File content is not a valid image." });
    }

    const avatarUrl = `/uploads/avatars/${path.basename(req.file.path)}`;
    const oldAvatar = req.user.avatar;
    req.user.avatar = avatarUrl;
    await req.user.save();

    // Remove replaced file only after DB update succeeded.
    if (oldAvatar && oldAvatar !== avatarUrl) await removeAvatarFile(oldAvatar);

    res.status(200).json({ success: true, message: "Avatar updated", avatar: avatarUrl });
  } catch (error) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => {});
    res.status(500).json({ success: false, message: "Failed to upload avatar" });
  }
};

// DELETE /api/settings/avatar — remove own avatar.
const deleteAvatar = async (req, res) => {
  try {
    const oldAvatar = req.user.avatar;
    req.user.avatar = "";
    await req.user.save();
    if (oldAvatar) await removeAvatarFile(oldAvatar);
    res.status(200).json({ success: true, message: "Avatar removed" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to remove avatar" });
  }
};

module.exports = { uploadMiddleware, uploadAvatar, deleteAvatar, verifyImageMagic, AVATAR_DIR };
