"""Chat routes – Campus AI Assistant endpoint.

Node backend calls this with a verified UserContext (JWT + RBAC already
enforced upstream). This service trusts that payload because it is only
reachable through the backend's authenticated proxy (shared-secret header).
"""

from fastapi import APIRouter, Depends, HTTPException

from app.models.schemas import ChatRequest, ChatResponse
from app.services import gemini_service
from app.utils.internal_auth import verify_internal_key

router = APIRouter()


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
