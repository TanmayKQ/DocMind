from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.api.deps import get_db, get_current_user
from app.models import User, QueryLog, Workspace
from typing import Any, Dict

router = APIRouter()


@router.get("", response_model=Dict[str, Any])
async def get_metrics(
    db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
) -> Any:
    # Verify user workspaces
    stmt_ws = select(Workspace.id).where(Workspace.user_id == current_user.id)
    ws_result = await db.execute(stmt_ws)
    workspace_ids = ws_result.scalars().all()

    if not workspace_ids:
        return {"aggregates": {}, "recent_queries": []}

    stmt_recent = (
        select(QueryLog)
        .where(QueryLog.workspace_id.in_(workspace_ids))
        .order_by(QueryLog.created_at.desc())
        .limit(20)
    )
    recent_res = await db.execute(stmt_recent)
    recent_queries = recent_res.scalars().all()

    stmt_agg = select(
        func.avg(QueryLog.retrieval_latency_ms).label("avg_retrieval"),
        func.avg(QueryLog.generation_latency_ms).label("avg_generation"),
        func.avg(QueryLog.total_tokens).label("avg_tokens"),
        func.count(QueryLog.id).label("total_queries"),
    ).where(QueryLog.workspace_id.in_(workspace_ids))

    agg_res = await db.execute(stmt_agg)
    agg = agg_res.mappings().first()

    return {
        "aggregates": {
            "avg_retrieval_latency_ms": int(agg["avg_retrieval"] or 0),
            "avg_generation_latency_ms": int(agg["avg_generation"] or 0),
            "avg_tokens": int(agg["avg_tokens"] or 0),
            "total_queries": agg["total_queries"] or 0,
        },
        "recent_queries": recent_queries,
    }
