import logging
import re
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from . import config


logger = logging.getLogger(__name__)


class EmailDeliveryError(Exception):
    pass


def send_email(
    recipient: str,
    subject: str,
    text: str,
    html: str | None = None,
) -> None:
    if not config.EMAIL_ENABLED:
        raise EmailDeliveryError("Email delivery is not enabled.")

    if not all([
        config.SMTP_HOST,
        config.SMTP_USERNAME,
        config.SMTP_PASSWORD,
        config.SMTP_FROM_EMAIL,
    ]):
        raise EmailDeliveryError("Email configuration is incomplete.")

    if not config.SMTP_USE_TLS:
        raise EmailDeliveryError("Secure email delivery requires TLS.")

    recipient = recipient.strip()

    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", recipient):
        raise EmailDeliveryError("Invalid recipient email address.")

    message = EmailMessage()

    message["From"] = formataddr((
        config.SMTP_FROM_NAME,
        config.SMTP_FROM_EMAIL,
    ))

    message["To"] = recipient
    message["Subject"] = subject

    message.set_content(text)

    if html:
        message.add_alternative(html, subtype="html")

    context = ssl.create_default_context()

    try:
        if config.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(
                config.SMTP_HOST,
                config.SMTP_PORT,
                timeout=15,
                context=context,
            ) as server:
                server.login(
                    config.SMTP_USERNAME,
                    config.SMTP_PASSWORD,
                )
                server.send_message(message)
        else:
            with smtplib.SMTP(
                config.SMTP_HOST,
                config.SMTP_PORT,
                timeout=15,
            ) as server:
                server.ehlo()
                server.starttls(context=context)
                server.ehlo()

                server.login(
                    config.SMTP_USERNAME,
                    config.SMTP_PASSWORD,
                )

                server.send_message(message)

    except (smtplib.SMTPException, OSError) as error:
        logger.warning(
            "Email delivery failed: %s",
            type(error).__name__,
        )

        raise EmailDeliveryError(
            "Unable to send email. Please try again."
        ) from error


def send_verification_email(
    recipient: str,
    code: str,
) -> None:
    if not re.fullmatch(r"[0-9]{6}", code):
        raise ValueError("Invalid verification code.")

    expiry = config.OTP_EXPIRY_SECONDS

    subject = "Verify your email | TableSense"

    text = (
        "Welcome to TableSense!\n\n"
        f"Your verification code is: {code}\n\n"
        f"This code expires in {expiry} seconds.\n"
        "Do not share this code with anyone.\n\n"
        "If you did not request this verification, "
        "you can safely ignore this email.\n\n"
        "TableSense Team"
    )

    html = f"""
    <!DOCTYPE html>
    <html lang="en">
    <body style="
        margin:0;
        padding:30px 15px;
        background:#f5f6f8;
        font-family:Arial,sans-serif;
        color:#1f2937;
    ">
        <div style="
            max-width:480px;
            margin:auto;
            background:#ffffff;
            border-radius:16px;
            padding:32px;
        ">
            <h1 style="
                color:#f97316;
                text-align:center;
                font-size:26px;
            ">
                TableSense
            </h1>

            <h2 style="
                text-align:center;
                font-size:22px;
            ">
                Verify your email
            </h2>

            <p style="
                color:#6b7280;
                text-align:center;
                line-height:1.6;
            ">
                Use the verification code below to
                continue setting up your account.
            </p>

            <div style="
                background:#fff7ed;
                border:1px solid #fed7aa;
                border-radius:12px;
                padding:24px 10px;
                margin:28px 0;
                text-align:center;
                font-size:34px;
                font-weight:bold;
                letter-spacing:8px;
                color:#ea580c;
            ">
                {code}
            </div>

            <p style="
                text-align:center;
                color:#6b7280;
                font-size:14px;
            ">
                This code expires in {expiry} seconds.
            </p>

            <p style="font-size:14px;line-height:1.6;">
                Never share your verification code
                with anyone.
            </p>

            <p style="
                font-size:13px;
                color:#6b7280;
                line-height:1.6;
            ">
                If you did not request this code,
                you can safely ignore this email.
            </p>

            <hr style="
                border:0;
                border-top:1px solid #e5e7eb;
                margin:24px 0;
            ">

            <p style="
                font-size:12px;
                color:#9ca3af;
                text-align:center;
            ">
                © 2026 TableSense. All rights reserved.
            </p>
        </div>
    </body>
    </html>
    """

    send_email(
        recipient=recipient,
        subject=subject,
        text=text,
        html=html,
    )