import axios from "axios";

const API_URL = "http://localhost:5000/api/settings";

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

// Get current user's profile + preferences
export const getProfile = async () => {
  const response = await axios.get(`${API_URL}/profile`, getConfig());
  return response.data;
};

// Update profile fields (name, email, phone, department, avatar)
export const updateProfile = async (data) => {
  const response = await axios.put(`${API_URL}/profile`, data, getConfig());
  return response.data;
};

// Update user preferences
export const updatePreferences = async (data) => {
  const response = await axios.put(`${API_URL}/preferences`, data, getConfig());
  return response.data;
};

// Change password
export const changePassword = async (data) => {
  const response = await axios.put(`${API_URL}/password`, data, getConfig());
  return response.data;
};

// Get system settings
export const getSystemSettings = async () => {
  const response = await axios.get(`${API_URL}/system`, getConfig());
  return response.data;
};

// Update system settings (admin only)
export const updateSystemSettings = async (data) => {
  const response = await axios.put(`${API_URL}/system`, data, getConfig());
  return response.data;
};
