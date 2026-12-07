import { useEffect, useState, useCallback } from "react";
import { getActivities } from "../../services/activityService";
import { RefreshCw } from "lucide-react";
import "../users/users.css";

// FR-10 admin audit log — read-only, newest first, paginated.
function AuditLog() {
  const [data, setData] = useState({ data: [], total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");
    try {
      const res = await getActivities({ page, limit: 20 });
      setData(res);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load audit log.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => load(1), 0);
    return () => clearTimeout(id);
  }, [load]);

  const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString() : "—");

  return (
    <div className="users-page">
      <div className="page-header">
        <div>
          <h1>Audit Log</h1>
          <p>Administrative actions recorded by the system (FR-10).</p>
        </div>
        <button className="refresh-btn" onClick={() => load(data.page)}><RefreshCw size={14} strokeWidth={1.75} /> Refresh</button>
      </div>

      {error && <div className="users-error">{error}</div>}

      {loading ? (
        <div className="users-loading">
          <span className="ui-skeleton ui-skeleton--title" />
          <span className="ui-skeleton ui-skeleton--row" />
          <span className="ui-skeleton ui-skeleton--row" />
        </div>
      ) : (
        <>
          <div className="users-table-wrap">
            <table className="users-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((a) => (
                  <tr key={a._id}>
                    <td>{fmtTime(a.createdAt)}</td>
                    <td>{a.actorName || a.actorUserId || "—"}</td>
                    <td><span className={`role-badge role-${a.actorRole}`}>{a.actorRole}</span></td>
                    <td>{a.action}</td>
                    <td>{a.entityType ? `${a.entityType}${a.entityId ? ` #${String(a.entityId).slice(-6)}` : ""}` : "—"}</td>
                    <td>{a.metadata && Object.keys(a.metadata).length ? JSON.stringify(a.metadata) : "—"}</td>
                  </tr>
                ))}
                {data.data.length === 0 && (
                  <tr><td colSpan="6" className="empty-row">No activity recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="audit-pagination">
            <span className="audit-pagination__info">
              Page {data.page} of {Math.max(1, data.pages)} · {data.total} records
            </span>
            <div className="audit-pagination__actions">
              <button className="refresh-btn" disabled={data.page <= 1} onClick={() => load(data.page - 1)}><RefreshCw size={13} strokeWidth={1.75} style={{ transform: "scaleX(-1)" }} /> Prev</button>
              <button className="refresh-btn" disabled={data.page >= data.pages} onClick={() => load(data.page + 1)}>Next <RefreshCw size={13} strokeWidth={1.75} /></button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AuditLog;
