import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/auth");

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

// Login – returns { token, user }
export const login = async (email, password) => {
  const response = await axios.post(`${API_URL}/login`, {
    email,
    password,
  });
  return response.data;
};

// Register – returns { user }
export const register = async (userData) => {
  const config = getToken() ? getConfig() : {};
  const response = await axios.post(`${API_URL}/register`, userData, config);
  return response.data;
};

// Get current user profile
export const getMe = async () => {
  const response = await axios.get(`${API_URL}/me`, getConfig());
  return response.data;
};

// Forced/first-login password change – returns { token, user }
export const changePassword = async (currentPassword, newPassword) => {
  const response = await axios.put(
    `${API_URL}/change-password`,
    { currentPassword, newPassword },
    getConfig()
  );
  return response.data;
};

// Forgot password – public endpoint, always returns a generic success message
export const forgotPassword = async (email) => {
  const response = await axios.post(`${API_URL}/forgot-password`, { email });
  return response.data;
};

// Reset password – public endpoint, consumes a single-use token
export const resetPassword = async (token, newPassword) => {
  const response = await axios.post(`${API_URL}/reset-password`, {
    token,
    newPassword,
  });
  return response.data;
};

// Logout – clears stored session
export const logout = async () => {
  try {
    await axios.post(`${API_URL}/logout`, {}, getConfig());
  } catch {
    // Token may be expired – logout locally regardless
  }
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};
