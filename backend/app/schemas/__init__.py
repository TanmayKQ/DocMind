from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Optional
from datetime import datetime
from uuid import UUID


class Token(BaseModel):
    access_token: str
    token_type: str


class UserCreate(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: UUID
    email: EmailStr
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class WorkspaceCreate(BaseModel):
    name: str


class WorkspaceResponse(BaseModel):
    id: UUID
    name: str
    user_id: UUID
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class DocumentResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    filename: str
    status: str
    error_message: Optional[str] = None
    page_count: Optional[int] = None
    uploaded_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ChatRequest(BaseModel):
    question: str


class MetricResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    question: str
    retrieval_latency_ms: int
    generation_latency_ms: int
    total_tokens: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
