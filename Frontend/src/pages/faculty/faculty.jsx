import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getFaculty,
  createFaculty,
  updateFaculty,
  deleteFaculty,
} from "../../services/facultyService";
import "./faculty.css";

const DEPARTMENT_OPTIONS = [
  "Computer Science",
  "Electronics",
  "Mathematics",
  "Physics",
  "Chemistry",
  "Civil",
  "Mechanical",
  "Electrical",
  "Other",
];

const DESIGNATION_OPTIONS = [
  "Professor",
  "Associate Professor",
  "Assistant Professor",
  "Lecturer",
  "HOD",
];

const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return isNaN(date) ? "" : date.toISOString().slice(0, 10);
};

// Map API faculty document to the shape used by the UI
const mapFaculty = (f) => ({
  _id: f._id,
  id: f.facultyId,
  name: f.name,
  email: f.email,
  phone: f.phone || "",
  department: f.department,
  designation: f.designation,
  qualification: f.qualification || "",
  joiningDate: toDateInput(f.joiningDate),
  status: f.status || "Active",
});

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  department: "Computer Science",
  designation: "Professor",
  qualification: "Ph.D",
  joiningDate: "",
  status: "Active",
};

function Faculty() {
  const { user } = useAuth();
  const canManage = user?.role === "admin";
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All Departments");
  const [designationFilter, setDesignationFilter] = useState("All Designations");
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);
  const [tempPasswordInfo, setTempPasswordInfo] = useState(null);
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [newFaculty, setNewFaculty] = useState(emptyForm);

  const loadFaculty = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getFaculty();
      setFaculty((data.data || []).map(mapFaculty));
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load faculty."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFaculty();
  }, [loadFaculty]);

  const filteredFaculty = faculty.filter((facultyMember) => {
    const matchesSearch =
      `${facultyMember.name} ${facultyMember.email} ${facultyMember.id} ${facultyMember.department}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesDepartment =
      departmentFilter === "All Departments" ||
      facultyMember.department === departmentFilter;

    const matchesDesignation =
      designationFilter === "All Designations" ||
      facultyMember.designation === designationFilter;

    return matchesSearch && matchesDepartment && matchesDesignation;
  });

  const buildPayload = (form) => ({
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone?.trim() || "",
    department: form.department,
    designation: form.designation,
    qualification: form.qualification?.trim() || "",
    joiningDate: form.joiningDate || undefined,
    status: form.status,
  });

  const handleAddFaculty = async () => {
    if (!newFaculty.name.trim() || !newFaculty.email.trim()) {
      alert("Please enter faculty name and email.");
      return;
    }

    setSaving(true);
    try {
      const res = await createFaculty(buildPayload(newFaculty));

      // One-time temporary password for newly provisioned accounts.
      if (res?.account?.temporaryPassword) {
        setTempPasswordInfo({
          email: newFaculty.email.trim(),
          password: res.account.temporaryPassword,
        });
      }

      setNewFaculty(emptyForm);
      setShowForm(false);
      await loadFaculty();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to create faculty member."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingFaculty.name.trim() || !editingFaculty.email.trim()) {
      alert("Please enter faculty name and email.");
      return;
    }

    setSaving(true);
    try {
      await updateFaculty(editingFaculty._id, buildPayload(editingFaculty));

      setEditingFaculty(null);
      await loadFaculty();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to update faculty member."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmation) return;

    setSaving(true);
    try {
      await deleteFaculty(deleteConfirmation._id);
      setDeleteConfirmation(null);
      await loadFaculty();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to deactivate faculty member."
      );
      setDeleteConfirmation(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="faculty-page">

      {/* HEADER */}
      <div className="faculty-header">
        <div>
          <span className="faculty-badge">FACULTY MANAGEMENT</span>
          <h1>Faculty</h1>
          <p>
            Manage faculty profiles, departments and academic information.
          </p>
        </div>

        {canManage && (
          <button
            className="faculty-add-btn"
            onClick={() => setShowForm(true)}
          >
            ＋ Add Faculty
          </button>
        )}
      </div>

      {/* ERROR */}
      {error && (
        <div
          style={{
            padding: "12px 16px",
            marginBottom: "16px",
            borderRadius: "10px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{error}</span>
          <button
            onClick={loadFaculty}
            style={{
              background: "none",
              border: "none",
              color: "#b91c1c",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Retry
          </button>
        </div>
      )}

      {showForm && (
        <div className="faculty-form-card">

          <h2>Add New Faculty</h2>

          <div className="faculty-form-grid">

            <input
              type="text"
              placeholder="Faculty Name"
              value={newFaculty.name}
              onChange={(e) =>
                setNewFaculty({
                  ...newFaculty,
                  name: e.target.value,
                })
              }
            />

            <input
              type="email"
              placeholder="Email Address"
              value={newFaculty.email}
              onChange={(e) =>
                setNewFaculty({
                  ...newFaculty,
                  email: e.target.value,
                })
              }
            />

            <input
              type="tel"
              placeholder="Phone Number"
              value={newFaculty.phone}
              onChange={(e) =>
                setNewFaculty({
                  ...newFaculty,
                  phone: e.target.value,
                })
              }
            />

            <select
              value={newFaculty.department}
              onChange={(e) =>
                setNewFaculty({
                  ...newFaculty,
                  department: e.target.value,
                })
              }
            >
              {DEPARTMENT_OPTIONS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>

            <select
              value={newFaculty.designation}
              onChange={(e) =>
                setNewFaculty({
                  ...newFaculty,
                  designation: e.target.value,
                })
              }
            >
              {DESIGNATION_OPTIONS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Qualification"
              value={newFaculty.qualification}
              onChange={(e) =>
                setNewFaculty({
                  ...newFaculty,
                  qualification: e.target.value,
                })
              }
            />

            <input
              type="date"
              placeholder="Joining Date"
              value={newFaculty.joiningDate}
              onChange={(e) =>
                setNewFaculty({
                  ...newFaculty,
                  joiningDate: e.target.value,
                })
              }
            />

            <select
              value={newFaculty.status}
              onChange={(e) =>
                setNewFaculty({
                  ...newFaculty,
                  status: e.target.value,
                })
              }
            >
              <option>Active</option>
              <option>Inactive</option>
            </select>

          </div>

          <div className="faculty-form-actions">

            <button
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>

            <button
              onClick={handleAddFaculty}
              disabled={saving}
            >
              {saving ? "Adding..." : "Add Faculty"}
            </button>

          </div>

        </div>
      )}

      {editingFaculty && (
        <div className="faculty-form-card">

          <h2>Edit Faculty</h2>

          <div className="faculty-form-grid">

            <input
              type="text"
              placeholder="Faculty Name"
              value={editingFaculty.name}
              onChange={(e) =>
                setEditingFaculty({
                  ...editingFaculty,
                  name: e.target.value,
                })
              }
            />

            <input
              type="email"
              placeholder="Email Address"
              value={editingFaculty.email}
              onChange={(e) =>
                setEditingFaculty({
                  ...editingFaculty,
                  email: e.target.value,
                })
              }
            />

            <input
              type="tel"
              placeholder="Phone Number"
              value={editingFaculty.phone}
              onChange={(e) =>
                setEditingFaculty({
                  ...editingFaculty,
                  phone: e.target.value,
                })
              }
            />

            <select
              value={editingFaculty.department}
              onChange={(e) =>
                setEditingFaculty({
                  ...editingFaculty,
                  department: e.target.value,
                })
              }
            >
              {DEPARTMENT_OPTIONS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>

            <select
              value={editingFaculty.designation}
              onChange={(e) =>
                setEditingFaculty({
                  ...editingFaculty,
                  designation: e.target.value,
                })
              }
            >
              {DESIGNATION_OPTIONS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Qualification"
              value={editingFaculty.qualification}
              onChange={(e) =>
                setEditingFaculty({
                  ...editingFaculty,
                  qualification: e.target.value,
                })
              }
            />

            <input
              type="date"
              placeholder="Joining Date"
              value={editingFaculty.joiningDate}
              onChange={(e) =>
                setEditingFaculty({
                  ...editingFaculty,
                  joiningDate: e.target.value,
                })
              }
            />

            <select
              value={editingFaculty.status}
              onChange={(e) =>
                setEditingFaculty({
                  ...editingFaculty,
                  status: e.target.value,
                })
              }
            >
              <option>Active</option>
              <option>Inactive</option>
            </select>

          </div>

          <div className="faculty-form-actions">

            <button
              onClick={() => setEditingFaculty(null)}
            >
              Cancel
            </button>

            <button
              onClick={handleSaveEdit}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>

          </div>

        </div>
      )}

      {/* SEARCH & FILTER */}
      <div className="faculty-toolbar">

        <div className="faculty-search">
          <span>⌕</span>

          <input
            type="text"
            placeholder="Search faculty..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="faculty-filter"
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
        >
          <option>All Departments</option>
          {DEPARTMENT_OPTIONS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>

        <select
          className="faculty-filter"
          value={designationFilter}
          onChange={(e) => setDesignationFilter(e.target.value)}
        >
          <option>All Designations</option>
          {DESIGNATION_OPTIONS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>

      </div>

      {/* FACULTY TABLE */}
      <div className="faculty-card">

        <div className="faculty-card-header">
          <div>
            <h2>Faculty Records</h2>
            <p>
              {filteredFaculty.length} faculty found
            </p>
          </div>
        </div>

        <div className="faculty-table-wrapper">

          <table className="faculty-table">

            <thead>
              <tr>
                <th>ID</th>
                <th>Faculty</th>
                <th>Email</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {filteredFaculty.map((facultyMember) => (

                <tr key={facultyMember._id}>

                  <td>
                    <strong>{facultyMember.id}</strong>
                  </td>

                  <td>
                    <div className="faculty-name">
                      <div className="faculty-avatar">
                        {facultyMember.name.charAt(0)}
                      </div>

                      <span>{facultyMember.name}</span>
                    </div>
                  </td>

                  <td>{facultyMember.email}</td>

                  <td>{facultyMember.department}</td>

                  <td>{facultyMember.designation}</td>

                  <td>
                    <span
                      className={`faculty-status ${
                        facultyMember.status === "Active"
                          ? "active"
                          : "inactive"
                      }`}
                    >
                      {facultyMember.status}
                    </span>
                  </td>

                  <td>

                    <div className="faculty-actions">

                      <button
                        title="View Faculty"
                        onClick={() => setSelectedFaculty(facultyMember)}
                      >
                        👁
                      </button>

                      {canManage && (
                        <>
                          <button
                            title="Edit Faculty"
                            onClick={() => setEditingFaculty(facultyMember)}
                          >
                            ✏
                          </button>

                          <button
                            title="Delete Faculty"
                            onClick={() => setDeleteConfirmation(facultyMember)}
                          >
                            🗑
                          </button>
                        </>
                      )}

                    </div>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {!loading && filteredFaculty.length === 0 && (
          <div className="faculty-empty-state">
            <div className="empty-icon">👨‍🏫</div>
            <h3>No Faculty Found</h3>
            <p>
              {search || departmentFilter !== "All Departments" || designationFilter !== "All Designations"
                ? "Try adjusting your search or filters."
                : "No faculty have been added yet."}
            </p>
            {!search && departmentFilter === "All Departments" && designationFilter === "All Designations" && canManage && (
              <button
                className="faculty-add-btn"
                onClick={() => setShowForm(true)}
              >
                ＋ Add First Faculty
              </button>
            )}
          </div>
        )}

        {loading && (
          <div className="faculty-empty-state">
            <div className="empty-icon">⏳</div>
            <h3>Loading Faculty...</h3>
            <p>Fetching records from the server.</p>
          </div>
        )}

      </div>

      {selectedFaculty && (
        <div className="faculty-modal-overlay">
          <div className="faculty-modal">

            <button
              className="faculty-modal-close"
              onClick={() => setSelectedFaculty(null)}
            >
              ×
            </button>

            <div className="faculty-modal-avatar">
              {selectedFaculty.name.charAt(0)}
            </div>

            <h2>{selectedFaculty.name}</h2>
            <p className="faculty-modal-id">
              {selectedFaculty.id}
            </p>

            <div className="faculty-modal-details">
              <div>
                <span>Email</span>
                <strong>{selectedFaculty.email}</strong>
              </div>

              <div>
                <span>Phone</span>
                <strong>{selectedFaculty.phone}</strong>
              </div>

              <div>
                <span>Department</span>
                <strong>{selectedFaculty.department}</strong>
              </div>

              <div>
                <span>Designation</span>
                <strong>{selectedFaculty.designation}</strong>
              </div>

              <div>
                <span>Qualification</span>
                <strong>{selectedFaculty.qualification}</strong>
              </div>

              <div>
                <span>Joining Date</span>
                <strong>{selectedFaculty.joiningDate}</strong>
              </div>

              <div>
                <span>Status</span>
                <strong>{selectedFaculty.status}</strong>
              </div>
            </div>

          </div>
        </div>
      )}

      {deleteConfirmation && (
        <div className="faculty-modal-overlay">
          <div className="faculty-modal confirm-modal">

            <button
              className="faculty-modal-close"
              onClick={() => setDeleteConfirmation(null)}
            >
              ×
            </button>

            <div className="faculty-modal-avatar warning">
              !
            </div>

            <h2>Deactivate Faculty?</h2>
            <p className="faculty-modal-id">
              {deleteConfirmation.name}
            </p>

            <p className="confirm-message">
              This marks the faculty record as Inactive. The record and
              history are preserved. Login access is managed separately
              under User Accounts.
            </p>

            <div className="faculty-form-actions">

              <button
                onClick={() => setDeleteConfirmation(null)}
              >
                Cancel
              </button>

              <button
                className="delete-btn"
                onClick={handleDelete}
                disabled={saving}
              >
                {saving ? "Deactivating..." : "Deactivate"}
              </button>

            </div>

          </div>
        </div>
      )}

      {/* ONE-TIME TEMPORARY PASSWORD */}
      {tempPasswordInfo && (
        <div className="faculty-modal-overlay">
          <div className="faculty-modal confirm-modal">
            <div className="faculty-modal-avatar">🔑</div>
            <h2>Account created</h2>
            <p className="faculty-modal-id">{tempPasswordInfo.email}</p>
            <p className="confirm-message">
              Share this temporary password securely. It is shown{" "}
              <strong>only once</strong> and cannot be retrieved again.
            </p>
            <div
              style={{
                fontFamily: "monospace",
                fontSize: "20px",
                letterSpacing: "1px",
                background: "#f1f5f9",
                padding: "14px",
                borderRadius: "10px",
                textAlign: "center",
                margin: "14px 0",
                userSelect: "all",
              }}
            >
              {tempPasswordInfo.password}
            </div>
            <div className="faculty-form-actions">
              <button
                className="delete-btn"
                onClick={() => setTempPasswordInfo(null)}
              >
                I have saved this password
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Faculty;
