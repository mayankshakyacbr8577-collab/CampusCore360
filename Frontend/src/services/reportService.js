import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/reports");

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

// Student performance report (optional: course)
export const getStudentReports = async (params = {}) => {
  const response = await axios.get(`${API_URL}/students`, {
    ...getConfig(),
    params,
  });
  return response.data;
};

// Attendance report (optional: course, startDate, endDate)
export const getAttendanceReports = async (params = {}) => {
  const response = await axios.get(`${API_URL}/attendance`, {
    ...getConfig(),
    params,
  });
  return response.data;
};

// Examination report (optional: course)
export const getExaminationReports = async (params = {}) => {
  const response = await axios.get(`${API_URL}/examinations`, {
    ...getConfig(),
    params,
  });
  return response.data;
};
