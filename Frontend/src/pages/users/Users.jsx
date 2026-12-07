import { useEffect, useState } from "react";
import { getUsers, setUserActive, resetUserPassword } from "../../services/userService";
import { RefreshCw, KeyRound } from "lucide-react";
import "./users.css";

// Admin account-management page: activate/deactivate login accounts and
// reset passwords. Academic record status is managed separately on the
// Students/Faculty pages — the two are intentionally independent.
function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(null);
  const [tempPasswordModal, setTempPasswordModal] = useState(null); // {email, password}

  const loadUsers = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getUsers();
      setUsers(data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load accounts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = setTimeout(loadUsers, 0);
    return () => clearTimeout(id);
  }, []);

  const handleToggleActive = async (user) => {
    const next = !user.isActive;
    const label = next ? "activate" : "deactivate";
    if (!window.confirm(`Are you sure you want to ${label} ${user.email}?`)) return;

    setActionLoading(user.id);
    try {
      await setUserActive(user.id, next);
      await loadUsers();
    } catch (err) {
      alert(err.response?.data?.message || `Failed to ${label} account.`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetPassword = async (user) => {
    if (!window.confirm(`Reset password for ${user.email}? A new temporary password will be shown once.`)) return;

    setActionLoading(user.id);
    try {
      const res = await resetUserPassword(user.id);
      // Temporary password is returned exactly once — show immediately.
      setTempPasswordModal({ email: user.email, password: res.temporaryPassword });
    } catch (err) {
      alert(err.response?.data?.message || "Failed to reset password.");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="users-page">
      <div className="page-header">
        <div>
          <h1>User Accounts</h1>
          <p>Manage login accounts. Academic record status is managed separately.</p>
        </div>
        <button className="refresh-btn" onClick={loadUsers}><RefreshCw size={14} strokeWidth={1.75} /> Refresh</button>
      </div>

      {error && <div className="users-error">{error}</div>}
      {loading ? (
        <div className="users-loading">
          <span className="ui-skeleton ui-skeleton--title" />
          <span className="ui-skeleton ui-skeleton--row" />
          <span className="ui-skeleton ui-skeleton--row" />
        </div>
      ) : (
        <div className="users-table-wrap">
          <table className="users-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email (login ID)</th>
                <th>Role</th>
                <th>Linked Record</th>
                <th>Status</th>
                <th>Must Change PW</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td><span className={`role-badge role-${u.role}`}>{u.role}</span></td>
                  <td>
                    {u.linkedRecordName
                      ? `${u.linkedRecordName} (${u.linkedRecord?.kind})`
                      : "—"}
                  </td>
                  <td>
                    <span className={`status-badge ${u.isActive ? "active" : "inactive"}`}>
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>{u.mustChangePassword ? "Yes" : "—"}</td>
                  <td className="actions-cell">
                    <button
                      className={`action-btn ${u.isActive ? "deactivate" : "activate"}`}
                      disabled={actionLoading === u.id}
                      onClick={() => handleToggleActive(u)}
                    >
                      {u.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      className="action-btn reset"
                      disabled={actionLoading === u.id}
                      onClick={() => handleResetPassword(u)}
                    >
                      <KeyRound size={13} strokeWidth={1.75} /> Reset Password
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan="7" className="empty-row">No accounts found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tempPasswordModal && (
        <div className="modal-overlay" onClick={() => setTempPasswordModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>Temporary password issued</h3>
            <p>
              Share this password with <strong>{tempPasswordModal.email}</strong>{" "}
              securely. It is shown <strong>only once</strong> and cannot be retrieved again.
            </p>
            <div className="temp-password-box">{tempPasswordModal.password}</div>
            <label className="confirm-saved">
              <input
                type="checkbox"
                onChange={(e) => {
                  if (e.target.checked) setTempPasswordModal(null);
                }}
              />
              I have saved this password
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

export default Users;
