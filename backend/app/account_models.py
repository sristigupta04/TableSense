from datetime import datetime
from sqlalchemy import DateTime, ForeignKey, String, Integer
from sqlalchemy.orm import Mapped, mapped_column
from .db import Base

class AccountProfile(Base):
    __tablename__ = "account_profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    full_name: Mapped[str] = mapped_column(String(100), default="")
    email: Mapped[str] = mapped_column(String(254), default="")
    phone: Mapped[str] = mapped_column(String(25), default="")

class AccountActivity(Base):
    __tablename__ = "account_activity"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    action: Mapped[str] = mapped_column(String(40))
    device: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime)

class AccountSession(Base):
    __tablename__ = "account_sessions"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    device: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

class StaffInvitation(Base):
    __tablename__ = "staff_invitations"
    code_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

class EmailVerification(Base):
    __tablename__ = "email_verifications"

    id: Mapped[str] = mapped_column(
        String(64), primary_key=True
    )

    email: Mapped[str] = mapped_column(
        String(254), index=True
    )

    purpose: Mapped[str] = mapped_column(
        String(30), default="registration"
    )

    code_hash: Mapped[str] = mapped_column(String(64))

    created_at: Mapped[datetime] = mapped_column(DateTime)

    expires_at: Mapped[datetime] = mapped_column(DateTime)

    last_sent_at: Mapped[datetime] = mapped_column(DateTime)

    attempts: Mapped[int] = mapped_column(
        Integer, default=0
    )

    resend_count: Mapped[int] = mapped_column(
        Integer, default=0
    )

    verified_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True
    )

    used_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True
    )