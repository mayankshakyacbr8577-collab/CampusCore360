import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getPrograms,
  createProgram,
  updateProgram,
  deleteProgram,
  getSemesters,
  createSemester,
  updateSemester,
  deleteSemester,
  getSessions,
  createSession,
  updateSession,
  deleteSession,
} from "../../services/academicsService";
import "./academics.css";

const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return isNaN(date) ? "" : date.toISOString().slice(0, 10);
};

const refId = (ref) => (ref && typeof ref === "object" ? ref._id : ref) || "";
const refName = (ref) => (ref && typeof ref === "object" ? ref.name || ref.code : ref) || "";

// Map API documents to UI shapes
const mapDepartment = (d) => ({
  _id: d._id,
  id: d.code,
  name: d.name,
  code: d.code,
  head: d.head || "",
  status: d.status || "Active",
});

const mapProgram = (p) => ({
  _id: p._id,
  id: p.code,
  name: p.name,
  code: p.code,
  durationYears: p.duration || "",
  duration: p.duration ? `${p.duration} Years` : "",
  department: refName(p.department),
  departmentId: refId(p.department),
  status: p.status || "Active",
});

const mapSemester = (s) => ({
  _id: s._id,
  id: `SEM${String(s.number).padStart(3, "0")}`,
  name: s.name,
  number: s.number,
  program: refName(s.program),
  programId: refId(s.program),
  status: s.status || "Active",
});

const mapSession = (s) => ({
  _id: s._id,
  id: s.name,
  name: s.name,
  startDate: toDateInput(s.startDate),
  endDate: toDateInput(s.endDate),
  status: s.status || "Active",
});

const emptyDepartment = { name: "", code: "", head: "", status: "Active" };
const emptyProgram = { name: "", code: "", durationYears: "", departmentId: "", status: "Active" };
const emptySemester = { name: "", number: "", programId: "", status: "Active" };
const emptySession = { name: "", startDate: "", endDate: "", status: "Active" };

