import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { downloadDocumentFile, deleteDocument, reprocessDocument } from "../../services/documentService";

const STATUS_META = {
  processing: { label: "Processing", cls: "kh-status-processing" },
  ready: { label: "Ready", cls: "kh-status-ready" },
  failed: { label: "Failed", cls: "kh-status-failed" },
};

const VISIBILITY_LABEL = {
  institution: "Institution",
  staff: "Staff",
  private: "Private",
};

function formatSize(bytes) {
  if (!bytes && bytes !== 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function DocumentCard({ doc, onChanged, onPreview }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(""); // 'download' | 'delete' | 'reprocess'
  const [actionError, setActionError] = useState("");

  const status = STATUS_META[doc.status] || STATUS_META.processing;
  // Backend allows delete/reprocess for admin or the document owner only.
  // uploadedBy arrives populated ({_id, name, role}) from the list API.
  const uploaderId =
    doc.uploadedBy && typeof doc.uploadedBy === "object"
      ? doc.uploadedBy._id
      : doc.uploadedBy;
  const isOwner = !!(user && uploaderId && uploaderId === user._id);
  const canManage = user?.role === "admin" || isOwner;

  const run = async (key, fn) => {
    setBusy(key);
    setActionError("");
    try {
      await fn();
    } catch (err) {
      const statusCode = err.response?.status;
      setActionError(
        statusCode === 403
          ? "You don't have permission for this action."
          : statusCode === 404
            ? "Document not found."
            : err.response?.data?.message || "Action failed. Please try again."
      );
    } finally {
      setBusy("");
    }
  };

  const handleDownload = () =>
    run("download", async () => {
      const { blob, filename } = await downloadDocumentFile(doc.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

  const handleDelete = () => {
    if (!window.confirm(`Delete "${doc.originalName}"? This cannot be undone.`)) return;
    run("delete", async () => {
      await deleteDocument(doc.id);
      onChanged?.();
    });
  };

  const handleReprocess = () =>
    run("reprocess", async () => {
      await reprocessDocument(doc.id);
      onChanged?.();
    });

  return (
    <article className="kh-card">
      <div className="kh-card-top">
        <div className="kh-card-icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
        </div>
        <div className="kh-card-badges">
          <span className={`kh-badge kh-badge-${doc.visibility}`}>
            {VISIBILITY_LABEL[doc.visibility] || doc.visibility}
          </span>
          <span className={`kh-badge ${status.cls}`}>{status.label}</span>
        </div>
      </div>

      <h3 className="kh-card-name" title={doc.originalName}>
        {doc.originalName}
      </h3>

      <div className="kh-card-meta">
        <span>{formatSize(doc.sizeBytes)}</span>
        <span>{formatDate(doc.createdAt)}</span>
      </div>

      <div className="kh-card-meta">
        <span>
          {doc.pageCount != null ? `${doc.pageCount} page${doc.pageCount === 1 ? "" : "s"}` : "—"}
          {doc.chunkCount != null ? ` · ${doc.chunkCount} chunks` : ""}
        </span>
        {doc.uploadedBy?.name && <span>by {doc.uploadedBy.name}</span>}
      </div>

      {doc.status === "failed" && doc.error && (
        <p className="kh-card-error" title={doc.error}>{doc.error}</p>
      )}
      {doc.status === "processing" && (
        <p className="kh-card-processing">Indexing in progress…</p>
      )}
      {actionError && <p className="kh-card-error">{actionError}</p>}

      <div className="kh-card-actions">
        <button
          className="kh-action"
          onClick={() => onPreview?.(doc)}
          disabled={busy !== ""}
          title="Preview PDF"
        >
          Preview
        </button>
        <button
          className="kh-action"
          onClick={handleDownload}
          disabled={busy !== ""}
          title={busy === "download" ? "Downloading…" : "Download PDF"}
        >
          {busy === "download" ? "…" : "Download"}
        </button>
        {canManage && doc.status !== "processing" && (
          <button
            className="kh-action"
            onClick={handleReprocess}
            disabled={busy !== ""}
            title="Re-run extraction & indexing"
          >
            {busy === "reprocess" ? "…" : "Reprocess"}
          </button>
        )}
        {canManage && (
          <button
            className="kh-action kh-action-danger"
            onClick={handleDelete}
            disabled={busy !== ""}
            title="Delete document"
          >
            {busy === "delete" ? "…" : "Delete"}
          </button>
        )}
      </div>
    </article>
  );
}

export default DocumentCard;
