import CampusMascot from "./CampusMascot";
import "./mascot.css";

// Single Cami brand mark — static, captionless, for icons, badges, the FAB,
// sidebar and chat headers. The animated full mascot lives on /ai-assistant.
function CamiIcon({ size = 24 }) {
  return <CampusMascot state="idle" size={size} animated={false} showCaption={false} />;
}

export default CamiIcon;
