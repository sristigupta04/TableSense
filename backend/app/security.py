
"""Authentication: PBKDF2 password hashes + JWT."""

import hashlib
import hmac
import os
import time

import jwt
from fastapi import Depends, Header, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import config


# Registers Bearer authentication in FastAPI Swagger UI.
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(pw: str, salt: str | None = None) -> str:
    salt = salt or os.urandom(16).hex()

    h = hashlib.pbkdf2_hmac(
        "sha256",
        pw.encode(),
        bytes.fromhex(salt),
        120_000
    ).hex()

    return f"{salt}${h}"


def verify_password(pw: str, stored: str) -> bool:
    try:
        salt, _ = stored.split("$", 1)
        return hmac.compare_digest(hash_password(pw, salt), stored)
    except (ValueError, TypeError):
        return False


def make_token(username: str, role: str, hours: int = 12) -> str:
    payload = {
        "sub": username,
        "role": role,
        "exp": int(time.time()) + hours * 3600
    }

    return jwt.encode(
        payload,
        config.JWT_SECRET,
        algorithm="HS256"
    )


def decode_token(token: str) -> dict | None:
    try:
        data = jwt.decode(
            token,
            config.JWT_SECRET,
            algorithms=["HS256"]
        )

        return {
            "username": data["sub"],
            "role": data["role"]
        }

    except Exception:
        return None


def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme)
) -> dict:

    if not config.AUTH_ENABLED:
        return {
            "username": "dev",
            "role": "manager"
        }

    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Login required"
        )

    user = decode_token(credentials.credentials)

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    return user


def require_role(*roles: str):
    def dep(user: dict = Depends(current_user)) -> dict:

        if user["role"] not in roles:
            raise HTTPException(
                status_code=403,
                detail="Not allowed for your role"
            )

        return user

    return dep


def check_ingest_key(
    x_api_key: str | None = Header(None)
):
    if config.INGEST_API_KEY and x_api_key != config.INGEST_API_KEY:
        raise HTTPException(
            status_code=401,
            detail="Bad API key"
        )
