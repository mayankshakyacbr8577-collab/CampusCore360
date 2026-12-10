import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/results");

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

// Get all results (optional filters: student, course, examination)
export const getResults = async (params = {}) => {
  const response = await axios.get(API_URL, {
    ...getConfig(),
    params,
  });
  return response.data;
};

// Get own results (student self-service, includes summary)
export const getMyResults = async () => {
  const response = await axios.get(`${API_URL}/me`, getConfig());
  return response.data;
};

// Get results for a specific student (includes summary)
export const getStudentResults = async (studentId) => {
  const response = await axios.get(`${API_URL}/student/${studentId}`, getConfig());
  return response.data;
};

// Create result: { student, course, examination, marksObtained }
// Backend auto-calculates totalMarks, percentage, grade, status
export const createResult = async (data) => {
  const response = await axios.post(API_URL, data, getConfig());
  return response.data;
};

// Update result (marksObtained triggers grade/status recalculation)
export const updateResult = async (id, data) => {
  const response = await axios.put(`${API_URL}/${id}`, data, getConfig());
  return response.data;
};

// Delete result
export const deleteResult = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`, getConfig());
  return response.data;
};
