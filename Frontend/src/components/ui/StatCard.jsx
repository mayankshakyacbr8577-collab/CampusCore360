import { useEffect, useRef, useState } from "react";
import "./ui.css";

// Count-up animation for stat numbers. Respects prefers-reduced-motion.
function useCountUp(target, duration = 700) {
  const num = typeof target === "number" && Number.isFinite(target) ? target : 0;
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [value, setValue] = useState(reduced ? num : 0);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || reduced || num === 0) return;
    started.current = true;
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(num * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [num, duration, reduced]);

  return value;
}

function StatCard({ icon, iconTone = "accent", label, value, foot, onClick }) {
  const numeric = typeof value === "number" ? value : null;
  const animated = useCountUp(numeric ?? 0);

  const display =
    numeric !== null
      ? Number.isInteger(numeric)
        ? Math.round(animated).toLocaleString()
        : animated.toFixed(1)
      : value;

  const Comp = onClick ? "button" : "div";
  return (
    <Comp className="ui-stat" onClick={onClick}>
      <div className="ui-stat__top">
        <span className="ui-stat__label">{label}</span>
        {icon && <span className={`ui-stat__icon ui-stat__icon--${iconTone}`}>{icon}</span>}
      </div>
      <div className="ui-stat__value">{display}</div>
      {foot && <div className="ui-stat__foot">{foot}</div>}
    </Comp>
  );
}

export default StatCard;
