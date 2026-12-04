"""Gemini embeddings for document chunks (Phase 4B2).

Uses the existing Gemini API key server-side — no local embedding models,
no extra API credentials. Model is configurable via GEMINI_EMBEDDING_MODEL.
"""

import logging
import os

from google import genai

from app.utils.config import settings

logger = logging.getLogger("campuscore360-ai.rag")

EMBEDDING_MODEL = os.environ.get(
    "GEMINI_EMBEDDING_MODEL", "gemini-embedding-001"
)
BATCH_SIZE = 100  # texts per embed_content call

_client = None


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        _client = genai.Client(api_key=settings.gemini_api_key)
    return _client


def is_configured() -> bool:
    return bool(settings.gemini_api_key)


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Embed a list of strings; returns one vector per input, in order."""
    if not texts:
        return []

    client = _get_client()
    vectors: list[list[float]] = []

    for i in range(0, len(texts), BATCH_SIZE):
        batch = texts[i : i + BATCH_SIZE]
        response = client.models.embed_content(
            model=EMBEDDING_MODEL,
            contents=batch,
        )
        for emb in response.embeddings:
            vectors.append(list(emb.values))

    if len(vectors) != len(texts):
        raise RuntimeError(
            f"Embedding count mismatch: sent {len(texts)}, got {len(vectors)}"
        )

    return vectors
