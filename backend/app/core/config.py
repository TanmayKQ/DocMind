import os
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql+asyncpg://docmind:docmindpassword@localhost:5433/docmind",
    )
    JWT_SECRET: str = os.getenv("JWT_SECRET", "supersecretkey-change-in-production")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

    model_config = {
        "env_file": (".env", "../.env"),
        "extra": "ignore"
    }


settings = Settings()
