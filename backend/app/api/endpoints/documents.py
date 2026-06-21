from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.api.deps import get_db, get_current_user
from app.models import User, Workspace, Document
from app.schemas import DocumentResponse
from app.services.ingestion import process_document
from typing import Any, List
from uuid import UUID

router = APIRouter()


@router.post("/{id}/documents", response_model=DocumentResponse, status_code=202)
async def upload_document(
    id: UUID,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    # Verify workspace belongs to user
    stmt = select(Workspace).where(
        Workspace.id == id, Workspace.user_id == current_user.id
    )
    result = await db.execute(stmt)
    workspace = result.scalars().first()
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    if not file.filename.endswith(".pdf") and not file.filename.endswith(".txt"):
        raise HTTPException(
            status_code=400, detail="Only PDF and TXT files are allowed"
        )

    doc = Document(workspace_id=id, filename=file.filename)
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    filepath = f"uploads/{doc.id}_{doc.filename}"
    with open(filepath, "wb") as f:
        f.write(await file.read())

    background_tasks.add_task(process_document, str(doc.id))

    return doc


@router.get("/{id}/documents", response_model=List[DocumentResponse])
async def get_documents(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    stmt = select(Workspace).where(
        Workspace.id == id, Workspace.user_id == current_user.id
    )
    result = await db.execute(stmt)
    if not result.scalars().first():
        raise HTTPException(status_code=404, detail="Workspace not found")

    stmt = (
        select(Document)
        .where(Document.workspace_id == id)
        .order_by(Document.uploaded_at.desc())
    )
    result = await db.execute(stmt)
    return result.scalars().all()
