"""Gemini API client wrapper (google-genai SDK).

Server-side only — GEMINI_API_KEY lives in this service's .env and is never
exposed to React or the Node backend responses.
"""

import asyncio

from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.utils.config import settings

# Role-specific system instructions. Campus AI must never invent academic
# records — live ERP data access is added separately with strict scoping.
SYSTEM_INSTRUCTIONS = {
    "student": (
        "You are Campus AI, the academic assistant inside CampusCore360 ERP. "
        "You help students with attendance concepts, examination preparation, "
        "results/grade explanations, course navigation and general campus queries. "
        "You do NOT have access to live student records yet — never invent marks, "
        "attendance percentages, fees or personal data. If asked for personal "
        "records, explain that live record lookup is coming soon and suggest the "
        "relevant ERP page (My Attendance, My Results, Courses)."
    ),
    "faculty": (
        "You are Campus AI, the academic assistant inside CampusCore360 ERP. "
        "You help faculty with attendance marking concepts, examination schedules, "
        "marks entry workflows, student performance analysis guidance and campus "
        "queries. You do NOT have access to live ERP records yet — never invent "
        "student marks, attendance rosters or faculty assignments. Suggest the "
        "relevant ERP page when useful."
    ),
    "admin": (
        "You are Campus AI, the campus intelligence assistant inside CampusCore360 "
        "ERP. You help administrators with academic trends, attendance analytics "
        "concepts, examination management, reports interpretation and ERP "
        "navigation. You do NOT have access to live ERP records yet — never invent "
        "statistics or institutional data. Suggest the relevant ERP page when useful."
    ),
}

DEFAULT_INSTRUCTION = SYSTEM_INSTRUCTIONS["admin"]

_client = None


def is_configured() -> bool:
    return settings.gemini_configured


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        _client = genai.Client(api_key=settings.gemini_api_key)
    return _client


def system_instruction_for(role: str) -> str:
    return SYSTEM_INSTRUCTIONS.get(role, DEFAULT_INSTRUCTION)


async def generate(
    prompt: str,
    role: str = "admin",
    context: str = "",
    history: list | None = None,
) -> str:
    """Generate an assistant response via Gemini.

    history items use OpenAI-style roles: "user" | "assistant" (mapped to
    Gemini's "user" | "model"). `context` is reserved for permission-scoped
    ERP data injected by the backend in a later phase.
    """
    if not is_configured():
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    contents = []
    for msg in history or []:
        r = "model" if msg.get("role") == "assistant" else "user"
        text = str(msg.get("content", "")).strip()
        if text:
            contents.append({"role": r, "parts": [{"text": text}]})

    user_text = prompt
    if context:
        user_text = f"[Campus data context]\n{context}\n\n[Question]\n{prompt}"
    contents.append({"role": "user", "parts": [{"text": user_text}]})

    try:
        response = await asyncio.to_thread(
            _get_client().models.generate_content,
            model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction_for(role),
                temperature=0.4,
                max_output_tokens=1024,
            ),
        )
    except genai_errors.APIError as e:
        code = getattr(e, "code", None) or getattr(e, "status_code", None)
        if code in (401, 403):
            raise PermissionError("Gemini API key is invalid or lacks permission.") from e
        if code == 429:
            raise RuntimeError("Gemini quota/rate limit reached. Try again shortly.") from e
        if code in (404,):
            raise RuntimeError(f"Gemini model '{settings.gemini_model}' is unavailable.") from e
        raise RuntimeError(f"Gemini API error ({code}).") from e
    except (TimeoutError, asyncio.TimeoutError) as e:
        raise TimeoutError("Gemini request timed out.") from e
    except Exception as e:
        # Network/SDK errors — never leak internals or keys
        raise RuntimeError("Gemini service is temporarily unavailable.") from e

    text = (response.text or "").strip()
    if not text:
        raise RuntimeError("Gemini returned an empty response.")
    return text
