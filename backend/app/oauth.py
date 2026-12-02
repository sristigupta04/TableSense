import base64
import hashlib
import hmac
import logging
import os
import secrets

from datetime import timedelta
from typing import Literal
from urllib.parse import urlencode

import httpx
import jwt

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
)

from fastapi.responses import RedirectResponse

from pydantic import BaseModel, Field

from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import config

from .db import get_db
from .models import User
from .accounts import account

from .oauth_models import (
    SocialIdentity,
    OAuthAttempt,
)

from .security import (
    bearer_scheme,
    decode_token,
    issue_session,
    now_utc,
    record_activity,
)


router = APIRouter(prefix="/api/oauth")
logger = logging.getLogger("uvicorn.error")


# Google OAuth configuration

APP_ORIGIN = os.getenv(
    "APP_ORIGIN",
    "http://localhost:5173",
).rstrip("/")

GOOGLE_CLIENT_ID = os.getenv(
    "GOOGLE_CLIENT_ID", ""
)

GOOGLE_CLIENT_SECRET = os.getenv(
    "GOOGLE_CLIENT_SECRET", ""
)

GOOGLE_REDIRECT_URI = os.getenv(
    "GOOGLE_REDIRECT_URI", ""
)

GOOGLE_AUTHORIZE_URL = (
    "https://accounts.google.com/o/oauth2/v2/auth"
)

GOOGLE_TOKEN_URL = (
    "https://oauth2.googleapis.com/token"
)

GOOGLE_JWKS_URL = (
    "https://www.googleapis.com/oauth2/v3/certs"
)

google_keys = jwt.PyJWKClient(
    GOOGLE_JWKS_URL,
    timeout=10,
)


# Request models

class StartBody(BaseModel):
    mode: Literal["login", "link"] = "login"

    verifier: str = Field(
        min_length=43,
        max_length=128,
        pattern=r"^[A-Za-z0-9._~-]+$",
    )


class FinishBody(BaseModel):
    ticket: str = Field(
        min_length=32,
        max_length=128,
    )

    verifier: str = Field(
        min_length=43,
        max_length=128,
        pattern=r"^[A-Za-z0-9._~-]+$",
    )


# OAuth helpers

def digest(value: str) -> str:
    return hashlib.sha256(
        value.encode()
    ).hexdigest()


def pkce_challenge(verifier: str) -> str:
    hashed = hashlib.sha256(
        verifier.encode()
    ).digest()

    return (
        base64.urlsafe_b64encode(hashed)
        .decode()
        .rstrip("=")
    )


def google_configured() -> bool:
    if not config.AUTH_ENABLED:
        return False

    if not all([
        GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET,
        GOOGLE_REDIRECT_URI,
    ]):
        return False

    expected_redirect = (
        f"{APP_ORIGIN}/api/oauth/google/callback"
    )

    return GOOGLE_REDIRECT_URI == expected_redirect


def require_google():
    if not google_configured():
        raise HTTPException(
            503,
            "Google authentication is not configured",
        )


def authenticated_identity(credentials):
    if credentials is None:
        return None

    return decode_token(
        credentials.credentials
    )


def callback_redirect(**params):
    fragment = urlencode(params)

    return RedirectResponse(
        url=(
            f"{APP_ORIGIN}/auth/social/complete"
            f"#{fragment}"
        ),
        status_code=303,
        headers={
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
        },
    )


# Check available sign-in providers

@router.get("/providers")
def get_providers():
    return {
        "google": google_configured(),
        "apple": False,
    }


# Get connected accounts for the current user

@router.get("/connections")
def get_connections(
    user: User = Depends(account),
    db: Session = Depends(get_db),
):
    identities = db.scalars(
        select(SocialIdentity).where(
            SocialIdentity.user_id == user.id
        )
    ).all()

    return {
        identity.provider: {
            "connected": True,

            "connected_at": (
                identity.created_at.isoformat() + "Z"
            ),
        }

        for identity in identities
    }


# Start Google authentication

