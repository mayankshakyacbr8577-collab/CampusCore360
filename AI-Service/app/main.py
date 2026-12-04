"""CampusCore360 AI Service – FastAPI entrypoint.

Separate service per SRS §5/§13: the Node/Express backend authenticates the
user and enforces permissions, then calls this service for AI operations.
API keys live ONLY here (server-side env), never in React.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import chat, documents
from app.utils.config import settings

app = FastAPI(
    title="CampusCore360 AI Service",
    version="0.1.0",
    description="AI layer for CampusCore360: assistant, document RAG, resume analysis, insights.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat.router, prefix="/api/ai", tags=["chat"])
app.include_router(documents.router, prefix="/api/ai", tags=["documents"])


@app.get("/health")
def health():
    return {"status": "ok", "service": "campuscore360-ai", "gemini_configured": settings.gemini_configured}
