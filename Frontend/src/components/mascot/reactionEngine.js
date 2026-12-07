// Cami reaction engine — pure function, no API calls, no timers.
// Maps a chat moment to a mascot state + speech-pill text.
// Supports English + common Hinglish keywords. Case-insensitive.
//
// Input:  { userText, replyText, mode, sources, error, idleMs }
// Output: { state, emote, pill }
//   state — one of the CampusMascot states
//   emote — informational particle hint (heart/sparkle/question/...)
//   pill  — short status text shown beside the mascot ("" = hidden)

const GREETING_RE =
  /\b(hi+|hello+|hey+|namaste|good\s+(morning|afternoon|evening)|hola|yo|sup)\b/;
const THANKS_RE =
  /(thank(s|\s+you)?|shukriya|dhanyavad|thx|ty\b|great\s+help)/;
const GOOD_NEWS_RE =
  /(congratulat|excellent|distinction|passed|above\s*75|9\d\s*%|\b90\+|great\s+job|well\s+done|outstanding|impressive|bravo)/;
const CONCERN_RE =
  /(below\s*75|low\s+attendance|shortage|failed|backlog|at\s+risk|risk\s+of|critical|poor\s+performance|absent\s+streak)/;
const NOT_FOUND_RE =
  /(not\s+found|couldn'?t\s+find|cannot\s+find|no\s+(relevant\s+)?(information|document|result)|don'?t\s+have|doesn'?t\s+(appear|exist)|no\s+match)/;
const ACK_RE = /(here('| i)?s|sure|of course|certainly|answer is|based on|according to)/;

export function reactionFor({
  userText = "",
  replyText = "",
  mode = "assistant",
  sources = [],
  error = false,
  idleMs = 0,
} = {}) {
  const u = String(userText || "").toLowerCase();
  const r = String(replyText || "").toLowerCase();

  if (error) {
    return { state: "error", emote: "exclaim", pill: "Hmm, try again" };
  }

  // --- User-text reactions (send time) ---
  if (u && GREETING_RE.test(u)) {
    return { state: "wave", emote: null, pill: "Hi!" };
  }
  if (u && THANKS_RE.test(u)) {
    return { state: "heartEyes", emote: "heart", pill: "Happy to help!" };
  }

  // --- Sending: curious until the reply lands ---
  if (!replyText) {
    return { state: "curious", emote: "question", pill: "Hmm…" };
  }

  // --- Reply-content reactions ---
  if (GOOD_NEWS_RE.test(r)) {
    return { state: "celebrate", emote: "sparkles", pill: "Great news!" };
  }
  if (CONCERN_RE.test(r)) {
    return { state: "encouraging", emote: null, pill: "You've got this" };
  }
  if (
    mode === "knowledge" &&
    ((!sources || sources.length === 0) || NOT_FOUND_RE.test(r))
  ) {
    return { state: "confused", emote: "question", pill: "Hmm, not found" };
  }
  if (NOT_FOUND_RE.test(r)) {
    return { state: "confused", emote: "question", pill: "Hmm, not found" };
  }
  if (ACK_RE.test(r)) {
    return { state: "done", emote: "sparkle", pill: "Got it!" };
  }

  // --- Idle: only when there is no active interaction ---
  if (idleMs > 60000) {
    return { state: "sleepy", emote: "zzz", pill: "" };
  }

  return { state: "idle", emote: null, pill: "" };
}