@router.post("/google/start")
def start_google(
    body: StartBody,
    credentials=Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    require_google()

    user_id = None
    session_id = None

    # Linking requires an existing authenticated account.

    if body.mode == "link":
        identity = authenticated_identity(
            credentials
        )

        if not identity:
            raise HTTPException(
                401,
                "Sign in to connect your Google account",
            )

        user = db.scalar(
            select(User).where(
                User.username == identity["username"]
            )
        )

        if user is None:
            raise HTTPException(
                404,
                "Account not found",
            )

        user_id = user.id
        session_id = identity["session_id"]

        existing = db.scalar(
            select(SocialIdentity).where(
                SocialIdentity.user_id == user_id,
                SocialIdentity.provider == "google",
            )
        )

        if existing:
            raise HTTPException(
                409,
                "Google account is already connected",
            )

    state = secrets.token_urlsafe(32)
    nonce = secrets.token_urlsafe(32)
    pkce = secrets.token_urlsafe(48)

    now = now_utc()

    # Remove expired authorization requests.

    db.execute(
        delete(OAuthAttempt).where(
            OAuthAttempt.expires_at <= now
        )
    )

    attempt = OAuthAttempt(
        state=state,
        provider="google",
        mode=body.mode,
        nonce=nonce,
        pkce=pkce,
        verifier_hash=digest(body.verifier),
        user_id=user_id,
        session_id=session_id,
        expires_at=now + timedelta(minutes=10),
        claimed=False,
        consumed=False,
    )

    db.add(attempt)
    db.commit()

    parameters = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "nonce": nonce,
        "prompt": "select_account",
        "code_challenge": pkce_challenge(pkce),
        "code_challenge_method": "S256",
    }

    return {
        "authorization_url": (
            GOOGLE_AUTHORIZE_URL
            + "?"
            + urlencode(parameters)
        ),
    }


# Exchange the Google authorization code.

def verify_google_identity(
    code: str,
    nonce: str,
    pkce: str,
) -> str:
    response = httpx.post(
        GOOGLE_TOKEN_URL,
        data={
            "code": code,
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "redirect_uri": GOOGLE_REDIRECT_URI,
            "grant_type": "authorization_code",
            "code_verifier": pkce,
        },
        timeout=15,
    )

    response.raise_for_status()

    token_data = response.json()

    id_token = token_data["id_token"]

    signing_key = (
        google_keys.get_signing_key_from_jwt(
            id_token
        )
    )

    claims = jwt.decode(
        id_token,
        signing_key.key,
        algorithms=["RS256"],
        audience=GOOGLE_CLIENT_ID,
        issuer=[
            "https://accounts.google.com",
            "accounts.google.com",
        ],
        options={
            "require": [
                "iss",
                "sub",
                "aud",
                "iat",
                "exp",
                "nonce",
            ]
        },
    )

    if claims["nonce"] != nonce:
        raise ValueError(
            "Invalid authentication nonce"
        )

    if (
        claims.get(
            "azp",
            GOOGLE_CLIENT_ID,
        ) != GOOGLE_CLIENT_ID
    ):
        raise ValueError(
            "Invalid authorized party"
        )

    subject = claims["sub"]

    if (
        not isinstance(subject, str)
        or not subject
        or len(subject) > 255
    ):
        raise ValueError(
            "Invalid Google account identity"
        )

    return subject


# Google redirects the browser to this endpoint.

@router.get("/google/callback")
def google_callback(
    state: str = "",
    code: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
):
    if not google_configured():
        return callback_redirect(
            error="Google authentication unavailable"
        )

    attempt = db.get(
        OAuthAttempt,
        state,
    )

    if (
        attempt is None
        or attempt.provider != "google"
        or attempt.expires_at <= now_utc()
        or attempt.claimed
    ):
        return callback_redirect(
            error="Invalid or expired authorization request"
        )

    nonce = attempt.nonce
    pkce = attempt.pkce

    # Claim the request atomically to prevent replay.

    claimed = db.execute(
        update(OAuthAttempt)
        .where(
            OAuthAttempt.state == state,
            OAuthAttempt.claimed.is_(False),
            OAuthAttempt.expires_at > now_utc(),
        )
        .values(claimed=True)
    )

    if claimed.rowcount != 1:
        db.rollback()

        return callback_redirect(
            error="Authorization request already used"
        )

    db.commit()

    if error or not code:
        return callback_redirect(
            error="Google sign-in was cancelled"
        )

    try:
        subject = verify_google_identity(
            code,
            nonce,
            pkce,
        )

    except httpx.HTTPStatusError as exc:
        logger.error(
            "Google token exchange failed. HTTP status: %s",
            exc.response.status_code,
        )
        return callback_redirect(
            error="Google authentication failed"
        )

    except (
        httpx.HTTPError,
        jwt.PyJWTError,
        ValueError,
        TypeError,
        KeyError,
        OSError,
    ) as exc:
        logger.error(
            "Google authentication failed: %s",
            type(exc).__name__,
        )
        return callback_redirect(
            error="Google authentication failed"
        )

    # Exchange a short-lived ticket instead of exposing a JWT
    # in the browser callback URL.

    ticket = secrets.token_urlsafe(32)

    result = db.execute(
        update(OAuthAttempt)
        .where(
            OAuthAttempt.state == state,
            OAuthAttempt.expires_at > now_utc(),
        )
        .values(
            subject=subject,
            ticket_hash=digest(ticket),
            expires_at=(
                now_utc() + timedelta(minutes=2)
            ),
        )
    )

    if result.rowcount != 1:
        db.rollback()

        return callback_redirect(
            error="Authorization request expired"
        )

    db.commit()

    return callback_redirect(ticket=ticket)


