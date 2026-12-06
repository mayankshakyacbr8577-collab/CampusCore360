import { useEffect, useState, useCallback } from "react";
import { getActivities } from "../../services/activityService";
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

  useEffect(() => { load(1); }, [load]);

  const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString() : "—");

  return (
    <div className="users-page">
      <div className="page-header">
        <div>
          <h1>Audit Log</h1>
          <p>Administrative actions recorded by the system (FR-10).</p>
        </div>
        <button className="refresh-btn" onClick={() => load(data.page)}>↻ Refresh</button>
      </div>

      {error && <div className="users-error">{error}</div>}

      {loading ? (
        <div className="users-loading">Loading audit log…</div>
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

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
            <span style={{ color: "#64748b", fontSize: 13 }}>
              Page {data.page} of {Math.max(1, data.pages)} · {data.total} records
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="refresh-btn" disabled={data.page <= 1} onClick={() => load(data.page - 1)}>← Prev</button>
              <button className="refresh-btn" disabled={data.page >= data.pages} onClick={() => load(data.page + 1)}>Next →</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AuditLog;
