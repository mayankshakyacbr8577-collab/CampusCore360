// Theme resolution for CampusCore360.
// Priority: stored preference -> system preference -> light.
// The authoritative value lives in user preferences (settingsService);
// localStorage caches both the chosen preference and the resolved theme
// so the toggle can distinguish "system" from an explicit light/dark pick.

const STORAGE_KEY = "cc360-theme"; // resolved theme applied to <html>
const PREF_KEY = "cc360-theme-pref"; // user preference: light | dark | system
const MEDIA_QUERY = "(prefers-color-scheme: dark)";

export const getSystemTheme = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia(MEDIA_QUERY).matches
    ? "dark"
    : "light";

export const getThemePref = () => {
  const pref = localStorage.getItem(PREF_KEY);
  if (pref === "light" || pref === "dark" || pref === "system") return pref;
  // Legacy cache only stored the resolved theme — treat it as an explicit pick.
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached === "dark" || cached === "light") return cached;
  return "system";
};

export const resolveTheme = (pref) => {
  if (pref === "dark" || pref === "light") return pref;
  if (pref === "system") return getSystemTheme();
  // unset -> cached choice -> OS preference -> light
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached === "dark" || cached === "light") return cached;
  return getSystemTheme();
};

export const applyTheme = (pref) => {
  const p = pref === "dark" || pref === "light" || pref === "system" ? pref : getThemePref();
  const resolved = resolveTheme(p);
  document.documentElement.setAttribute("data-theme", resolved);
  localStorage.setItem(STORAGE_KEY, resolved);
  localStorage.setItem(PREF_KEY, p);
  window.dispatchEvent(new CustomEvent("cc360:theme", { detail: { pref: p } }));
  return resolved;
};

export const initTheme = () => {
  const cached = localStorage.getItem(STORAGE_KEY);
  const resolved = cached === "dark" || cached === "light" ? cached : getSystemTheme();
  document.documentElement.setAttribute("data-theme", resolved);
};
