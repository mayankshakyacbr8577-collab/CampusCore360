// Deterministic access policy for Campus AI chat — individual student
// result/marks data is restricted to the student's OWN account.
//
// ENFORCEMENT POINTS (defense in depth):
//   1. Backend/routes/ai.js calls checkAiChatPolicy() BEFORE any ERP
//      context is built, cached, or forwarded to the AI service — a
//      blocked request never reaches MongoDB result queries or Gemini.
//   2. AI-Service/app/utils/chat_policy.py mirrors these rules and is
//      checked again in routes/chat.py before retrieval/generation.
//
// The regexes below are intentionally conservative (fail-closed): a false
// positive only produces a polite refusal, while a false negative could
// leak individual marks. Keep the Node and Python copies in sync.
//
// NOTE: this detector gates the CHAT REQUEST. It is not the only layer —
// faculty/admin ERP contexts contain aggregates only (no per-student
// result rows), and student contexts contain only the linked student's
// own records, so even an unusual phrasing that slips past the detector
// has no individual-result data to reveal.

// Any result/marks-ish term must be present before the policy engages.
const RESULT_TERM =
  /\b(marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|transcripts?|report\s*cards?|performances?|pass(?:ed|ing)?|fails?(?:ed|ing|ure)?|pass[-\s]?fail)\b/i;

// Aggregate phrasing downgrades PLURAL/contextual signals to allowed —
// "how many students failed" or "average percentage for CS101" is
// institutional statistics, not an individual-record request. Explicit
// individual signals ignore this hint entirely.
const AGGREGATE_HINT =
  /\b(how many|number of|count of|percentage of|percent of|rate of|ratio|average|avg|overall|total|course[-\s]?wise|subject[-\s]?wise|department[-\s]?wise|institution|across|all courses|top\s+\d|bottom\s+\d|highest|lowest|best|worst|majority|minority|pass\s+rate|fail(?:ure)?\s+rate)\b/i;

// Words that look like a "name" slot but are actually generic nouns —
// prevents "student exam results" / "student attendance marks" style
// false positives in the name-adjacency patterns below.
const NON_NAME_WORD =
  "(?:marks?|grades?|scores?|results?|percentages?|exams?|tests?|quizzes|attendance|courses?|subjects?|profiles?|details?|records?|transcripts?|id|report|cards?|sgpa|cgpa|pass|fail|passed|failed)";
const NAME_TOKEN = `(?!${NON_NAME_WORD}\\b)[A-Za-z][\\w-]*`;

