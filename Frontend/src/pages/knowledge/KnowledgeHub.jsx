import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { getDocuments } from "../../services/documentService";
import DocumentUpload from "../../components/knowledge/DocumentUpload";
import DocumentCard from "../../components/knowledge/DocumentCard";
import DocumentPreview from "../../components/knowledge/DocumentPreview";
import CampusAIChat from "../../components/ai/CampusAIChat";
import "../../components/ai/ai.css";
import "./knowledge.css";

const KH_WELCOME =
  "Hi! I'm your document assistant. Ask me anything about the uploaded campus documents — I'll answer from the files and cite the page.";

const KH_SUGGESTIONS = [
  "Summarize the key policies in our documents",
  "What are the library timings?",
  "Find attendance deadline rules",
];

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "ready", label: "Ready" },
  { value: "processing", label: "Processing" },
  { value: "failed", label: "Failed" },
];

const VISIBILITY_FILTERS = [
  { value: "all", label: "All visibility" },
  { value: "institution", label: "Institution" },
  { value: "staff", label: "Staff" },
  { value: "private", label: "Private" },
];

function SkeletonCard() {
  return (
    <div className="kh-card kh-skeleton" aria-hidden="true">
      <div className="kh-skeleton-icon" />
      <div className="kh-skeleton-line" />
      <div className="kh-skeleton-line short" />
      <div className="kh-skeleton-line" />
    </div>
  );
}

function KnowledgeHub() {
  const { user } = useAuth();
  const canUpload = user?.role === "admin" || user?.role === "faculty";

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [previewDoc, setPreviewDoc] = useState(null);
  const [notice, setNotice] = useState("");

  const fetchDocs = useCallback(async () => {
    // All setState calls happen after the await — keeps polling/refresh
    // callbacks free of synchronous state updates.
    try {
      const res = await getDocuments();
      setDocuments(res.data || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Could not load documents.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load — setState only inside promise callbacks, never
  // synchronously in the effect body (react-hooks/set-state-in-effect).
  useEffect(() => {
    let active = true;
    getDocuments()
      .then((res) => {
        if (!active) return;
        setDocuments(res.data || []);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || "Could not load documents.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Poll while any document is still processing so statuses update live
  const hasProcessing = documents.some((d) => d.status === "processing");
  useEffect(() => {
    if (!hasProcessing) return undefined;
    const t = setInterval(() => fetchDocs(), 8000);
    return () => clearInterval(t);
  }, [hasProcessing, fetchDocs]);

  const stats = useMemo(() => {
    const total = documents.length;
    const ready = documents.filter((d) => d.status === "ready").length;
    const processing = documents.filter((d) => d.status === "processing").length;
    const failed = documents.filter((d) => d.status === "failed").length;
    return { total, ready, processing, failed };
  }, [documents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (statusFilter !== "all" && d.status !== statusFilter) return false;
      if (visibilityFilter !== "all" && d.visibility !== visibilityFilter) return false;
      if (q && !d.originalName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [documents, search, statusFilter, visibilityFilter]);

  const handleUploaded = () => {
    setNotice("Document uploaded — extraction and indexing started.");
    setTimeout(() => setNotice(""), 5000);
    fetchDocs();
  };

  const refreshDocs = () => fetchDocs();

  return (
    <section className="erp-content kh-page">
      <div className="erp-page-header">
        <div>
          <span className="erp-welcome">AI KNOWLEDGE HUB</span>
          <h1>Knowledge Hub</h1>
          <p>
            Upload PDFs and let Campus AI answer questions from them —
            with page-level citations and role-based access.
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="kh-stats">
        {[
          { label: "Total Documents", value: stats.total, cls: "" },
          { label: "Ready", value: stats.ready, cls: "kh-stat-ready" },
          { label: "Processing", value: stats.processing, cls: "kh-stat-processing" },
          { label: "Failed", value: stats.failed, cls: "kh-stat-failed" },
        ].map((s) => (
          <div key={s.label} className="kh-stat-card">
            <span className={`kh-stat-value ${s.cls}`}>{s.value}</span>
            <span className="kh-stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      {notice && <div className="kh-notice">{notice}</div>}
      {error && <div className="kh-error kh-page-error">{error}</div>}

      <div className="kh-layout">
        {/* Left: documents */}
        <div className="kh-main">
          {canUpload && (
            <DocumentUpload onUploaded={handleUploaded} />
          )}

          <div className="kh-toolbar">
            <div className="kh-search">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                placeholder="Search documents…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="kh-filters">
              <select
                value={visibilityFilter}
                onChange={(e) => setVisibilityFilter(e.target.value)}
                aria-label="Filter by visibility"
              >
                {VISIBILITY_FILTERS.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
              >
                {STATUS_FILTERS.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="kh-grid">
              {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="kh-empty">
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <h3>{documents.length === 0 ? "No documents yet" : "No matching documents"}</h3>
              <p>
                {documents.length === 0
                  ? canUpload
                    ? "Upload your first PDF to start building your knowledge base."
                    : "Documents shared by staff will appear here."
                  : "Try adjusting your search or filters."}
              </p>
            </div>
          ) : (
            <div className="kh-grid">
              {filtered.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  doc={doc}
                  onChanged={refreshDocs}
                  onPreview={setPreviewDoc}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right: document Q&A chat */}
        <aside className="kh-chat-panel">
          <CampusAIChat
            mode="knowledge"
            headerTitle="Knowledge Hub"
            headerSubtitle="Document Assistant"
            headerIcon="book"
            welcome={KH_WELCOME}
            suggestions={KH_SUGGESTIONS}
          />
        </aside>
      </div>

      {previewDoc && (
        <DocumentPreview doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      )}
    </section>
  );
}

export default KnowledgeHub;