# Complete authentication and issue a TableSense session.

@router.post("/finish")
def finish_authentication(
    body: FinishBody,
    request: Request,
    credentials=Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    require_google()

    attempt = db.scalar(
        select(OAuthAttempt).where(
            OAuthAttempt.ticket_hash
            == digest(body.ticket),

            OAuthAttempt.provider == "google",

            OAuthAttempt.consumed.is_(False),

            OAuthAttempt.expires_at > now_utc(),
        )
    )

    if (
        attempt is None
        or not attempt.subject
        or not hmac.compare_digest(
            attempt.verifier_hash,
            digest(body.verifier),
        )
    ):
        raise HTTPException(
            400,
            "Invalid or expired authentication ticket",
        )

    user = None

    # Only the original authenticated session may
    # connect Google to an existing account.

    if attempt.mode == "link":
        identity = authenticated_identity(
            credentials
        )

        if (
            not identity
            or identity["session_id"] != attempt.session_id
        ):
            raise HTTPException(
                403,
                "Original authenticated session required",
            )

        user = db.get(
            User,
            attempt.user_id,
        )

        if (
            user is None
            or user.username != identity["username"]
        ):
            raise HTTPException(
                403,
                "Invalid account",
            )

    # Consume the ticket once.

    consumed = db.execute(
        update(OAuthAttempt)
        .where(
            OAuthAttempt.state == attempt.state,
            OAuthAttempt.consumed.is_(False),
            OAuthAttempt.expires_at > now_utc(),
        )
        .values(consumed=True)
    )

    if consumed.rowcount != 1:
        db.rollback()

        raise HTTPException(
            409,
            "Authentication ticket already used",
        )

    linked = db.scalar(
        select(SocialIdentity).where(
            SocialIdentity.provider == "google",
            SocialIdentity.subject == attempt.subject,
        )
    )

    device = request.headers.get(
        "user-agent", ""
    )[:300]


    # Connect Google to an existing TableSense account.

    if attempt.mode == "link":
        if linked and linked.user_id != user.id:
            db.commit()

            raise HTTPException(
                409,
                "Google account belongs to another TableSense account",
            )

        if not linked:
            db.add(
                SocialIdentity(
                    user_id=user.id,
                    provider="google",
                    subject=attempt.subject,
                    created_at=now_utc(),
                )
            )

            record_activity(
                db,
                user.id,
                "SOCIAL_ACCOUNT_LINKED",
                device,
            )

        try:
            db.commit()

        except IntegrityError:
            db.rollback()

            raise HTTPException(
                409,
                "Google account could not be connected",
            )

        return {
            "ok": True,
            "mode": "link",
        }


    # Sign in using a previously connected Google account.

    if linked is None:
        db.commit()

        raise HTTPException(
            409,
            "Sign in with your TableSense password first "
            "and connect Google from Account Security",
        )

    user = db.get(
        User,
        linked.user_id,
    )

    if user is None:
        db.commit()

        raise HTTPException(
            404,
            "Linked account not found",
        )

    if user.role not in {"manager", "waiter"}:
        db.commit()

        raise HTTPException(
            403,
            "Invalid account role",
        )

    # Reuse the existing session and activity mechanism.

    token = issue_session(
        db,
        user,
        device,
    )

    return {
        "ok": True,
        "mode": "login",
        "token": token,
        "username": user.username,
        "role": user.role,
    }