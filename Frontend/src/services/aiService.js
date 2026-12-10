import axios from "axios";
import { apiUrl } from "../config/api";

// Campus AI goes through the Node backend (/api/ai), which proxies to the
// separate Python AI service. The JWT is forwarded so RBAC is enforced
// before any AI call happens.
const API_URL = apiUrl("/api/ai");

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  },
});

// Send a chat message to the Campus AI assistant.
// mode: "assistant" (general + ERP context, no document RAG) or
//       "knowledge" (document-grounded Q&A with RAG citations).
// Backend currently returns 503 until the AI service is configured.
export const sendChatMessage = async (message, history = [], mode = "assistant") => {
  const response = await axios.post(
    `${API_URL}/chat`,
    { message, history, mode },
    getConfig()
  );
  return response.data;
};

// AI service health (returns status without calling the provider)
export const getAIHealth = async () => {
  const response = await axios.get(`${API_URL}/health`, getConfig());
  return response.data;
};
