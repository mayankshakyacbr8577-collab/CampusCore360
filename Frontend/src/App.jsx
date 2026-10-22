import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./App.css";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ModulePage from "./pages/ModulePage";
import Students from "./pages/students/students";
import Faculty from "./pages/faculty/faculty";
import Academics from "./pages/academics/academics";
import Courses from "./pages/courses/courses";
import Attendance from "./pages/attendance/attendance";
// ================= APP =================

function App() {
  return (
    <BrowserRouter>

      <Routes>

        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/login"
          element={<Login />}
        />
        <Route
          path="/dashboard"
          element={<Dashboard />}
        />
     <Route
  path="/students"
  element={<Students />}
/>

<Route
  path="/faculty"
  element={<Faculty />}
/>

<Route
  path="/academics"
  element={<Academics />}
/>

<Route
  path="/courses"
  element={<Courses />}
/>

<Route
  path="/attendance"
  element={<Attendance />}
/>

<Route
  path="/examinations"
  element={
    <ModulePage
      title="Examinations"
      description="Manage examinations, schedules and results."
    />
  }
/>

<Route
  path="/reports"
  element={
    <ModulePage
      title="Reports"
      description="View and generate campus management reports."
    />
  }
/>

<Route
  path="/settings"
  element={
    <ModulePage
      title="Settings"
      description="Manage CampusCore360 system settings."
    />
  }
/>
  </Routes>
    </BrowserRouter>
    
  );
}

export default App;