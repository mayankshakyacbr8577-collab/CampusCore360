import axios from "axios";

const API_URL = "http://localhost:5000/api/activities";

const getToken = () => localStorage.getItem("token");

// Admin-only audit log (FR-10). Backend enforces authorization.
export const getActivities = async ({ page = 1, limit = 20 } = {}) => {
  const response = await axios.get(API_URL, {
    headers: { Authorization: `Bearer ${getToken()}` },
    params: { page, limit },
  });
  return response.data;
};
