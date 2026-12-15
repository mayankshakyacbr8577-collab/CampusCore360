import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getStudents,
  createStudent,
  updateStudent,
  deleteStudent,
} from "../../services/studentService";
import { getCourses } from "../../services/courseService";
import { Search, Eye, Pencil, Trash2, Plus, X, Inbox, Loader2, KeyRound, TriangleAlert, BookOpen } from "lucide-react";
import "./students.css";

const YEAR_OPTIONS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
const COURSE_OPTIONS = ["MCA", "BCA", "B.Tech"];

const yearToNumber = (label) => {
  const map = { "1st Year": 1, "2nd Year": 2, "3rd Year": 3, "4th Year": 4 };
  return map[label] || 1;
};

const numberToYear = (num) => {
  const map = { 1: "1st Year", 2: "2nd Year", 3: "3rd Year", 4: "4th Year" };
  return map[num] || "1st Year";
};

// Map API student document to the shape used by the UI.
// enrolledCourses arrives populated ({_id, courseCode, name}) but may also
// be raw ObjectId strings — handle both.
const mapStudent = (s) => {
  const enrolled = (s.enrolledCourses || []).filter(Boolean);
  return {
    _id: s._id,
    id: s.studentId,
    name: s.name,
    email: s.email,
    phone: s.phone || "",
    course: s.course,
    year: numberToYear(s.year),
    department: s.department || "",
    status: s.status || "Active",
    enrolledCourses: enrolled.map((c) => (typeof c === "object" ? c._id : c)),
    enrolledCourseNames: enrolled.map((c) =>
      typeof c === "object" ? `${c.courseCode} — ${c.name}` : String(c)
    ),
  };
};

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  course: "MCA",
  year: "1st Year",
  status: "Active",
  enrolledCourses: [],
};

// Toggle a course id in an enrolledCourses array (immutable)
const toggleEnrolled = (list, id) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

