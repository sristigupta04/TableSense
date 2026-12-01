from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)

from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


# External accounts linked to existing TableSense users.

class SocialIdentity(Base):
    __tablename__ = "social_identities"

    __table_args__ = (
        UniqueConstraint("provider", "subject"),
        UniqueConstraint("user_id", "provider"),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True
    )

    provider: Mapped[str] = mapped_column(
        String(20)
    )

    subject: Mapped[str] = mapped_column(
        String(255)
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime
    )


# Temporary authorization requests for secure OAuth login.

class OAuthAttempt(Base):
    __tablename__ = "oauth_attempts"

    state: Mapped[str] = mapped_column(
        String(100),
        primary_key=True
    )

    provider: Mapped[str] = mapped_column(
        String(20)
    )

    mode: Mapped[str] = mapped_column(
        String(10)
    )

    nonce: Mapped[str] = mapped_column(
        String(100)
    )

    pkce: Mapped[str] = mapped_column(
        String(128)
    )

    verifier_hash: Mapped[str] = mapped_column(
        String(64)
    )

    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True
    )

    session_id: Mapped[str | None] = mapped_column(
        String(64),
        nullable=True
    )

    subject: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    ticket_hash: Mapped[str | None] = mapped_column(
        String(64),
        unique=True,
        nullable=True
    )

    claimed: Mapped[bool] = mapped_column(
        Boolean,
        default=False
    )

    consumed: Mapped[bool] = mapped_column(
        Boolean,
        default=False
    )

    expires_at: Mapped[datetime] = mapped_column(
        DateTime,
        index=True
    )