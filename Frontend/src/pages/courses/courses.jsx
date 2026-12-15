import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getCourses,
  createCourse,
  updateCourse,
  deleteCourse,
} from "../../services/courseService";
import { getFaculty } from "../../services/facultyService";
import { getDepartments } from "../../services/academicsService";
import { Search, Eye, Pencil, Trash2, Plus, X, BookOpen, Loader2, TriangleAlert } from "lucide-react";
import "./courses.css";

const SEMESTER_OPTIONS = [
  "1st Semester",
  "2nd Semester",
  "3rd Semester",
  "4th Semester",
  "5th Semester",
  "6th Semester",
  "7th Semester",
  "8th Semester",
];

const refId = (ref) => (ref && typeof ref === "object" ? ref._id : ref) || "";
const refName = (ref) =>
  ref && typeof ref === "object" ? ref.name || "" : ref || "";

// Map API course document to the shape used by the UI
const mapCourse = (c) => ({
  _id: c._id,
  id: c.courseCode,
  courseCode: c.courseCode,
  courseName: c.name,
  department: c.department,
  credits: c.credits,
  faculty: refName(c.faculty) || "Unassigned",
  facultyId: refId(c.faculty),
  semester: c.semester,
  status: c.status || "Active",
});

const emptyForm = {
  courseCode: "",
  courseName: "",
  department: "",
  credits: "",
  facultyId: "",
  semester: "1st Semester",
  status: "Active",
};

