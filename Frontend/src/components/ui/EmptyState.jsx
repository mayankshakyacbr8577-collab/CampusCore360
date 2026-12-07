import { Inbox } from "lucide-react";
import "./ui.css";

function EmptyState({ icon, title, text, action, className = "" }) {
  return (
    <div className={`ui-empty ${className}`}>
      <div className="ui-empty__icon">
        {icon || <Inbox size={20} strokeWidth={1.5} />}
      </div>
      {title && <h3 className="ui-empty__title">{title}</h3>}
      {text && <p className="ui-empty__text">{text}</p>}
      {action}
    </div>
  );
}

export default EmptyState;
