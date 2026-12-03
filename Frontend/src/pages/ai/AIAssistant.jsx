import CampusAIChat from "../../components/ai/CampusAIChat";
import "../../components/ai/ai.css";

function AIAssistant() {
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

      <div className="ai-page">
        <CampusAIChat />
      </div>
    </section>
  );
}

export default AIAssistant;