function Courses() {
  const { user } = useAuth();
  const role = user?.role;
  const canManage = role === "admin";
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All Departments");
  const [semesterFilter, setSemesterFilter] = useState("All Semesters");
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);
  const [courses, setCourses] = useState([]);
  const [facultyOptions, setFacultyOptions] = useState([]);
  const [departmentOptions, setDepartmentOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [newCourse, setNewCourse] = useState(emptyForm);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [coursesData, deptData] = await Promise.all([
        getCourses(),
        getDepartments(),
      ]);
      setCourses((coursesData.data || []).map(mapCourse));
      setDepartmentOptions(
        (deptData.data || []).map((d) => d.name)
      );

      // Faculty list is admin/faculty-only on the backend – skip for students
      if (canManage || role === "faculty") {
        const facultyData = await getFaculty();
        setFacultyOptions(
          (facultyData.data || []).map((f) => ({ _id: f._id, name: f.name }))
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load courses."
      );
    } finally {
      setLoading(false);
    }
  }, [canManage, role]);

  useEffect(() => {
    const id = setTimeout(loadCourses, 0);
    return () => clearTimeout(id);
  }, [loadCourses]);

  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      `${course.courseName} ${course.courseCode} ${course.id} ${course.department}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesDepartment =
      departmentFilter === "All Departments" ||
      course.department === departmentFilter;

    const matchesSemester =
      semesterFilter === "All Semesters" ||
      course.semester === semesterFilter;

    return matchesSearch && matchesDepartment && matchesSemester;
  });

  const buildPayload = (form) => ({
    courseCode: form.courseCode.trim(),
    name: form.courseName.trim(),
    department: form.department,
    credits: Number(form.credits),
    faculty: form.facultyId || null,
    semester: form.semester,
    status: form.status,
  });

  const handleAddCourse = async () => {
    if (!newCourse.courseCode.trim() || !newCourse.courseName.trim() || !newCourse.department || !newCourse.credits) {
      alert("Please enter course code, name, department and credits.");
      return;
    }

    setSaving(true);
    try {
      await createCourse(buildPayload(newCourse));

      setNewCourse(emptyForm);
      setShowForm(false);
      await loadCourses();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to create course."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingCourse.courseCode.trim() || !editingCourse.courseName.trim() || !editingCourse.department || !editingCourse.credits) {
      alert("Please enter course code, name, department and credits.");
      return;
    }

    setSaving(true);
    try {
      await updateCourse(editingCourse._id, buildPayload(editingCourse));

      setEditingCourse(null);
      await loadCourses();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to update course."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmation) return;

    setSaving(true);
    try {
      await deleteCourse(deleteConfirmation._id);
      setDeleteConfirmation(null);
      await loadCourses();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to delete course."
      );
      setDeleteConfirmation(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="courses-page">

      {/* HEADER */}
      <div className="courses-header">
        <div>
          <span className="courses-badge">
            {role === "student" ? "MY COURSES" : "COURSE MANAGEMENT"}
          </span>
          <h1>Courses</h1>
          <p>
            {role === "student"
              ? "Courses assigned to you by the administration."
              : "Manage courses, subjects, faculty assignments and schedules."}
          </p>
        </div>

        {canManage && (
          <button
            className="courses-add-btn"
            onClick={() => setShowForm(true)}
          >
            <Plus size={15} strokeWidth={1.75} /> Add Course
          </button>
        )}
      </div>

      {/* ERROR */}
      {error && (
        <div className="inline-alert error">
          <span>{error}</span>
          <button onClick={loadCourses}>Retry</button>
        </div>
      )}

      {showForm && (
        <div className="course-form-card">

          <h2>Add New Course</h2>

          <div className="course-form-grid">

            <input
              type="text"
              placeholder="Course Code (e.g., CS101)"
              value={newCourse.courseCode}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  courseCode: e.target.value,
                })
              }
            />

            <input
              type="text"
              placeholder="Course Name"
              value={newCourse.courseName}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  courseName: e.target.value,
                })
              }
            />

            <select
              value={newCourse.department}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  department: e.target.value,
                })
              }
            >
              <option value="">Select Department</option>
              {departmentOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <input
              type="number"
              min="1"
              max="10"
              placeholder="Credits (1-10)"
              value={newCourse.credits}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  credits: e.target.value,
                })
              }
            />

            <select
              value={newCourse.facultyId}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  facultyId: e.target.value,
                })
              }
            >
              <option value="">Select Faculty (optional)</option>
              {facultyOptions.map((f) => (
                <option key={f._id} value={f._id}>{f.name}</option>
              ))}
            </select>

            <select
              value={newCourse.semester}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  semester: e.target.value,
                })
              }
            >
              {SEMESTER_OPTIONS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>

            <select
              value={newCourse.status}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  status: e.target.value,
                })
              }
            >
              <option>Active</option>
              <option>Inactive</option>
            </select>

          </div>

          <div className="course-form-actions">

            <button
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>

            <button
              onClick={handleAddCourse}
              disabled={saving}
            >
              {saving ? "Adding..." : "Add Course"}
            </button>

          </div>

        </div>
      )}

      {editingCourse && (
        <div className="course-form-card">

          <h2>Edit Course</h2>

          <div className="course-form-grid">

            <input
              type="text"
              placeholder="Course Code (e.g., CS101)"
              value={editingCourse.courseCode}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  courseCode: e.target.value,
                })
              }
            />

            <input
              type="text"
              placeholder="Course Name"
              value={editingCourse.courseName}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  courseName: e.target.value,
                })
              }
            />

            <select
              value={editingCourse.department}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  department: e.target.value,
                })
              }
            >
              <option value="">Select Department</option>
              {departmentOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <input
              type="number"
              min="1"
              max="10"
              placeholder="Credits (1-10)"
              value={editingCourse.credits}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  credits: e.target.value,
                })
              }
            />

            <select
              value={editingCourse.facultyId}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  facultyId: e.target.value,
                })
              }
            >
              <option value="">Select Faculty (optional)</option>
              {facultyOptions.map((f) => (
                <option key={f._id} value={f._id}>{f.name}</option>
              ))}
            </select>

            <select
              value={editingCourse.semester}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  semester: e.target.value,
                })
              }
            >
              {SEMESTER_OPTIONS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>

            <select
              value={editingCourse.status}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  status: e.target.value,
                })
              }
            >
              <option>Active</option>
              <option>Inactive</option>
            </select>

          </div>

          <div className="course-form-actions">

            <button
              onClick={() => setEditingCourse(null)}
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
      <div className="courses-toolbar">

        <div className="courses-search">
          <Search size={15} strokeWidth={1.75} />

          <input
            type="text"
            placeholder="Search courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="courses-filter"
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
        >
          <option>All Departments</option>
          {departmentOptions.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          className="courses-filter"
          value={semesterFilter}
          onChange={(e) => setSemesterFilter(e.target.value)}
        >
          <option>All Semesters</option>
          {SEMESTER_OPTIONS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>

      </div>

      {/* COURSES TABLE */}
      <div className="courses-card">

        <div className="courses-card-header">
          <div>
            <h2>Course Records</h2>
            <p>
              {filteredCourses.length} courses found
            </p>
          </div>
        </div>

        <div className="courses-table-wrapper">

          <table className="courses-table">

            <thead>
              <tr>
                <th>ID</th>
                <th>Code</th>
                <th>Course Name</th>
                <th>Department</th>
                <th>Credits</th>
                <th>Faculty</th>
                <th>Semester</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {filteredCourses.map((course) => (

                <tr key={course._id}>

                  <td>
                    <strong>{course.id}</strong>
                  </td>

                  <td>
                    <span className="course-code">{course.courseCode}</span>
                  </td>

                  <td>{course.courseName}</td>

                  <td>{course.department}</td>

                  <td>{course.credits}</td>

                  <td>{course.faculty}</td>

                  <td>{course.semester}</td>

                  <td>
                    <span
                      className={`course-status ${
                        course.status === "Active"
                          ? "active"
                          : "inactive"
                      }`}
                    >
                      {course.status}
                    </span>
                  </td>

                  <td>

                    <div className="course-actions">

                      <button
                        title="View Course"
                        onClick={() => setSelectedCourse(course)}
                      >
                        <Eye size={15} strokeWidth={1.75} />
                      </button>

                      {canManage && (
                        <>
                          <button
                            title="Edit Course"
                            onClick={() => setEditingCourse(course)}
                          >
                            <Pencil size={14} strokeWidth={1.75} />
                          </button>

                          <button
                            title="Delete Course"
                            onClick={() => setDeleteConfirmation(course)}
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

        {!loading && filteredCourses.length === 0 && (
          <div className="courses-empty-state">
            <div className="empty-icon"><BookOpen size={22} strokeWidth={1.5} /></div>
            <h3>No Courses Found</h3>
            <p>
              {search || departmentFilter !== "All Departments" || semesterFilter !== "All Semesters"
                ? "Try adjusting your search or filters."
                : "No courses have been added yet."}
            </p>
            {!search && departmentFilter === "All Departments" && semesterFilter === "All Semesters" && canManage && (
              <button
                className="courses-add-btn"
                onClick={() => setShowForm(true)}
              >
                <Plus size={15} strokeWidth={1.75} /> Add First Course
              </button>
            )}
          </div>
        )}

        {loading && (
          <div className="courses-empty-state">
            <div className="empty-icon"><Loader2 size={22} strokeWidth={1.5} className="spin" /></div>
            <h3>Loading Courses...</h3>
            <p>Fetching records from the server.</p>
          </div>
        )}

      </div>

      {selectedCourse && (
        <div className="course-modal-overlay">
          <div className="course-modal">

            <button
              className="course-modal-close"
              onClick={() => setSelectedCourse(null)}
            >
              <X size={16} strokeWidth={1.75} />
            </button>

            <div className="course-modal-avatar">
              <BookOpen size={22} strokeWidth={1.5} />
            </div>

            <h2>{selectedCourse.courseName}</h2>
            <p className="course-modal-id">
              {selectedCourse.courseCode} • {selectedCourse.id}
            </p>

            <div className="course-modal-details">
              <div>
                <span>Department</span>
                <strong>{selectedCourse.department}</strong>
              </div>

              <div>
                <span>Credits</span>
                <strong>{selectedCourse.credits}</strong>
              </div>

              <div>
                <span>Faculty</span>
                <strong>{selectedCourse.faculty}</strong>
              </div>

              <div>
                <span>Semester</span>
                <strong>{selectedCourse.semester}</strong>
              </div>

              <div>
                <span>Status</span>
                <strong>{selectedCourse.status}</strong>
              </div>
            </div>

          </div>
        </div>
      )}

      {deleteConfirmation && (
        <div className="course-modal-overlay">
          <div className="course-modal confirm-modal">

            <button
              className="course-modal-close"
              onClick={() => setDeleteConfirmation(null)}
            >
              <X size={16} strokeWidth={1.75} />
            </button>

            <div className="course-modal-avatar warning">
              <TriangleAlert size={20} strokeWidth={1.75} />
            </div>

            <h2>Delete Course?</h2>
            <p className="course-modal-id">
              {deleteConfirmation.courseName}
            </p>

            <p className="confirm-message">
              Are you sure you want to delete this course? This action cannot be undone.
            </p>

            <div className="course-form-actions">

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
                {saving ? "Deleting..." : "Delete"}
              </button>

            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export default Courses;
