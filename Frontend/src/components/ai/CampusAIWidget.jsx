import { useState } from "react";
import { CloseIcon } from "./icons";
import CamiIcon from "../mascot/CamiIcon";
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
        {open ? (
          <CloseIcon size={20} />
        ) : (
          <span className="ai-fab-cami" aria-hidden="true">
            <CamiIcon size={30} />
          </span>
        )}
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
