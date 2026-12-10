import axios from "axios";
import { apiUrl } from "../config/api";

const BASE_URL = apiUrl("/api/academics");

const getToken = () => localStorage.getItem("token");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${getToken()}`,
  },
});

const request = async (method, path, data) => {
  const response = await axios({
    method,
    url: `${BASE_URL}${path}`,
    data,
    ...getConfig(),
  });
  return response.data;
};

// ================= DEPARTMENTS =================
export const getDepartments = () => request("get", "/departments");
export const createDepartment = (data) => request("post", "/departments", data);
export const updateDepartment = (id, data) => request("put", `/departments/${id}`, data);
export const deleteDepartment = (id) => request("delete", `/departments/${id}`);

// ================= PROGRAMS =================
export const getPrograms = () => request("get", "/programs");
export const createProgram = (data) => request("post", "/programs", data);
export const updateProgram = (id, data) => request("put", `/programs/${id}`, data);
export const deleteProgram = (id) => request("delete", `/programs/${id}`);

// ================= SEMESTERS =================
export const getSemesters = () => request("get", "/semesters");
export const createSemester = (data) => request("post", "/semesters", data);
export const updateSemester = (id, data) => request("put", `/semesters/${id}`, data);
export const deleteSemester = (id) => request("delete", `/semesters/${id}`);

// ================= SESSIONS =================
export const getSessions = () => request("get", "/sessions");
export const createSession = (data) => request("post", "/sessions", data);
export const updateSession = (id, data) => request("put", `/sessions/${id}`, data);
export const deleteSession = (id) => request("delete", `/sessions/${id}`);
