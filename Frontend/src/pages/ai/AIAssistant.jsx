import { useState } from "react";
import CampusAIChat from "../../components/ai/CampusAIChat";
import CampusMascot from "../../components/mascot/CampusMascot";
import "../../components/ai/ai.css";
import "../../components/mascot/mascot.css";

function AIAssistant() {
  const [mascotState, setMascotState] = useState("idle");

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
        {/* Mascot hero — dedicated to this page only */}
        <aside className="ai-mascot-card">
          <div className="ai-mascot-stage">
            <CampusMascot state={mascotState} size={190} />
          </div>
          <div className="ai-mascot-info">
            <strong>Meet Cami</strong>
            <p>
              Your campus companion. I can answer general questions and look up
              your live attendance, results, exams and courses — always within
              your role permissions.
            </p>
            <ul className="ai-mascot-features">
              <li>Live ERP answers</li>
              <li>Role-aware data</li>
              <li>Always secure</li>
            </ul>
          </div>
        </aside>

        {/* Chat panel */}
        <div className="ai-page">
          <CampusAIChat hero onMascotState={setMascotState} />
        </div>
      </div>
    </section>
  );
}

export default AIAssistant;
