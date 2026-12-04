import { useRef, useState } from "react";
import { uploadDocument } from "../../services/documentService";

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB — matches backend
const VISIBILITY_OPTIONS = [
  { value: "institution", label: "Institution", hint: "Visible to all roles" },
  { value: "staff", label: "Staff", hint: "Admin & faculty only" },
  { value: "private", label: "Private", hint: "Only you and admins" },
];

function DocumentUpload({ onUploaded }) {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [visibility, setVisibility] = useState("institution");
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const pickFile = (f) => {
    setError("");
    if (!f) return;
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files are allowed.");
      return;
    }
    if (f.size > MAX_SIZE) {
      setError("File exceeds the 10 MB limit.");
      return;
    }
    setFile(f);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async () => {
    if (!file || uploading) return;
    setUploading(true);
    setProgress(0);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("visibility", visibility);
      await uploadDocument(formData, setProgress);
      setFile(null);
      setProgress(0);
      if (inputRef.current) inputRef.current.value = "";
      onUploaded?.();
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (err.code === "ECONNABORTED"
          ? "Upload timed out. Please try again."
          : "Upload failed. Please try again.");
      setError(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="kh-upload">
      <div
        className={`kh-dropzone ${dragging ? "kh-dropzone-active" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !uploading && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
      >
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        <div className="kh-dropzone-text">
          <strong>{file ? file.name : "Drag & drop a PDF here"}</strong>
          <span>
            {file
              ? `${(file.size / 1024 / 1024).toFixed(2)} MB — click to change`
              : "or click to browse — PDF only, max 10 MB"}
          </span>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(e) => pickFile(e.target.files?.[0])}
        />
      </div>

      {file && (
        <div className="kh-upload-row">
          <div className="kh-visibility">
            <label htmlFor="kh-visibility">Visibility</label>
            <select
              id="kh-visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              disabled={uploading}
            >
              {VISIBILITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label} — {o.hint}
                </option>
              ))}
            </select>
          </div>
          <button
            className="erp-primary-btn"
            onClick={handleSubmit}
            disabled={uploading}
          >
            {uploading ? `Uploading… ${progress}%` : "Upload Document"}
          </button>
        </div>
      )}

      {uploading && (
        <div className="kh-progress">
          <div className="kh-progress-bar" style={{ width: `${progress}%` }} />
        </div>
      )}

      {error && <div className="kh-error">{error}</div>}
    </div>
  );
}

export default DocumentUpload;
