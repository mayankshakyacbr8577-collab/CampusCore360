"""Document RAG retriever (Phase 4B2).

Pipeline: extracted pages (store.py) -> chunks (chunker.py) ->
Gemini embeddings (embedder.py) -> per-doc vectors.npy + chunks.json ->
cosine-similarity retrieval filtered by permission scope.

Security model:
- Retrieval requires BOTH: the document ID is in the Node-supplied
  allowed_document_ids (MongoDB-authoritative: status "ready" +
  visibility-filtered) AND Python meta.status == "indexed".
- Visibility/owner checks use meta stored at processing time, combined with
  the role-derived scope passed by the trusted Node backend.
- An empty allowlist means zero documents are retrievable (fail closed).
- MongoDB Document.status remains authoritative — this service only ever
  narrows what Node already permitted, never widens it.
"""

import json
import logging
import threading
import time
from pathlib import Path

import numpy as np

from app.rag import embedder, store
from app.utils.config import settings

logger = logging.getLogger("campuscore360-ai.rag")

INDEXED_STATUS = "indexed"

# Minimum cosine similarity for a chunk to count as a citation-worthy match.
# See calibration note at the retrieval filter below.
MIN_RELEVANCE_SCORE = 0.53

# Per-document cache: doc_id -> {mtime, vectors, chunks, meta}
_cache: dict[str, dict] = {}
_CACHE_TTL_SECONDS = 300  # re-stat files at most every 5 min per doc

# Per-document indexing locks — concurrent index requests for the SAME
# document serialize; different documents proceed independently.
# Intentionally per-process and retained for the service lifetime: entries
# are tiny (~64B/doc) and cleanup is avoided because removing a lock that a
# concurrent caller just fetched would introduce a race. If the service is
# ever scaled to multiple workers, indexing needs external coordination.
_index_locks: dict[str, threading.Lock] = {}
_index_locks_guard = threading.Lock()


def _get_index_lock(document_id: str) -> threading.Lock:
    with _index_locks_guard:
        lock = _index_locks.get(document_id)
        if lock is None:
            lock = threading.Lock()
            _index_locks[document_id] = lock
        return lock


def _doc_dir(document_id: str) -> Path:
    # Reuse store's traversal-safe resolution
    return store._doc_dir(document_id)


