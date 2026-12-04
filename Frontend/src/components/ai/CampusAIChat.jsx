import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { sendChatMessage } from "../../services/aiService";
import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";
import SuggestedPrompts from "./SuggestedPrompts";
import { SparklesIcon, BotIcon, ClearIcon } from "./icons";
import "./ai.css";

const DEFAULT_WELCOME = {
  student:
    "Hi! I'm Campus AI, your academic assistant. Ask me about your attendance, results, upcoming exams or courses.",
  faculty:
    "Hi! I'm Campus AI. I can help with attendance summaries, exam schedules and student performance for your courses.",
  admin:
    "Hi! I'm Campus AI, your campus intelligence assistant. Ask about attendance trends, student activity or academic reports.",
};

function TypingIndicator() {
  return (
    <div className="ai-msg ai-msg-assistant">
      <div className="ai-msg-avatar" aria-hidden="true">
        <BotIcon size={15} />
      </div>
      <div className="ai-bubble ai-typing" aria-label="Assistant is typing">
        <span></span>
        <span></span>
        <span></span>
      </div>
    </div>
  );
}

function CampusAIChat({ compact = false, welcome, suggestions, mode = "assistant" }) {
  const { user } = useAuth();
  const role = user?.role || "admin";

  const greeting = welcome || DEFAULT_WELCOME[role] || DEFAULT_WELCOME.admin;
  const chips = suggestions || null;

  const [messages, setMessages] = useState([
    { role: "assistant", content: greeting },
  ]);
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef(null);

  // Keep chat scrolled to the latest message
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, typing]);

  const send = async (text) => {
    const userMsg = { role: "user", content: text };
    const history = messages
      .filter((m) => !m.error)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setTyping(true);

    try {
      const res = await sendChatMessage(text, history, mode);
      const reply = res?.reply || res?.message || res?.data?.reply;
      // Preserve document citations + context tags returned by the backend
      const sources = Array.isArray(res?.sources) ? res.sources : [];
      const contextUsed = Array.isArray(res?.context_used) ? res.context_used : [];
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: reply || "I received your question but could not generate a response.",
          sources,
          contextUsed,
        },
      ]);
    } catch (err) {
      const status = err.response?.status;
      const serverMsg = err.response?.data?.message;
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          error: true,
          content:
            serverMsg ||
            (status === 503 || status === 502
              ? "Campus AI is not connected yet. The AI service backend is still being set up — your question was received safely."
              : "Couldn't reach Campus AI right now. Please check your connection and try again."),
        },
      ]);
    } finally {
      setTyping(false);
    }
  };

  const clearChat = () => {
    setMessages([{ role: "assistant", content: greeting }]);
  };

  return (
    <div className={`ai-chat ${compact ? "ai-chat-compact" : ""}`}>
      <div className="ai-chat-header">
        <div className="ai-chat-title">
          <span className="ai-chat-logo">
            <SparklesIcon size={16} />
          </span>
          <div>
            <strong>Campus AI</strong>
            <small>Academic Assistant</small>
          </div>
        </div>
        <div className="ai-chat-actions">
          <button
            className="ai-icon-btn"
            onClick={clearChat}
            title="Clear conversation"
            aria-label="Clear conversation"
          >
            <ClearIcon />
          </button>
        </div>
      </div>

      <div className="ai-messages" ref={scrollRef}>
        {messages.map((m, i) => (
          <ChatMessage key={i} message={m} />
        ))}
        {typing && <TypingIndicator />}
      </div>

      {messages.length <= 1 && (
        <SuggestedPrompts
          role={role}
          onSelect={send}
          disabled={typing}
          customSuggestions={chips}
        />
      )}

      <ChatInput onSend={send} disabled={typing} />
    </div>
  );
}

export default CampusAIChat;