// STRONG signals — explicit individual-student targeting. Apply to ALL
// roles: for a student these mean "someone else's record" (own-result
// questions never contain them), for staff they mean individual marks.
const INDIVIDUAL_SIGNALS = [
  // Possessive: "student's marks", "students' results", "Rahul's grade"
  /\b(?:students?|pupils?|[A-Za-z][\w]*)['’]s?\s+(?:marks?|grades?|scores?|results?|percentages?|transcripts?|report\s*cards?)/i,
  // "named/called X" combined with a result term
  /\b(?:named|called)\s+[A-Za-z][\w-]*/i,
  // Email address anywhere in a result question
  /[\w.+-]+@[\w-]+\.[\w.]{2,}/,
  // Explicit identifier keywords: roll no, registration no, student id,
  // enrolment no, adm no — followed by an actual identifier value.
  /\b(?:roll\s*(?:no|number|num)?|registration\s*(?:no|number|id)?|enrol+ment\s*(?:no|id)?|student\s*id|adm\s*(?:no|number)?|id\s*(?:no|number))\s*[:#-]?\s*[A-Za-z0-9][\w.-]{2,}/i,
  // "student <token-with-digit>": "student STU2021", "pupil 2021CS001"
  /\b(?:student|pupil)s?\s*[:#-]?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][\w.-]{2,}/i,
  // Result term + "of/for/to" + Capitalized name, excluding exam/course
  // nouns so "results of Final Exam" / "marks of Second Semester" pass.
  // CASE-SENSITIVE on purpose (no /i): the name must be Capitalized, so
  // all-caps ID tokens like "STU-2021-001" cannot match. Result terms
  // and prepositions allow a leading capital for sentence-initial use.
  /\b(?:[Mm]arks?|[Gg]rades?|[Ss]cores?|[Rr]esults?|[Pp]ercentages?|[Tt]ranscripts?)\s+(?:[Oo]f|[Ff]or|[Tt]o)\s+(?!(?:Midterm|Midterms|Final|Finals|Exam|Exams|Test|Tests|Quiz|Quizzes|Unit|Units|Paper|Papers|Course|Courses|Subject|Subjects|Semester|Semesters|Year|Years|Batch|Batches|Class|Classes|Session|Sessions|Department|Departments|Scholarship|Scholarships|Assignment|Assignments)\b)[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/,
  // "marks of student Rahul" / "student rahul sharma results" — a person
  // noun directly attached to a name and a result term.
  new RegExp(
    "\\b(?:marks?|grades?|scores?|results?|percentages?|transcripts?)\\s+(?:of|for|to)\\s+(?:the\\s+|a\\s+|an\\s+)?(?:student|pupil)\\s+" +
      NAME_TOKEN +
      "\\b",
    "i"
  ),
  new RegExp(
    "\\b(?:student|pupil)\\s+" +
      NAME_TOKEN +
      "(?:\\s+" +
      NAME_TOKEN +
      ")?\\s+(?:marks?|grades?|scores?|results?|percentages?|pass|fail|passed|failed)\\b",
    "i"
  ),
  // Other people: "another student", "my classmate's marks", etc.
  /\b(?:other|another|different)\s+(?:student|pupil|classmate|friend|person|one)\b/i,
  /\b(?:classmate|friend|roommate|batchmate)s?['’]?s?\s+(?:marks?|grades?|scores?|results?|percentages?)/i,
  /\b(?:marks?|grades?|scores?|results?|percentages?)\s+(?:of|for)\s+(?:my\s+)?(?:classmate|friend|roommate|batchmate)s?\b/i,
  /\b(?:classmate|friend|roommate|batchmate)s?\b[^.?!]{0,40}\b(?:marks?|grades?|scores?|results?|percentages?|pass|fail)/i,
  /\b(?:marks?|grades?|scores?|results?|percentages?)\b[^.?!]{0,40}\b(?:classmate|friend|roommate|batchmate)s?\b/i,
  // "did/does/has <identifier> pass/fail" — the middle token must not be
  // a common word ("is the pass rate", "did they pass" stay allowed).
  /\b(?:did|does|do|has|have|is|was|were|will)\s+(?!the\b|a\b|an\b|my\b|your\b|his\b|her\b|its\b|our\b|their\b|this\b|that\b|these\b|those\b|it\b|he\b|she\b|they\b|we\b|you\b|i\b|who\b|what\b|when\b|where\b|why\b|how\b|exam\b|exams\b|test\b|tests\b|quiz\b|course\b|courses\b|subject\b|subjects\b|unit\b|units\b|paper\b|papers\b|midterm\b|final\b|finals\b|semester\b|semesters\b|year\b|years\b|batch\b|class\b|session\b|result\b|results\b|marks\b|grades\b|scores\b|attendance\b|profile\b)[A-Za-z0-9][\w.-]{2,}\s+(?:pass|fail|passed|failed|passing|failing)\b/i,
  // ID-like token directly before pass/fail: "STU-001 failed?"
  /\b[A-Z]{2,}[\w-]*\d[\w-]*\s+(?:pass|fail|passed|failed|passing|failing)\b/i,
];

// STAFF-ONLY strong signals — bare student/pupil words near result terms.
// Faculty/admin can never see individual results through the assistant,
// so ANY student-scoped result phrasing is refused. Singular "student"
// only — plural "students" is handled by the contextual signals so
// aggregate asks like "how many students failed" stay allowed.
const STAFF_SIGNALS = [
  /\b(?:student|pupil)\b[^.?!]{0,60}\b(?:marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|transcripts?|report\s*cards?|pass|fail)/i,
  /\b(?:marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|transcripts?|report\s*cards?)\b[^.?!]{0,60}\b(?:student|pupil|roll|registration|enrol+ment|student\s*id|adm)\b/i,
  // Explicit individual quantifiers: "each student", "per-student",
  // "individual performance", "a particular student", etc.
  /\b(?:individual|per[-\s]?student|student[-\s]?wise|each\s+(?:student|pupil)|every\s+(?:student|pupil)|particular\s+student|specific\s+student|any\s+student|a\s+student|the\s+student|one\s+student)\b/i,
];

// CONTEXTUAL signals — plural-student phrasing. Treated as individual
// requests UNLESS an aggregate hint is present. Applies to all roles:
// for a student, plural-student result asks are always about OTHER
// students; aggregate phrasing ("how many students failed") stays allowed.
const CONTEXTUAL_SIGNALS = [
  /\b(?:students|pupils)\b[^.?!]{0,50}\b(?:marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|transcripts?|pass|fail)/i,
  /\b(?:marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|transcripts?|report\s*cards?|pass|fail)\b[^.?!]{0,50}\b(?:students|pupils)\b/i,
  /\b(?:students|pupils)\s+(?:who\s+)?(?:passed|failed|pass|fail)\b/i,
  /\b(?:list|show|give|fetch|find|get|display|retrieve)\b[^.?!]{0,50}\b(?:students|pupils)\b[^.?!]{0,50}\b(?:marks|grades|results|scores|failed|passed)/i,
];

// STAFF-ONLY contextual signals — ambiguous identifier/course tokens
// after a result term ("marks for STU2021", "marks of CS101"). Staff can
// never see individual results, so these are refused; students are exempt
// (their context only ever contains their OWN records, so a bare token —
// including a course code — can never widen access). The aggregate
// downgrade keeps "average percentage for CS101" working.
const STAFF_CONTEXTUAL_SIGNALS = [
  /\b(?:marks?|grades?|scores?|results?|percentages?|transcripts?|performances?)\s+(?:of|for|to)\s+(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][\w.-]{4,}/i,
  /\b(?:marks?|grades?|scores?|results?|percentages?|transcripts?)\s+(?:of|for|to)\s+[A-Z]{2,}\d[\w-]*/,
];

const REFUSALS = {
  student:
    "I can only show your own academic results here. For privacy reasons I can't access or share any other student's marks, grades or results — please ask about your own records, or check the Results page in the ERP.",
  faculty:
    "Individual student result information (marks, grades, pass/fail status) isn't available through the Faculty AI Assistant. I can help with course-level aggregates like attendance summaries, exam schedules and performance trends for your assigned courses instead.",
  admin:
    "Individual student result information (marks, grades, pass/fail status) isn't available through the AI Assistant. I can help with institutional aggregates like pass rates, course performance and exam statistics instead — or you can use the Students and Reports pages for individual records.",
};

const GENERIC_REFUSAL = REFUSALS.admin;

// Returns { blocked, reply } — reply is a ready-to-send assistant message.
// Unknown roles fail closed (blocked) since they must never see
// individual-result data either.
const checkAiChatPolicy = (role, message) => {
  const msg = String(message || "");
  if (!RESULT_TERM.test(msg)) return { blocked: false };

  const strong = INDIVIDUAL_SIGNALS.some((p) => p.test(msg));
  const contextual =
    !AGGREGATE_HINT.test(msg) &&
    (CONTEXTUAL_SIGNALS.some((p) => p.test(msg)) ||
      (role !== "student" && STAFF_CONTEXTUAL_SIGNALS.some((p) => p.test(msg))));
  const staffStrong =
    role !== "student" && STAFF_SIGNALS.some((p) => p.test(msg));

  if (!(strong || contextual || staffStrong)) return { blocked: false };

  return {
    blocked: true,
    reply: REFUSALS[role] || GENERIC_REFUSAL,
  };
};

module.exports = {
  checkAiChatPolicy,
  RESULT_TERM,
  INDIVIDUAL_SIGNALS,
  STAFF_SIGNALS,
  CONTEXTUAL_SIGNALS,
  STAFF_CONTEXTUAL_SIGNALS,
  AGGREGATE_HINT,
};