def _load_indexed_doc(document_id: str) -> dict | None:
    """Load vectors+chunks+meta for an indexed doc, with mtime-based caching."""
    try:
        doc_dir = _doc_dir(document_id)
    except ValueError:
        return None

    vectors_path = doc_dir / "vectors.npy"
    chunks_path = doc_dir / "chunks.json"
    meta_path = doc_dir / "meta.json"

    if not (vectors_path.exists() and chunks_path.exists() and meta_path.exists()):
        return None

    try:
        mtime = max(
            vectors_path.stat().st_mtime,
            chunks_path.stat().st_mtime,
            meta_path.stat().st_mtime,
        )
    except OSError:
        return None

    cached = _cache.get(document_id)
    if cached and cached["mtime"] == mtime and (time.time() - cached["ts"] < _CACHE_TTL_SECONDS):
        return cached

    try:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        if meta.get("status") != INDEXED_STATUS:
            _cache.pop(document_id, None)
            return None

        chunks = json.loads(chunks_path.read_text(encoding="utf-8"))
        vectors = np.load(vectors_path)

        if vectors.ndim != 2 or len(vectors) != len(chunks) or len(chunks) == 0:
            _cache.pop(document_id, None)
            return None

        # L2-normalize once so cosine similarity == dot product
        norms = np.linalg.norm(vectors, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        vectors = vectors / norms

        entry = {
            "mtime": mtime,
            "ts": time.time(),
            "vectors": vectors.astype(np.float32),
            "chunks": chunks,
            "meta": meta,
        }
        _cache[document_id] = entry
        return entry
    except (json.JSONDecodeError, OSError, ValueError) as e:
        logger.warning("Could not load index for %s: %s", document_id, e)
        _cache.pop(document_id, None)
        return None


def _iter_doc_ids() -> list[str]:
    root = Path(settings.upload_dir) / "docs"
    if not root.exists():
        return []
    return [d.name for d in root.iterdir() if d.is_dir()]


def _scope_allows(meta: dict, document_scope: str, user_id: str) -> bool:
    """Enforce document visibility for the requester's role-derived scope.

    document_scope values come from the trusted Node backend:
      admin    -> all indexed documents
      faculty  -> institution + staff + own private
      student  -> institution only
    """
    visibility = meta.get("visibility", "institution")
    owner_id = str(meta.get("owner_id") or "")

    if document_scope == "admin":
        return True
    if document_scope == "faculty":
        return visibility in ("institution", "staff") or (
            visibility == "private" and owner_id == str(user_id)
        )
    # student / unknown -> institution only (fail closed)
    return visibility == "institution"


async def index_document(document_id: str) -> dict:
    """Chunk + embed a stored document's pages into vectors.npy/chunks.json.

    Called by the Node backend after successful extraction. Updates
    meta.status to 'indexed' only on full success. Serialized per document
    via a threading lock so concurrent requests cannot interleave writes.
    """
    from app.rag import chunker

    lock = _get_index_lock(document_id)
    with lock:
        return _index_document_locked(document_id, chunker)


def _index_document_locked(document_id: str, chunker) -> dict:
    loaded = store.load_document(document_id)
    if not loaded:
        return {"status": "failed", "error": "No extracted pages found for document."}

    meta = loaded["meta"]
    if meta.get("status") not in ("extracted", "indexed", "processing"):
        return {
            "status": "failed",
            "error": f"Document is not in a indexable state ({meta.get('status')}).",
        }

    if not embedder.is_configured():
        return {"status": "failed", "error": "Embedding service is not configured."}

    chunks = chunker.chunk_pages(loaded["pages"])
    if not chunks:
        store.update_meta(document_id, status="index_failed", error="No chunks produced.")
        return {"status": "failed", "error": "Document produced no indexable chunks."}

    try:
        vectors = embedder.embed_texts([c["text"] for c in chunks])
    except Exception as e:
        logger.warning("Embedding failed for %s: %s", document_id, type(e).__name__)
        store.update_meta(document_id, status="index_failed", error="Embedding failed.")
        return {"status": "failed", "error": "Embedding failed — check Gemini quota/key."}

    import numpy as np

    doc_dir = _doc_dir(document_id)
    try:
        np.save(doc_dir / "vectors.npy", np.array(vectors, dtype=np.float32))
        (doc_dir / "chunks.json").write_text(
            json.dumps(chunks, ensure_ascii=False), encoding="utf-8"
        )
    except OSError as e:
        logger.error("Failed to write index for %s: %s", document_id, e)
        store.update_meta(document_id, status="index_failed", error="Index write failed.")
        return {"status": "failed", "error": "Could not persist index."}

    store.update_meta(
        document_id,
        status=INDEXED_STATUS,
        chunk_count=len(chunks),
        indexed_at=time.time(),
    )
    _cache.pop(document_id, None)

    return {"status": "indexed", "chunk_count": len(chunks)}


async def retrieve(
    question: str,
    document_scope: str,
    user_id: str,
    allowed_document_ids: list[str] | None = None,
    top_k: int = 5,
) -> list[dict]:
    """Return the most relevant chunks the requester is allowed to see.

    allowed_document_ids is the MongoDB-authoritative allowlist built by the
    Node backend (ready docs filtered by visibility). An empty/missing list
    means no document retrieval at all — fail closed.
    """
    allowed = set(allowed_document_ids or [])
    if not allowed:
        return []

    if not embedder.is_configured():
        return []

    try:
        qvec = np.array(embedder.embed_texts([question])[0], dtype=np.float32)
    except Exception as e:
        logger.warning("Query embedding failed: %s", type(e).__name__)
        return []

    norm = np.linalg.norm(qvec)
    if norm == 0:
        return []
    qvec = qvec / norm

    scored: list[tuple[float, dict, dict]] = []

    for doc_id in _iter_doc_ids():
        if doc_id not in allowed:
            continue
        entry = _load_indexed_doc(doc_id)
        if entry is None:
            continue
        meta = entry["meta"]
        if not _scope_allows(meta, document_scope, user_id):
            continue

        sims = entry["vectors"] @ qvec
        # Only consider genuinely relevant chunks. gemini-embedding-001
        # produces compressed cosine scores (~0.45-0.50 for unrelated text),
        # so the floor must sit well above the noise band. Calibrated
        # 2026-12-04 against the handbook corpus: relevant queries scored
        # 0.57-0.72, irrelevant queries peaked at 0.496 — 0.53 separates them.
        for idx in np.argsort(sims)[::-1][:top_k]:
            score = float(sims[idx])
            if score <= MIN_RELEVANCE_SCORE:
                break
            chunk = entry["chunks"][int(idx)]
            scored.append(
                (
                    score,
                    {
                        "document_id": doc_id,
                        "document": meta.get("filename", "document.pdf"),
                        "page": chunk.get("page", 0),
                        "text": chunk.get("text", ""),
                    },
                    meta,
                )
            )

    scored.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item, _ in scored[:top_k]]
