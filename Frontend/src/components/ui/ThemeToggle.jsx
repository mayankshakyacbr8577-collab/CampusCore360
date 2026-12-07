import { useEffect, useState } from "react";
import { Sun, Moon, Monitor } from "lucide-react";
import { applyTheme, getThemePref } from "../../utils/theme";
import "./ui.css";

const ORDER = ["light", "dark", "system"];
const LABEL = { light: "Light", dark: "Dark", system: "System" };
const ICON = { light: Sun, dark: Moon, system: Monitor };

// Cycles Light -> Dark -> System. Persists via localStorage always and,
// when `onPersist` is provided (logged-in shell), through the existing
// preferences endpoint so Settings stays in sync.
function ThemeToggle({ onPersist, className = "" }) {
  const [pref, setPref] = useState(() => getThemePref());

  // Stay in sync when Settings (or anything else) applies a theme.
  useEffect(() => {
    const onTheme = (e) => setPref(e.detail?.pref || getThemePref());
    window.addEventListener("cc360:theme", onTheme);
    return () => window.removeEventListener("cc360:theme", onTheme);
  }, []);

  const next = ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length];
  const Icon = ICON[pref] || Monitor;

  const handleClick = (e) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const apply = () => {
      applyTheme(next);
      setPref(next);
      onPersist?.(next);
    };

    if (!reduce && typeof document.startViewTransition === "function") {
      const rect = e.currentTarget.getBoundingClientRect();
      document.documentElement.style.setProperty("--vt-x", `${rect.left + rect.width / 2}px`);
      document.documentElement.style.setProperty("--vt-y", `${rect.top + rect.height / 2}px`);
      document.startViewTransition(apply);
    } else {
      apply();
    }
  };

  return (
    <button
      type="button"
      className={`ui-theme-toggle ${className}`.trim()}
      onClick={handleClick}
      title={`Theme: ${LABEL[pref]} — click for ${LABEL[next]}`}
      aria-label={`Theme: ${LABEL[pref]}. Switch to ${LABEL[next]}.`}
    >
      <Icon size={16} strokeWidth={1.75} />
    </button>
  );
}

export default ThemeToggle;
