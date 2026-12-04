"""Shared-secret auth for Node backend -> AI service calls.

Fail-closed: if AI_INTERNAL_SECRET is not configured, every call is rejected.
Comparison is constant-time (hmac.compare_digest).
"""

import hmac

from fastapi import Header, HTTPException

from app.utils.config import settings


async def verify_internal_key(x_ai_internal_key: str | None = Header(default=None)) -> None:
    """Reject direct/public calls — only the Node backend may invoke AI routes."""
    if (
        not settings.internal_auth_configured
        or not x_ai_internal_key
        or not hmac.compare_digest(x_ai_internal_key, settings.internal_secret)
    ):
        raise HTTPException(status_code=401, detail="Unauthorized.")
