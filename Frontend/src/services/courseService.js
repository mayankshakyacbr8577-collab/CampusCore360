import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/courses");

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

// Get all courses (optional query filters: search, department, semester)
export const getCourses = async (params = {}) => {
  const response = await axios.get(API_URL, {
    ...getConfig(),
    params,
  });
  return response.data;
};

// Get single course
export const getCourseById = async (id) => {
  const response = await axios.get(`${API_URL}/${id}`, getConfig());
  return response.data;
};

// Create course
export const createCourse = async (courseData) => {
  const response = await axios.post(API_URL, courseData, getConfig());
  return response.data;
};

// Update course
export const updateCourse = async (id, courseData) => {
  const response = await axios.put(`${API_URL}/${id}`, courseData, getConfig());
  return response.data;
};

// Delete course
export const deleteCourse = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`, getConfig());
  return response.data;
};
