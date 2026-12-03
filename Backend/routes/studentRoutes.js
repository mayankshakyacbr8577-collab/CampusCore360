const express = require("express");

const {
  getStudents,
  getStudentById,
  getMyStudent,
  createStudent,
  updateStudent,
  deleteStudent,
} = require("../controllers/studentController");

const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

// All student routes require login
router.use(protect);

// Get all students
router.get("/", authorize("admin", "faculty"), getStudents);

// Get own linked student profile (any authenticated role; students get self only)
router.get("/me", getMyStudent);

// Get single student
router.get("/:id", authorize("admin", "faculty"), getStudentById);

// Create student
router.post("/", authorize("admin"), createStudent);

// Update student
router.put("/:id", authorize("admin"), updateStudent);

// Delete student
router.delete("/:id", authorize("admin"), deleteStudent);

module.exports = router;