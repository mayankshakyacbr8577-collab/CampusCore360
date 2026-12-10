// Central backend API configuration.
//
// VITE_API_URL is injected at build time (Vite env). For local development
// leave it unset — requests fall back to http://localhost:5000.
// For deployed environments set it to the deployed backend origin, e.g.
//   VITE_API_URL=https://campuscore360-backend.onrender.com
// (scheme + host only, no trailing slash, no /api suffix).
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

// Build a full backend URL (e.g. apiUrl("/api/auth/login") or
// apiUrl(user.avatar) for uploaded files served under /uploads).
export const apiUrl = (path = "") => `${API_BASE_URL}${path}`;

export default API_BASE_URL;
