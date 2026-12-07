// Theme resolution for CampusCore360.
// Priority: last-applied value (localStorage cache) -> system preference -> light.
// The authoritative value lives in user preferences (settingsService.getProfile);
// ERPLayout syncs it on mount and Settings applies it on save.

const STORAGE_KEY = "cc360-theme";
const MEDIA_QUERY = "(prefers-color-scheme: dark)";

export const getSystemTheme = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia(MEDIA_QUERY).matches
    ? "dark"
    : "light";

export const resolveTheme = (pref) => {
  if (pref === "dark" || pref === "light") return pref;
  if (pref === "system") return getSystemTheme();
  // unset -> cached choice -> OS preference -> light
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached === "dark" || cached === "light") return cached;
  return getSystemTheme();
};

export const applyTheme = (pref) => {
  const resolved = resolveTheme(pref);
  document.documentElement.setAttribute("data-theme", resolved);
  localStorage.setItem(STORAGE_KEY, resolved);
  return resolved;
};

export const initTheme = () => {
  const cached = localStorage.getItem(STORAGE_KEY);
  const resolved = cached === "dark" || cached === "light" ? cached : getSystemTheme();
  document.documentElement.setAttribute("data-theme", resolved);
};
