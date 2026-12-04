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

from app.models.schemas import DocumentProcessRequest, DocumentProcessResponse
from app.rag import extractor, store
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
