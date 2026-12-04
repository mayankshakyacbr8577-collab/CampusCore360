"""Persistent document store for extracted pages (Phase 4B1).

Layout under AI_UPLOAD_DIR/docs/:
    {document_id}/meta.json   – document metadata + processing status
    {document_id}/pages.json  – [{"page": n, "text": "..."}]

JSON files are used instead of a database/vector index because the AI service
is intentionally stateless apart from this artifact store; Phase 4B2 adds
embeddings on top of the same pages.json files.
"""

import json
import logging
import re
import shutil
from pathlib import Path

from app.utils.config import settings

logger = logging.getLogger("campuscore360-ai.rag")

_DOC_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def _docs_root() -> Path:
    root = Path(settings.upload_dir) / "docs"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _doc_dir(document_id: str) -> Path:
    # document_id comes from the trusted Node backend but is still validated —
    # never allow path traversal into arbitrary directories.
    if not _DOC_ID_RE.match(document_id or ""):
        raise ValueError("Invalid document_id")
    return _docs_root() / document_id


def save_document(document_id: str, meta: dict, pages: list[dict]) -> Path:
    """Persist extracted pages + metadata for a document."""
    doc_dir = _doc_dir(document_id)
    doc_dir.mkdir(parents=True, exist_ok=True)

    meta_path = doc_dir / "meta.json"
    meta_path.write_text(
        json.dumps(meta, indent=2, default=str), encoding="utf-8"
    )

    pages_path = doc_dir / "pages.json"
    pages_path.write_text(
        json.dumps(pages, ensure_ascii=False), encoding="utf-8"
    )

    logger.info(
        "Stored extracted document %s: %d pages", document_id, len(pages)
    )
    return doc_dir


def load_document(document_id: str) -> dict | None:
    """Load {meta, pages} for a document, or None if absent/corrupt."""
    try:
        doc_dir = _doc_dir(document_id)
    except ValueError:
        return None

    meta_path = doc_dir / "meta.json"
    pages_path = doc_dir / "pages.json"
    if not meta_path.exists() or not pages_path.exists():
        return None

    try:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        pages = json.loads(pages_path.read_text(encoding="utf-8"))
        return {"meta": meta, "pages": pages}
    except (json.JSONDecodeError, OSError):
        logger.warning("Corrupt document store entry: %s", document_id)
        return None


def update_meta(document_id: str, **fields) -> None:
    """Merge fields into a document's meta.json (e.g. status transitions)."""
    try:
        doc_dir = _doc_dir(document_id)
        meta_path = doc_dir / "meta.json"
        meta = (
            json.loads(meta_path.read_text(encoding="utf-8"))
            if meta_path.exists()
            else {}
        )
        meta.update(fields)
        meta_path.write_text(
            json.dumps(meta, indent=2, default=str), encoding="utf-8"
        )
    except (ValueError, json.JSONDecodeError, OSError) as e:
        logger.warning("Could not update meta for %s: %s", document_id, e)


def delete_document(document_id: str) -> bool:
    """Remove all stored artifacts for a document. Returns True if removed."""
    try:
        doc_dir = _doc_dir(document_id)
    except ValueError:
        return False
    if doc_dir.exists():
        shutil.rmtree(doc_dir, ignore_errors=True)
        return True
    return False


def sweep_orphans(valid_ids: set[str], older_than_seconds: int) -> dict:
    """Remove document directories not present in the Node-authoritative
    valid ID set, provided their newest file is older than the grace period.

    Never deletes a directory whose ID is in valid_ids — those may belong to
    documents that are processing, ready, or failed and still legitimately
    stored. Grace period protects in-flight extraction/index writes.
    """
    import time

    root = _docs_root()
    cutoff = time.time() - older_than_seconds
    scanned = removed = skipped_recent = 0

    for doc_dir in root.iterdir():
        if not doc_dir.is_dir():
            continue
        scanned += 1

        if doc_dir.name in valid_ids:
            continue

        # Grace: use the newest mtime of any file inside the directory so a
        # directory being actively written is never swept.
        try:
            newest = max(
                (p.stat().st_mtime for p in doc_dir.rglob("*") if p.is_file()),
                default=doc_dir.stat().st_mtime,
            )
        except OSError:
            newest = doc_dir.stat().st_mtime

        if newest > cutoff:
            skipped_recent += 1
            continue

        # Error-aware removal: only count as removed when the directory is
        # actually gone. A failed rmtree may leave partial files — the dir
        # is retried on the next maintenance run.
        try:
            shutil.rmtree(doc_dir)
        except OSError as e:
            logger.warning(
                "Failed to sweep orphaned document store %s: %s",
                doc_dir.name, e,
            )
            continue
        if doc_dir.exists():
            logger.warning(
                "Sweep incomplete for %s — will retry", doc_dir.name
            )
            continue
        removed += 1
        logger.info("Swept orphaned document store: %s", doc_dir.name)

    return {"scanned": scanned, "removed": removed, "skipped_recent": skipped_recent}
