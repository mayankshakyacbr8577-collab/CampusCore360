import { useState } from "react";
import "./academics.css";

function Academics() {
  const [activeTab, setActiveTab] = useState("departments");

  // Departments State
  const [departments, setDepartments] = useState([
    { id: "DEP001", name: "Computer Science", code: "CS", head: "Dr. Rajesh Kumar", status: "Active" },
    { id: "DEP002", name: "Electronics", code: "EC", head: "Prof. Amit Verma", status: "Active" },
    { id: "DEP003", name: "Mathematics", code: "MA", head: "Dr. Neha Gupta", status: "Active" },
  ]);
  const [showDepartmentForm, setShowDepartmentForm] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [newDepartment, setNewDepartment] = useState({ name: "", code: "", head: "", status: "Active" });

  // Programs State
  const [programs, setPrograms] = useState([
    { id: "PRG001", name: "Master of Computer Applications", code: "MCA", duration: "2 Years", department: "Computer Science", status: "Active" },
    { id: "PRG002", name: "Bachelor of Computer Applications", code: "BCA", duration: "3 Years", department: "Computer Science", status: "Active" },
    { id: "PRG003", name: "Bachelor of Technology", code: "B.Tech", duration: "4 Years", department: "Electronics", status: "Active" },
  ]);
  const [showProgramForm, setShowProgramForm] = useState(false);
  const [editingProgram, setEditingProgram] = useState(null);
  const [newProgram, setNewProgram] = useState({ name: "", code: "", duration: "", department: "Computer Science", status: "Active" });

  // Semesters State
  const [semesters, setSemesters] = useState([
    { id: "SEM001", name: "First Semester", number: "1", program: "MCA", status: "Active" },
    { id: "SEM002", name: "Second Semester", number: "2", program: "MCA", status: "Active" },
    { id: "SEM003", name: "Third Semester", number: "3", program: "MCA", status: "Active" },
    { id: "SEM004", name: "Fourth Semester", number: "4", program: "MCA", status: "Active" },
  ]);
  const [showSemesterForm, setShowSemesterForm] = useState(false);
  const [editingSemester, setEditingSemester] = useState(null);
  const [newSemester, setNewSemester] = useState({ name: "", number: "", program: "MCA", status: "Active" });

  // Academic Sessions State
  const [sessions, setSessions] = useState([
    { id: "SES001", name: "2024-2025", startDate: "2024-07-01", endDate: "2025-06-30", status: "Active" },
    { id: "SES002", name: "2023-2024", startDate: "2023-07-01", endDate: "2024-06-30", status: "Completed" },
  ]);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [editingSession, setEditingSession] = useState(null);
  const [newSession, setNewSession] = useState({ name: "", startDate: "", endDate: "", status: "Active" });

  // Delete Confirmation
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);
  const [deleteType, setDeleteType] = useState("");

  // ================= DEPARTMENTS =================

  const handleAddDepartment = () => {
    if (!newDepartment.name.trim() || !newDepartment.code.trim()) {
      alert("Please enter department name and code.");
      return;
    }
    const department = {
      id: `DEP${String(departments.length + 1).padStart(3, "0")}`,
      ...newDepartment,
    };
    setDepartments([...departments, department]);
    setNewDepartment({ name: "", code: "", head: "", status: "Active" });
    setShowDepartmentForm(false);
  };

  const handleEditDepartment = () => {
    if (!editingDepartment.name.trim() || !editingDepartment.code.trim()) {
      alert("Please enter department name and code.");
      return;
    }
    setDepartments(
      departments.map((dept) =>
        dept.id === editingDepartment.id ? editingDepartment : dept
      )
    );
    setEditingDepartment(null);
  };

  // ================= PROGRAMS =================

  const handleAddProgram = () => {
    if (!newProgram.name.trim() || !newProgram.code.trim()) {
      alert("Please enter program name and code.");
      return;
    }
    const program = {
      id: `PRG${String(programs.length + 1).padStart(3, "0")}`,
      ...newProgram,
    };
    setPrograms([...programs, program]);
    setNewProgram({ name: "", code: "", duration: "", department: "Computer Science", status: "Active" });
    setShowProgramForm(false);
  };

  const handleEditProgram = () => {
    if (!editingProgram.name.trim() || !editingProgram.code.trim()) {
      alert("Please enter program name and code.");
      return;
    }
    setPrograms(
      programs.map((prog) =>
        prog.id === editingProgram.id ? editingProgram : prog
      )
    );
    setEditingProgram(null);
  };

  // ================= SEMESTERS =================

  const handleAddSemester = () => {
    if (!newSemester.name.trim() || !newSemester.number.trim()) {
      alert("Please enter semester name and number.");
      return;
    }
    const semester = {
      id: `SEM${String(semesters.length + 1).padStart(3, "0")}`,
      ...newSemester,
    };
    setSemesters([...semesters, semester]);
    setNewSemester({ name: "", number: "", program: "MCA", status: "Active" });
    setShowSemesterForm(false);
  };

  const handleEditSemester = () => {
    if (!editingSemester.name.trim() || !editingSemester.number.trim()) {
      alert("Please enter semester name and number.");
      return;
    }
    setSemesters(
      semesters.map((sem) =>
        sem.id === editingSemester.id ? editingSemester : sem
      )
    );
    setEditingSemester(null);
  };

  // ================= SESSIONS =================

  const handleAddSession = () => {
    if (!newSession.name.trim() || !newSession.startDate || !newSession.endDate) {
      alert("Please enter session name and dates.");
      return;
    }
    const session = {
      id: `SES${String(sessions.length + 1).padStart(3, "0")}`,
      ...newSession,
    };
    setSessions([...sessions, session]);
    setNewSession({ name: "", startDate: "", endDate: "", status: "Active" });
    setShowSessionForm(false);
  };

  const handleEditSession = () => {
    if (!editingSession.name.trim() || !editingSession.startDate || !editingSession.endDate) {
      alert("Please enter session name and dates.");
      return;
    }
    setSessions(
      sessions.map((sess) =>
        sess.id === editingSession.id ? editingSession : sess
      )
    );
    setEditingSession(null);
  };

  // ================= DELETE HANDLER =================

  const handleDelete = () => {
    if (deleteType === "department") {
      setDepartments(departments.filter((dept) => dept.id !== deleteConfirmation.id));
    } else if (deleteType === "program") {
      setPrograms(programs.filter((prog) => prog.id !== deleteConfirmation.id));
    } else if (deleteType === "semester") {
      setSemesters(semesters.filter((sem) => sem.id !== deleteConfirmation.id));
    } else if (deleteType === "session") {
      setSessions(sessions.filter((sess) => sess.id !== deleteConfirmation.id));
    }
    setDeleteConfirmation(null);
    setDeleteType("");
  };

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
            <button
              className="academics-add-btn"
              onClick={() => setShowDepartmentForm(true)}
            >
              ＋ Add Department
            </button>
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
                <button onClick={handleAddDepartment}>Add Department</button>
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
                <button onClick={handleEditDepartment}>Save Changes</button>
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
                  <tr key={dept.id}>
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
                      <div className="action-buttons">
                        <button onClick={() => setEditingDepartment(dept)}>✏</button>
                        <button onClick={() => { setDeleteConfirmation(dept); setDeleteType("department"); }}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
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
            <button
              className="academics-add-btn"
              onClick={() => setShowProgramForm(true)}
            >
              ＋ Add Program
            </button>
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
                  type="text"
                  placeholder="Duration"
                  value={newProgram.duration}
                  onChange={(e) => setNewProgram({ ...newProgram, duration: e.target.value })}
                />
                <select
                  value={newProgram.department}
                  onChange={(e) => setNewProgram({ ...newProgram, department: e.target.value })}
                >
                  <option>Computer Science</option>
                  <option>Electronics</option>
                  <option>Mathematics</option>
                  <option>Physics</option>
                  <option>Chemistry</option>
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
                <button onClick={handleAddProgram}>Add Program</button>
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
                  type="text"
                  placeholder="Duration"
                  value={editingProgram.duration}
                  onChange={(e) => setEditingProgram({ ...editingProgram, duration: e.target.value })}
                />
                <select
                  value={editingProgram.department}
                  onChange={(e) => setEditingProgram({ ...editingProgram, department: e.target.value })}
                >
                  <option>Computer Science</option>
                  <option>Electronics</option>
                  <option>Mathematics</option>
                  <option>Physics</option>
                  <option>Chemistry</option>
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
                <button onClick={handleEditProgram}>Save Changes</button>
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
                  <tr key={prog.id}>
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
                      <div className="action-buttons">
                        <button onClick={() => setEditingProgram(prog)}>✏</button>
                        <button onClick={() => { setDeleteConfirmation(prog); setDeleteType("program"); }}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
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
            <button
              className="academics-add-btn"
              onClick={() => setShowSemesterForm(true)}
            >
              ＋ Add Semester
            </button>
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
                  type="text"
                  placeholder="Semester Number"
                  value={newSemester.number}
                  onChange={(e) => setNewSemester({ ...newSemester, number: e.target.value })}
                />
                <select
                  value={newSemester.program}
                  onChange={(e) => setNewSemester({ ...newSemester, program: e.target.value })}
                >
                  <option>MCA</option>
                  <option>BCA</option>
                  <option>B.Tech</option>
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
                <button onClick={handleAddSemester}>Add Semester</button>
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
                  type="text"
                  placeholder="Semester Number"
                  value={editingSemester.number}
                  onChange={(e) => setEditingSemester({ ...editingSemester, number: e.target.value })}
                />
                <select
                  value={editingSemester.program}
                  onChange={(e) => setEditingSemester({ ...editingSemester, program: e.target.value })}
                >
                  <option>MCA</option>
                  <option>BCA</option>
                  <option>B.Tech</option>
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
                <button onClick={handleEditSemester}>Save Changes</button>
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
                  <tr key={sem.id}>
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
                      <div className="action-buttons">
                        <button onClick={() => setEditingSemester(sem)}>✏</button>
                        <button onClick={() => { setDeleteConfirmation(sem); setDeleteType("semester"); }}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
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
            <button
              className="academics-add-btn"
              onClick={() => setShowSessionForm(true)}
            >
              ＋ Add Session
            </button>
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
                  <option>Active</option>
                  <option>Completed</option>
                  <option>Upcoming</option>
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setShowSessionForm(false)}>Cancel</button>
                <button onClick={handleAddSession}>Add Session</button>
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
                  <option>Active</option>
                  <option>Completed</option>
                  <option>Upcoming</option>
                </select>
              </div>
              <div className="academics-form-actions">
                <button onClick={() => setEditingSession(null)}>Cancel</button>
                <button onClick={handleEditSession}>Save Changes</button>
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
                  <tr key={sess.id}>
                    <td><strong>{sess.id}</strong></td>
                    <td>{sess.name}</td>
                    <td>{sess.startDate}</td>
                    <td>{sess.endDate}</td>
                    <td>
                      <span className={`status-badge ${sess.status === "Active" ? "active" : sess.status === "Completed" ? "completed" : "upcoming"}`}>
                        {sess.status}
                      </span>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button onClick={() => setEditingSession(sess)}>✏</button>
                        <button onClick={() => { setDeleteConfirmation(sess); setDeleteType("session"); }}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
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
              <button className="delete-btn" onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Academics;
