"""Central config – env vars for the AI service.

Secrets (GEMINI_API_KEY etc.) live ONLY in this service's .env — never in
React, never committed.
"""

import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

load_dotenv()


@dataclass
class Settings:
    # Render injects PORT; AI_SERVICE_PORT is the local-dev override.
    port: int = int(
        os.getenv("PORT") or os.getenv("AI_SERVICE_PORT") or "8000"
    )
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
    cors_origins: list[str] = field(
        default_factory=lambda: [
            o.strip()
            for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:5174").split(",")
            if o.strip()
        ]
    )
    faiss_index_path: str = os.getenv("FAISS_INDEX_PATH", "./data/faiss.index")
    upload_dir: str = os.getenv("AI_UPLOAD_DIR", "./data/uploads")
    # Shared secret that authenticates Node backend -> this service.
    # Must match Backend/.env AI_INTERNAL_SECRET. Server-side only.
    internal_secret: str = os.getenv("AI_INTERNAL_SECRET", "")

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def internal_auth_configured(self) -> bool:
        return bool(self.internal_secret)


settings = Settings()
