import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/attendance");

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

// Get all attendance records (optional filters: course, date, student)
export const getAttendance = async (params = {}) => {
  const response = await axios.get(API_URL, {
    ...getConfig(),
    params,
  });
  return response.data;
};

// Get own attendance (student self-service)
export const getMyAttendance = async () => {
  const response = await axios.get(`${API_URL}/me`, getConfig());
  return response.data;
};

// Get attendance summary for a student
export const getStudentAttendance = async (studentId) => {
  const response = await axios.get(`${API_URL}/student/${studentId}`, getConfig());
  return response.data;
};

// Get attendance records for a course
export const getCourseAttendance = async (courseId, params = {}) => {
  const response = await axios.get(`${API_URL}/course/${courseId}`, {
    ...getConfig(),
    params,
  });
  return response.data;
};

// Mark attendance (bulk): { course, date, attendanceData: [{ studentId, status }] }
export const markAttendance = async (payload) => {
  const response = await axios.post(`${API_URL}/mark`, payload, getConfig());
  return response.data;
};

// Update a single attendance record
export const updateAttendance = async (id, data) => {
  const response = await axios.put(`${API_URL}/${id}`, data, getConfig());
  return response.data;
};

// Delete an attendance record
export const deleteAttendance = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`, getConfig());
  return response.data;
};
