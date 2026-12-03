import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./App.css";
import Login from "./pages/Login";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ERPLayout from "./components/layout/ERPLayout";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/students/students";
import Faculty from "./pages/faculty/faculty";
import Academics from "./pages/academics/academics";
import Courses from "./pages/courses/courses";
import Attendance from "./pages/attendance/attendance";
import Examinations from "./pages/examinations/examinations";
import Reports from "./pages/reports/reports";
import Settings from "./pages/settings/settings";

// Redirect logged-in users away from /login
function LoginRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Login />;
}

// ================= APP =================

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginRoute />} />

          {/* Protected Routes with ERPLayout */}
          <Route element={<ProtectedRoute />}>
            <Route element={<ERPLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/students" element={<Students />} />
              <Route path="/faculty" element={<Faculty />} />
              <Route path="/academics" element={<Academics />} />
              <Route path="/courses" element={<Courses />} />
              <Route path="/attendance" element={<Attendance />} />
              <Route path="/examinations" element={<Examinations />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
