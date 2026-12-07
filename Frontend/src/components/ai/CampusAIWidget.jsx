import { useState } from "react";
import { useLocation } from "react-router-dom";
import { CloseIcon } from "./icons";
import CampusMascot from "../mascot/CampusMascot";
import "../mascot/mascot.css";
import CampusAIChat from "./CampusAIChat";
import "./ai.css";

// Floating Campus AI button + slide-up chat panel, mounted once in ERPLayout.
// Hidden on /ai-assistant — the full chat already lives on that page.
function CampusAIWidget() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  if (pathname === "/ai-assistant") return null;

  return (
    <>
      {/* Floating action button */}
      <button
        className={`ai-fab ${open ? "ai-fab-open" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close Campus AI" : "Ask Campus AI"}
        aria-expanded={open}
        data-tooltip={open ? "Close Campus AI" : "Ask Campus AI"}
      >
        <span className={`ai-fab-icon ai-fab-icon-cami ${open ? "is-hidden" : ""}`} aria-hidden="true">
          <CampusMascot
            variant="mark"
            state="idle"
            size={62}
            showCaption={false}
          />
        </span>
        <span className={`ai-fab-icon ai-fab-icon-close ${open ? "" : "is-hidden"}`} aria-hidden="true">
          <CloseIcon size={20} />
        </span>
        <span className="ai-fab-sparkle" aria-hidden="true" />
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
