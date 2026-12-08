import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./App.css";
import Login from "./pages/Login";
import RoleRoute from "./components/RoleRoute";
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
import StudentDashboard from "./pages/student/StudentDashboard";
import MyAttendance from "./pages/student/MyAttendance";
import MyResults from "./pages/student/MyResults";
import AIAssistant from "./pages/ai/AIAssistant";
import KnowledgeHub from "./pages/knowledge/KnowledgeHub";
import ForcePasswordChange from "./pages/ForcePasswordChange";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Users from "./pages/users/Users";
import AuditLog from "./pages/admin/AuditLog";

// Redirect logged-in users away from /login
function LoginRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (user) {
    return <Navigate to={user.mustChangePassword ? "/change-password" : "/dashboard"} replace />;
  }

  return <Login />;
}

// Students get a personal dashboard; staff get the institutional one
function DashboardRoute() {
  const { user } = useAuth();
  return user?.role === "student" ? <StudentDashboard /> : <Dashboard />;
}

// ================= APP =================

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginRoute />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Protected Routes with ERPLayout */}
          <Route element={<RoleRoute />}>
            {/* Forced password change — outside ERPLayout, all roles */}
            <Route path="/change-password" element={<ForcePasswordChange />} />

            <Route element={<ERPLayout />}>
              <Route path="/dashboard" element={<DashboardRoute />} />

              {/* Staff-only modules */}
              <Route element={<RoleRoute roles={["admin", "faculty"]} />}>
                <Route path="/students" element={<Students />} />
                <Route path="/faculty" element={<Faculty />} />
                <Route path="/academics" element={<Academics />} />
                <Route path="/attendance" element={<Attendance />} />
                <Route path="/examinations" element={<Examinations />} />
                <Route path="/reports" element={<Reports />} />
              </Route>

              {/* Course catalog – all roles (read-only enforced per page) */}
              <Route path="/courses" element={<Courses />} />

              {/* Campus AI – all roles (backend enforces data permissions) */}
              <Route path="/ai-assistant" element={<AIAssistant />} />

              {/* AI Knowledge Hub – all roles (visibility enforced by backend) */}
              <Route path="/knowledge-hub" element={<KnowledgeHub />} />

              {/* Student self-service */}
              <Route element={<RoleRoute roles={["student"]} />}>
                <Route path="/my-attendance" element={<MyAttendance />} />
                <Route path="/my-results" element={<MyResults />} />
              </Route>

              {/* Settings – all roles */}
              <Route path="/settings" element={<Settings />} />

              {/* Admin account management */}
              <Route element={<RoleRoute roles={["admin"]} />}>
                <Route path="/users" element={<Users />} />
                <Route path="/audit-log" element={<AuditLog />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
