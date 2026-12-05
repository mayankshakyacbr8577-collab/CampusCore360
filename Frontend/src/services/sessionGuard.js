import axios from "axios";

// Global session guard: any API call that returns 401 while a token is
// stored means the session is dead (expired, revoked via tokenVersion,
// or deactivated account) — UNLESS the 401 came from a credential
// endpoint, where 401 means "wrong password", not a dead session.
// Clear local session and return to /login instead of letting pages
// render cryptic "Failed to load" errors.
const CREDENTIAL_PATHS = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/change-password",
  "/api/settings/password",
];

let installed = false;

export const installSessionGuard = () => {
  if (installed) return;
  installed = true;

  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error?.response?.status;
      const url = error?.config?.url || "";
      const hadToken = !!localStorage.getItem("token");
      const isCredentialEndpoint = CREDENTIAL_PATHS.some((p) => url.includes(p));

      if (status === 401 && hadToken && !isCredentialEndpoint) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
      return Promise.reject(error);
    }
  );
};
