import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/users");

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: { Authorization: `Bearer ${getToken()}` },
});

// List all user accounts (admin only) — never includes passwords
export const getUsers = async () => {
  const response = await axios.get(API_URL, getConfig());
  return response.data;
};

// Activate/deactivate a login account — academic status unaffected
export const setUserActive = async (id, isActive) => {
  const response = await axios.patch(
    `${API_URL}/${id}/active`,
    { isActive },
    getConfig()
  );
  return response.data;
};

// Admin password reset — returns { temporaryPassword } exactly once
export const resetUserPassword = async (id) => {
  const response = await axios.post(
    `${API_URL}/${id}/reset-password`,
    {},
    getConfig()
  );
  return response.data;
};
