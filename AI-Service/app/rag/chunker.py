"""Text chunking for RAG (Phase 4B2).

Splits extracted page text into overlapping chunks small enough for
embedding/retrieval, preserving the source page number for citations.
"""

import logging

logger = logging.getLogger("campuscore360-ai.rag")

DEFAULT_CHUNK_SIZE = 800      # characters
DEFAULT_OVERLAP = 100         # characters of overlap between chunks
MAX_CHUNKS_PER_DOC = 2000     # safety cap


def _split_text(text: str, chunk_size: int, overlap: int) -> list[str]:
    """Split text into overlapping chunks on whitespace boundaries."""
    chunks = []
    start = 0
    n = len(text)

    while start < n:
        end = min(start + chunk_size, n)

        # Prefer breaking at whitespace near the end of the window
        if end < n:
            cut = text.rfind(" ", start + chunk_size // 2, end)
            if cut > start:
                end = cut

        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)

        if end >= n:
            break
        # Advance with overlap, but always make progress
        new_start = end - overlap
        start = new_start if new_start > start else end

    return chunks


def chunk_pages(
    pages: list[dict],
    chunk_size: int = DEFAULT_CHUNK_SIZE,
    overlap: int = DEFAULT_OVERLAP,
) -> list[dict]:
    """Chunk extracted pages into retrievable units.

    Input:  [{"page": <int>, "text": <str>}, ...]  (from extractor/store)
    Output: [{"chunk_index": n, "page": <int>, "text": <str>}, ...]
    """
    chunks: list[dict] = []

    for page in pages:
        text = (page.get("text") or "").strip()
        if not text:
            continue

        for piece in _split_text(text, chunk_size, overlap):
            chunks.append(
                {
                    "chunk_index": len(chunks),
                    "page": page.get("page", 0),
                    "text": piece,
                }
            )
            if len(chunks) >= MAX_CHUNKS_PER_DOC:
                logger.warning(
                    "Chunk cap reached (%d) — truncating document",
                    MAX_CHUNKS_PER_DOC,
                )
                return chunks

    return chunks
