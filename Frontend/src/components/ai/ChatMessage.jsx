import CamiIcon from "../mascot/CamiIcon";
import "../mascot/mascot.css";

// Decode HTML entities (&#x20;, &amp;, &nbsp; ...) into literal characters.
// Output is rendered as React text — never injected as HTML, so decoding
// here is safe and prevents raw entities like "&#x20;" leaking into the UI.
const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const decodeEntities = (text) =>
  text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity) => {
    if (entity.startsWith("#")) {
      const isHex = entity[1] === "x" || entity[1] === "X";
      const code = isHex
        ? parseInt(entity.slice(2), 16)
        : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000
        ? String.fromCodePoint(code)
        : match;
    }
    return NAMED_ENTITIES[entity] ?? match;
  });

// Render **bold** segments inside a line of text.
const renderInline = (text, keyPrefix) =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={`${keyPrefix}-${i}`}>{decodeEntities(part.slice(2, -2))}</strong>
    ) : (
      decodeEntities(part)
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

// Lines the model sometimes appends as prose citations, e.g.
// "*Source: file.pdf, Page 1*" or "**Sources**". When structured
// sources[] exist we strip these so citations render exactly once —
// through the dedicated chip component.
const MODEL_SOURCE_LINE = /^\s*[*_~`]*\s*sources?\s*[:：]/i;
// Bare "**Sources**" / "*Sources*" heading line with no colon
const MODEL_SOURCE_HEADING = /^\s*[*_~`]*\s*sources?\s*[*_~`]*\s*$/i;

const stripModelSourceLines = (content) => {
  const lines = content
    .split("\n")
    .filter(
      (line) =>
        !MODEL_SOURCE_LINE.test(line) && !MODEL_SOURCE_HEADING.test(line)
    );
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd();
};

// Dedupe identical document+page citations (backend can return the same
// page more than once across retrieved chunks).
const dedupeSources = (sources) => {
  const seen = new Set();
  return sources.filter((s) => {
    const key = `${s.document}|${s.page ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

function ChatMessage({ message, showAvatar = true }) {
  const isUser = message.role === "user";
  const isError = message.error;

  const rawSources = !isUser && Array.isArray(message.sources) ? message.sources : [];
  const sources = rawSources.length ? dedupeSources(rawSources) : [];

  // When structured citations exist, remove the model's own source lines
  // so the same reference isn't shown twice (prose + chips).
  const content =
    !isUser && sources.length
      ? stripModelSourceLines(message.content)
      : message.content;

  return (
    <div className={`ai-msg ${isUser ? "ai-msg-user" : "ai-msg-assistant"}`}>
      {!isUser && showAvatar && (
        <div className="ai-msg-avatar" aria-hidden="true">
          <CamiIcon size={20} />
        </div>
      )}
      {!isUser && !showAvatar && <span className="ai-msg-avatar-spacer" aria-hidden="true" />}
      <div className={`ai-bubble ${isError ? "ai-bubble-error" : ""}`}>
        {isError && <strong className="ai-error-title">Campus AI offline</strong>}
        {isUser ? decodeEntities(content) : renderMarkdown(content)}
        {!isUser && Array.isArray(message.contextUsed) && (
          <div className="ai-context-tags">
            {message.contextUsed.length === 0 ? (
              // Knowledge-mode refusals consulted the document store but
              // found nothing — "Documents" is the honest label there;
              // assistant-mode empty context means a general AI answer.
              <span className={`ai-context-tag ${message.mode === "knowledge" ? "ai-context-documents" : "ai-context-general"}`}>
                {message.mode === "knowledge" ? "Documents" : "General AI"}
              </span>
            ) : (
              message.contextUsed.map((tag) => (
                <span key={tag} className={`ai-context-tag ai-context-${tag}`}>
                  {tag === "erp" ? "ERP data" : tag === "documents" ? "Documents" : tag}
                </span>
              ))
            )}
          </div>
        )}
        {sources.length > 0 && (
          <div className="ai-sources">
            <span className="ai-sources-label">Sources</span>
            {sources.map((s, i) => (
              <span
                key={i}
                className="ai-source-chip"
                title={decodeEntities(s.document)}
              >
                {decodeEntities(s.document)}
                {s.page ? ` · p.${s.page}` : ""}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default ChatMessage;
