import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/students");

const getToken = () => {
  return localStorage.getItem("token");
};

const getConfig = () => {
  return {
    headers: {
      Authorization: `Bearer ${getToken()}`,
    },
  };
};

// Get all students
export const getStudents = async () => {
  const response = await axios.get(API_URL, getConfig());
  return response.data;
};

// Get own linked student profile
export const getMyStudent = async () => {
  const response = await axios.get(`${API_URL}/me`, getConfig());
  return response.data;
};

// Get single student
export const getStudentById = async (id) => {
  const response = await axios.get(`${API_URL}/${id}`, getConfig());
  return response.data;
};

// Create student
export const createStudent = async (studentData) => {
  const response = await axios.post(
    API_URL,
    studentData,
    getConfig()
  );
  return response.data;
};

// Update student
export const updateStudent = async (id, studentData) => {
  const response = await axios.put(
    `${API_URL}/${id}`,
    studentData,
    getConfig()
  );
  return response.data;
};

// Delete student
export const deleteStudent = async (id) => {
  const response = await axios.delete(
    `${API_URL}/${id}`,
    getConfig()
  );
  return response.data;
};