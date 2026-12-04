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
    # Phase 4B2 document-RAG scope — role-derived by Node, never client input
    document_scope: str | None = Field(default=None, pattern="^(admin|faculty|student)$")
    # MongoDB-authoritative allowlist of retrievable document IDs (status
    # "ready" + visibility-filtered). Empty list = no document retrieval.
    # Hard cap 1000 — matches Backend/routes/ai.js .limit(1000); excess ready
    # docs are excluded (fail-safe direction, never widens access). Documented
    # in AGENTS.md; revisit with batched retrieval if institutions exceed it.
    allowed_document_ids: list[str] = Field(default_factory=list, max_length=1000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)
    user_context: UserContext
    # Answer mode (Phase 5): "assistant" = general + ERP context, NO document
    # RAG; "knowledge" = document-grounded Q&A with retrieval + citations.
    # Forwarded by the Node proxy (whitelisted there); anything else defaults
    # to "assistant" — the safe, retrieval-free mode.
    mode: str = Field(default="assistant", pattern="^(assistant|knowledge)$")
    # Permission-scoped ERP data snapshot built by the Node backend.
    # Server-side only — the client can never inject this field directly
    # because the Node proxy constructs it after JWT + RBAC checks.
    erp_context: str | None = Field(default=None, max_length=16000)


class ChatResponse(BaseModel):
    reply: str
    sources: list[dict] = []
    # Which context blocks actually contributed to the answer:
    # "erp" (live ERP data) and/or "documents" (RAG excerpts). Empty for
    # general AI answers. Lets the UI distinguish answer provenance.
    context_used: list[str] = []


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


class DocumentIdRequest(BaseModel):
    """Shared-secret document lifecycle requests (delete/index/status)."""

    document_id: str = Field(..., min_length=1, max_length=64)


class DocumentDeleteResponse(BaseModel):
    document_id: str
    deleted: bool


class DocumentIndexResponse(BaseModel):
    document_id: str
    status: str  # indexed | failed
    chunk_count: int = 0
    error: str = ""


class DocumentStatusRequest(BaseModel):
    document_id: str = Field(..., min_length=1, max_length=64)
    status: str = Field(..., pattern="^(processing|extracted|indexed|index_failed|failed)$")


class DocumentStatusResponse(BaseModel):
    document_id: str
    status: str


class DocumentSweepRequest(BaseModel):
    """Node-authoritative orphan sweep (Phase 4D).

    valid_document_ids is the COMPLETE set of MongoDB Document._id values —
    the AI service must never assume a directory is orphaned on its own.
    """

    # 50k IDs ≈ ~1.5 MB JSON — generous headroom for institutional document
    # counts while keeping the maintenance payload bounded. Node refuses to
    # send a sweep at all beyond this limit (never truncates/batches).
    valid_document_ids: list[str] = Field(default_factory=list, max_length=50000)
    older_than_seconds: int = Field(default=3600, ge=0, le=86400)


class DocumentSweepResponse(BaseModel):
    scanned: int
    removed: int
    skipped_recent: int
