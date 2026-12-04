import { SparklesIcon } from "./icons";

// Role-aware suggested prompts — shown as chips on empty chat.
const PROMPTS = {
  student: [
    "What are my upcoming exams?",
    "What is my attendance percentage?",
    "Explain my latest result",
    "Which courses am I enrolled in?",
  ],
  faculty: [
    "Which courses are assigned to me?",
    "Summarize today's attendance",
    "Which students need attention?",
    "Show upcoming examinations",
  ],
  admin: [
    "Give me an academic overview",
    "Which courses have the lowest attendance?",
    "Summarize recent student activity",
    "Show upcoming examinations",
  ],
};

function SuggestedPrompts({ role, onSelect, disabled, customSuggestions }) {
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
