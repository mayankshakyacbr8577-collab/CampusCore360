import CampusMascot from "./CampusMascot";
import "./mascot.css";

// Single Cami brand mark — static, captionless head icon for badges, the FAB,
// sidebar, chat headers and dashboard promos. The animated full mascot lives
// on /ai-assistant.
function CamiIcon({ size = 24 }) {
  return (
    <CampusMascot
      variant="mark"
      state="idle"
      size={size}
      animated={false}
      showCaption={false}
    />
  );
}

export default CamiIcon;
