import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.db.init_db import init_db
from app.api.endpoints import auth, workspaces, documents, chat, metrics

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize DB (in production you would rely on Alembic)
    try:
        await init_db()
    except Exception as e:
        logger.error(f"Failed to initialize database: {e}")
    yield
    # Cleanup code here if needed


app = FastAPI(title="DocMind API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["Auth"])
app.include_router(workspaces.router, prefix="/workspaces", tags=["Workspaces"])
app.include_router(documents.router, prefix="/workspaces", tags=["Documents"])
app.include_router(chat.router, prefix="/workspaces", tags=["Chat"])
app.include_router(metrics.router, prefix="/metrics", tags=["Metrics"])


@app.get("/health")
def health_check():
    return {"status": "ok"}
