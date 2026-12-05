"""API tests for user registration, email login, logout, and email OTP reset."""

import json
import re
from datetime import timedelta
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import EmailSignupOTP, PasswordResetOTP

User = get_user_model()


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class AccountsAndOTPTests(APITestCase):
    def test_register_login_me_and_logout_flow(self) -> None:
        # Unverified signup without OTP verification_token is rejected
        unverified = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Aarav Sharma",
                "email": "aarav@example.com",
                "password": "ArchivePassword123!",
                "confirm_password": "ArchivePassword123!",
            },
            format="json",
        )
        self.assertEqual(unverified.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(User.objects.count(), 0)

        # Request signup verification OTP
        otp_req = self.client.post(
            "/api/auth/signup/otp/request/",
            {"email": "aarav@example.com"},
            format="json",
        )
        self.assertEqual(otp_req.status_code, status.HTTP_200_OK)
        self.assertEqual(otp_req.data["channel"], "email")
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["aarav@example.com"])

        match = re.search(r"\b(\d{6})\b", mail.outbox[0].body)
        self.assertIsNotNone(match)
        signup_code = match.group(1)

        # Wrong OTP does not verify
        bad_otp = self.client.post(
            "/api/auth/signup/otp/verify/",
            {
                "email": "aarav@example.com",
                "otp": "000000" if signup_code != "000000" else "111111",
            },
            format="json",
        )
        self.assertEqual(bad_otp.status_code, status.HTTP_400_BAD_REQUEST)

        # Correct OTP verifies email and returns signed verification_token
        verify_res = self.client.post(
            "/api/auth/signup/otp/verify/",
            {"email": "aarav@example.com", "otp": signup_code},
            format="json",
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        verification_token = verify_res.data["verification_token"]

        # Mismatched confirm_password is rejected even with valid verification_token
        mismatch = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Aarav Sharma",
                "email": "aarav@example.com",
                "password": "ArchivePassword123!",
                "confirm_password": "DifferentPassword123!",
                "verification_token": verification_token,
            },
            format="json",
        )
        self.assertEqual(mismatch.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(User.objects.count(), 0)

        # Registration succeeds once email OTP is verified and passwords match
        reg = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Aarav Sharma",
                "email": "aarav@example.com",
                "password": "ArchivePassword123!",
                "confirm_password": "ArchivePassword123!",
                "verification_token": verification_token,
            },
            format="json",
        )
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        self.assertIn("token", reg.data)
        self.assertEqual(reg.data["user"]["email"], "aarav@example.com")
        self.assertEqual(User.objects.count(), 1)
        self.assertEqual(EmailSignupOTP.objects.count(), 0)

        # Requesting signup OTP for already-registered email is rejected
        dup_otp = self.client.post(
            "/api/auth/signup/otp/request/",
            {"email": "aarav@example.com"},
            format="json",
        )
        self.assertEqual(dup_otp.status_code, status.HTTP_400_BAD_REQUEST)

        # Authenticated /me/ works with token
        token = reg.data["token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")
        me = self.client.get("/api/auth/me/")
        self.assertEqual(me.status_code, status.HTTP_200_OK)
        self.assertEqual(me.data["user"]["full_name"], "Aarav Sharma")

        # Logout deletes token
        logout = self.client.post("/api/auth/logout/")
        self.assertEqual(logout.status_code, status.HTTP_200_OK)
        me_after = self.client.get("/api/auth/me/")
        self.assertEqual(me_after.status_code, status.HTTP_401_UNAUTHORIZED)

        # Clear logged-out token header before making anonymous auth calls
        self.client.credentials()

        # Website registration requires email
        missing_email = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Meera Nair",
                "password": "ArchivePassword123!",
                "confirm_password": "ArchivePassword123!",
            },
            format="json",
        )
        self.assertEqual(missing_email.status_code, status.HTTP_400_BAD_REQUEST)

        # Website login uses email and password
        login = self.client.post(
            "/api/auth/login/",
            {"email": "aarav@example.com", "password": "ArchivePassword123!"},
            format="json",
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        self.assertIn("token", login.data)

    def test_otp_sent_to_email_and_resets_password(self) -> None:
        user = User.objects.create_user(
            email="maya@example.com",
            password="OldPassword123!",
            full_name="Maya Joshi",
            phone_number="+91 91234 56789",
        )

        resp = self.client.post(
            "/api/auth/otp/request/",
            {"contact": "maya@example.com"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["channel"], "email")
        self.assertNotIn("otp", resp.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["maya@example.com"])

        match = re.search(r"\b(\d{6})\b", mail.outbox[0].body)
        self.assertIsNotNone(match)
        otp_code = match.group(1)

        # Wrong OTP fails
        bad = self.client.post(
            "/api/auth/otp/verify-reset/",
            {
                "contact": "maya@example.com",
                "otp": "000000" if otp_code != "000000" else "111111",
                "new_password": "NewPassword456!",
            },
            format="json",
        )
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        # Correct OTP resets password
        ok = self.client.post(
            "/api/auth/otp/verify-reset/",
            {
                "contact": "maya@example.com",
                "otp": otp_code,
                "new_password": "NewPassword456!",
            },
            format="json",
        )
        self.assertEqual(ok.status_code, status.HTTP_200_OK)

        user.refresh_from_db()
        self.assertTrue(user.check_password("NewPassword456!"))
        self.assertFalse(user.check_password("OldPassword123!"))

        # Reusing the same OTP fails
        reuse = self.client.post(
            "/api/auth/otp/verify-reset/",
            {
                "contact": "maya@example.com",
                "otp": otp_code,
                "new_password": "AnotherPassword789!",
            },
            format="json",
        )
        self.assertEqual(reuse.status_code, status.HTTP_400_BAD_REQUEST)

    def test_otp_requires_email_and_rejects_expired_otp(self) -> None:
        user = User.objects.create_user(
            email="kabir@example.com",
            password="InitialPassword123!",
            full_name="Kabir Verma",
            phone_number="+91 99887 76655",
        )

        # Phone numbers are rejected cleanly on the email-only OTP endpoint
        phone_resp = self.client.post(
            "/api/auth/otp/request/",
            {"contact": "9988776655"},
            format="json",
        )
        self.assertEqual(phone_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Requesting with email succeeds and sends via email
        resp = self.client.post(
            "/api/auth/otp/request/",
            {"contact": "kabir@example.com"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["channel"], "email")
        match = re.search(r"\b(\d{6})\b", mail.outbox[0].body)
        self.assertIsNotNone(match)
        sent_code = match.group(1)

        # Expired OTP is rejected
        otp_obj = PasswordResetOTP.objects.filter(user=user, is_used=False).first()
        self.assertIsNotNone(otp_obj)
        otp_obj.expires_at = timezone.now() - timedelta(seconds=1)
        otp_obj.save(update_fields=["expires_at"])

        expired = self.client.post(
            "/api/auth/otp/verify-reset/",
            {
                "contact": "kabir@example.com",
                "otp": sent_code,
                "new_password": "FreshPassword999!",
            },
            format="json",
        )
        self.assertEqual(expired.status_code, status.HTTP_400_BAD_REQUEST)

    def test_custom_user_config_has_empty_required_fields_and_optional_email(self) -> None:
        self.assertEqual(User.USERNAME_FIELD, "full_name")
        self.assertEqual(User.REQUIRED_FIELDS, [])
        su = User.objects.create_superuser(
            full_name="Archive Admin",
            password="SuperSecretPassword123!",
        )
        self.assertTrue(su.is_superuser)
        self.assertIsNone(su.email)

    def test_https_email_api_delivery_and_error_handling(self) -> None:
        User.objects.create_user(
            email="rhea@example.com",
            password="ArchivePassword123!",
            full_name="Rhea Sen",
        )

        mock_resp = MagicMock()
        mock_resp.status = 201
        mock_resp.__enter__.return_value = mock_resp

        with (
            override_settings(BREVO_API_KEY="xkeysib-test", RESEND_API_KEY="", DEFAULT_FROM_EMAIL="sender@example.com"),
            patch("urllib.request.urlopen", return_value=mock_resp) as mock_open,
        ):
            res_brevo = self.client.post(
                "/api/auth/otp/request/",
                {"contact": "rhea@example.com"},
                format="json",
            )
            self.assertEqual(res_brevo.status_code, status.HTTP_200_OK)
            self.assertEqual(res_brevo.data["delivery_mode"], "brevo")
            req = mock_open.call_args[0][0]
            self.assertEqual(req.full_url, "https://api.brevo.com/v3/smtp/email")
            body = json.loads(req.data.decode("utf-8"))
            self.assertEqual(body["to"][0]["email"], "rhea@example.com")

        with (
            override_settings(BREVO_API_KEY="", RESEND_API_KEY="re_test", DEFAULT_FROM_EMAIL="sender@example.com"),
            patch("urllib.request.urlopen", side_effect=OSError("blocked")),
        ):
            res_err = self.client.post(
                "/api/auth/otp/request/",
                {"contact": "rhea@example.com"},
                format="json",
            )
            self.assertEqual(res_err.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
            self.assertIn("BREVO_API_KEY", res_err.data["detail"])
