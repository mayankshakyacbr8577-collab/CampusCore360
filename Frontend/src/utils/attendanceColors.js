// Attendance percentage -> color tier class.
// >=75 safe | 60-<75 low | 40-<60 critical | <40 very critical.
// Single source of truth — do not hardcode tiers per component.
export const attPctClass = (pct) => {
  const p = parseFloat(pct);
  if (Number.isNaN(p)) return "att-pct-na";
  if (p >= 75) return "att-pct-safe";
  if (p >= 60) return "att-pct-low";
  if (p >= 40) return "att-pct-critical";
  return "att-pct-verycritical";
};
