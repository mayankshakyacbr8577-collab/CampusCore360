import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { sendChatMessage } from "../../services/aiService";
import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";
import SuggestedPrompts from "./SuggestedPrompts";
import { PROMPTS } from "./promptPresets";
import CampusMascot from "../mascot/CampusMascot";
import "../mascot/mascot.css";
import { SparklesIcon, ClearIcon, BookIcon } from "./icons";
import { ArrowRight } from "lucide-react";
import { reactionFor } from "../mascot/reactionEngine";
import CamiIcon from "../mascot/CamiIcon";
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
        <CamiIcon size={18} />
      </div>
      <div className="ai-bubble ai-typing" aria-label="Assistant is typing">
        <span></span>
        <span></span>
        <span></span>
      </div>
    </div>
  );
}

// In-memory conversation cache — preserves the active chat when navigating
// between ERP pages (component remounts). Never persisted to localStorage:
// ERP conversations can contain sensitive student/faculty data.
const sessionCache = new Map();

function CampusAIChat({ compact = false, welcome, suggestions, mode = "assistant", onMascotState, hero = false, showHeroMascot = true, headerTitle = "Campus AI", headerSubtitle = "Academic Assistant", headerIcon = "cami" }) {
  const { user } = useAuth();
  const role = user?.role || "admin";

  const greeting = welcome || DEFAULT_WELCOME[role] || DEFAULT_WELCOME.admin;
  const chips = suggestions || null;
  const promptList = chips || PROMPTS[role] || PROMPTS.admin;
  const firstName = (user?.name || "").split(" ")[0] || "there";
  // Isolation boundary: user DB id + role + mode + surface + layout variant.
  // Conversations can never leak across users, roles, or chat surfaces.
  const uid =
    user?._id?.toString?.() || user?.id || user?.email || "anonymous";
  const cacheKey = `${uid}|${user?.role || "anon"}|${mode}|${compact ? "widget" : "page"}|${hero ? "hero" : "plain"}`;

  // `bucket` tracks which cache key the CURRENT messages belong to, so a
  // user/role switch can never write one user's chat into another's bucket.
  const [bucket, setBucket] = useState(cacheKey);
  const [messages, setMessages] = useState(
    () => sessionCache.get(cacheKey) || [{ role: "assistant", content: greeting }]
  );
  const [confirmClear, setConfirmClear] = useState(false);
  const [typing, setTyping] = useState(false);
  const [mascotState, setMascotState] = useState("greeting");
  const [pill, setPill] = useState("");
  const mascotTimers = useRef([]);
  const scrollRef = useRef(null);
  const idleTimer = useRef(null);

  // Report mascot state to a parent (dedicated /ai-assistant page only).
  // Harmless no-op for the widget and Knowledge Hub.
  useEffect(() => {
    onMascotState?.(mascotState, pill);
  }, [mascotState, pill, onMascotState]);

  useEffect(
    () => () => {
      mascotTimers.current.forEach(clearTimeout);
      clearTimeout(idleTimer.current);
    },
    []
  );

  // Timed mascot transitions: e.g. speaking → done → idle, or error → idle.
  const mascotSequence = useCallback((...steps) => {
    mascotTimers.current.forEach(clearTimeout);
    mascotTimers.current = [];
    let delay = 0;
    for (const [state, ms] of steps) {
      mascotTimers.current.push(
        setTimeout(() => setMascotState(state), delay)
      );
      delay += ms;
    }
  }, []);

  // Any interaction wakes Cami and rearms the 60s idle→sleepy timer.
  const pokeIdle = useCallback(() => {
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      setMascotState((prev) =>
        ["idle", "listening", "greeting", "curious"].includes(prev) ? "sleepy" : prev
      );
      setPill("");
    }, 60000);
  }, []);

  // Greeting on mount, then settle into idle. Idempotent: mascotSequence
  // clears prior timers, so StrictMode's double-effect just reschedules.
  useEffect(() => {
    mascotSequence(["greeting", 2800], ["idle", 0]);
    pokeIdle();
  }, [mascotSequence, pokeIdle]);

  // Brief, non-destructive reaction while the mascot is calm — used for
  // hover/focus micro-interactions. The return-to-idle step is conditional:
  // it only fires if the mascot is STILL showing the peek state, so a pending
  // timer can never stomp listening/thinking/speaking or any real state.
  const mascotPeek = useCallback(
    (state, ms = 1600) => {
      if (
        mascotState !== "idle" &&
        mascotState !== "listening" &&
        mascotState !== "greeting"
      ) {
        return;
      }
      mascotTimers.current.forEach(clearTimeout);
      mascotTimers.current = [
        setTimeout(() => {
          setMascotState((prev) =>
            prev === "idle" || prev === "listening" || prev === "greeting"
              ? state
              : prev
          );
        }, 0),
        setTimeout(() => {
          setMascotState((prev) => (prev === state ? "idle" : prev));
        }, ms),
      ];
    },
    [mascotState]
  );

  const handleFocusChange = (focused) => {
    pokeIdle();
    if (!typing) {
      // Focus is a real user state — cancel any pending timed steps so a
      // stale "done → idle" tail can't stomp listening/idle.
      mascotTimers.current.forEach(clearTimeout);
      mascotTimers.current = [];
      setMascotState(focused ? "listening" : "idle");
    }
  };

  // User/role/surface change → swap to that identity's own conversation.
  // Render-phase adjustment (React-recommended pattern for derived state):
  // setState during render re-renders before commit, no effect cascade.
  if (bucket !== cacheKey) {
    setBucket(cacheKey);
    setMessages(
      sessionCache.get(cacheKey) || [{ role: "assistant", content: greeting }]
    );
    setConfirmClear(false);
  }

  // Persist the live conversation under ITS OWN bucket key — never under a
  // different identity's key (in-memory only; cleared on refresh/logout).
  useEffect(() => {
    sessionCache.set(bucket, messages);
  }, [messages, bucket]);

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
    pokeIdle();
    // Reaction engine decides the send-time expression (wave for greetings,
    // heartEyes for thanks, curious otherwise), then processing states.
    const sendReact = reactionFor({ userText: text, mode });
    setPill(sendReact.pill);
    mascotSequence(
      [sendReact.state, 1100],
      ["listening", 650],
      ["thinking", 0]
    );
    mascotTimers.current.push(
      setTimeout(() => {
        setMascotState((prev) => (prev === "thinking" ? "deepThinking" : prev));
      }, 4200)
    );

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
          mode,
        },
      ]);
      // Reaction engine maps the reply (good news / concerns / knowledge
      // misses / generic ack) to an expression + speech pill.
      const replyReact = reactionFor({
        userText: text,
        replyText: reply || "",
        mode,
        sources,
        error: false,
      });
      setPill(replyReact.pill);
      mascotSequence(
        ["speaking", 1600],
        [replyReact.state === "idle" ? "done" : replyReact.state, 1800],
        ["idle", 0]
      );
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
      const errReact = reactionFor({ error: true });
      setPill(errReact.pill);
      mascotSequence(["error", 3000], ["idle", 0]);
    } finally {
      setTyping(false);
    }
  };

  // Two-step clear: first click arms the confirmation, second clears.
  const clearTimer = useRef(null);
  useEffect(() => () => clearTimeout(clearTimer.current), []);

  const clearChat = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      clearTimer.current = setTimeout(() => setConfirmClear(false), 2600);
      return;
    }
    clearTimeout(clearTimer.current);
    setConfirmClear(false);
    sessionCache.delete(bucket);
    setMessages([{ role: "assistant", content: greeting }]);
    setPill("Love that!");
    mascotSequence(["happy", 2200], ["idle", 0]);
  };

  return (
    <div className={`ai-chat ${compact ? "ai-chat-compact" : ""}`}>
      <div className="ai-chat-header">
        <div className="ai-chat-title">
          {headerIcon === "book" ? (
            <span className="ai-chat-logo">
              <BookIcon size={17} />
            </span>
          ) : (
            <span className="ai-chat-mascot" aria-hidden="true">
              <CampusMascot state={mascotState} size={50} variant="mark" showCaption={false} />
            </span>
          )}
          <div>
            <strong>{headerTitle}</strong>
            <small>{headerSubtitle}</small>
          </div>
          {headerIcon !== "book" && pill && (
            <span key={pill} className="ai-mascot-pill" aria-hidden="true">
              {pill}
            </span>
          )}
        </div>
        <div className="ai-chat-actions">
          <button
            className={`ai-icon-btn ${confirmClear ? "ai-icon-btn-confirm" : ""}`}
            onClick={clearChat}
            title={confirmClear ? "Click again to confirm clearing the conversation" : "Clear conversation"}
            aria-label={confirmClear ? "Confirm clearing conversation" : "Clear conversation"}
          >
            {confirmClear ? "?" : <ClearIcon />}
          </button>
        </div>
      </div>

      <div className="ai-messages" ref={scrollRef} aria-live="polite">
        {hero && messages.length <= 1 ? (
          <div className="ai-welcome-hero">
            {showHeroMascot && (
              <div
                className="ai-welcome-mascot"
                onMouseEnter={() => mascotPeek("curious")}
                onClick={() => mascotPeek("surprised", 1200)}
                title="Cami"
              >
                <CampusMascot state={mascotState} size={92} />
              </div>
            )}
            <h2 className="ai-welcome-title">Hi {firstName}, I'm Cami</h2>
            <p className="ai-welcome-sub">{greeting}</p>
            <div className="ai-welcome-label">
              <SparklesIcon size={12} /> Try asking
            </div>
            <div className="ai-prompt-grid">
              {promptList.map((p) => (
                <button
                  key={p}
                  className="ai-prompt-card"
                  onClick={() => send(p)}
                  onMouseEnter={() => mascotPeek("encouraging")}
                  onFocus={() => mascotPeek("encouraging")}
                  disabled={typing}
                >
                  <span className="ai-prompt-card-text">{p}</span>
                  <span className="ai-prompt-card-arrow"><ArrowRight size={14} strokeWidth={1.75} /></span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {(() => {
              const visible = messages.filter((_, i) => !(hero && i === 0));
              return visible.map((m, i) => {
                const prev = visible[i - 1];
                const showAvatar =
                  m.role !== "user" && (!prev || prev.role === "user" || prev.error);
                return <ChatMessage key={i} message={m} showAvatar={showAvatar} />;
              });
            })()}
            {typing && <TypingIndicator />}
          </>
        )}
      </div>

      {messages.length <= 1 && !hero && (
        <SuggestedPrompts
          role={role}
          onSelect={send}
          disabled={typing}
          customSuggestions={chips}
          onHover={() => mascotPeek("encouraging")}
        />
      )}

      <ChatInput onSend={send} disabled={typing} onFocusChange={handleFocusChange} />
    </div>
  );
}

export default CampusAIChat;
