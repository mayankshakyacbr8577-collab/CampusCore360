"""Document processing routes — PDF text extraction (Phase 4B1).

Called ONLY by the Node backend (shared-secret header). Node owns JWT/RBAC
and document metadata; this service extracts text, stores pages locally,
and returns processing status. Extracted text stays private to this service —
it is never exposed via any endpoint except through permission-scoped
retrieval (added in a later phase).
"""

import base64
import binascii
import logging

from fastapi import APIRouter, Depends, HTTPException

from app.models.schemas import (
    DocumentDeleteResponse,
    DocumentIdRequest,
    DocumentIndexResponse,
    DocumentProcessRequest,
    DocumentProcessResponse,
    DocumentStatusRequest,
    DocumentStatusResponse,
    DocumentSweepRequest,
    DocumentSweepResponse,
)
from app.rag import extractor, retriever, store
from app.utils.internal_auth import verify_internal_key

logger = logging.getLogger("campuscore360-ai.rag")

router = APIRouter()


@router.post(
    "/documents/process",
    response_model=DocumentProcessResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def process_document(req: DocumentProcessRequest):
    """Extract per-page text from an uploaded PDF and persist it."""
    try:
        pdf_bytes = base64.b64decode(req.pdf_base64, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=400, detail="Invalid base64 PDF payload.")

    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="Empty PDF payload.")

    result = extractor.extract_pdf_pages(pdf_bytes)

    # Persist whatever we extracted (pages may be empty for scanned/failed).
    # Meta carries visibility + owner so later retrieval stages can enforce
    # the same scoping rules as the Node document APIs.
    try:
        store.save_document(
            req.document_id,
            meta={
                "document_id": req.document_id,
                "filename": req.filename,
                "visibility": req.visibility,
                "owner_id": req.owner_id,
                "status": result["status"],
                "page_count": result["page_count"],
                "char_count": result["char_count"],
                "error": result["error"],
            },
            pages=result["pages"],
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid document_id.")
    except OSError as e:
        logger.error("Failed to store document %s: %s", req.document_id, e)
        raise HTTPException(
            status_code=500, detail="Document storage failed."
        )

    return DocumentProcessResponse(
        document_id=req.document_id,
        status=result["status"],
        page_count=result["page_count"],
        char_count=result["char_count"],
        error=result["error"],
    )


@router.post(
    "/documents/index",
    response_model=DocumentIndexResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def index_document(req: DocumentIdRequest):
    """Chunk + embed an extracted document into the vector store."""
    try:
        result = await retriever.index_document(req.document_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid document_id.")
    return DocumentIndexResponse(
        document_id=req.document_id,
        status=result.get("status", "failed"),
        chunk_count=result.get("chunk_count", 0),
        error=result.get("error", ""),
    )


@router.post(
    "/documents/delete",
    response_model=DocumentDeleteResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def delete_document(req: DocumentIdRequest):
    """Remove all extracted/indexed artifacts for a document."""
    try:
        deleted = store.delete_document(req.document_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid document_id.")
    return DocumentDeleteResponse(document_id=req.document_id, deleted=deleted)


@router.post(
    "/documents/status",
    response_model=DocumentStatusResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def set_document_status(req: DocumentStatusRequest):
    """Update processing status in meta (e.g. mark 'processing' during reprocess
    so stale indexes stop being retrievable immediately)."""
    try:
        store.update_meta(req.document_id, status=req.status)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid document_id.")
    return DocumentStatusResponse(document_id=req.document_id, status=req.status)


@router.post(
    "/documents/sweep",
    response_model=DocumentSweepResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def sweep_orphaned_documents(req: DocumentSweepRequest):
    """Remove orphaned document stores using the Node-authoritative ID set."""
    result = store.sweep_orphans(
        valid_ids=set(req.valid_document_ids),
        older_than_seconds=req.older_than_seconds,
    )
    return DocumentSweepResponse(**result)
