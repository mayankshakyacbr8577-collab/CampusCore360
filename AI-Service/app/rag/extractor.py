"""PDF text extraction via pypdf (pure Python — PyMuPDF's native DLL is
blocked by Windows Application Control on this machine).

Extracts text page-by-page, preserving page numbers for later citations.
Handles empty, scanned/image-only, encrypted and corrupt PDFs explicitly —
no OCR is attempted or invented.
"""

import io
import logging

from pypdf import PdfReader
from pypdf.errors import PdfReadError

logger = logging.getLogger("campuscore360-ai.rag")

# Extraction statuses returned to the Node backend.
STATUS_EXTRACTED = "extracted"
STATUS_EMPTY = "empty"                 # PDF has zero pages
STATUS_SCANNED = "scanned"             # pages exist but contain no text layer
STATUS_FAILED = "failed"               # corrupt / encrypted / unreadable

MAX_PAGES = 500          # sanity cap — protects against pathological PDFs
MAX_TEXT_CHARS = 2_000_000  # ~2MB of extracted text is plenty for RAG


def extract_pdf_pages(pdf_bytes: bytes) -> dict:
    """Extract per-page text from raw PDF bytes.

    Returns a dict:
      status      – one of STATUS_* constants
      page_count  – number of pages (0 for empty PDFs)
      pages       – [{"page": <1-based>, "text": <str>}]
      char_count  – total extracted characters
      error       – human-readable reason when status != extracted
    """
    result = {
        "status": STATUS_FAILED,
        "page_count": 0,
        "pages": [],
        "char_count": 0,
        "error": "",
    }

    if not pdf_bytes:
        result["error"] = "Empty file — no PDF data received."
        return result

    # pypdf parses lazily; corrupt files raise on read.
    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
    except PdfReadError as e:
        result["error"] = f"Corrupt or invalid PDF: {e}"
        return result
    except Exception as e:
        logger.warning("PDF parse failed: %s", type(e).__name__)
        result["error"] = "The file could not be parsed as a PDF."
        return result

    # Encrypted PDFs: try the empty password (common for "protected" docs),
    # otherwise report as unsupported rather than guessing.
    if reader.is_encrypted:
        try:
            decrypted = reader.decrypt("")
            if decrypted == 0:
                result["error"] = (
                    "PDF is password-protected and cannot be processed."
                )
                return result
        except Exception:
            result["error"] = (
                "PDF is encrypted and cannot be processed."
            )
            return result

    try:
        page_count = len(reader.pages)
    except Exception as e:
        result["error"] = f"Could not read PDF page tree: {type(e).__name__}"
        return result

    result["page_count"] = page_count

    if page_count == 0:
        result["status"] = STATUS_EMPTY
        result["error"] = "PDF contains no pages."
        return result

    if page_count > MAX_PAGES:
        result["error"] = f"PDF has {page_count} pages (max {MAX_PAGES} supported)."
        return result

    pages = []
    total_chars = 0
    try:
        for i, page in enumerate(reader.pages, start=1):
            try:
                text = page.extract_text() or ""
            except Exception:
                # A single bad page shouldn't kill the whole document
                text = ""
            text = text.strip()
            pages.append({"page": i, "text": text})
            total_chars += len(text)
            if total_chars > MAX_TEXT_CHARS:
                result["error"] = (
                    f"Extracted text exceeds {MAX_TEXT_CHARS} characters; "
                    "document is too large for processing."
                )
                return result
    except Exception as e:
        logger.warning("Page extraction failed: %s", type(e).__name__)
        result["error"] = "Text extraction failed partway through the document."
        return result

    result["pages"] = pages
    result["char_count"] = total_chars

    if total_chars == 0:
        # Pages exist but yield no text — image-only/scanned PDF.
        # We do NOT attempt OCR; report honestly.
        result["status"] = STATUS_SCANNED
        result["error"] = (
            "No extractable text found — this appears to be a scanned or "
            "image-only PDF. OCR is not supported."
        )
        return result

    result["status"] = STATUS_EXTRACTED
    return result
