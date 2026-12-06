import axios from "axios";

const API_URL = "http://localhost:5000/api/notifications";

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: { Authorization: `Bearer ${getToken()}` },
});

export const getNotifications = async () => {
  const response = await axios.get(API_URL, getConfig());
  return response.data;
};

export const getUnreadCount = async () => {
  const response = await axios.get(`${API_URL}/unread-count`, getConfig());
  return response.data;
};

export const markNotificationRead = async (id) => {
  const response = await axios.patch(`${API_URL}/${id}/read`, {}, getConfig());
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await axios.patch(`${API_URL}/read-all`, {}, getConfig());
  return response.data;
};
