import { useState } from "react";
import "./faculty.css";

function Faculty() {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All Departments");
  const [designationFilter, setDesignationFilter] = useState("All Designations");
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);

  const [newFaculty, setNewFaculty] = useState({
    name: "",
    email: "",
    phone: "",
    department: "Computer Science",
    designation: "Professor",
    qualification: "Ph.D",
    joiningDate: "",
    status: "Active",
  });

  const [faculty, setFaculty] = useState([
    {
      id: "FAC001",
      name: "Dr. Rajesh Kumar",
      email: "rajesh@campuscore360.com",
      phone: "+91 98765 43210",
      department: "Computer Science",
      designation: "Professor",
      qualification: "Ph.D",
      joiningDate: "2020-01-15",
      status: "Active",
    },
    {
      id: "FAC002",
      name: "Dr. Priya Sharma",
      email: "priya@campuscore360.com",
      phone: "+91 98765 43211",
      department: "Computer Science",
      designation: "Associate Professor",
      qualification: "Ph.D",
      joiningDate: "2021-03-20",
      status: "Active",
    },
    {
      id: "FAC003",
      name: "Prof. Amit Verma",
      email: "amit@campuscore360.com",
      phone: "+91 98765 43212",
      department: "Electronics",
      designation: "Professor",
      qualification: "M.Tech",
      joiningDate: "2019-07-10",
      status: "Active",
    },
    {
      id: "FAC004",
      name: "Dr. Neha Gupta",
      email: "neha@campuscore360.com",
      phone: "+91 98765 43213",
      department: "Mathematics",
      designation: "Assistant Professor",
      qualification: "Ph.D",
      joiningDate: "2022-02-01",
      status: "Inactive",
    },
  ]);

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

        <button
          className="faculty-add-btn"
          onClick={() => setShowForm(true)}
        >
          ＋ Add Faculty
        </button>
      </div>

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
              <option>Computer Science</option>
              <option>Electronics</option>
              <option>Mathematics</option>
              <option>Physics</option>
              <option>Chemistry</option>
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
              <option>Professor</option>
              <option>Associate Professor</option>
              <option>Assistant Professor</option>
              <option>Lecturer</option>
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
              onClick={() => {
                if (!newFaculty.name.trim() || !newFaculty.email.trim()) {
                  alert("Please enter faculty name and email.");
                  return;
                }

                const facultyMember = {
                  id: `FAC${String(faculty.length + 1).padStart(3, "0")}`,
                  ...newFaculty,
                };

                setFaculty([...faculty, facultyMember]);

                setNewFaculty({
                  name: "",
                  email: "",
                  phone: "",
                  department: "Computer Science",
                  designation: "Professor",
                  qualification: "Ph.D",
                  joiningDate: "",
                  status: "Active",
                });

                setShowForm(false);
              }}
            >
              Add Faculty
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
              <option>Computer Science</option>
              <option>Electronics</option>
              <option>Mathematics</option>
              <option>Physics</option>
              <option>Chemistry</option>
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
              <option>Professor</option>
              <option>Associate Professor</option>
              <option>Assistant Professor</option>
              <option>Lecturer</option>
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
              onClick={() => {
                if (!editingFaculty.name.trim() || !editingFaculty.email.trim()) {
                  alert("Please enter faculty name and email.");
                  return;
                }

                setFaculty(
                  faculty.map((facultyMember) =>
                    facultyMember.id === editingFaculty.id
                      ? editingFaculty
                      : facultyMember
                  )
                );

                setEditingFaculty(null);
              }}
            >
              Save Changes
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
          <option>Computer Science</option>
          <option>Electronics</option>
          <option>Mathematics</option>
          <option>Physics</option>
          <option>Chemistry</option>
        </select>

        <select
          className="faculty-filter"
          value={designationFilter}
          onChange={(e) => setDesignationFilter(e.target.value)}
        >
          <option>All Designations</option>
          <option>Professor</option>
          <option>Associate Professor</option>
          <option>Assistant Professor</option>
          <option>Lecturer</option>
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

                <tr key={facultyMember.id}>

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

                    </div>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {filteredFaculty.length === 0 && (
          <div className="faculty-empty-state">
            <div className="empty-icon">👨‍🏫</div>
            <h3>No Faculty Found</h3>
            <p>
              {search || departmentFilter !== "All Departments" || designationFilter !== "All Designations"
                ? "Try adjusting your search or filters."
                : "No faculty have been added yet."}
            </p>
            {!search && departmentFilter === "All Departments" && designationFilter === "All Designations" && (
              <button
                className="faculty-add-btn"
                onClick={() => setShowForm(true)}
              >
                ＋ Add First Faculty
              </button>
            )}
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

            <h2>Delete Faculty?</h2>
            <p className="faculty-modal-id">
              {deleteConfirmation.name}
            </p>

            <p className="confirm-message">
              Are you sure you want to delete this faculty member? This action cannot be undone.
            </p>

            <div className="faculty-form-actions">

              <button
                onClick={() => setDeleteConfirmation(null)}
              >
                Cancel
              </button>

              <button
                className="delete-btn"
                onClick={() => {
                  setFaculty(
                    faculty.filter(
                      (facultyMember) => facultyMember.id !== deleteConfirmation.id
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

export default Faculty;
