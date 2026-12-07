import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Auth guard + optional role restriction.
// Usage: <Route element={<RoleRoute roles={["admin", "faculty"]} />}> ...
function RoleRoute({ roles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-loading">
        <span className="ui-skeleton ui-skeleton--card" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export default RoleRoute;
