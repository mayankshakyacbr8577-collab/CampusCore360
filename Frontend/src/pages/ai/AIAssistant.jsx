import { useState } from "react";
import { Sparkles, ShieldCheck, Database, BookOpen, ChevronDown } from "lucide-react";
import CampusAIChat from "../../components/ai/CampusAIChat";
import CampusMascot from "../../components/mascot/CampusMascot";
import "../../components/ai/ai.css";
import "../../components/mascot/mascot.css";

const SCOPE_ITEMS = [
  {
    icon: ShieldCheck,
    title: "Role-scoped access",
    text: "Answers only include data your role is permitted to see — students see their own records, faculty their courses.",
  },
  {
    icon: Database,
    title: "Live ERP data",
    text: "Attendance, results, exams, courses and campus records, read directly from your institution's database.",
  },
  {
    icon: BookOpen,
    title: "Uploaded documents",
    text: "Knowledge Hub PDFs are searched with page-level citations you can verify.",
  },
];

function AIAssistant() {
  const [mascotState, setMascotState] = useState("greeting");
  const [mascotPill, setMascotPill] = useState("");
  const [scopeOpen, setScopeOpen] = useState(false);

  return (
    <section className="erp-content">
      <div className="erp-page-header">
        <div>
          <span className="erp-welcome">CAMPUS AI</span>
          <h1>AI Assistant</h1>
          <p>
            Ask questions about attendance, results, exams and campus data —
            answers respect your role permissions.
          </p>
        </div>
      </div>

      <div className="ai-assistant-layout">
        {/* Left panel: live Cami on top, scope info below (disclosure on mobile) */}
        <aside className="ai-scope-card">
          <div className="ai-mood-card">
            <span className="ai-mood-card__label">Cami's mood</span>
            <div className="ai-mood-card__stage">
              <CampusMascot state={mascotState} size={150} showCaption={false} />
            </div>
            {mascotPill && (
              <span className="ai-mood-card__pill" aria-hidden="true">
                {mascotPill}
              </span>
            )}
          </div>

          <button
            type="button"
            className="ai-scope-toggle"
            aria-expanded={scopeOpen}
            onClick={() => setScopeOpen((v) => !v)}
          >
            What Campus AI can see
            <ChevronDown
              size={15}
              strokeWidth={1.75}
              className={scopeOpen ? "ai-scope-toggle__chev open" : "ai-scope-toggle__chev"}
            />
          </button>

          <div className={`ai-scope-body${scopeOpen ? " is-open" : ""}`}>
            <div className="ai-scope-card__head">
              <span className="ai-scope-card__icon">
                <Sparkles size={16} strokeWidth={1.75} />
              </span>
              <strong>What Campus AI can see</strong>
            </div>
            <ul className="ai-scope-list">
              {SCOPE_ITEMS.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <span className="ai-scope-list__icon">
                    <Icon size={14} strokeWidth={1.75} />
                  </span>
                  <div>
                    <strong>{title}</strong>
                    <span>{text}</span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="ai-scope-note">
              Conversations are private to your account and are never shared
              with other users.
            </p>
          </div>
        </aside>

        {/* Chat panel */}
        <div className="ai-page">
          <CampusAIChat
            hero
            onMascotState={(state, pillText) => {
              setMascotState(state);
              setMascotPill(pillText || "");
            }}
            showHeroMascot={false}
          />
        </div>
      </div>
    </section>
  );
}

export default AIAssistant;
