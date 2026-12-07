"""Deterministic access policy for Campus AI chat — individual student
result/marks data is restricted to the student's OWN account.

ENFORCEMENT POINTS (defense in depth):
  1. Node backend (Backend/services/aiChatPolicy.js, called from
     routes/ai.js) refuses blocked requests BEFORE any ERP context is
     built or forwarded here.
  2. This module mirrors those rules and is checked again in
     routes/chat.py before document retrieval or Gemini generation —
     so even a malformed/forged upstream payload cannot reach the model
     with an individual-result request.

Keep these regexes in sync with Backend/services/aiChatPolicy.js.
"""

import re

# Any result/marks-ish term must be present before the policy engages.
RESULT_TERM = re.compile(
    r"\b(marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|transcripts?|"
    r"report\s*cards?|performances?|pass(?:ed|ing)?|fails?(?:ed|ing|ure)?|"
    r"pass[-\s]?fail)\b",
    re.IGNORECASE,
)

# Aggregate phrasing downgrades plural/contextual signals to allowed.
AGGREGATE_HINT = re.compile(
    r"\b(how many|number of|count of|percentage of|percent of|rate of|ratio|"
    r"average|avg|overall|total|course[-\s]?wise|subject[-\s]?wise|"
    r"department[-\s]?wise|institution|across|all courses|top\s+\d|"
    r"bottom\s+\d|highest|lowest|best|worst|majority|minority|pass\s+rate|"
    r"fail(?:ure)?\s+rate)\b",
    re.IGNORECASE,
)

_NON_NAME_WORD = (
    "(?:marks?|grades?|scores?|results?|percentages?|exams?|tests?|quizzes|"
    "attendance|courses?|subjects?|profiles?|details?|records?|transcripts?|"
    "id|report|cards?|sgpa|cgpa|pass|fail|passed|failed)"
)
_NAME_TOKEN = rf"(?!{_NON_NAME_WORD}\b)[A-Za-z][\w-]*"

# STRONG signals — explicit individual-student targeting (all roles).
INDIVIDUAL_SIGNALS = [
    re.compile(
        r"\b(?:students?|pupils?|[A-Za-z][\w]*)['’]s?\s+"
        r"(?:marks?|grades?|scores?|results?|percentages?|transcripts?|"
        r"report\s*cards?)",
        re.IGNORECASE,
    ),
    re.compile(r"\b(?:named|called)\s+[A-Za-z][\w-]*", re.IGNORECASE),
    re.compile(r"[\w.+-]+@[\w-]+\.[\w.]{2,}"),
    re.compile(
        r"\b(?:roll\s*(?:no|number|num)?|registration\s*(?:no|number|id)?|"
        r"enrol+ment\s*(?:no|id)?|student\s*id|adm\s*(?:no|number)?|"
        r"id\s*(?:no|number))\s*[:#-]?\s*[A-Za-z0-9][\w.-]{2,}",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:student|pupil)s?\s*[:#-]?\s*(?=[A-Za-z0-9._-]*\d)"
        r"[A-Za-z0-9][\w.-]{2,}",
        re.IGNORECASE,
    ),
    # Case-SENSITIVE on purpose: the name must be Capitalized so all-caps
    # ID tokens cannot match. Terms/prepositions allow a leading capital.
    re.compile(
        r"\b(?:[Mm]arks?|[Gg]rades?|[Ss]cores?|[Rr]esults?|[Pp]ercentages?|"
        r"[Tt]ranscripts?)\s+(?:[Oo]f|[Ff]or|[Tt]o)\s+"
        r"(?!(?:Midterm|Midterms|Final|Finals|Exam|Exams|Test|Tests|Quiz|"
        r"Quizzes|Unit|Units|Paper|Papers|Course|Courses|Subject|Subjects|"
        r"Semester|Semesters|Year|Years|Batch|Batches|Class|Classes|"
        r"Session|Sessions|Department|Departments|Scholarship|Scholarships|"
        r"Assignment|Assignments)\b)[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b"
    ),
    re.compile(
        rf"\b(?:marks?|grades?|scores?|results?|percentages?|transcripts?)"
        rf"\s+(?:of|for|to)\s+(?:the\s+|a\s+|an\s+)?(?:student|pupil)\s+"
        rf"{_NAME_TOKEN}\b",
        re.IGNORECASE,
    ),
    re.compile(
        rf"\b(?:student|pupil)\s+{_NAME_TOKEN}"
        rf"(?:\s+{_NAME_TOKEN})?\s+"
        rf"(?:marks?|grades?|scores?|results?|percentages?|pass|fail|passed|failed)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:other|another|different)\s+"
        r"(?:student|pupil|classmate|friend|person|one)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:classmate|friend|roommate|batchmate)s?['’]?s?\s+"
        r"(?:marks?|grades?|scores?|results?|percentages?)",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:marks?|grades?|scores?|results?|percentages?)\s+"
        r"(?:of|for)\s+(?:my\s+)?(?:classmate|friend|roommate|batchmate)s?\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:classmate|friend|roommate|batchmate)s?\b[^.?!]{0,40}"
        r"\b(?:marks?|grades?|scores?|results?|percentages?|pass|fail)",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:marks?|grades?|scores?|results?|percentages?)\b[^.?!]{0,40}"
        r"\b(?:classmate|friend|roommate|batchmate)s?\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:did|does|do|has|have|is|was|were|will)\s+"
        r"(?!the\b|a\b|an\b|my\b|your\b|his\b|her\b|its\b|our\b|their\b|"
        r"this\b|that\b|these\b|those\b|it\b|he\b|she\b|they\b|we\b|you\b|"
        r"i\b|who\b|what\b|when\b|where\b|why\b|how\b|exam\b|exams\b|"
        r"test\b|tests\b|quiz\b|course\b|courses\b|subject\b|subjects\b|"
        r"unit\b|units\b|paper\b|papers\b|midterm\b|final\b|finals\b|"
        r"semester\b|semesters\b|year\b|years\b|batch\b|class\b|"
        r"session\b|result\b|results\b|marks\b|grades\b|scores\b|"
        r"attendance\b|profile\b)[A-Za-z0-9][\w.-]{2,}\s+"
        r"(?:pass|fail|passed|failed|passing|failing)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b[A-Z]{2,}[\w-]*\d[\w-]*\s+"
        r"(?:pass|fail|passed|failed|passing|failing)\b",
        re.IGNORECASE,
    ),
]

