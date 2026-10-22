import { useState } from "react";
import "./courses.css";

function Courses() {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All Departments");
  const [semesterFilter, setSemesterFilter] = useState("All Semesters");
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);

  const [newCourse, setNewCourse] = useState({
    courseCode: "",
    courseName: "",
    department: "Computer Science",
    credits: "",
    faculty: "",
    semester: "1st Semester",
    status: "Active",
  });

  const [courses, setCourses] = useState([
    {
      id: "CRS001",
      courseCode: "CS101",
      courseName: "Introduction to Programming",
      department: "Computer Science",
      credits: "4",
      faculty: "Dr. Rajesh Kumar",
      semester: "1st Semester",
      status: "Active",
    },
    {
      id: "CRS002",
      courseCode: "CS102",
      courseName: "Data Structures",
      department: "Computer Science",
      credits: "4",
      faculty: "Dr. Priya Sharma",
      semester: "2nd Semester",
      status: "Active",
    },
    {
      id: "CRS003",
      courseCode: "EC101",
      courseName: "Digital Electronics",
      department: "Electronics",
      credits: "3",
      faculty: "Prof. Amit Verma",
      semester: "1st Semester",
      status: "Active",
    },
    {
      id: "CRS004",
      courseCode: "MA101",
      courseName: "Calculus",
      department: "Mathematics",
      credits: "3",
      faculty: "Dr. Neha Gupta",
      semester: "1st Semester",
      status: "Inactive",
    },
  ]);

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

  return (
    <div className="courses-page">

      {/* HEADER */}
      <div className="courses-header">
        <div>
          <span className="courses-badge">COURSE MANAGEMENT</span>
          <h1>Courses</h1>
          <p>
            Manage courses, subjects, faculty assignments and schedules.
          </p>
        </div>

        <button
          className="courses-add-btn"
          onClick={() => setShowForm(true)}
        >
          ＋ Add Course
        </button>
      </div>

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
              <option>Computer Science</option>
              <option>Electronics</option>
              <option>Mathematics</option>
              <option>Physics</option>
              <option>Chemistry</option>
            </select>

            <input
              type="text"
              placeholder="Credits (e.g., 4)"
              value={newCourse.credits}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  credits: e.target.value,
                })
              }
            />

            <input
              type="text"
              placeholder="Faculty Name"
              value={newCourse.faculty}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  faculty: e.target.value,
                })
              }
            />

            <select
              value={newCourse.semester}
              onChange={(e) =>
                setNewCourse({
                  ...newCourse,
                  semester: e.target.value,
                })
              }
            >
              <option>1st Semester</option>
              <option>2nd Semester</option>
              <option>3rd Semester</option>
              <option>4th Semester</option>
              <option>5th Semester</option>
              <option>6th Semester</option>
              <option>7th Semester</option>
              <option>8th Semester</option>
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
              onClick={() => {
                if (!newCourse.courseCode.trim() || !newCourse.courseName.trim()) {
                  alert("Please enter course code and name.");
                  return;
                }

                const course = {
                  id: `CRS${String(courses.length + 1).padStart(3, "0")}`,
                  ...newCourse,
                };

                setCourses([...courses, course]);

                setNewCourse({
                  courseCode: "",
                  courseName: "",
                  department: "Computer Science",
                  credits: "",
                  faculty: "",
                  semester: "1st Semester",
                  status: "Active",
                });

                setShowForm(false);
              }}
            >
              Add Course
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
              <option>Computer Science</option>
              <option>Electronics</option>
              <option>Mathematics</option>
              <option>Physics</option>
              <option>Chemistry</option>
            </select>

            <input
              type="text"
              placeholder="Credits (e.g., 4)"
              value={editingCourse.credits}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  credits: e.target.value,
                })
              }
            />

            <input
              type="text"
              placeholder="Faculty Name"
              value={editingCourse.faculty}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  faculty: e.target.value,
                })
              }
            />

            <select
              value={editingCourse.semester}
              onChange={(e) =>
                setEditingCourse({
                  ...editingCourse,
                  semester: e.target.value,
                })
              }
            >
              <option>1st Semester</option>
              <option>2nd Semester</option>
              <option>3rd Semester</option>
              <option>4th Semester</option>
              <option>5th Semester</option>
              <option>6th Semester</option>
              <option>7th Semester</option>
              <option>8th Semester</option>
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
              onClick={() => {
                if (!editingCourse.courseCode.trim() || !editingCourse.courseName.trim()) {
                  alert("Please enter course code and name.");
                  return;
                }

                setCourses(
                  courses.map((course) =>
                    course.id === editingCourse.id
                      ? editingCourse
                      : course
                  )
                );

                setEditingCourse(null);
              }}
            >
              Save Changes
            </button>

          </div>

        </div>
      )}

      {/* SEARCH & FILTER */}
      <div className="courses-toolbar">

        <div className="courses-search">
          <span>⌕</span>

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
          <option>Computer Science</option>
          <option>Electronics</option>
          <option>Mathematics</option>
          <option>Physics</option>
          <option>Chemistry</option>
        </select>

        <select
          className="courses-filter"
          value={semesterFilter}
          onChange={(e) => setSemesterFilter(e.target.value)}
        >
          <option>All Semesters</option>
          <option>1st Semester</option>
          <option>2nd Semester</option>
          <option>3rd Semester</option>
          <option>4th Semester</option>
          <option>5th Semester</option>
          <option>6th Semester</option>
          <option>7th Semester</option>
          <option>8th Semester</option>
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

                <tr key={course.id}>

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
                        👁
                      </button>

                      <button
                        title="Edit Course"
                        onClick={() => setEditingCourse(course)}
                      >
                        ✏
                      </button>

                      <button
                        title="Delete Course"
                        onClick={() => setDeleteConfirmation(course)}
                      >
                        🗑
                      </button>

                    </div>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {filteredCourses.length === 0 && (
          <div className="courses-empty-state">
            <div className="empty-icon">📚</div>
            <h3>No Courses Found</h3>
            <p>
              {search || departmentFilter !== "All Departments" || semesterFilter !== "All Semesters"
                ? "Try adjusting your search or filters."
                : "No courses have been added yet."}
            </p>
            {!search && departmentFilter === "All Departments" && semesterFilter === "All Semesters" && (
              <button
                className="courses-add-btn"
                onClick={() => setShowForm(true)}
              >
                ＋ Add First Course
              </button>
            )}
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
              ×
            </button>

            <div className="course-modal-avatar">
              📚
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
              ×
            </button>

            <div className="course-modal-avatar warning">
              !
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
                onClick={() => {
                  setCourses(
                    courses.filter(
                      (course) => course.id !== deleteConfirmation.id
                    )
                  );
                  setDeleteConfirmation(null);
                }}
              >
                Delete
              </button>

            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export default Courses;
