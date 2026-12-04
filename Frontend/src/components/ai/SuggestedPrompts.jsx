import { SparklesIcon } from "./icons";
import { PROMPTS } from "./promptPresets";

// Role-aware suggested prompts — shown as chips on empty chat.
function SuggestedPrompts({ role, onSelect, disabled, customSuggestions, onHover }) {
  const prompts = customSuggestions || PROMPTS[role] || PROMPTS.admin;

  return (
    <div className="ai-suggestions">
      <div className="ai-suggestions-label">
        <SparklesIcon size={13} /> Suggested questions
      </div>
      <div className="ai-suggestion-chips">
        {prompts.map((p) => (
          <button
            key={p}
            className="ai-chip"
            onClick={() => onSelect(p)}
            onMouseEnter={() => onHover?.()}
            onFocus={() => onHover?.()}
            disabled={disabled}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

export default SuggestedPrompts;
