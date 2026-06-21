from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.api.deps import get_db, get_current_user
from app.models import User, Workspace
from app.schemas import ChatRequest
from app.services.chat_service import generate_chat_response
from sse_starlette.sse import EventSourceResponse
from typing import Any, Dict
from uuid import UUID
import time

router = APIRouter()

# Simple in-memory token bucket rate limiting per user
rate_limit_store: Dict[str, Dict[str, Any]] = {}
RATE_LIMIT_TOKENS = 10
RATE_LIMIT_REFILL_RATE_SEC = 60  # 1 token per 60 seconds


def check_rate_limit(user_id: str):
    now = time.time()
    if user_id not in rate_limit_store:
        rate_limit_store[user_id] = {"tokens": RATE_LIMIT_TOKENS, "last_refill": now}

    store = rate_limit_store[user_id]

    # Refill tokens
    time_passed = now - store["last_refill"]
    refill = int(time_passed / RATE_LIMIT_REFILL_RATE_SEC)
    if refill > 0:
        store["tokens"] = min(RATE_LIMIT_TOKENS, store["tokens"] + refill)
        store["last_refill"] = now

    if store["tokens"] <= 0:
        raise HTTPException(
            status_code=429, detail="Rate limit exceeded. Please try again later."
        )

    store["tokens"] -= 1


@router.post("/{id}/chat")
async def chat(
    id: UUID,
    request: ChatRequest,
    req: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    check_rate_limit(str(current_user.id))

    stmt = select(Workspace).where(
        Workspace.id == id, Workspace.user_id == current_user.id
    )
    result = await db.execute(stmt)
    workspace = result.scalars().first()
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    return EventSourceResponse(generate_chat_response(id, request.question, db))