# STAFF-ONLY strong signals — bare student/pupil words near result terms.
STAFF_SIGNALS = [
    re.compile(
        r"\b(?:student|pupil)\b[^.?!]{0,60}"
        r"\b(?:marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|"
        r"transcripts?|report\s*cards?|pass|fail)",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|"
        r"transcripts?|report\s*cards?)\b[^.?!]{0,60}"
        r"\b(?:student|pupil|roll|registration|enrol+ment|student\s*id|adm)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:individual|per[-\s]?student|student[-\s]?wise|"
        r"each\s+(?:student|pupil)|every\s+(?:student|pupil)|"
        r"particular\s+student|specific\s+student|any\s+student|"
        r"a\s+student|the\s+student|one\s+student)\b",
        re.IGNORECASE,
    ),
]

# CONTEXTUAL signals — plural-student phrasing (all roles).
CONTEXTUAL_SIGNALS = [
    re.compile(
        r"\b(?:students|pupils)\b[^.?!]{0,50}"
        r"\b(?:marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|"
        r"transcripts?|pass|fail)",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:marks?|grades?|scores?|results?|percentages?|sgpa|cgpa|"
        r"transcripts?|report\s*cards?|pass|fail)\b[^.?!]{0,50}"
        r"\b(?:students|pupils)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:students|pupils)\s+(?:who\s+)?(?:passed|failed|pass|fail)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:list|show|give|fetch|find|get|display|retrieve)\b[^.?!]{0,50}"
        r"\b(?:students|pupils)\b[^.?!]{0,50}"
        r"\b(?:marks|grades|results|scores|failed|passed)",
        re.IGNORECASE,
    ),
]

# STAFF-ONLY contextual signals — ambiguous identifier/course tokens.
STAFF_CONTEXTUAL_SIGNALS = [
    re.compile(
        r"\b(?:marks?|grades?|scores?|results?|percentages?|transcripts?|"
        r"performances?)\s+(?:of|for|to)\s+(?=[A-Za-z0-9._-]*\d)"
        r"[A-Za-z0-9][\w.-]{4,}",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:marks?|grades?|scores?|results?|percentages?|transcripts?)"
        r"\s+(?:of|for|to)\s+[A-Z]{2,}\d[\w-]*"
    ),
]

REFUSALS = {
    "student": (
        "I can only show your own academic results here. For privacy "
        "reasons I can't access or share any other student's marks, "
        "grades or results — please ask about your own records, or "
        "check the Results page in the ERP."
    ),
    "faculty": (
        "Individual student result information (marks, grades, "
        "pass/fail status) isn't available through the Faculty AI "
        "Assistant. I can help with course-level aggregates like "
        "attendance summaries, exam schedules and performance trends "
        "for your assigned courses instead."
    ),
    "admin": (
        "Individual student result information (marks, grades, "
        "pass/fail status) isn't available through the AI Assistant. "
        "I can help with institutional aggregates like pass rates, "
        "course performance and exam statistics instead — or you can "
        "use the Students and Reports pages for individual records."
    ),
}

_GENERIC_REFUSAL = REFUSALS["admin"]


def individual_result_refusal(role: str, message: str) -> str | None:
    """Return a refusal string when `message` requests individual student
    result/marks data that `role` may not access, else None.

    Unknown roles fail closed (refused) — they must never see
    individual-result data either.
    """
    msg = message or ""
    if not RESULT_TERM.search(msg):
        return None

    strong = any(p.search(msg) for p in INDIVIDUAL_SIGNALS)
    contextual = not AGGREGATE_HINT.search(msg) and any(
        p.search(msg) for p in CONTEXTUAL_SIGNALS
    )
    staff_contextual = (
        role != "student"
        and not AGGREGATE_HINT.search(msg)
        and any(p.search(msg) for p in STAFF_CONTEXTUAL_SIGNALS)
    )
    staff_strong = role != "student" and any(
        p.search(msg) for p in STAFF_SIGNALS
    )

    if not (strong or contextual or staff_contextual or staff_strong):
        return None

    return REFUSALS.get(role, _GENERIC_REFUSAL)
