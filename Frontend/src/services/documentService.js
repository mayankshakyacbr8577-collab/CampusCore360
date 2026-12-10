import axios from "axios";
import { apiUrl } from "../config/api";

// Knowledge Hub document API — all calls go through the authenticated
// Node backend (/api/documents). Visibility/RBAC is enforced server-side;
// the client only reflects what the API returns.
const API_URL = apiUrl("/api/documents");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  },
});

// List documents visible to the current user
export const getDocuments = async () => {
  const response = await axios.get(API_URL, getConfig());
  return response.data;
};

// Single document metadata
export const getDocument = async (id) => {
  const response = await axios.get(`${API_URL}/${id}`, getConfig());
  return response.data;
};

// Upload a PDF (multipart). onProgress receives 0-100.
export const uploadDocument = async (formData, onProgress) => {
  const response = await axios.post(API_URL, formData, {
    ...getConfig(),
    // No Content-Type header — axios/browser sets multipart/form-data
    // with the boundary automatically for FormData.
    onUploadProgress: (e) => {
      if (onProgress && e.total) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    },
  });
  return response.data;
};

// Fetch the PDF as an authenticated blob (for preview/download).
// Returns { blob, filename }.
export const downloadDocumentFile = async (id) => {
  const response = await axios.get(`${API_URL}/${id}/file`, {
    ...getConfig(),
    responseType: "blob",
  });
  const disposition = response.headers["content-disposition"] || "";
  const match = disposition.match(/filename="?([^";]+)"?/);
  return {
    blob: response.data,
    filename: match ? match[1] : "document.pdf",
  };
};

// Delete a document (owner or admin — backend enforced)
export const deleteDocument = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`, getConfig());
  return response.data;
};

// Re-run extraction + indexing (owner or admin — backend enforced)
export const reprocessDocument = async (id) => {
  const response = await axios.post(`${API_URL}/${id}/reprocess`, {}, getConfig());
  return response.data;
};
