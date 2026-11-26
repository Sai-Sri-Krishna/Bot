"""
Database connection and session management for NEC AI FastAPI backend.
Connects to the same PostgreSQL instance as Spring Boot.
"""
import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

_ROOT_ENV_LOCAL = Path(__file__).resolve().parent.parent / ".env.local"
_LOCAL_ENV_LOCAL = Path(__file__).resolve().parent / ".env.local"
if _ROOT_ENV_LOCAL.exists():
    load_dotenv(_ROOT_ENV_LOCAL, override=False)
if _LOCAL_ENV_LOCAL.exists():
    load_dotenv(_LOCAL_ENV_LOCAL, override=False)
load_dotenv(override=False)

# Prefer Neon pooled DATABASE_URL when provisioned, else fallback to DB_URL / local Postgres
DATABASE_URL = (
    os.getenv("DATABASE_URL")
    or os.getenv("DB_URL")
    or "postgresql://postgres:Password@localhost:5432/nec_ai_db"
)
# psycopg3 uses postgresql+psycopg:// prefix for SQLAlchemy
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)

engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_recycle=300)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
