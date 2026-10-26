# CampusCore360 Backend

Backend API server for CampusCore360 ERP system built with Node.js, Express, and MongoDB.

## Features

- RESTful API endpoints for all modules
- JWT Authentication
- Password hashing with bcryptjs
- Protected routes
- MongoDB database with Mongoose ODM
- CORS enabled
- Error handling middleware

## Tech Stack

- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT (JSON Web Tokens)
- bcryptjs (password hashing)
- CORS

## Installation

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
```bash
# Copy .env file and update the values
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
PORT=5000
FRONTEND_URL=http://localhost:5173
```

3. Start the server:
```bash
# Development mode (with nodemon)
npm run dev

# Production mode
npm start
```

## Database Setup

### Option 1: MongoDB Atlas (Recommended)

1. Create a free account at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a new cluster
3. Create a database user
4. Get your connection string
5. Update MONGODB_URI in .env file

### Option 2: Local MongoDB

1. Install MongoDB locally
2. Start MongoDB service
3. Update MONGODB_URI in .env to: `mongodb://localhost:27017/campuscore360`

## API Endpoints

### Authentication
- POST /api/auth/register - Register new user
- POST /api/auth/login - Login user
- GET /api/auth/me - Get current user (protected)
- POST /api/auth/logout - Logout user (protected)

### Students
- GET /api/students - Get all students (protected)
- GET /api/students/:id - Get single student (protected)
- POST /api/students - Create student (protected)
- PUT /api/students/:id - Update student (protected)
- DELETE /api/students/:id - Delete student (protected)

### Faculty
- GET /api/faculty - Get all faculty (protected)
- GET /api/faculty/:id - Get single faculty (protected)
- POST /api/faculty - Create faculty (protected)
- PUT /api/faculty/:id - Update faculty (protected)
- DELETE /api/faculty/:id - Delete faculty (protected)

### Academics
- GET /api/academics/departments - Get all departments (protected)
- POST /api/academics/departments - Create department (protected)
- PUT /api/academics/departments/:id - Update department (protected)
- DELETE /api/academics/departments/:id - Delete department (protected)

- GET /api/academics/programs - Get all programs (protected)
- POST /api/academics/programs - Create program (protected)
- PUT /api/academics/programs/:id - Update program (protected)
- DELETE /api/academics/programs/:id - Delete program (protected)

- GET /api/academics/semesters - Get all semesters (protected)
- POST /api/academics/semesters - Create semester (protected)
- PUT /api/academics/semesters/:id - Update semester (protected)
- DELETE /api/academics/semesters/:id - Delete semester (protected)

- GET /api/academics/sessions - Get all academic sessions (protected)
- POST /api/academics/sessions - Create session (protected)
- PUT /api/academics/sessions/:id - Update session (protected)
- DELETE /api/academics/sessions/:id - Delete session (protected)

### Courses
- GET /api/courses - Get all courses (protected)
- GET /api/courses/:id - Get single course (protected)
- POST /api/courses - Create course (protected)
- PUT /api/courses/:id - Update course (protected)
- DELETE /api/courses/:id - Delete course (protected)

### Attendance
- GET /api/attendance - Get all attendance records (protected)
- POST /api/attendance/mark - Mark attendance (protected)
- GET /api/attendance/student/:studentId - Get student attendance (protected)
- GET /api/attendance/course/:courseId - Get course attendance (protected)
- PUT /api/attendance/:id - Update attendance (protected)
- DELETE /api/attendance/:id - Delete attendance (protected)

### Examinations
- GET /api/examinations - Get all examinations (protected)
- GET /api/examinations/:id - Get single examination (protected)
- POST /api/examinations - Create examination (protected)
- PUT /api/examinations/:id - Update examination (protected)
- DELETE /api/examinations/:id - Delete examination (protected)

### Results
- GET /api/results - Get all results (protected)
- GET /api/results/student/:studentId - Get student results (protected)
- POST /api/results - Create result (protected)
- PUT /api/results/:id - Update result (protected)
- DELETE /api/results/:id - Delete result (protected)

### Reports
- GET /api/reports/students - Get student performance reports (protected)
- GET /api/reports/attendance - Get attendance reports (protected)
- GET /api/reports/examinations - Get examination reports (protected)

## Authentication

All protected routes require a valid JWT token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

## Project Structure

```
Backend/
├── config/
│   └── db.js              # MongoDB connection
├── controllers/           # Route controllers
│   ├── authController.js
│   ├── studentController.js
│   ├── facultyController.js
│   ├── academicsController.js
│   ├── courseController.js
│   ├── attendanceController.js
│   ├── examinationController.js
│   ├── resultController.js
│   └── reportsController.js
├── middleware/
│   ├── auth.js            # JWT authentication middleware
│   └── errorHandler.js    # Error handling middleware
├── models/                # Mongoose models
│   ├── User.js
│   ├── Student.js
│   ├── Faculty.js
│   ├── Department.js
│   ├── Program.js
│   ├── Semester.js
│   ├── AcademicSession.js
│   ├── Course.js
│   ├── Attendance.js
│   ├── Examination.js
│   └── Result.js
├── routes/                # API routes
│   ├── auth.js
│   ├── students.js
│   ├── faculty.js
│   ├── academics.js
│   ├── courses.js
│   ├── attendance.js
│   ├── examinations.js
│   ├── results.js
│   └── reports.js
├── services/              # Business logic (to be added)
├── utils/                 # Utility functions (to be added)
├── validators/            # Request validators (to be added)
├── .env                   # Environment variables
├── .gitignore
├── package.json
├── server.js              # Server entry point
└── README.md
```

## Testing

You can test the API using:
- Postman
- Insomnia
- Thunder Client (VS Code extension)
- cURL

Example login request:
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"password123"}'
```

## Security Notes

- Change JWT_SECRET in production
- Use strong passwords
- Enable MongoDB Atlas IP whitelist
- Use environment variables for sensitive data
- Implement rate limiting in production
- Add request validation (express-validator already installed)

## License

ISC