function Academics() {
  const { user } = useAuth();
  const canManage = user?.role === "admin";
  const [activeTab, setActiveTab] = useState("departments");

  const [departments, setDepartments] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Departments State
  const [showDepartmentForm, setShowDepartmentForm] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [newDepartment, setNewDepartment] = useState(emptyDepartment);

  // Programs State
  const [showProgramForm, setShowProgramForm] = useState(false);
  const [editingProgram, setEditingProgram] = useState(null);
  const [newProgram, setNewProgram] = useState(emptyProgram);

  // Semesters State
  const [showSemesterForm, setShowSemesterForm] = useState(false);
  const [editingSemester, setEditingSemester] = useState(null);
  const [newSemester, setNewSemester] = useState(emptySemester);

  // Academic Sessions State
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [editingSession, setEditingSession] = useState(null);
  const [newSession, setNewSession] = useState(emptySession);

  // Delete Confirmation
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);
  const [deleteType, setDeleteType] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [depts, progs, sems, sess] = await Promise.all([
        getDepartments(),
        getPrograms(),
        getSemesters(),
        getSessions(),
      ]);
      setDepartments((depts.data || []).map(mapDepartment));
      setPrograms((progs.data || []).map(mapProgram));
      setSemesters((sems.data || []).map(mapSemester));
      setSessions((sess.data || []).map(mapSession));
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load academic data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // ================= DEPARTMENTS =================

  const handleAddDepartment = async () => {
    if (!newDepartment.name.trim() || !newDepartment.code.trim()) {
      alert("Please enter department name and code.");
      return;
    }
    setSaving(true);
    try {
      await createDepartment({
        name: newDepartment.name.trim(),
        code: newDepartment.code.trim(),
        head: newDepartment.head.trim(),
        status: newDepartment.status,
      });
      setNewDepartment(emptyDepartment);
      setShowDepartmentForm(false);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to create department.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditDepartment = async () => {
    if (!editingDepartment.name.trim() || !editingDepartment.code.trim()) {
      alert("Please enter department name and code.");
      return;
    }
    setSaving(true);
    try {
      await updateDepartment(editingDepartment._id, {
        name: editingDepartment.name.trim(),
        code: editingDepartment.code.trim(),
        head: editingDepartment.head.trim(),
        status: editingDepartment.status,
      });
      setEditingDepartment(null);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update department.");
    } finally {
      setSaving(false);
    }
  };

  // ================= PROGRAMS =================

  const handleAddProgram = async () => {
    if (!newProgram.name.trim() || !newProgram.code.trim() || !newProgram.departmentId) {
      alert("Please enter program name, code and select a department.");
      return;
    }
    setSaving(true);
    try {
      await createProgram({
        name: newProgram.name.trim(),
        code: newProgram.code.trim(),
        duration: Number(newProgram.durationYears),
        department: newProgram.departmentId,
        status: newProgram.status,
      });
      setNewProgram(emptyProgram);
      setShowProgramForm(false);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to create program.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditProgram = async () => {
    if (!editingProgram.name.trim() || !editingProgram.code.trim() || !editingProgram.departmentId) {
      alert("Please enter program name, code and select a department.");
      return;
    }
    setSaving(true);
    try {
      await updateProgram(editingProgram._id, {
        name: editingProgram.name.trim(),
        code: editingProgram.code.trim(),
        duration: Number(editingProgram.durationYears),
        department: editingProgram.departmentId,
        status: editingProgram.status,
      });
      setEditingProgram(null);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update program.");
    } finally {
      setSaving(false);
    }
  };

  // ================= SEMESTERS =================

  const handleAddSemester = async () => {
    if (!newSemester.name.trim() || !newSemester.number || !newSemester.programId) {
      alert("Please enter semester name, number and select a program.");
      return;
    }
    setSaving(true);
    try {
      await createSemester({
        name: newSemester.name.trim(),
        number: Number(newSemester.number),
        program: newSemester.programId,
        status: newSemester.status,
      });
      setNewSemester(emptySemester);
      setShowSemesterForm(false);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to create semester.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditSemester = async () => {
    if (!editingSemester.name.trim() || !editingSemester.number || !editingSemester.programId) {
      alert("Please enter semester name, number and select a program.");
      return;
    }
    setSaving(true);
    try {
      await updateSemester(editingSemester._id, {
        name: editingSemester.name.trim(),
        number: Number(editingSemester.number),
        program: editingSemester.programId,
        status: editingSemester.status,
      });
      setEditingSemester(null);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update semester.");
    } finally {
      setSaving(false);
    }
  };

  // ================= SESSIONS =================

  const handleAddSession = async () => {
    if (!newSession.name.trim() || !newSession.startDate || !newSession.endDate) {
      alert("Please enter session name and dates.");
      return;
    }
    setSaving(true);
    try {
      await createSession({
        name: newSession.name.trim(),
        startDate: newSession.startDate,
        endDate: newSession.endDate,
        status: newSession.status,
      });
      setNewSession(emptySession);
      setShowSessionForm(false);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to create session.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditSession = async () => {
    if (!editingSession.name.trim() || !editingSession.startDate || !editingSession.endDate) {
      alert("Please enter session name and dates.");
      return;
    }
    setSaving(true);
    try {
      await updateSession(editingSession._id, {
        name: editingSession.name.trim(),
        startDate: editingSession.startDate,
        endDate: editingSession.endDate,
        status: editingSession.status,
      });
      setEditingSession(null);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update session.");
    } finally {
      setSaving(false);
    }
  };

  // ================= DELETE HANDLER =================

  const deleteApis = {
    department: deleteDepartment,
    program: deleteProgram,
    semester: deleteSemester,
    session: deleteSession,
  };

  const handleDelete = async () => {
    if (!deleteConfirmation || !deleteType) return;
    setSaving(true);
    try {
      await deleteApis[deleteType](deleteConfirmation._id);
      setDeleteConfirmation(null);
      setDeleteType("");
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete record.");
      setDeleteConfirmation(null);
      setDeleteType("");
    } finally {
      setSaving(false);
    }
  };

  const sessionStatusOptions = ["Active", "Inactive", "Completed", "Upcoming"];

  return (
    <div className="academics-page">

      {/* HEADER */}
      <div className="academics-header">
        <div>
          <span className="academics-badge">ACADEMIC MANAGEMENT</span>
          <h1>Academics</h1>
          <p>
            Manage academic programs, departments, semesters and sessions.
          </p>
        </div>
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
            onClick={loadAll}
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

      {/* TABS */}
      <div className="academics-tabs">
        <button
          className={`academics-tab ${activeTab === "departments" ? "active" : ""}`}
          onClick={() => setActiveTab("departments")}
        >
          Departments
        </button>
        <button
          className={`academics-tab ${activeTab === "programs" ? "active" : ""}`}
          onClick={() => setActiveTab("programs")}
        >
          Programs
        </button>
        <button
          className={`academics-tab ${activeTab === "semesters" ? "active" : ""}`}
          onClick={() => setActiveTab("semesters")}
        >
          Semesters
        </button>
        <button
          className={`academics-tab ${activeTab === "sessions" ? "active" : ""}`}
          onClick={() => setActiveTab("sessions")}
        >
          Sessions
        </button>
      </div>

      {/* ================= DEPARTMENTS TAB ================= */}
      {activeTab === "departments" && (
        <div className="academics-content">
          <div className="academics-section-header">
            <h2>Departments</h2>
            {canManage && (
              <button
                className="academics-add-btn"
                onClick={() => setShowDepartmentForm(true)}
              >
                ＋ Add Department
              </button>
            )}
          </div>

          {showDepartmentForm && (
            <div className="academics-form-card">
              <h2>Add New Department</h2>
              <div className="academics-form-grid">
                <input
                  type="text"
                  placeholder="Department Name"
                  value={newDepartment.name}
                  onChange={(e) => setNewDepartment({ ...newDepartment, name: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Department Code"
                  value={newDepartment.code}
                  onChange={(e) => setNewDepartment({ ...newDepartment, code: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Department Head"
                  value={newDepartment.head}
                  onChange={(e) => setNewDepartment({ ...newDepartment, head: e.target.value })}
                />
                <select
                  value={newDepartment.status}
                  onChange={(e) => setNewDepartment({ ...newDepartment, status: e.target.value })}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setShowDepartmentForm(false)}>Cancel</button>
                <button onClick={handleAddDepartment} disabled={saving}>
                  {saving ? "Adding..." : "Add Department"}
                </button>
              </div>
            </div>
          )}

          {editingDepartment && (
            <div className="academics-form-card">
              <h2>Edit Department</h2>
              <div className="academics-form-grid">
                <input
                  type="text"
                  placeholder="Department Name"
                  value={editingDepartment.name}
                  onChange={(e) => setEditingDepartment({ ...editingDepartment, name: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Department Code"
                  value={editingDepartment.code}
                  onChange={(e) => setEditingDepartment({ ...editingDepartment, code: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Department Head"
                  value={editingDepartment.head}
                  onChange={(e) => setEditingDepartment({ ...editingDepartment, head: e.target.value })}
                />
                <select
                  value={editingDepartment.status}
                  onChange={(e) => setEditingDepartment({ ...editingDepartment, status: e.target.value })}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setEditingDepartment(null)}>Cancel</button>
                <button onClick={handleEditDepartment} disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}

          <div className="academics-table-card">
            <table className="academics-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Code</th>
                  <th>Head</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((dept) => (
                  <tr key={dept._id}>
                    <td><strong>{dept.id}</strong></td>
                    <td>{dept.name}</td>
                    <td>{dept.code}</td>
                    <td>{dept.head}</td>
                    <td>
                      <span className={`status-badge ${dept.status === "Active" ? "active" : "inactive"}`}>
                        {dept.status}
                      </span>
                    </td>
                    <td>
                      {canManage && (
                        <div className="action-buttons">
                          <button onClick={() => setEditingDepartment(dept)}>✏</button>
                          <button onClick={() => { setDeleteConfirmation(dept); setDeleteType("department"); }}>🗑</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!loading && departments.length === 0 && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No departments yet. Add your first department.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading departments...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= PROGRAMS TAB ================= */}
      {activeTab === "programs" && (
        <div className="academics-content">
          <div className="academics-section-header">
            <h2>Programs</h2>
            {canManage && (
              <button
                className="academics-add-btn"
                onClick={() => setShowProgramForm(true)}
              >
                ＋ Add Program
              </button>
            )}
          </div>

          {showProgramForm && (
            <div className="academics-form-card">
              <h2>Add New Program</h2>
              <div className="academics-form-grid">
                <input
                  type="text"
                  placeholder="Program Name"
                  value={newProgram.name}
                  onChange={(e) => setNewProgram({ ...newProgram, name: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Program Code"
                  value={newProgram.code}
                  onChange={(e) => setNewProgram({ ...newProgram, code: e.target.value })}
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Duration (Years)"
                  value={newProgram.durationYears}
                  onChange={(e) => setNewProgram({ ...newProgram, durationYears: e.target.value })}
                />
                <select
                  value={newProgram.departmentId}
                  onChange={(e) => setNewProgram({ ...newProgram, departmentId: e.target.value })}
                >
                  <option value="">Select Department</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>{d.name}</option>
                  ))}
                </select>
                <select
                  value={newProgram.status}
                  onChange={(e) => setNewProgram({ ...newProgram, status: e.target.value })}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setShowProgramForm(false)}>Cancel</button>
                <button onClick={handleAddProgram} disabled={saving}>
                  {saving ? "Adding..." : "Add Program"}
                </button>
              </div>
            </div>
          )}

          {editingProgram && (
            <div className="academics-form-card">
              <h2>Edit Program</h2>
              <div className="academics-form-grid">
                <input
                  type="text"
                  placeholder="Program Name"
                  value={editingProgram.name}
                  onChange={(e) => setEditingProgram({ ...editingProgram, name: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Program Code"
                  value={editingProgram.code}
                  onChange={(e) => setEditingProgram({ ...editingProgram, code: e.target.value })}
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Duration (Years)"
                  value={editingProgram.durationYears}
                  onChange={(e) => setEditingProgram({ ...editingProgram, durationYears: e.target.value })}
                />
                <select
                  value={editingProgram.departmentId}
                  onChange={(e) => setEditingProgram({ ...editingProgram, departmentId: e.target.value })}
                >
                  <option value="">Select Department</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>{d.name}</option>
                  ))}
                </select>
                <select
                  value={editingProgram.status}
                  onChange={(e) => setEditingProgram({ ...editingProgram, status: e.target.value })}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setEditingProgram(null)}>Cancel</button>
                <button onClick={handleEditProgram} disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}

          <div className="academics-table-card">
            <table className="academics-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Code</th>
                  <th>Duration</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {programs.map((prog) => (
                  <tr key={prog._id}>
                    <td><strong>{prog.id}</strong></td>
                    <td>{prog.name}</td>
                    <td>{prog.code}</td>
                    <td>{prog.duration}</td>
                    <td>{prog.department}</td>
                    <td>
                      <span className={`status-badge ${prog.status === "Active" ? "active" : "inactive"}`}>
                        {prog.status}
                      </span>
                    </td>
                    <td>
                      {canManage && (
                        <div className="action-buttons">
                          <button onClick={() => setEditingProgram(prog)}>✏</button>
                          <button onClick={() => { setDeleteConfirmation(prog); setDeleteType("program"); }}>🗑</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!loading && programs.length === 0 && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No programs yet. Add your first program.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading programs...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SEMESTERS TAB ================= */}
      {activeTab === "semesters" && (
        <div className="academics-content">
          <div className="academics-section-header">
            <h2>Semesters</h2>
            {canManage && (
              <button
                className="academics-add-btn"
                onClick={() => setShowSemesterForm(true)}
              >
                ＋ Add Semester
              </button>
            )}
          </div>

          {showSemesterForm && (
            <div className="academics-form-card">
              <h2>Add New Semester</h2>
              <div className="academics-form-grid">
                <input
                  type="text"
                  placeholder="Semester Name"
                  value={newSemester.name}
                  onChange={(e) => setNewSemester({ ...newSemester, name: e.target.value })}
                />
                <input
                  type="number"
                  min="1"
                  max="8"
                  placeholder="Semester Number (1-8)"
                  value={newSemester.number}
                  onChange={(e) => setNewSemester({ ...newSemester, number: e.target.value })}
                />
                <select
                  value={newSemester.programId}
                  onChange={(e) => setNewSemester({ ...newSemester, programId: e.target.value })}
                >
                  <option value="">Select Program</option>
                  {programs.map((p) => (
                    <option key={p._id} value={p._id}>{p.name} ({p.code})</option>
                  ))}
                </select>
                <select
                  value={newSemester.status}
                  onChange={(e) => setNewSemester({ ...newSemester, status: e.target.value })}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setShowSemesterForm(false)}>Cancel</button>
                <button onClick={handleAddSemester} disabled={saving}>
                  {saving ? "Adding..." : "Add Semester"}
                </button>
              </div>
            </div>
          )}

          {editingSemester && (
            <div className="academics-form-card">
              <h2>Edit Semester</h2>
              <div className="academics-form-grid">
                <input
                  type="text"
                  placeholder="Semester Name"
                  value={editingSemester.name}
                  onChange={(e) => setEditingSemester({ ...editingSemester, name: e.target.value })}
                />
                <input
                  type="number"
                  min="1"
                  max="8"
                  placeholder="Semester Number (1-8)"
                  value={editingSemester.number}
                  onChange={(e) => setEditingSemester({ ...editingSemester, number: e.target.value })}
                />
                <select
                  value={editingSemester.programId}
                  onChange={(e) => setEditingSemester({ ...editingSemester, programId: e.target.value })}
                >
                  <option value="">Select Program</option>
                  {programs.map((p) => (
                    <option key={p._id} value={p._id}>{p.name} ({p.code})</option>
                  ))}
                </select>
                <select
                  value={editingSemester.status}
                  onChange={(e) => setEditingSemester({ ...editingSemester, status: e.target.value })}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setEditingSemester(null)}>Cancel</button>
                <button onClick={handleEditSemester} disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}

          <div className="academics-table-card">
            <table className="academics-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Number</th>
                  <th>Program</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {semesters.map((sem) => (
                  <tr key={sem._id}>
                    <td><strong>{sem.id}</strong></td>
                    <td>{sem.name}</td>
                    <td>{sem.number}</td>
                    <td>{sem.program}</td>
                    <td>
                      <span className={`status-badge ${sem.status === "Active" ? "active" : "inactive"}`}>
                        {sem.status}
                      </span>
                    </td>
                    <td>
                      {canManage && (
                        <div className="action-buttons">
                          <button onClick={() => setEditingSemester(sem)}>✏</button>
                          <button onClick={() => { setDeleteConfirmation(sem); setDeleteType("semester"); }}>🗑</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!loading && semesters.length === 0 && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No semesters yet. Add your first semester.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading semesters...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SESSIONS TAB ================= */}
      {activeTab === "sessions" && (
        <div className="academics-content">
          <div className="academics-section-header">
            <h2>Academic Sessions</h2>
            {canManage && (
              <button
                className="academics-add-btn"
                onClick={() => setShowSessionForm(true)}
              >
                ＋ Add Session
              </button>
            )}
          </div>

          {showSessionForm && (
            <div className="academics-form-card">
              <h2>Add New Session</h2>
              <div className="academics-form-grid">
                <input
                  type="text"
                  placeholder="Session Name (e.g., 2024-2025)"
                  value={newSession.name}
                  onChange={(e) => setNewSession({ ...newSession, name: e.target.value })}
                />
                <input
                  type="date"
                  placeholder="Start Date"
                  value={newSession.startDate}
                  onChange={(e) => setNewSession({ ...newSession, startDate: e.target.value })}
                />
                <input
                  type="date"
                  placeholder="End Date"
                  value={newSession.endDate}
                  onChange={(e) => setNewSession({ ...newSession, endDate: e.target.value })}
                />
                <select
                  value={newSession.status}
                  onChange={(e) => setNewSession({ ...newSession, status: e.target.value })}
                >
                  {sessionStatusOptions.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setShowSessionForm(false)}>Cancel</button>
                <button onClick={handleAddSession} disabled={saving}>
                  {saving ? "Adding..." : "Add Session"}
                </button>
              </div>
            </div>
          )}

          {editingSession && (
            <div className="academics-form-card">
              <h2>Edit Session</h2>
              <div className="academics-form-grid">
                <input
                  type="text"
                  placeholder="Session Name (e.g., 2024-2025)"
                  value={editingSession.name}
                  onChange={(e) => setEditingSession({ ...editingSession, name: e.target.value })}
                />
                <input
                  type="date"
                  placeholder="Start Date"
                  value={editingSession.startDate}
                  onChange={(e) => setEditingSession({ ...editingSession, startDate: e.target.value })}
                />
                <input
                  type="date"
                  placeholder="End Date"
                  value={editingSession.endDate}
                  onChange={(e) => setEditingSession({ ...editingSession, endDate: e.target.value })}
                />
                <select
                  value={editingSession.status}
                  onChange={(e) => setEditingSession({ ...editingSession, status: e.target.value })}
                >
                  {sessionStatusOptions.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setEditingSession(null)}>Cancel</button>
                <button onClick={handleEditSession} disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}

          <div className="academics-table-card">
            <table className="academics-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((sess) => (
                  <tr key={sess._id}>
                    <td><strong>{sess.id}</strong></td>
                    <td>{sess.name}</td>
                    <td>{sess.startDate}</td>
                    <td>{sess.endDate}</td>
                    <td>
                      <span className={`status-badge ${sess.status === "Active" ? "active" : sess.status === "Completed" ? "completed" : sess.status === "Upcoming" ? "upcoming" : "inactive"}`}>
                        {sess.status}
                      </span>
                    </td>
                    <td>
                      {canManage && (
                        <div className="action-buttons">
                          <button onClick={() => setEditingSession(sess)}>✏</button>
                          <button onClick={() => { setDeleteConfirmation(sess); setDeleteType("session"); }}>🗑</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!loading && sessions.length === 0 && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No sessions yet. Add your first session.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading sessions...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= DELETE CONFIRMATION MODAL ================= */}
      {deleteConfirmation && (
        <div className="academics-modal-overlay">
          <div className="academics-modal confirm-modal">
            <button
              className="academics-modal-close"
              onClick={() => { setDeleteConfirmation(null); setDeleteType(""); }}
            >
              ×
            </button>
            <div className="academics-modal-avatar warning">!</div>
            <h2>Delete {deleteType.charAt(0).toUpperCase() + deleteType.slice(1)}?</h2>
            <p className="confirm-message">
              Are you sure you want to delete this {deleteType}? This action cannot be undone.
            </p>
            <div className="academics-form-actions">
              <button onClick={() => { setDeleteConfirmation(null); setDeleteType(""); }}>Cancel</button>
              <button className="delete-btn" onClick={handleDelete} disabled={saving}>
                {saving ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Academics;
