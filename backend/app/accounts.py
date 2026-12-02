import hmac
import hashlib
import re

import secrets
from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from . import config
from .db import get_db
from .models import User
from .account_models import (
    AccountProfile,
    AccountActivity,
    AccountSession,
    StaffInvitation,
    EmailVerification,
)
from .security import current_user, hash_password, verify_password, now_utc, record_activity
from .email_service import (
    send_verification_email,
    EmailDeliveryError,
)
router = APIRouter(prefix="/api")
EMAIL = re.compile(r"[^\s@]+@[^\s@]+\.[^\s@]+")

class ProfileBody(BaseModel):
    full_name: str = Field(max_length=100)
    email: str = Field(max_length=254)
    phone: str = Field(max_length=25)
class RegisterBody(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    password: str = Field(min_length=8, max_length=128)
    invite_code: str = Field(min_length=1, max_length=200)
    verification_id: str = Field(default="", max_length=64)
class SendOTPBody(BaseModel):
    email: str = Field(max_length=254)
    invite_code: str = Field(min_length=1, max_length=200)


class VerifyOTPBody(BaseModel):
    verification_id: str = Field(min_length=1, max_length=64)
    code: str = Field(pattern=r"^[0-9]{6}$")


class ResendOTPBody(BaseModel):
    verification_id: str = Field(min_length=1, max_length=64)
    invite_code: str = Field(min_length=1, max_length=200)
class PasswordBody(BaseModel):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


def enabled():
    if not config.AUTH_ENABLED:
        raise HTTPException(403, "Authentication must be enabled")


def account(identity=Depends(current_user), db=Depends(get_db)):
    enabled()
    user = db.scalar(select(User).where(User.username == identity["username"]))
    if not user:
        raise HTTPException(404, "Account not found")
    return user


def device(request):
    return request.headers.get("user-agent", "")[:300]


def iso(value):
    return value.isoformat() + "Z"


def digest(code):
    return hashlib.sha256(code.encode()).hexdigest()

def otp_required():
    return config.EMAIL_ENABLED or config.IS_PRODUCTION


def ensure_otp_available():
    enabled()

    if not config.EMAIL_ENABLED or len(config.OTP_SECRET) < 32:
        raise HTTPException(503, "Email verification is unavailable")


def otp_digest(verification_id, code):
    return hmac.new(
        config.OTP_SECRET.encode(),
        f"{verification_id}:{code}".encode(),
        hashlib.sha256,
    ).hexdigest()


def generate_otp():
    return f"{secrets.randbelow(1_000_000):06d}"


def validate_invitation(db, invite_code):
    invitation = db.scalar(
        select(StaffInvitation)
        .where(
            StaffInvitation.code_hash == digest(invite_code.strip()),
            StaffInvitation.used_at.is_(None),
            StaffInvitation.expires_at > now_utc(),
        )
        .with_for_update()
    )

    if invitation is None:
        raise HTTPException(400, "Invalid or expired invitation")

    return invitation


def check_email_rate_limit(db, email):
    now = now_utc()

    recent = db.scalars(
        select(EmailVerification).where(
            EmailVerification.email == email,
            EmailVerification.created_at > now - timedelta(hours=1),
        )
    ).all()

    if any(
        (now - row.last_sent_at).total_seconds()
        < config.OTP_RESEND_SECONDS
        for row in recent
    ):
        raise HTTPException(429, "Please wait before requesting another code")

    total_sent = sum(1 + row.resend_count for row in recent)

    if total_sent >= 5:
        raise HTTPException(429, "Too many requests. Try again later")


def deliver_otp(email, code):
    try:
        send_verification_email(email, code)
    except EmailDeliveryError:
        raise HTTPException(
            503, "Unable to send verification code. Try again later"
        ) from None
def profile_json(user, row):
    return {"username": user.username, "role": user.role,
            **{key: getattr(row, key) if row else "" for key in ("full_name", "email", "phone")}}


@router.get("/profile")
def profile(user=Depends(account), db=Depends(get_db)):
    return profile_json(user, db.get(AccountProfile, user.id))


@router.put("/profile")
def save_profile(body: ProfileBody, request: Request, user=Depends(account), db=Depends(get_db)):
    fields = {key: value.strip() for key, value in body.model_dump().items()}
    if fields["email"] and not EMAIL.fullmatch(fields["email"]):
        raise HTTPException(422, "Invalid contact email")
    if fields["phone"] and not re.fullmatch(r"[+0-9() -]{7,25}", fields["phone"]):
        raise HTTPException(422, "Invalid phone number")
    row = db.get(AccountProfile, user.id)
    if row is None:
        row = AccountProfile(user_id=user.id)
        db.add(row)
    for key, value in fields.items():
        setattr(row, key, value)
    record_activity(db, user.id, "PROFILE_UPDATED", device(request))
    db.commit()
    return profile_json(user, row)


@router.get("/account/activity")
def activity(user=Depends(account), db=Depends(get_db)):
    rows = db.scalars(select(AccountActivity).where(AccountActivity.user_id == user.id)
                      .order_by(AccountActivity.created_at.desc(), AccountActivity.id.desc()).limit(100))
    return [{"id": row.id, "action": row.action, "device": row.device, "created_at": iso(row.created_at)} for row in rows]


@router.get("/account/sessions")
def sessions(user=Depends(account), identity=Depends(current_user), db=Depends(get_db)):
    rows = db.scalars(select(AccountSession).where(AccountSession.user_id == user.id,
                      AccountSession.revoked_at.is_(None), AccountSession.expires_at > now_utc())
                      .order_by(AccountSession.created_at.desc()))
    return [{"id": row.id, "device": row.device, "created_at": iso(row.created_at),
             "expires_at": iso(row.expires_at), "current": row.id == identity["session_id"]} for row in rows]


def revoke_all(db, user_id):
    db.execute(update(AccountSession).where(AccountSession.user_id == user_id,
               AccountSession.revoked_at.is_(None)).values(revoked_at=now_utc()))


@router.post("/account/password")
def password(body: PasswordBody, request: Request, user=Depends(account), db=Depends(get_db)):
    old = user.password_hash
    if not verify_password(body.current_password, old):
        raise HTTPException(400, "Current password is incorrect")
    if verify_password(body.new_password, old):
        raise HTTPException(400, "Choose a different password")
    result = db.execute(update(User).where(User.id == user.id, User.password_hash == old)
                        .values(password_hash=hash_password(body.new_password)))
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(409, "Password changed elsewhere")
    revoke_all(db, user.id)
    record_activity(db, user.id, "PASSWORD_CHANGED", device(request))
    db.commit()
    return {"ok": True}


@router.post("/account/sessions/revoke-all")
def signout_all(request: Request, user=Depends(account), db=Depends(get_db)):
    revoke_all(db, user.id)
    record_activity(db, user.id, "ALL_SESSIONS_REVOKED", device(request))
    db.commit()
    return {"ok": True}


@router.delete("/account/sessions/{sid}")
def signout_session(sid: str, request: Request, user=Depends(account), identity=Depends(current_user), db=Depends(get_db)):
    row = db.get(AccountSession, sid)
    if not row or row.user_id != user.id:
        raise HTTPException(404, "Session not found")
    if sid == identity["session_id"]:
        raise HTTPException(400, "Use Sign out for your current session")
    if row.revoked_at is None:
        row.revoked_at = now_utc()
        record_activity(db, user.id, "SESSION_REVOKED", device(request))
        db.commit()
    return {"ok": True}


@router.post("/logout")
def logout(request: Request, user=Depends(account), identity=Depends(current_user), db=Depends(get_db)):
    row = db.get(AccountSession, identity["session_id"])
    if row and row.revoked_at is None:
        row.revoked_at = now_utc()
        record_activity(db, user.id, "LOGOUT", device(request))
        db.commit()
    return {"ok": True}


@router.post("/invitations")
def invitation(request: Request, user=Depends(account), db=Depends(get_db)):
    if user.role != "manager":
        raise HTTPException(403, "Manager access required")
    code = secrets.token_urlsafe(32)
    expiry = now_utc() + timedelta(hours=24)
    db.add(StaffInvitation(code_hash=digest(code), created_by=user.id, expires_at=expiry))
    record_activity(db, user.id, "INVITATION_CREATED", device(request))
    db.commit()
    return {"invite_code": code, "expires_at": iso(expiry)}
@router.post("/auth/otp/send")
def send_otp(body: SendOTPBody, db=Depends(get_db)):
    ensure_otp_available()

    email = body.email.strip().lower()

    if not EMAIL.fullmatch(email):
        raise HTTPException(422, "Invalid email address")

    validate_invitation(db, body.invite_code)

    if db.scalar(select(User).where(User.username == email)):
        raise HTTPException(409, "Account already exists")

    check_email_rate_limit(db, email)

    now = now_utc()
    verification_id = secrets.token_urlsafe(32)
    code = generate_otp()

    verification = EmailVerification(
        id=verification_id,
        email=email,
        purpose="registration",
        code_hash=otp_digest(verification_id, code),
        created_at=now,
        last_sent_at=now,
        expires_at=now + timedelta(
            seconds=config.OTP_EXPIRY_SECONDS
        ),
        attempts=0,
        resend_count=0,
    )

    db.add(verification)
    db.commit()

    deliver_otp(email, code)

    return {
        "ok": True,
        "verification_id": verification_id,
        "expires_in": config.OTP_EXPIRY_SECONDS,
        "resend_after": config.OTP_RESEND_SECONDS,
    }


@router.post("/auth/otp/verify")
def verify_otp(body: VerifyOTPBody, db=Depends(get_db)):
    ensure_otp_available()

    row = db.scalar(
        select(EmailVerification)
        .where(EmailVerification.id == body.verification_id)
        .with_for_update()
    )

    now = now_utc()

    if (
        row is None
        or row.purpose != "registration"
        or row.used_at is not None
        or row.verified_at is not None
    ):
        raise HTTPException(400, "Invalid verification request")

    if row.expires_at <= now:
        raise HTTPException(400, "Verification code has expired")

    if row.attempts >= config.OTP_MAX_ATTEMPTS:
        raise HTTPException(429, "Too many incorrect attempts")

    expected = otp_digest(row.id, body.code)

    if not hmac.compare_digest(row.code_hash, expected):
        row.attempts += 1
        db.commit()

        raise HTTPException(400, "Incorrect verification code")

    # Rotate the challenge ID into a single-use registration proof.
    proof = secrets.token_urlsafe(32)

    row.id = proof
    row.verified_at = now
    row.code_hash = ""
    row.expires_at = now + timedelta(minutes=10)

    db.commit()

    return {
        "ok": True,
        "verified": True,
        "verification_id": proof,
    }


@router.post("/auth/otp/resend")
def resend_otp(body: ResendOTPBody, db=Depends(get_db)):
    ensure_otp_available()

    validate_invitation(db, body.invite_code)

    row = db.scalar(
        select(EmailVerification)
        .where(EmailVerification.id == body.verification_id)
        .with_for_update()
    )

    if (
        row is None
        or row.purpose != "registration"
        or row.used_at is not None
        or row.verified_at is not None
    ):
        raise HTTPException(400, "Invalid verification request")

    if row.resend_count >= config.OTP_MAX_RESENDS:
        raise HTTPException(429, "Resend limit reached")

    if row.attempts >= config.OTP_MAX_ATTEMPTS:
        raise HTTPException(429, "Verification attempt limit reached")

    now = now_utc()

    if row.created_at + timedelta(minutes=30) <= now:
        raise HTTPException(400, "Start a new verification request")

    check_email_rate_limit(db, row.email)

    code = generate_otp()
    email = row.email
    verification_id = row.id

    row.code_hash = otp_digest(verification_id, code)
    row.last_sent_at = now
    row.expires_at = now + timedelta(
        seconds=config.OTP_EXPIRY_SECONDS
    )
    row.resend_count += 1

    db.commit()

    deliver_otp(email, code)

    return {
        "ok": True,
        "verification_id": verification_id,
        "expires_in": config.OTP_EXPIRY_SECONDS,
        "resend_after": config.OTP_RESEND_SECONDS,
    }
@router.post("/register", status_code=201)
def register(
    body: RegisterBody,
    request: Request,
    db=Depends(get_db),
):
    enabled()

    email = body.username.strip().lower()

    if not EMAIL.fullmatch(email):
        raise HTTPException(422, "Invalid email")

    if db.scalar(select(User).where(User.username == email)):
        raise HTTPException(409, "Account already exists")

    now = now_utc()

    if otp_required():
        ensure_otp_available()

        if not body.verification_id:
            raise HTTPException(400, "Verify your email first")

        verification = db.execute(
            update(EmailVerification)
            .where(
                EmailVerification.id == body.verification_id,
                EmailVerification.email == email,
                EmailVerification.purpose == "registration",
                EmailVerification.verified_at.is_not(None),
                EmailVerification.used_at.is_(None),
                EmailVerification.expires_at > now,
            )
            .values(used_at=now)
        )

        if verification.rowcount != 1:
            db.rollback()

            raise HTTPException(
                400, "Invalid or expired email verification"
            )

    invitation = db.execute(
        update(StaffInvitation)
        .where(
            StaffInvitation.code_hash == digest(
                body.invite_code.strip()
            ),
            StaffInvitation.used_at.is_(None),
            StaffInvitation.expires_at > now,
        )
        .values(used_at=now)
    )

    if invitation.rowcount != 1:
        db.rollback()

        raise HTTPException(
            400, "Invalid, expired or used invitation"
        )

    try:
        user = User(
            username=email,
            password_hash=hash_password(body.password),
            role="waiter",
        )

        db.add(user)
        db.flush()

        db.add(
            AccountProfile(
                user_id=user.id,
                email=email,
                full_name="",
                phone="",
            )
        )

        record_activity(
            db,
            user.id,
            "ACCOUNT_CREATED",
            device(request),
        )

        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Account already exists")

    return {
        "ok": True,
        "username": email,
        "role": "waiter",
    }