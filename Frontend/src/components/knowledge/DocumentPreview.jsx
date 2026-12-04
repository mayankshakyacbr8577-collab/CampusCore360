import { useEffect, useState } from "react";
import { downloadDocumentFile } from "../../services/documentService";

function DocumentPreview({ doc, onClose }) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let revoked = false;
    let url = null;

    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const { blob } = await downloadDocumentFile(doc.id);
        if (revoked) return;
        url = URL.createObjectURL(blob);
        setObjectUrl(url);
      } catch (err) {
        if (revoked) return;
        const status = err.response?.status;
        setError(
          status === 403 || status === 404
            ? "You don't have permission to view this document."
            : "Could not load the PDF preview."
        );
      } finally {
        if (!revoked) setLoading(false);
      }
    };

    load();

    return () => {
      revoked = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.id]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="kh-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="kh-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Preview ${doc.originalName}`}
      >
        <div className="kh-modal-header">
          <div className="kh-modal-title">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            <strong>{doc.originalName}</strong>
          </div>
          <button className="kh-modal-close" onClick={onClose} aria-label="Close preview">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="kh-modal-body">
          {loading && <div className="kh-modal-state">Loading preview…</div>}
          {error && <div className="kh-modal-state kh-modal-error">{error}</div>}
          {objectUrl && !loading && !error && (
            <iframe
              className="kh-pdf-frame"
              src={objectUrl}
              title={doc.originalName}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default DocumentPreview;
