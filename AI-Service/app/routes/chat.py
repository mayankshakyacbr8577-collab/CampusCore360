"""Chat routes – Campus AI Assistant endpoint.

Node backend calls this with a verified UserContext (JWT + RBAC already
enforced upstream). This service trusts that payload because it is only
reachable through the backend's authenticated proxy (shared-secret header).
"""

import hmac

from fastapi import APIRouter, Depends, Header, HTTPException

from app.models.schemas import ChatRequest, ChatResponse
from app.services import gemini_service
from app.utils.config import settings

router = APIRouter()


async def verify_internal_key(x_ai_internal_key: str | None = Header(default=None)) -> None:
    """Reject direct/public calls — only the Node backend may invoke AI routes.

    Compares the shared secret in constant time. If the service has no secret
    configured, all calls are rejected (fail closed).
    """
    if (
        not settings.internal_auth_configured
        or not x_ai_internal_key
        or not hmac.compare_digest(x_ai_internal_key, settings.internal_secret)
    ):
        raise HTTPException(status_code=401, detail="Unauthorized.")


@router.post("/chat", response_model=ChatResponse, dependencies=[Depends(verify_internal_key)])
async def chat(req: ChatRequest):
    if not gemini_service.is_configured():
        raise HTTPException(
            status_code=503,
            detail="Campus AI is not configured yet (missing GEMINI_API_KEY).",
        )

    ctx = req.user_context
    try:
        reply = await gemini_service.generate(
            prompt=req.message,
            role=ctx.role,
            context=req.erp_context or "",
            history=[m.model_dump() for m in req.history],
        )
    except PermissionError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except TimeoutError as e:
        raise HTTPException(status_code=504, detail=str(e)) from e
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e

    return ChatResponse(reply=reply)