function Students() {
  const { user } = useAuth();
  const canManage = user?.role === "admin";
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("All Courses");
  const [yearFilter, setYearFilter] = useState("All Years");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [assignStudent, setAssignStudent] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);
  const [tempPasswordInfo, setTempPasswordInfo] = useState(null);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [newStudent, setNewStudent] = useState(emptyForm);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getStudents();
      setStudents((data.students || []).map(mapStudent));
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load students."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadStudents, 0);
    return () => clearTimeout(id);
  }, [loadStudents]);

  // Course catalog for the Assigned Courses picker — failures are
  // non-fatal; the form simply shows an empty picker.
  useEffect(() => {
    let cancelled = false;
    getCourses()
      .then((res) => {
        if (!cancelled) setCourses(res?.data || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      `${student.name} ${student.email} ${student.id} ${student.course}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesCourse =
      courseFilter === "All Courses" ||
      student.course === courseFilter;

    const matchesYear =
      yearFilter === "All Years" ||
      student.year === yearFilter;

    return matchesSearch && matchesCourse && matchesYear;
  });

  const handleAddStudent = async () => {
    if (!newStudent.name.trim() || !newStudent.email.trim()) {
      alert("Please enter student name and email.");
      return;
    }

    setSaving(true);
    try {
      const res = await createStudent({
        name: newStudent.name.trim(),
        email: newStudent.email.trim(),
        phone: newStudent.phone.trim(),
        course: newStudent.course,
        year: yearToNumber(newStudent.year),
        status: newStudent.status,
        enrolledCourses: newStudent.enrolledCourses,
      });

      // One-time temporary password for newly provisioned accounts.
      // Never persisted or re-fetchable — show immediately, require ack.
      if (res?.account?.temporaryPassword) {
        setTempPasswordInfo({
          email: newStudent.email.trim(),
          password: res.account.temporaryPassword,
        });
      }

      setNewStudent(emptyForm);
      setShowForm(false);
      await loadStudents();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to create student."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingStudent.name.trim() || !editingStudent.email.trim()) {
      alert("Please enter student name and email.");
      return;
    }

    setSaving(true);
    try {
      await updateStudent(editingStudent._id, {
        name: editingStudent.name.trim(),
        email: editingStudent.email.trim(),
        phone: editingStudent.phone?.trim() || "",
        course: editingStudent.course,
        year: yearToNumber(editingStudent.year),
        status: editingStudent.status,
        enrolledCourses: editingStudent.enrolledCourses || [],
      });

      setEditingStudent(null);
      await loadStudents();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to update student."
      );
    } finally {
      setSaving(false);
    }
  };

  // Open the dedicated course-assignment modal for a student.
  const openAssignCourses = (student) => {
    setAssignStudent({
      ...student,
      enrolledCourses: [...(student.enrolledCourses || [])],
    });
  };

  const handleSaveAssign = async () => {
    if (!assignStudent) return;
    setSaving(true);
    try {
      await updateStudent(assignStudent._id, {
        enrolledCourses: assignStudent.enrolledCourses,
      });
      setAssignStudent(null);
      await loadStudents();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to update assigned courses."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmation) return;

    setSaving(true);
    try {
      await deleteStudent(deleteConfirmation._id);
      setDeleteConfirmation(null);
      await loadStudents();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to delete student."
      );
      setDeleteConfirmation(null);
    } finally {
      setSaving(false);
    }
  };

  // Shared "Assigned Courses" checkbox picker used by both forms.
  const renderCoursePicker = (selectedIds, onToggle) => {
    const activeCourses = courses.filter((c) => c.status !== "Inactive");
    return (
      <div className="assigned-courses">
        <span className="assigned-courses-label">Assigned Courses</span>
        {activeCourses.length === 0 ? (
          <p className="assigned-courses-empty">No active courses available.</p>
        ) : (
          <div className="assigned-courses-list">
            {activeCourses.map((c) => (
              <label key={c._id} className="assigned-course-option">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(c._id)}
                  onChange={() => onToggle(c._id)}
                />
                <span>
                  {c.courseCode} — {c.name}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="students-page">

      {/* HEADER */}
      <div className="students-header">
        <div>
          <span className="students-badge">STUDENT MANAGEMENT</span>
          <h1>Students</h1>
          <p>
            Manage student records, profiles and academic information.
          </p>
        </div>

        {canManage && (
          <button
            className="students-add-btn"
            onClick={() => setShowForm(true)}
          >
            <Plus size={15} strokeWidth={1.75} /> Add Student
          </button>
        )}
      </div>

      {/* ERROR */}
      {error && (
        <div className="inline-alert error">
          <span>{error}</span>
          <button onClick={loadStudents}>Retry</button>
        </div>
      )}

      {showForm && (
  <div className="student-form-card">

    <h2>Add New Student</h2>

    <div className="student-form-grid">

      <input
        type="text"
        placeholder="Student Name"
        value={newStudent.name}
        onChange={(e) =>
          setNewStudent({
            ...newStudent,
            name: e.target.value,
          })
        }
      />

      <input
        type="email"
        placeholder="Email Address"
        value={newStudent.email}
        onChange={(e) =>
          setNewStudent({
            ...newStudent,
            email: e.target.value,
          })
        }
      />

      <input
        type="text"
        placeholder="Phone (optional)"
        value={newStudent.phone}
        onChange={(e) =>
          setNewStudent({
            ...newStudent,
            phone: e.target.value,
          })
        }
      />

      <select
        value={newStudent.course}
        onChange={(e) =>
          setNewStudent({
            ...newStudent,
            course: e.target.value,
          })
        }
      >
        {COURSE_OPTIONS.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>

      <select
        value={newStudent.year}
        onChange={(e) =>
          setNewStudent({
            ...newStudent,
            year: e.target.value,
          })
        }
      >
        {YEAR_OPTIONS.map((y) => (
          <option key={y}>{y}</option>
        ))}
      </select>

    </div>

    {renderCoursePicker(newStudent.enrolledCourses, (id) =>
      setNewStudent({
        ...newStudent,
        enrolledCourses: toggleEnrolled(newStudent.enrolledCourses, id),
      })
    )}

    <div className="student-form-actions">

      <button
        onClick={() => setShowForm(false)}
      >
        Cancel
      </button>

      <button
        onClick={handleAddStudent}
        disabled={saving}
      >
        {saving ? "Adding..." : "Add Student"}
      </button>

    </div>

  </div>
)}

      {editingStudent && (
  <div className="student-form-card">

    <h2>Edit Student</h2>

    <div className="student-form-grid">

      <input
        type="text"
        placeholder="Student Name"
        value={editingStudent.name}
        onChange={(e) =>
          setEditingStudent({
            ...editingStudent,
            name: e.target.value,
          })
        }
      />

      <input
        type="email"
        placeholder="Email Address"
        value={editingStudent.email}
        onChange={(e) =>
          setEditingStudent({
            ...editingStudent,
            email: e.target.value,
          })
        }
      />

      <input
        type="text"
        placeholder="Phone (optional)"
        value={editingStudent.phone || ""}
        onChange={(e) =>
          setEditingStudent({
            ...editingStudent,
            phone: e.target.value,
          })
        }
      />

      <select
        value={editingStudent.course}
        onChange={(e) =>
          setEditingStudent({
            ...editingStudent,
            course: e.target.value,
          })
        }
      >
        {COURSE_OPTIONS.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>

      <select
        value={editingStudent.year}
        onChange={(e) =>
          setEditingStudent({
            ...editingStudent,
            year: e.target.value,
          })
        }
      >
        {YEAR_OPTIONS.map((y) => (
          <option key={y}>{y}</option>
        ))}
      </select>

      <select
        value={editingStudent.status}
        onChange={(e) =>
          setEditingStudent({
            ...editingStudent,
            status: e.target.value,
          })
        }
      >
        <option>Active</option>
        <option>Inactive</option>
      </select>

    </div>

    {renderCoursePicker(editingStudent.enrolledCourses || [], (id) =>
      setEditingStudent({
        ...editingStudent,
        enrolledCourses: toggleEnrolled(
          editingStudent.enrolledCourses || [],
          id
        ),
      })
    )}

    <div className="student-form-actions">

      <button
        onClick={() => setEditingStudent(null)}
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
      <div className="students-toolbar">

        <div className="students-search">
          <Search size={15} strokeWidth={1.75} />

          <input
            type="text"
            placeholder="Search students..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
  className="students-filter"
  value={courseFilter}
  onChange={(e) => setCourseFilter(e.target.value)}
>
          <option>All Courses</option>
          {COURSE_OPTIONS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>

        <select
  className="students-filter"
  value={yearFilter}
  onChange={(e) => setYearFilter(e.target.value)}
>
          <option>All Years</option>
          {YEAR_OPTIONS.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>

      </div>

      {/* STUDENTS TABLE */}
      <div className="students-card">

        <div className="students-card-header">
          <div>
            <h2>Student Records</h2>
            <p>
              {filteredStudents.length} students found
            </p>
          </div>
        </div>

        <div className="students-table-wrapper">

          <table className="students-table">

            <thead>
              <tr>
                <th>ID</th>
                <th>Student</th>
                <th>Email</th>
                <th>Course</th>
                <th>Assigned Courses</th>
                <th>Year</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {filteredStudents.map((student) => (

                <tr key={student._id}>

                  <td>
                    <strong>{student.id}</strong>
                  </td>

                  <td>
                    <div className="student-name">
                      <div className="student-avatar">
                        {student.name.charAt(0)}
                      </div>

                      <span>{student.name}</span>
                    </div>
                  </td>

                  <td>{student.email}</td>

                  <td>{student.course}</td>

                  <td>
                    {student.enrolledCourseNames?.length ? (
                      <span className="assigned-courses-cell">
                        {student.enrolledCourseNames.join(", ")}
                      </span>
                    ) : (
                      <span className="assigned-courses-none">—</span>
                    )}
                  </td>

                  <td>{student.year}</td>

                  <td>
                    <span
                      className={`student-status ${
                        student.status === "Active"
                          ? "active"
                          : "inactive"
                      }`}
                    >
                      {student.status}
                    </span>
                  </td>

                  <td>

                    <div className="student-actions">

                      <button
                        title="View Student"
                        onClick={() => setSelectedStudent(student)}
                      >
                        <Eye size={15} strokeWidth={1.75} />
                      </button>

                      {canManage && (
                        <>
                          <button
                            title="Edit Student"
                            onClick={() => setEditingStudent(student)}
                          >
                            <Pencil size={14} strokeWidth={1.75} />
                          </button>

                          <button
                            title="Manage Assigned Courses"
                            onClick={() => openAssignCourses(student)}
                          >
                            <BookOpen size={14} strokeWidth={1.75} />
                          </button>

                          <button
                            title="Delete Student"
                            onClick={() => setDeleteConfirmation(student)}
                          >
                            <Trash2 size={14} strokeWidth={1.75} className="danger" />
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

        {!loading && filteredStudents.length === 0 && (
          <div className="students-empty-state">
            <div className="empty-icon"><Inbox size={22} strokeWidth={1.5} /></div>
            <h3>No Students Found</h3>
            <p>
              {search || courseFilter !== "All Courses" || yearFilter !== "All Years"
                ? "Try adjusting your search or filters."
                : "No students have been added yet."}
            </p>
            {!search && courseFilter === "All Courses" && yearFilter === "All Years" && canManage && (
              <button
                className="students-add-btn"
                onClick={() => setShowForm(true)}
              >
                <Plus size={15} strokeWidth={1.75} /> Add First Student
              </button>
            )}
          </div>
        )}

        {loading && (
          <div className="students-empty-state">
            <div className="empty-icon"><Loader2 size={22} strokeWidth={1.5} className="spin" /></div>
            <h3>Loading Students...</h3>
            <p>Fetching records from the server.</p>
          </div>
        )}

      </div>
      {selectedStudent && (
  <div className="student-modal-overlay">
    <div className="student-modal">

      <button
        className="student-modal-close"
        onClick={() => setSelectedStudent(null)}
      >
        <X size={16} strokeWidth={1.75} />
      </button>

      <div className="student-modal-avatar">
        {selectedStudent.name.charAt(0)}
      </div>

      <h2>{selectedStudent.name}</h2>
      <p className="student-modal-id">
        {selectedStudent.id}
      </p>

      <div className="student-modal-details">
        <div>
          <span>Email</span>
          <strong>{selectedStudent.email}</strong>
        </div>

        {selectedStudent.phone && (
          <div>
            <span>Phone</span>
            <strong>{selectedStudent.phone}</strong>
          </div>
        )}

        <div>
          <span>Course</span>
          <strong>{selectedStudent.course}</strong>
        </div>

        <div>
          <span>Assigned Courses</span>
          <strong>
            {selectedStudent.enrolledCourseNames?.length
              ? selectedStudent.enrolledCourseNames.join(", ")
              : "None"}
          </strong>
        </div>

        <div>
          <span>Year</span>
          <strong>{selectedStudent.year}</strong>
        </div>

        <div>
          <span>Status</span>
          <strong>{selectedStudent.status}</strong>
        </div>
      </div>

    </div>
  </div>
)}

      {deleteConfirmation && (
  <div className="student-modal-overlay">
    <div className="student-modal confirm-modal">

      <button
        className="student-modal-close"
        onClick={() => setDeleteConfirmation(null)}
      >
        <X size={16} strokeWidth={1.75} />
      </button>

      <div className="student-modal-avatar warning">
        <TriangleAlert size={20} strokeWidth={1.75} />
      </div>

      <h2>Deactivate Student?</h2>
      <p className="student-modal-id">
        {deleteConfirmation.name}
      </p>

      <p className="confirm-message">
        This marks the student record as Inactive. The academic record and
        history are preserved. Login access is managed separately under
        User Accounts.
      </p>

      <div className="student-form-actions">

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

      {/* COURSE ASSIGNMENT MODAL */}
      {assignStudent && (
        <div className="student-modal-overlay">
          <div className="student-modal assign-modal">

            <button
              className="student-modal-close"
              onClick={() => setAssignStudent(null)}
            >
              <X size={16} strokeWidth={1.75} />
            </button>

            <div className="student-modal-avatar">
              <BookOpen size={20} strokeWidth={1.75} />
            </div>

            <h2>Assigned Courses</h2>
            <p className="student-modal-id">
              {assignStudent.name} • {assignStudent.id}
            </p>

            <p className="assign-current">
              Currently assigned:{" "}
              <strong>
                {assignStudent.enrolledCourseNames?.length
                  ? assignStudent.enrolledCourseNames.join(", ")
                  : "None"}
              </strong>
            </p>

            {renderCoursePicker(assignStudent.enrolledCourses, (id) =>
              setAssignStudent({
                ...assignStudent,
                enrolledCourses: toggleEnrolled(
                  assignStudent.enrolledCourses,
                  id
                ),
              })
            )}

            <div className="student-form-actions">

              <button onClick={() => setAssignStudent(null)}>
                Cancel
              </button>

              <button
                onClick={handleSaveAssign}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Courses"}
              </button>

            </div>

          </div>
        </div>
      )}

      {/* ONE-TIME TEMPORARY PASSWORD */}
      {tempPasswordInfo && (
        <div className="student-modal-overlay">
          <div className="student-modal confirm-modal">
            <div className="student-modal-avatar"><KeyRound size={22} strokeWidth={1.5} /></div>
            <h2>Account created</h2>
            <p className="student-modal-id">{tempPasswordInfo.email}</p>
            <p className="confirm-message">
              Share this temporary password securely. It is shown{" "}
              <strong>only once</strong> and cannot be retrieved again.
            </p>
            <div className="temp-password-box">
              {tempPasswordInfo.password}
            </div>
            <div className="student-form-actions">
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

export default Students;
