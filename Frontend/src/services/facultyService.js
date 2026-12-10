import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/faculty");

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

// Get all faculty (optional query filters: search, department, designation)
export const getFaculty = async (params = {}) => {
  const response = await axios.get(API_URL, {
    ...getConfig(),
    params,
  });
  return response.data;
};

// Get own linked faculty profile
export const getMyFaculty = async () => {
  const response = await axios.get(`${API_URL}/me`, getConfig());
  return response.data;
};

// Get single faculty member
export const getFacultyById = async (id) => {
  const response = await axios.get(`${API_URL}/${id}`, getConfig());
  return response.data;
};

// Create faculty member
export const createFaculty = async (facultyData) => {
  const response = await axios.post(API_URL, facultyData, getConfig());
  return response.data;
};

// Update faculty member
export const updateFaculty = async (id, facultyData) => {
  const response = await axios.put(
    `${API_URL}/${id}`,
    facultyData,
    getConfig()
  );
  return response.data;
};

// Delete faculty member
export const deleteFaculty = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`, getConfig());
  return response.data;
};
