import axios from "axios";

const API_URL = "http://localhost:5000/api/dashboard";

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

// Dashboard stats, attendance summary, upcoming exams, recent activity
export const getDashboardStats = async () => {
  const response = await axios.get(`${API_URL}/stats`, getConfig());
  return response.data;
};

// Personal dashboard for student accounts (own data only)
export const getStudentDashboard = async () => {
  const response = await axios.get(`${API_URL}/student`, getConfig());
  return response.data;
};
