import { useState } from "react";
import { SparklesIcon, CloseIcon } from "./icons";
import CampusAIChat from "./CampusAIChat";
import "./ai.css";

// Floating Campus AI button + slide-up chat panel, mounted once in ERPLayout.
function CampusAIWidget() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Floating action button */}
      <button
        className={`ai-fab ${open ? "ai-fab-open" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close Campus AI" : "Open Campus AI"}
        aria-expanded={open}
        title="Campus AI Assistant"
      >
        {open ? <CloseIcon size={20} /> : <SparklesIcon size={20} />}
      </button>

      {/* Chat panel */}
      <div
        className={`ai-panel ${open ? "ai-panel-open" : ""}`}
        role="dialog"
        aria-label="Campus AI Assistant"
      >
        <CampusAIChat compact />
      </div>
    </>
  );
}

export default CampusAIWidget;
