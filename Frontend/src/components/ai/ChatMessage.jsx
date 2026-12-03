import { BotIcon } from "./icons";

function ChatMessage({ message }) {
  const isUser = message.role === "user";
  const isError = message.error;

  return (
    <div className={`ai-msg ${isUser ? "ai-msg-user" : "ai-msg-assistant"}`}>
      {!isUser && (
        <div className="ai-msg-avatar" aria-hidden="true">
          <BotIcon size={15} />
        </div>
      )}
      <div className={`ai-bubble ${isError ? "ai-bubble-error" : ""}`}>
        {isError && <strong className="ai-error-title">Campus AI offline</strong>}
        <span>{message.content}</span>
      </div>
    </div>
  );
}

export default ChatMessage;
