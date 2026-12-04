import { useState } from "react";
import { SendIcon } from "./icons";

function ChatInput({ onSend, disabled, onFocusChange }) {
  const [value, setValue] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text);
    setValue("");
  };

  return (
    <form className="ai-input-bar" onSubmit={submit}>
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        placeholder="Ask Campus AI anything..."
        disabled={disabled}
        aria-label="Ask Campus AI"
      />
      <button
        type="submit"
        className="ai-send-btn"
        disabled={disabled || !value.trim()}
        aria-label="Send message"
        title="Send"
      >
        <SendIcon />
      </button>
    </form>
  );
}

export default ChatInput;
