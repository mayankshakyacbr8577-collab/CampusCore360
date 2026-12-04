import { BotIcon } from "./icons";

// Render **bold** segments inside a line of text.
const renderInline = (text, keyPrefix) =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>
    ) : (
      part
    )
  );

// Minimal safe Markdown renderer: bold, line breaks, bullet lists.
// Produces React elements only — user/AI text is never injected as HTML.
const renderMarkdown = (content) => {
  const blocks = [];
  let listItems = [];

  const flushList = () => {
    if (listItems.length) {
      blocks.push(
        <ul key={`list-${blocks.length}`} className="ai-list">
          {listItems}
        </ul>
      );
      listItems = [];
    }
  };

  content.split("\n").forEach((line, idx) => {
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    if (bullet) {
      listItems.push(
        <li key={idx}>{renderInline(bullet[1], `li-${idx}`)}</li>
      );
      return;
    }
    flushList();
    if (line.trim() === "") {
      blocks.push(<div key={`gap-${idx}`} className="ai-gap" />);
    } else {
      blocks.push(<div key={`line-${idx}`}>{renderInline(line, `ln-${idx}`)}</div>);
    }
  });
  flushList();

  return blocks;
};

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
        {isUser ? message.content : renderMarkdown(message.content)}
      </div>
    </div>
  );
}

export default ChatMessage;
