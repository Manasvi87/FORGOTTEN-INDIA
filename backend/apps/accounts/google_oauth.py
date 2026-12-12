"""Server-side verification helpers for Google Identity Services OAuth tokens."""

import json
import urllib.error
import urllib.parse
import urllib.request


class GoogleAuthVerificationError(Exception):
    """Raised when a Google access_token or ID credential cannot be verified."""


def _fetch_google_json(url: str, *, bearer_token: str | None = None) -> dict:
    headers = {"Accept": "application/json"}
    if bearer_token:
        headers["Authorization"] = f"Bearer {bearer_token}"
    req = urllib.request.Request(url, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310
            raw = resp.read().decode("utf-8")
            payload = json.loads(raw)
    except urllib.error.HTTPError as exc:
        raise GoogleAuthVerificationError("Google rejected the sign-in token. Please try again.") from exc
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as exc:
        raise GoogleAuthVerificationError("Could not reach Google to verify your login. Please try again.") from exc
    if not isinstance(payload, dict):
        raise GoogleAuthVerificationError("Unexpected response from Google verification service.")
    return payload


def _is_verified_flag(value: object) -> bool:
    return value is True or str(value).strip().lower() == "true"


def verify_google_oauth_payload(
    *,
    access_token: str = "",
    credential: str = "",
    expected_client_id: str = "",
) -> dict[str, str]:
    """Verify either a Google OAuth2 access_token or ID token against Google APIs."""
    client_id = (expected_client_id or "").strip()
    if not client_id:
        raise GoogleAuthVerificationError(
            "Google Sign-In is not configured yet (missing GOOGLE_OAUTH_CLIENT_ID)."
        )

    clean_access = (access_token or "").strip()
    clean_credential = (credential or "").strip()

    if clean_credential:
        query = urllib.parse.urlencode({"id_token": clean_credential})
        info = _fetch_google_json(f"https://oauth2.googleapis.com/tokeninfo?{query}")
        aud = str(info.get("aud") or "").strip()
        if aud != client_id:
            raise GoogleAuthVerificationError("Google sign-in token was issued for a different app.")
        email = str(info.get("email") or "").strip().lower()
        if not email or not _is_verified_flag(info.get("email_verified")):
            raise GoogleAuthVerificationError("Your Google account must have a verified email address.")
        full_name = str(info.get("name") or info.get("given_name") or email.split("@")[0]).strip()
        return {"email": email, "full_name": full_name}

    if clean_access:
        query = urllib.parse.urlencode({"access_token": clean_access})
        token_info = _fetch_google_json(f"https://oauth2.googleapis.com/tokeninfo?{query}")
        aud = str(token_info.get("aud") or "").strip()
        azp = str(token_info.get("azp") or "").strip()
        if client_id not in (aud, azp):
            raise GoogleAuthVerificationError("Google access token does not match this application.")

        profile = _fetch_google_json(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            bearer_token=clean_access,
        )
        email = str(profile.get("email") or token_info.get("email") or "").strip().lower()
        verified = _is_verified_flag(profile.get("email_verified")) or _is_verified_flag(
            token_info.get("email_verified")
        )
        if not email or not verified:
            raise GoogleAuthVerificationError("Your Google account must have a verified email address.")
        full_name = str(profile.get("name") or profile.get("given_name") or email.split("@")[0]).strip()
        return {"email": email, "full_name": full_name}

    raise GoogleAuthVerificationError("Missing Google credential or access token.")
