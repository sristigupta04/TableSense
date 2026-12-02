
"""Authentication: PBKDF2 password hashes + JWT."""

import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, Header, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import config
from .db import SessionLocal
from .models import User
from .account_models import AccountSession, AccountActivity
from sqlalchemy import select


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


def now_utc():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def password_version(password_hash):
    return hmac.new(config.JWT_SECRET.encode(), password_hash.encode(), hashlib.sha256).hexdigest()


def record_activity(db, user_id, action, device=""):
    db.add(AccountActivity(user_id=user_id, action=action, device=device[:300], created_at=now_utc()))


def issue_session(db, user, device="", hours=12):
    now = now_utc()
    expiry = now + timedelta(hours=hours)
    sid = secrets.token_hex(24)
    db.add(AccountSession(id=sid, user_id=user.id, device=device[:300], created_at=now, expires_at=expiry))
    record_activity(db, user.id, "LOGIN_SUCCESS", device)
    token = jwt.encode({"sub": user.username, "role": user.role, "jti": sid,
                        "pv": password_version(user.password_hash),
                        "exp": expiry.replace(tzinfo=timezone.utc)}, config.JWT_SECRET, algorithm="HS256")
    db.commit()
    return token


def make_token(username: str, role: str, hours: int = 12) -> str:
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == username, User.role == role))
        if user is None:
            raise ValueError("Unknown user")
        return issue_session(db, user, hours=hours)


def decode_token(token: str) -> dict | None:
    try:
        data = jwt.decode(token, config.JWT_SECRET, algorithms=["HS256"],
                          options={"require": ["sub", "role", "jti", "pv", "exp"]})
        if not all(
            isinstance(data[key],str)
            for key in ("sub", "role", "jti", "pv")
        ):
            return None
    except jwt.InvalidTokenError:
        return None
    with SessionLocal() as db:
        session = db.get(AccountSession, data["jti"])
        if not session or session.revoked_at or session.expires_at <= now_utc():
            return None
        user = db.get(User, session.user_id)
        if not user or user.username != data["sub"] or user.role != data["role"]:
            return None
        if not hmac.compare_digest(password_version(user.password_hash), data["pv"]):
            return None
        return {"username": user.username, "role": user.role, "session_id": session.id}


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

    expected_key = config.INGEST_API_KEY
    if not expected_key:
      return  # No key required if not set in config.
    if not x_api_key or not hmac.compare_digest(x_api_key.encode(), expected_key.encode()):
        raise HTTPException(
            status_code=401,
            detail="Bad API key"
        )
    
