import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/examinations");

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

// Get all examinations (optional filters: course, status, examType)
export const getExaminations = async (params = {}) => {
  const response = await axios.get(API_URL, {
    ...getConfig(),
    params,
  });
  return response.data;
};

// Get single examination
export const getExaminationById = async (id) => {
  const response = await axios.get(`${API_URL}/${id}`, getConfig());
  return response.data;
};

// Create examination
export const createExamination = async (data) => {
  const response = await axios.post(API_URL, data, getConfig());
  return response.data;
};

// Update examination
export const updateExamination = async (id, data) => {
  const response = await axios.put(`${API_URL}/${id}`, data, getConfig());
  return response.data;
};

// Delete examination
export const deleteExamination = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`, getConfig());
  return response.data;
};
