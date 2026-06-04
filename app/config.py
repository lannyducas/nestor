import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    # ── Database ──────────────────────────────────────────────────────────────
    # Railway injects DATABASE_URL automatically for its managed Postgres.
    # Fall back to building the URI from individual vars for local dev.
    _database_url = os.getenv("DATABASE_URL")
    if _database_url:
        # Railway sometimes provides "postgres://" which SQLAlchemy requires as
        # "postgresql://" for the psycopg2 dialect.
        SQLALCHEMY_DATABASE_URI = _database_url.replace(
            "postgres://", "postgresql://", 1
        )
    else:
        _user     = os.getenv("POSTGRES_USER",     "nestor")
        _password = os.getenv("POSTGRES_PASSWORD", "nestorpassword")
        _host     = os.getenv("POSTGRES_HOST",     "localhost")
        _port     = os.getenv("POSTGRES_PORT",     "5432")
        _db       = os.getenv("POSTGRES_DB",       "nestor_db")
        SQLALCHEMY_DATABASE_URI = (
            f"postgresql://{_user}:{_password}@{_host}:{_port}/{_db}"
        )

    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # ── Sessions ──────────────────────────────────────────────────────────────
    SECRET_KEY = os.getenv("FLASK_SECRET_KEY", "dev-secret-change-me")
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "None" if os.getenv("FLASK_ENV") == "production" else "Lax"
    SESSION_COOKIE_SECURE   = os.getenv("FLASK_ENV") == "production"
    PERMANENT_SESSION_LIFETIME = 60 * 60 * 24 * 30  # 30 days

    # ── CORS ──────────────────────────────────────────────────────────────────
    # Space-separated list of allowed origins. In production set this to your
    # Vercel domain, e.g. "https://nestor.vercel.app".
    # Multiple origins: "https://nestor.vercel.app https://nestor-git-main.vercel.app"
    CORS_ORIGINS = [
        o.strip()
        for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split()
        if o.strip()
    ]
