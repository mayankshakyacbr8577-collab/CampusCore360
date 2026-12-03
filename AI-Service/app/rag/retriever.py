"""Document RAG retriever (SRS §13.2).

Planned pipeline: PDF upload → text extraction (PyMuPDF) → chunking →
embeddings → FAISS vector store → similarity retrieval → context for LLM.

Phase 2+. Do NOT expose unrestricted document access — retrieval must be
scoped by the requesting user's role/permissions (enforced by backend).
"""


class DocumentRetriever:
    def __init__(self):
        self._index = None  # FAISS index – built in Phase 2

    async def retrieve(self, question: str, user_context: dict, top_k: int = 5) -> list[dict]:
        """Return relevant document chunks for the user's permitted scope."""
        raise NotImplementedError("RAG retriever not implemented yet.")
