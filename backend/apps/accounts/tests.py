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
from rest_framework.authtoken.models import Token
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

    def test_user_can_delete_own_account_after_password_confirmation(self) -> None:
        user = User.objects.create_user(
            email="delete_me@example.com",
            password="DeletePass123!",
            full_name="Meera Patel",
        )
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        wrong_pw = self.client.post(
            "/api/auth/me/delete/",
            {"password": "WrongPassword999!"},
            format="json",
        )
        self.assertEqual(wrong_pw.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

        deleted = self.client.post(
            "/api/auth/me/delete/",
            {"password": "DeletePass123!"},
            format="json",
        )
        self.assertEqual(deleted.status_code, status.HTTP_200_OK)
        self.assertFalse(User.objects.filter(pk=user.pk).exists())

        # Token is invalidated and login no longer works
        self.assertEqual(self.client.get("/api/auth/me/").status_code, status.HTTP_401_UNAUTHORIZED)
        self.client.credentials()
        login_res = self.client.post(
            "/api/auth/login/",
            {"email": "delete_me@example.com", "password": "DeletePass123!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_total_users_ban_and_suspend_controls(self) -> None:
        admin_user = User.objects.create_superuser(
            full_name="Site Owner",
            email="owner@example.com",
            password="OwnerPassword123!",
        )
        member = User.objects.create_user(
            full_name="Rohan Verma",
            email="rohan@example.com",
            password="MemberPassword123!",
        )
        admin_token = Token.objects.create(user=admin_user)
        member_token = Token.objects.create(user=member)

        # Non-admin member cannot view or moderate users
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {member_token.key}")
        self.assertEqual(
            self.client.get("/api/auth/admin/users/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(f"/api/auth/admin/users/{admin_user.pk}/ban/", {}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin views total registered users and metrics
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {admin_token.key}")
        overview = self.client.get("/api/auth/admin/users/")
        self.assertEqual(overview.status_code, status.HTTP_200_OK)
        self.assertEqual(overview.data["total_users"], 2)
        self.assertEqual(overview.data["active_users"], 2)
        self.assertEqual(overview.data["banned_users"], 0)
        self.assertEqual(overview.data["suspended_users"], 0)

        # Admin cannot ban self
        self_ban = self.client.post(f"/api/auth/admin/users/{admin_user.pk}/ban/", {}, format="json")
        self.assertEqual(self_ban.status_code, status.HTTP_400_BAD_REQUEST)

        # Admin suspends member for 24h
        suspend_res = self.client.post(
            f"/api/auth/admin/users/{member.pk}/suspend/",
            {"hours": 24, "reason": "Spamming debates"},
            format="json",
        )
        self.assertEqual(suspend_res.status_code, status.HTTP_200_OK)
        self.assertTrue(suspend_res.data["user"]["is_suspended"])
        self.assertFalse(Token.objects.filter(user=member).exists())

        # Suspended member cannot authenticate or reset password
        self.client.credentials()
        suspended_login = self.client.post(
            "/api/auth/login/",
            {"email": "rohan@example.com", "password": "MemberPassword123!"},
            format="json",
        )
        self.assertEqual(suspended_login.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("suspended", str(suspended_login.data).lower())

        # Admin lifts suspension -> member can sign in again
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {admin_token.key}")
        unsuspend_res = self.client.post(
            f"/api/auth/admin/users/{member.pk}/unsuspend/",
            {},
            format="json",
        )
        self.assertEqual(unsuspend_res.status_code, status.HTTP_200_OK)
        self.client.credentials()
        ok_login = self.client.post(
            "/api/auth/login/",
            {"email": "rohan@example.com", "password": "MemberPassword123!"},
            format="json",
        )
        self.assertEqual(ok_login.status_code, status.HTTP_200_OK)

        # Admin permanently bans member
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {admin_token.key}")
        ban_res = self.client.post(
            f"/api/auth/admin/users/{member.pk}/ban/",
            {"reason": "Abusive behavior"},
            format="json",
        )
        self.assertEqual(ban_res.status_code, status.HTTP_200_OK)
        self.assertTrue(ban_res.data["user"]["is_banned"])
        stats_after_ban = self.client.get("/api/auth/admin/users/").data
        self.assertEqual(stats_after_ban["banned_users"], 1)

        self.client.credentials()
        banned_login = self.client.post(
            "/api/auth/login/",
            {"email": "rohan@example.com", "password": "MemberPassword123!"},
            format="json",
        )
        self.assertEqual(banned_login.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("banned", str(banned_login.data).lower())

        # Test superuser created WITHOUT email can still log in cleanly via full_name and manage users
        no_email_owner = User.objects.create_superuser(
            full_name="Archive Owner",
            password="OwnerNoEmail123!",
        )
        self.assertIsNone(no_email_owner.email)
        no_email_login = self.client.post(
            "/api/auth/login/",
            {"email": "Archive Owner", "password": "OwnerNoEmail123!"},
            format="json",
        )
        self.assertEqual(no_email_login.status_code, status.HTTP_200_OK)
        self.assertTrue(no_email_login.data["user"]["is_superuser"])
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {no_email_login.data['token']}")
        owner_panel = self.client.get("/api/auth/admin/users/")
        self.assertEqual(owner_panel.status_code, status.HTTP_200_OK)
        self.assertEqual(owner_panel.data["total_users"], 3)

    def test_forgot_password_more_than_six_attempts_auto_suspends_for_24_hours(self) -> None:
        user = User.objects.create_user(
            email="forgetful@example.com",
            password="InitialPassword123!",
            full_name="Devansh Rao",
        )
        Token.objects.create(user=user)

        # Attempts 1..6 succeed cleanly
        for attempt in range(1, 7):
            res = self.client.post(
                "/api/auth/otp/request/",
                {"contact": "forgetful@example.com"},
                format="json",
            )
            self.assertEqual(res.status_code, status.HTTP_200_OK, msg=f"Attempt {attempt} failed")

        user.refresh_from_db()
        self.assertEqual(user.forgot_password_attempts, 6)
        self.assertFalse(user.is_currently_suspended())

        # Attempt 7 (> 6) automatically suspends for 24 hours and invalidates session
        seventh = self.client.post(
            "/api/auth/otp/request/",
            {"contact": "forgetful@example.com"},
            format="json",
        )
        self.assertEqual(seventh.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("suspended", str(seventh.data["detail"]).lower())

        user.refresh_from_db()
        self.assertTrue(user.is_currently_suspended())
        self.assertFalse(Token.objects.filter(user=user).exists())
        remaining = user.suspended_until - timezone.now()
        self.assertGreater(remaining, timedelta(hours=23, minutes=58))
        self.assertLessEqual(remaining, timedelta(hours=24, minutes=1))

        # Login is blocked while 24h auto-suspension is active
        blocked_login = self.client.post(
            "/api/auth/login/",
            {"email": "forgetful@example.com", "password": "InitialPassword123!"},
            format="json",
        )
        self.assertEqual(blocked_login.status_code, status.HTTP_400_BAD_REQUEST)

        # After 24h passes, user is automatically unlocked and window resets
        User.objects.filter(pk=user.pk).update(
            suspended_until=timezone.now() - timedelta(minutes=1),
            forgot_password_window_start=timezone.now() - timedelta(hours=25),
        )
        unlocked_res = self.client.post(
            "/api/auth/otp/request/",
            {"contact": "forgetful@example.com"},
            format="json",
        )
        self.assertEqual(unlocked_res.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.forgot_password_attempts, 1)

    def test_edit_profile_avatar_username_and_otp_email_change(self) -> None:
        user = User.objects.create_user(
            email="original@example.com",
            password="UserPass123!",
            full_name="Arjun Verma",
        )
        User.objects.create_user(
            email="taken@example.com",
            password="OtherPass123!",
            full_name="Existing Member",
        )
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        # Unknown/arbitrary avatar IDs are rejected
        bad_avatar = self.client.patch(
            "/api/auth/me/",
            {"avatar_id": "https://evil.example/pic.png"},
            format="json",
        )
        self.assertEqual(bad_avatar.status_code, status.HTTP_400_BAD_REQUEST)

        # Duplicate username is rejected
        dup_name = self.client.patch(
            "/api/auth/me/",
            {"full_name": "Existing Member"},
            format="json",
        )
        self.assertEqual(dup_name.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid avatar preset and new unique username update cleanly
        updated = self.client.patch(
            "/api/auth/me/",
            {"full_name": "Arjun K.", "avatar_id": "shiva-nandi"},
            format="json",
        )
        self.assertEqual(updated.status_code, status.HTTP_200_OK)
        self.assertEqual(updated.data["user"]["full_name"], "Arjun K.")
        self.assertEqual(updated.data["user"]["avatar_id"], "shiva-nandi")

        # Email cannot change to an already-used address
        dup_email_otp = self.client.post(
            "/api/auth/me/email/otp/request/",
            {"new_email": "taken@example.com"},
            format="json",
        )
        self.assertEqual(dup_email_otp.status_code, status.HTTP_400_BAD_REQUEST)

        # Request OTP to a valid unused new email
        mail.outbox.clear()
        otp_req = self.client.post(
            "/api/auth/me/email/otp/request/",
            {"new_email": "arjun.new@example.com"},
            format="json",
        )
        self.assertEqual(otp_req.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["arjun.new@example.com"])
        match = re.search(r"\b(\d{6})\b", mail.outbox[0].body)
        self.assertIsNotNone(match)
        otp_code = match.group(1)

        # Wrong OTP does not change email
        wrong_verify = self.client.post(
            "/api/auth/me/email/otp/verify/",
            {
                "new_email": "arjun.new@example.com",
                "otp": "000000" if otp_code != "000000" else "111111",
                "new_password": "BrandNewPassword123!",
                "confirm_password": "BrandNewPassword123!",
            },
            format="json",
        )
        self.assertEqual(wrong_verify.status_code, status.HTTP_400_BAD_REQUEST)
        user.refresh_from_db()
        self.assertEqual(user.email, "original@example.com")

        # Changing email without providing a new password or reusing current password fails
        no_pw = self.client.post(
            "/api/auth/me/email/otp/verify/",
            {"new_email": "arjun.new@example.com", "otp": otp_code},
            format="json",
        )
        self.assertEqual(no_pw.status_code, status.HTTP_400_BAD_REQUEST)

        same_pw = self.client.post(
            "/api/auth/me/email/otp/verify/",
            {
                "new_email": "arjun.new@example.com",
                "otp": otp_code,
                "new_password": "UserPass123!",
                "confirm_password": "UserPass123!",
            },
            format="json",
        )
        self.assertEqual(same_pw.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid OTP + new password updates both email and password and rotates token
        ok_verify = self.client.post(
            "/api/auth/me/email/otp/verify/",
            {
                "new_email": "arjun.new@example.com",
                "otp": otp_code,
                "new_password": "BrandNewPassword123!",
                "confirm_password": "BrandNewPassword123!",
            },
            format="json",
        )
        self.assertEqual(ok_verify.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_verify.data["user"]["email"], "arjun.new@example.com")
        self.assertTrue(ok_verify.data.get("token"))
        user.refresh_from_db()
        self.assertEqual(user.email, "arjun.new@example.com")
        self.assertTrue(user.check_password("BrandNewPassword123!"))

        # Signed-in user can also request & verify OTP to change password via dedicated endpoints
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {ok_verify.data['token']}")
        mail.outbox.clear()
        pw_otp_req = self.client.post("/api/auth/me/password/otp/request/", {}, format="json")
        self.assertEqual(pw_otp_req.status_code, status.HTTP_200_OK)
        self.assertEqual(mail.outbox[0].to, ["arjun.new@example.com"])
        pw_match = re.search(r"\b(\d{6})\b", mail.outbox[0].body)
        self.assertIsNotNone(pw_match)
        pw_code = pw_match.group(1)

        pw_ok = self.client.post(
            "/api/auth/me/password/otp/verify/",
            {
                "otp": pw_code,
                "new_password": "FinalRotatedPassword456!",
                "confirm_password": "FinalRotatedPassword456!",
            },
            format="json",
        )
        self.assertEqual(pw_ok.status_code, status.HTTP_200_OK)
        self.assertTrue(pw_ok.data.get("token"))
        user.refresh_from_db()
        self.assertTrue(user.check_password("FinalRotatedPassword456!"))

        # Rotated token works on /api/auth/me/ while previous token is invalidated
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {ok_verify.data['token']}")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, status.HTTP_401_UNAUTHORIZED)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {pw_ok.data['token']}")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, status.HTTP_200_OK)

    def test_login_unregistered_email_returns_account_not_found_code(self) -> None:
        user = User.objects.create_user(
            full_name="Existing Reader",
            email="existing.reader@example.com",
            password="ExistingPassword123!",
        )

        # Unregistered email -> explicit account_not_found code for Create Account redirect
        missing_res = self.client.post(
            "/api/auth/login/",
            {"email": "new.visitor@example.com", "password": "SomePassword123!"},
            format="json",
        )
        self.assertEqual(missing_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(missing_res.data.get("code"), "account_not_found")
        self.assertIn("account", str(missing_res.data.get("detail", "")).lower())

        # Registered email with wrong password -> standard credential error without account_not_found
        wrong_pw_res = self.client.post(
            "/api/auth/login/",
            {"email": user.email, "password": "WrongPassword999!"},
            format="json",
        )
        self.assertEqual(wrong_pw_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertNotEqual(wrong_pw_res.data.get("code"), "account_not_found")

    def test_google_oauth_config_and_verified_signin(self) -> None:
        # Without GOOGLE_OAUTH_CLIENT_ID configured
        with self.settings(GOOGLE_OAUTH_CLIENT_ID=""):
            cfg_off = self.client.get("/api/auth/google/config/")
            self.assertEqual(cfg_off.status_code, status.HTTP_200_OK)
            self.assertEqual(cfg_off.data, {"enabled": False, "client_id": ""})

            disabled_res = self.client.post(
                "/api/auth/google/",
                {"access_token": "fake-access-token"},
                format="json",
            )
            self.assertEqual(disabled_res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)

        fake_client_id = "1234567890-test.apps.googleusercontent.com"
        with self.settings(GOOGLE_OAUTH_CLIENT_ID=fake_client_id):
            cfg_on = self.client.get("/api/auth/google/config/")
            self.assertEqual(cfg_on.status_code, status.HTTP_200_OK)
            self.assertEqual(cfg_on.data, {"enabled": True, "client_id": fake_client_id})

            # Seed another user with the same display name to verify unique full_name handling
            User.objects.create_user(
                full_name="Meera Google",
                email="other.meera@example.com",
                password="OtherPassword123!",
            )

            class _FakeHTTPResp:
                def __init__(self, payload: dict) -> None:
                    self._raw = json.dumps(payload).encode("utf-8")

                def read(self) -> bytes:
                    return self._raw

                def __enter__(self):
                    return self

                def __exit__(self, exc_type, exc, tb) -> None:
                    return None

            def fake_urlopen(req, timeout=10):
                url = req.full_url if hasattr(req, "full_url") else str(req)
                if "tokeninfo" in url:
                    return _FakeHTTPResp(
                        {
                            "aud": fake_client_id,
                            "email": "meera.google@example.com",
                            "email_verified": "true",
                        }
                    )
                if "userinfo" in url:
                    return _FakeHTTPResp(
                        {
                            "email": "meera.google@example.com",
                            "email_verified": True,
                            "name": "Meera Google",
                        }
                    )
                raise AssertionError(f"Unexpected URL: {url}")

            with patch("apps.accounts.google_oauth.urllib.request.urlopen", side_effect=fake_urlopen):
                created_res = self.client.post(
                    "/api/auth/google/",
                    {"access_token": "valid-google-token"},
                    format="json",
                )
            self.assertEqual(created_res.status_code, status.HTTP_201_CREATED)
            self.assertTrue(created_res.data["created"])
            self.assertEqual(created_res.data["user"]["email"], "meera.google@example.com")
            self.assertEqual(created_res.data["user"]["full_name"], "Meera Google 2")
            self.assertTrue(created_res.data.get("token"))

            # Subsequent Google login reuses existing account without recreating it
            with patch("apps.accounts.google_oauth.urllib.request.urlopen", side_effect=fake_urlopen):
                existing_res = self.client.post(
                    "/api/auth/google/",
                    {"access_token": "valid-google-token"},
                    format="json",
                )
            self.assertEqual(existing_res.status_code, status.HTTP_200_OK)
            self.assertFalse(existing_res.data["created"])
            self.assertEqual(existing_res.data["user"]["id"], created_res.data["user"]["id"])

            # Token issued for wrong client_id must be rejected
            def wrong_aud_urlopen(req, timeout=10):
                return _FakeHTTPResp({"aud": "wrong-client-id.apps.googleusercontent.com"})

            with patch("apps.accounts.google_oauth.urllib.request.urlopen", side_effect=wrong_aud_urlopen):
                bad_res = self.client.post(
                    "/api/auth/google/",
                    {"access_token": "wrong-aud-token"},
                    format="json",
                )
            self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)
