"""OTP generation and real Email / SMS delivery helpers."""

import base64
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


def send_otp_email(email: str, code: str, recipient_name: str = "") -> str:
    """
    Send the 6-digit OTP via Django's configured email backend.

    Returns 'smtp' when delivered over SMTP or 'console' when using Django's dev console backend.
    """
    greeting = f"Namaste {recipient_name}," if recipient_name else "Namaste,"
    subject = "Forgotten India — Your Password Reset OTP"
    body = (
        f"{greeting}\n\n"
        f"Your 6-digit verification code for Forgotten India is: {code}\n\n"
        "This code expires in 5 minutes. If you did not request a password reset, "
        "you can safely ignore this message.\n\n"
        "— Forgotten India Archive"
    )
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
