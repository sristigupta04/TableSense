"""Environment-based configuration for TableSense."""

import os
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parents[1]
DATA_DIR = BASE_DIR.parent / "data"


def _load_dotenv():
    env_file = PROJECT_DIR / ".env"

    if not env_file.is_file():
        return

    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()

        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()

        if value.startswith(("'", '"')) and value.endswith(value[0]):
            value = value[1:-1]
        else:
            value = value.split(" #", 1)[0].strip()

        if key and value:
            os.environ.setdefault(key, value)


def _get_bool(name, default=False):
    value = os.getenv(name)

    if value is None:
        return default

    return value.strip().lower() in ("true", "1", "yes", "on")


def _get_int(name, default, minimum=None, maximum=None):
    value = os.getenv(name, str(default))

    try:
        number = int(value)
    except ValueError:
        raise RuntimeError(f"{name} must be an integer.") from None

    if minimum is not None and number < minimum:
        raise RuntimeError(f"{name} must be at least {minimum}.")

    if maximum is not None and number > maximum:
        raise RuntimeError(f"{name} must not exceed {maximum}.")

    return number


_load_dotenv()


# Application environment

APP_ENV = os.getenv("APP_ENV", "development").strip().lower()

IS_PRODUCTION = (
    APP_ENV == "production"
    or _get_bool("RENDER")
)


# Database

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()

if not DATABASE_URL:
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    DATABASE_URL = f"sqlite:///{DATA_DIR / 'tablesense.db'}"

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace(
        "postgres://",
        "postgresql://",
        1,
    )


# Authentication

AUTH_ENABLED = _get_bool("AUTH_ENABLED", IS_PRODUCTION)

JWT_SECRET = os.getenv(
    "JWT_SECRET",
    "change-me-in-production",
)

SEED_USERS = _get_bool("SEED_USERS", True)

MANAGER_PASSWORD = os.getenv(
    "MANAGER_PASSWORD",
    "manager123",
)

WAITER_PASSWORD = os.getenv(
    "WAITER_PASSWORD",
    "waiter123",
)

INGEST_API_KEY = os.getenv("INGEST_API_KEY", "")


# Frontend connection

APP_ORIGIN = os.getenv(
    "APP_ORIGIN",
    "http://localhost:5173",
).strip().rstrip("/")

CORS_ORIGINS = os.getenv(
    "CORS_ORIGINS",
    f"{APP_ORIGIN},http://127.0.0.1:5173",
)


# Google authentication

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")

GOOGLE_CLIENT_SECRET = os.getenv(
    "GOOGLE_CLIENT_SECRET",
    "",
)

GOOGLE_REDIRECT_URI = os.getenv(
    "GOOGLE_REDIRECT_URI",
    "",
)
# Email delivery

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = _get_int("SMTP_PORT", 587, minimum=1, maximum=65535)

SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")

SMTP_FROM_EMAIL = os.getenv(
    "SMTP_FROM_EMAIL",
    SMTP_USERNAME,
)

SMTP_FROM_NAME = os.getenv("SMTP_FROM_NAME", "TableSense")

SMTP_USE_TLS = _get_bool("SMTP_USE_TLS", True)

EMAIL_ENABLED = _get_bool("EMAIL_ENABLED", False)


# Email verification

OTP_SECRET = os.getenv("OTP_SECRET", "")

OTP_LENGTH = 6

OTP_EXPIRY_SECONDS = _get_int(
    "OTP_EXPIRY_SECONDS", 300, minimum=60
)

OTP_RESEND_SECONDS = _get_int(
    "OTP_RESEND_SECONDS", 60, minimum=30
)

OTP_MAX_ATTEMPTS = _get_int(
    "OTP_MAX_ATTEMPTS", 5, minimum=1
)

OTP_MAX_RESENDS = _get_int(
    "OTP_MAX_RESENDS", 3, minimum=0
)

# Push notifications

VAPID_PRIVATE_KEY = os.getenv("VAPID_PRIVATE_KEY", "")
VAPID_PUBLIC_KEY = os.getenv("VAPID_PUBLIC_KEY", "")

VAPID_SUBJECT = os.getenv(
    "VAPID_SUBJECT",
    "mailto:admin@example.com",
)


# Restaurant configuration

LOCAL_UTC_OFFSET_MIN = _get_int(
    "LOCAL_UTC_OFFSET_MIN",
    330,
    minimum=-720,
    maximum=840,
)

ALERT_CHECK_SECONDS = _get_int(
    "ALERT_CHECK_SECONDS",
    5,
    minimum=1,
)

LAYOUT_FILE = Path(
    os.getenv(
        "LAYOUT_FILE",
        str(BASE_DIR / "layout.json"),
    )
)

FORECAST_FILE = Path(
    os.getenv(
        "FORECAST_FILE",
        str(DATA_DIR / "forecast.json"),
    )
)


DEFAULT_SETTINGS = {
    "service_due_minutes": 5,
    "clearing_alert_minutes": 2,
    "escalate_minutes": 3,
    "tables_per_waiter": 4,
    "open_hour": 11,
    "close_hour": 22,
}


def _validate_production_settings():
    if not IS_PRODUCTION:
        return

    errors = []

    if not AUTH_ENABLED:
        errors.append("AUTH_ENABLED must be true.")

    if (
        len(JWT_SECRET) < 32
        or JWT_SECRET == "change-me-in-production"
    ):
        errors.append(
            "JWT_SECRET must contain at least 32 characters."
        )

    if not INGEST_API_KEY.strip():
        errors.append("INGEST_API_KEY is required.")

    if SEED_USERS:
        if (
            MANAGER_PASSWORD == "manager123"
            or len(MANAGER_PASSWORD) < 12
        ):
            errors.append(
                "Set a strong MANAGER_PASSWORD."
            )

        if (
            WAITER_PASSWORD == "waiter123"
            or len(WAITER_PASSWORD) < 12
        ):
            errors.append(
                "Set a strong WAITER_PASSWORD."
            )

    if not APP_ORIGIN.startswith("https://"):
        errors.append(
            "APP_ORIGIN must use HTTPS in production."
        )

    if errors:
        raise RuntimeError(
            "Invalid production configuration:\n"
            + "\n".join(errors)
        )


_validate_production_settings()