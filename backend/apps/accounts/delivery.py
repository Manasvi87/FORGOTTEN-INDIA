"""OTP generation and real Email / SMS delivery helpers."""

import base64
import json
import logging
import secrets
import urllib.parse
import urllib.request

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def generate_otp_code() -> str:
    """Return a cryptographically random 6-digit OTP."""
    return f"{secrets.randbelow(900000) + 100000}"


def mask_destination(destination: str, channel: str) -> str:
    """Mask an email or phone number for safe UI confirmation."""
    if channel == "email" and "@" in destination:
        local, domain = destination.split("@", 1)
        prefix = local[:2] if len(local) > 2 else local[:1]
        return f"{prefix}***@{domain}"
    digits = "".join(ch for ch in destination if ch.isdigit())
    if len(digits) >= 4:
        return f"******{digits[-4:]}"
    return "******"


def _post_json_email(url: str, headers: dict[str, str], payload: dict) -> None:
    """Send a JSON HTTPS request to an email API provider over port 443."""
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "ForgottenIndia/1.0",
            **headers,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310
        if resp.status >= 400:
            raise RuntimeError(f"Email API error ({resp.status})")


def send_otp_email(
    email: str,
    code: str,
    recipient_name: str = "",
    purpose: str = "reset",
) -> str:
    """
    Send the 6-digit OTP via HTTPS API (Brevo / Resend) or Django's EMAIL_BACKEND.

    `purpose` may be `'reset'` (password reset) or `'signup'` (email verification).
    """
    greeting = f"Namaste {recipient_name}," if recipient_name else "Namaste,"
    if purpose == "signup":
        subject = "Forgotten India — Verify Your Email (OTP)"
        action_note = (
            "Your 6-digit email verification code for creating your Forgotten India account "
            f"is: {code}\n\n"
            "This code expires in 5 minutes. If you did not try to create an account, "
            "you can safely ignore this message."
        )
    elif purpose == "email-change":
        subject = "Forgotten India — Confirm New Email (OTP)"
        action_note = (
            "Your 6-digit verification code to update your Forgotten India email address "
            f"is: {code}\n\n"
            "This code expires in 5 minutes. If you did not request this email change, "
            "you can safely ignore this message."
        )
    else:
        subject = "Forgotten India — Your Password Reset OTP"
        action_note = (
            f"Your 6-digit verification code for Forgotten India is: {code}\n\n"
            "This code expires in 5 minutes. If you did not request a password reset, "
            "you can safely ignore this message."
        )
    body = f"{greeting}\n\n{action_note}\n\n— Forgotten India Archive"

    brevo_key = getattr(settings, "BREVO_API_KEY", "").strip()
    if brevo_key:
        _post_json_email(
            "https://api.brevo.com/v3/smtp/email",
            {"api-key": brevo_key},
            {
                "sender": {"name": "Forgotten India", "email": settings.DEFAULT_FROM_EMAIL},
                "to": [{"email": email, "name": recipient_name or email}],
                "subject": subject,
                "textContent": body,
            },
        )
        return "brevo"

    resend_key = getattr(settings, "RESEND_API_KEY", "").strip()
    if resend_key:
        _post_json_email(
            "https://api.resend.com/emails",
            {"Authorization": f"Bearer {resend_key}"},
            {
                "from": f"Forgotten India <{settings.DEFAULT_FROM_EMAIL}>",
                "to": [email],
                "subject": subject,
                "text": body,
            },
        )
        return "resend"

    send_mail(
        subject=subject,
        message=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[email],
        fail_silently=False,
    )
    if "console" in settings.EMAIL_BACKEND.lower():
        return "console"
    return "smtp"


def send_otp_sms(phone_number: str, code: str) -> str:
    """
    Send the 6-digit OTP to a mobile number via Twilio when configured,
    or log clearly to the server console during local development.
    """
    sid = getattr(settings, "TWILIO_ACCOUNT_SID", "")
    token = getattr(settings, "TWILIO_AUTH_TOKEN", "")
    from_number = getattr(settings, "TWILIO_FROM_NUMBER", "")

    message = f"Forgotten India OTP: {code}. Valid for 5 minutes."

    if sid and token and from_number:
        url = f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json"
        payload = urllib.parse.urlencode(
            {
                "To": phone_number,
                "From": from_number,
                "Body": message,
            }
        ).encode("utf-8")
        auth_bytes = f"{sid}:{token}".encode("utf-8")
        auth_header = "Basic " + base64.b64encode(auth_bytes).decode("ascii")
        req = urllib.request.Request(
            url,
            data=payload,
            headers={"Authorization": auth_header},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310
            if resp.status >= 400:
                raise RuntimeError(f"SMS gateway error ({resp.status})")
        return "sms"

    logger.warning("[DEV SMS OTP] To: %s | Code: %s", phone_number, code)
    print(f"\n[DEV SMS OTP] To: {phone_number} | Message: {message}\n")
    return "console"
