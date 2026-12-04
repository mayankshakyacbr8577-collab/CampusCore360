"""Pydantic schemas for the AI service API."""

from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: str = Field(..., pattern="^(user|assistant)$")
    content: str = Field(..., min_length=1, max_length=4000)


class UserContext(BaseModel):
    """Permission context resolved by the Node backend AFTER JWT + RBAC checks.

    The AI service trusts this payload because it is only reachable through
    the backend's authenticated proxy — it must never be built from raw
    client input.
    """

    user_id: str
    role: str = Field(..., pattern="^(admin|faculty|student)$")
    student_id: str | None = None
    faculty_id: str | None = None
    allowed_course_ids: list[str] = []


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)
    user_context: UserContext
    # Permission-scoped ERP data snapshot built by the Node backend.
    # Server-side only — the client can never inject this field directly
    # because the Node proxy constructs it after JWT + RBAC checks.
    erp_context: str | None = Field(default=None, max_length=16000)


class ChatResponse(BaseModel):
    reply: str
    sources: list[dict] = []


# ---- Document processing (Phase 4B) ----

class DocumentProcessRequest(BaseModel):
    """Sent by the Node backend only (shared-secret auth).

    document_id is the MongoDB Document._id — the AI service treats it as an
    opaque key and validates it before using it in filesystem paths.
    """

    document_id: str = Field(..., min_length=1, max_length=64)
    filename: str = Field(default="document.pdf", max_length=255)
    visibility: str = Field(default="institution", pattern="^(institution|staff|private)$")
    owner_id: str = Field(default="", max_length=64)
    pdf_base64: str = Field(..., min_length=1, max_length=20_000_000)


class DocumentProcessResponse(BaseModel):
    document_id: str
    status: str  # extracted | empty | scanned | failed
    page_count: int = 0
    char_count: int = 0
    error: str = ""
