"""Development settings for local work."""

import os

from .base import *  # noqa: F403, F401
from .base import BASE_DIR, postgres_db_config

DEBUG = os.environ.get("DJANGO_DEBUG", "True").lower() in ("1", "true", "yes")

_db_engine = os.environ.get("DB_ENGINE", "postgresql").lower()
if _db_engine == "sqlite":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }
else:
    DATABASES = {
        "default": postgres_db_config(),
    }

if DEBUG:
    CORS_ALLOWED_ORIGINS = list(
        dict.fromkeys(
            [
                *CORS_ALLOWED_ORIGINS,
                "http://127.0.0.1:4173",
                "http://127.0.0.1:5173",
                "http://127.0.0.1:5174",
                "http://127.0.0.1:5175",
            ]
        )
    )
