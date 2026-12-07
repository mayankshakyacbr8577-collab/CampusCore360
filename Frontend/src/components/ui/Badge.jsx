import "./ui.css";

const TONES = {
  neutral: "ui-badge--neutral",
  success: "ui-badge--success",
  warning: "ui-badge--warning",
  danger: "ui-badge--danger",
  info: "ui-badge--info",
  accent: "ui-badge--accent",
  gold: "ui-badge--gold",
};

function Badge({ tone = "neutral", dot = false, className = "", children }) {
  return (
    <span className={`ui-badge ${TONES[tone] || TONES.neutral} ${className}`}>
      {dot && <span className="ui-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export default Badge;
