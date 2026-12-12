"""DRF views for real user accounts, token auth, and email OTP password reset."""

import logging

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)

from .delivery import (
    generate_otp_code,
    mask_destination,
    send_otp_email,
)
from .google_oauth import GoogleAuthVerificationError, verify_google_oauth_payload
from .models import EmailChangeOTP, EmailSignupOTP, PasswordResetOTP, User, UserNotification
from .serializers import (
    AdminBanSerializer,
    AdminSuspendSerializer,
    AdminUserSummarySerializer,
    DeleteAccountSerializer,
    GoogleAuthSerializer,
    LoginSerializer,
    RegisterSerializer,
    RequestEmailChangeOTPSerializer,
    RequestOTPSerializer,
    RequestSignupOTPSerializer,
    UpdateProfileSerializer,
    UserNotificationSerializer,
    UserProfileSerializer,
    VerifyEmailChangeOTPSerializer,
    VerifyOTPResetSerializer,
    VerifyPasswordChangeOTPSerializer,
    VerifySignupOTPSerializer,
    get_account_lock_message,
    sign_verified_signup_email,
)


def _send_otp_or_503(
    *,
    email: str,
    code: str,
    recipient_name: str,
    purpose: str,
    detail_message: str,
    ttl_seconds: int,
) -> Response:
    """Dispatch OTP email and return a standard 200 payload or 503 error response."""
    try:
        delivery_mode = send_otp_email(
            email,
            code,
            recipient_name=recipient_name,
            purpose=purpose,
        )
    except Exception as exc:
        logger.exception("OTP email delivery failed for purpose=%s", purpose)
        return Response(
            {
                "detail": (
                    "Could not send OTP email from the server. "
                    "If hosted on Render free tier, configure BREVO_API_KEY or RESEND_API_KEY "
                    "because outbound SMTP ports are blocked."
                ),
                "error": str(exc),
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return Response(
        {
            "detail": detail_message,
            "channel": "email",
            "masked_destination": mask_destination(email, "email"),
            "expires_in_seconds": ttl_seconds,
            "delivery_mode": delivery_mode,
        },
        status=status.HTTP_200_OK,
    )


def _validate_otp_record(otp_obj, raw_otp: str) -> Response | None:
    """Validate an OTP instance against expiry, attempt limits, and code equality."""
    if not otp_obj:
        return Response(
            {"detail": "No active OTP found. Please generate a new OTP."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if otp_obj.is_expired():
        return Response(
            {"detail": "This OTP has expired. Please generate a new OTP."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if otp_obj.attempts >= otp_obj.MAX_ATTEMPTS:
        return Response(
            {"detail": "Too many incorrect OTP attempts. Please generate a new OTP."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not otp_obj.verify_code(raw_otp):
        return Response(
            {"detail": "Incorrect OTP code."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    return None


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except ValidationError as exc:
            if isinstance(exc.detail, dict) and "code" in exc.detail:
                raw_detail = exc.detail.get("detail")
                raw_code = exc.detail.get("code")
                detail_msg = (
                    str(raw_detail[0])
                    if isinstance(raw_detail, list) and raw_detail
                    else str(raw_detail)
                )
                code_val = (
                    str(raw_code[0])
                    if isinstance(raw_code, list) and raw_code
                    else str(raw_code)
                )
                return Response(
                    {"detail": detail_msg, "code": code_val},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            raise
        user = serializer.validated_data["user"]
        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


def _generate_unique_full_name(base_name: str, email: str) -> str:
    """Return a unique display name (full_name is USERNAME_FIELD and unique=True)."""
    raw = (base_name or "").strip()[:140] or email.split("@")[0][:140] or "Reader"
    if not User.objects.filter(full_name__iexact=raw).exists():
        return raw
    suffix = 2
    while True:
        candidate = f"{raw[:140]} {suffix}"
        if not User.objects.filter(full_name__iexact=candidate).exists():
            return candidate
        suffix += 1


class GoogleAuthConfigView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        client_id = getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "").strip()
        return Response({"enabled": bool(client_id), "client_id": client_id}, status=status.HTTP_200_OK)


class GoogleAuthView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        client_id = getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "").strip()
        if not client_id:
            return Response(
                {
                    "detail": (
                        "Google Sign-In is not configured on the server yet. "
                        "Set GOOGLE_OAUTH_CLIENT_ID in backend environment variables."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            google_profile = verify_google_oauth_payload(
                access_token=serializer.validated_data.get("access_token", ""),
                credential=serializer.validated_data.get("credential", ""),
                expected_client_id=client_id,
            )
        except GoogleAuthVerificationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        email = google_profile["email"]
        created = False
        with transaction.atomic():
            user = User.objects.filter(email__iexact=email).first()
            if user is None:
                unique_name = _generate_unique_full_name(google_profile["full_name"], email)
                user = User.objects.create_user(
                    full_name=unique_name,
                    email=email,
                    password=None,
                )
                created = True

        if not user.is_active:
            return Response({"detail": "This account is inactive."}, status=status.HTTP_400_BAD_REQUEST)

        from .serializers import get_account_lock_message

        lock_msg = get_account_lock_message(user)
        if lock_msg:
            return Response({"detail": lock_msg}, status=status.HTTP_400_BAD_REQUEST)

        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user": UserProfileSerializer(user).data,
                "created": created,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        lock_msg = get_account_lock_message(request.user)
        if lock_msg:
            Token.objects.filter(user=request.user).delete()
            return Response({"detail": lock_msg}, status=status.HTTP_403_FORBIDDEN)
        return Response({"user": UserProfileSerializer(request.user).data}, status=status.HTTP_200_OK)

    def patch(self, request):
        lock_msg = get_account_lock_message(request.user)
        if lock_msg:
            Token.objects.filter(user=request.user).delete()
            return Response({"detail": lock_msg}, status=status.HTTP_403_FORBIDDEN)

        serializer = UpdateProfileSerializer(
            data=request.data,
            context={"user": request.user},
        )
        serializer.is_valid(raise_exception=True)
        update_fields: list[str] = []
        if "full_name" in serializer.validated_data:
            request.user.full_name = serializer.validated_data["full_name"]
            update_fields.append("full_name")
        if "avatar_id" in serializer.validated_data:
            request.user.avatar_id = serializer.validated_data["avatar_id"]
            update_fields.append("avatar_id")

        if update_fields:
            request.user.save(update_fields=update_fields)

        return Response(
            {
                "detail": "Profile updated successfully.",
                "user": UserProfileSerializer(request.user).data,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request):
        return _perform_account_deletion(request)


class RequestEmailChangeOTPView(APIView):
    """Send a 6-digit verification OTP to the new email address before changing email."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        lock_msg = get_account_lock_message(request.user)
        if lock_msg:
            Token.objects.filter(user=request.user).delete()
            return Response({"detail": lock_msg}, status=status.HTTP_403_FORBIDDEN)

        serializer = RequestEmailChangeOTPSerializer(
            data=request.data,
            context={"user": request.user},
        )
        serializer.is_valid(raise_exception=True)
        new_email = serializer.validated_data["new_email"]

        code = generate_otp_code()
        EmailChangeOTP.create_for_change(
            user=request.user,
            new_email=new_email,
            raw_code=code,
        )
        return _send_otp_or_503(
            email=new_email,
            code=code,
            recipient_name=request.user.full_name,
            purpose="email-change",
            detail_message="Verification OTP sent to your new email address.",
            ttl_seconds=EmailChangeOTP.OTP_TTL_SECONDS,
        )


class VerifyEmailChangeOTPView(APIView):
    """Verify the OTP sent to new_email and commit the email change for request.user."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        lock_msg = get_account_lock_message(request.user)
        if lock_msg:
            Token.objects.filter(user=request.user).delete()
            return Response({"detail": lock_msg}, status=status.HTTP_403_FORBIDDEN)

        serializer = VerifyEmailChangeOTPSerializer(
            data=request.data,
            context={"user": request.user},
        )
        serializer.is_valid(raise_exception=True)
        new_email = serializer.validated_data["new_email"]
        raw_otp = serializer.validated_data["otp"]

        latest_otp = EmailChangeOTP.objects.filter(
            user=request.user,
            new_email__iexact=new_email,
            is_used=False,
        ).first()
        err = _validate_otp_record(latest_otp, raw_otp)
        if err is not None:
            return err

        request.user.email = new_email
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["email", "password"])
        EmailChangeOTP.objects.filter(user=request.user).delete()
        Token.objects.filter(user=request.user).delete()
        new_token = Token.objects.create(user=request.user)

        return Response(
            {
                "detail": "Email verified and email & password updated successfully.",
                "token": new_token.key,
                "user": UserProfileSerializer(request.user).data,
            },
            status=status.HTTP_200_OK,
        )


class RequestPasswordChangeOTPView(APIView):
    """Send a 6-digit verification OTP to the signed-in user's email to change password."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        lock_msg = get_account_lock_message(request.user)
        if lock_msg:
            Token.objects.filter(user=request.user).delete()
            return Response({"detail": lock_msg}, status=status.HTTP_403_FORBIDDEN)

        email = (request.user.email or "").strip().lower()
        if not email:
            return Response(
                {
                    "detail": "Add an email address to your account before requesting a password change OTP."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if request.user.record_forgot_password_attempt():
            Token.objects.filter(user=request.user).delete()
            return Response(
                {"detail": get_account_lock_message(request.user)},
                status=status.HTTP_403_FORBIDDEN,
            )

        code = generate_otp_code()
        PasswordResetOTP.create_for_user(
            user=request.user,
            channel="email",
            destination=email,
            raw_code=code,
        )
        return _send_otp_or_503(
            email=email,
            code=code,
            recipient_name=request.user.full_name,
            purpose="reset",
            detail_message="Verification OTP sent to your registered email address.",
            ttl_seconds=PasswordResetOTP.OTP_TTL_SECONDS,
        )


class VerifyPasswordChangeOTPView(APIView):
    """Verify the signed-in user's OTP and update their password while rotating auth token."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        lock_msg = get_account_lock_message(request.user)
        if lock_msg:
            Token.objects.filter(user=request.user).delete()
            return Response({"detail": lock_msg}, status=status.HTTP_403_FORBIDDEN)

        serializer = VerifyPasswordChangeOTPSerializer(
            data=request.data,
            context={"user": request.user},
        )
        serializer.is_valid(raise_exception=True)
        raw_otp = serializer.validated_data["otp"]
        new_password = serializer.validated_data["new_password"]

        latest_otp = PasswordResetOTP.objects.filter(user=request.user, is_used=False).first()
        err = _validate_otp_record(latest_otp, raw_otp)
        if err is not None:
            if request.user.record_forgot_password_attempt():
                Token.objects.filter(user=request.user).delete()
                return Response(
                    {"detail": get_account_lock_message(request.user)},
                    status=status.HTTP_403_FORBIDDEN,
                )
            return err

        request.user.set_password(new_password)
        request.user.save(update_fields=["password"])
        request.user.clear_forgot_password_attempts()
        Token.objects.filter(user=request.user).delete()
        new_token = Token.objects.create(user=request.user)

        return Response(
            {
                "detail": "OTP verified and password updated cleanly.",
                "token": new_token.key,
                "user": UserProfileSerializer(request.user).data,
            },
            status=status.HTTP_200_OK,
        )


class DeleteAccountView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        return _perform_account_deletion(request)


def _perform_account_deletion(request) -> Response:
    serializer = DeleteAccountSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    if not request.user.check_password(serializer.validated_data["password"]):
        return Response(
            {"detail": "Incorrect password. Account deletion cancelled."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = request.user
    user_email = (user.email or "").strip()
    Token.objects.filter(user=user).delete()
    if user_email:
        EmailSignupOTP.objects.filter(email__iexact=user_email).delete()
    user.delete()
    return Response(
        {"detail": "Your account has been permanently deleted."},
        status=status.HTTP_200_OK,
    )


class RequestSignupOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RequestSignupOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]

        code = generate_otp_code()
        EmailSignupOTP.create_for_email(email=email, raw_code=code)
        return _send_otp_or_503(
            email=email,
            code=code,
            recipient_name="",
            purpose="signup",
            detail_message="Verification OTP sent to your email.",
            ttl_seconds=EmailSignupOTP.OTP_TTL_SECONDS,
        )


class VerifySignupOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VerifySignupOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        raw_otp = serializer.validated_data["otp"]

        latest_otp = EmailSignupOTP.objects.filter(email__iexact=email, is_used=False).first()
        err = _validate_otp_record(latest_otp, raw_otp)
        if err is not None:
            return err

        assert latest_otp is not None
        latest_otp.is_verified = True
        latest_otp.save(update_fields=["is_verified"])

        return Response(
            {
                "detail": "Email verified! Enter your name and password to finish creating your account.",
                "verification_token": sign_verified_signup_email(email),
            },
            status=status.HTTP_200_OK,
        )


class RequestOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RequestOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["contact"].strip().lower()

        user = User.objects.filter(email__iexact=email).first()
        if not user or not user.is_active:
            return Response(
                {"detail": "No active account matches that email address."},
                status=status.HTTP_404_NOT_FOUND,
            )

        lock_msg = get_account_lock_message(user)
        if lock_msg:
            Token.objects.filter(user=user).delete()
            return Response({"detail": lock_msg}, status=status.HTTP_403_FORBIDDEN)

        if user.record_forgot_password_attempt():
            Token.objects.filter(user=user).delete()
            return Response(
                {"detail": get_account_lock_message(user)},
                status=status.HTTP_403_FORBIDDEN,
            )

        code = generate_otp_code()
        PasswordResetOTP.create_for_user(
            user=user,
            channel="email",
            destination=user.email,
            raw_code=code,
        )
        return _send_otp_or_503(
            email=user.email,
            code=code,
            recipient_name=user.full_name,
            purpose="reset",
            detail_message="OTP sent to your registered email.",
            ttl_seconds=PasswordResetOTP.OTP_TTL_SECONDS,
        )


class VerifyOTPResetView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VerifyOTPResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["contact"].strip().lower()
        raw_otp = serializer.validated_data["otp"]
        new_password = serializer.validated_data["new_password"]

        user = User.objects.filter(email__iexact=email).first()
        if not user or not user.is_active:
            return Response(
                {"detail": "No active account matches that email address."},
                status=status.HTTP_404_NOT_FOUND,
            )

        lock_msg = get_account_lock_message(user)
        if lock_msg:
            Token.objects.filter(user=user).delete()
            return Response({"detail": lock_msg}, status=status.HTTP_403_FORBIDDEN)

        latest_otp = PasswordResetOTP.objects.filter(user=user, is_used=False).first()
        err = _validate_otp_record(latest_otp, raw_otp)
        if err is not None:
            if user.record_forgot_password_attempt():
                Token.objects.filter(user=user).delete()
                return Response(
                    {"detail": get_account_lock_message(user)},
                    status=status.HTTP_403_FORBIDDEN,
                )
            return err

        user.set_password(new_password)
        user.save(update_fields=["password"])
        user.clear_forgot_password_attempts()
        Token.objects.filter(user=user).delete()

        return Response(
            {"detail": "OTP verified and password updated. You can now sign in."},
            status=status.HTTP_200_OK,
        )


def _authorize_moderation_target(request, target: User) -> Response | None:
    if request.user.pk == target.pk:
        return Response(
            {"detail": "You cannot ban or suspend your own administrator account."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if target.is_superuser and not request.user.is_superuser:
        return Response(
            {"detail": "Only a superuser can moderate another superuser account."},
            status=status.HTTP_403_FORBIDDEN,
        )
    return None


class AdminUsersListView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        now = timezone.now()
        all_users = User.objects.all()
        total_users = all_users.count()
        banned_users = all_users.filter(is_banned=True).count()
        suspended_users = all_users.filter(is_banned=False, suspended_until__gt=now).count()
        active_users = all_users.filter(is_active=True, is_banned=False).filter(
            Q(suspended_until__isnull=True) | Q(suspended_until__lte=now)
        ).count()

        query = (request.query_params.get("q") or "").strip()
        filtered = all_users
        if query:
            filtered = filtered.filter(
                Q(full_name__icontains=query) | Q(email__icontains=query)
            )

        return Response(
            {
                "total_users": total_users,
                "active_users": active_users,
                "banned_users": banned_users,
                "suspended_users": suspended_users,
                "users": AdminUserSummarySerializer(filtered[:200], many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminUserBanView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, user_id: int):
        target = get_object_or_404(User, pk=user_id)
        err = _authorize_moderation_target(request, target)
        if err is not None:
            return err

        serializer = AdminBanSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data.get("reason", "")

        target.ban(reason=reason)
        Token.objects.filter(user=target).delete()
        return Response(
            {
                "detail": f"{target.full_name} has been banned.",
                "user": AdminUserSummarySerializer(target).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminUserUnbanView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, user_id: int):
        target = get_object_or_404(User, pk=user_id)
        target.unban()
        return Response(
            {
                "detail": f"{target.full_name} has been unbanned.",
                "user": AdminUserSummarySerializer(target).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminUserSuspendView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, user_id: int):
        target = get_object_or_404(User, pk=user_id)
        err = _authorize_moderation_target(request, target)
        if err is not None:
            return err

        serializer = AdminSuspendSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        duration = serializer.get_duration()
        reason = serializer.validated_data.get("reason", "")

        target.suspend(duration=duration, reason=reason)
        Token.objects.filter(user=target).delete()
        return Response(
            {
                "detail": f"{target.full_name} has been suspended.",
                "user": AdminUserSummarySerializer(target).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminUserUnsuspendView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, user_id: int):
        target = get_object_or_404(User, pk=user_id)
        target.unsuspend()
        return Response(
            {
                "detail": f"Suspension lifted for {target.full_name}.",
                "user": AdminUserSummarySerializer(target).data,
            },
            status=status.HTTP_200_OK,
        )


class NotificationListView(APIView):
    """Return the authenticated user's unread count and recent notifications."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        lock_msg = get_account_lock_message(request.user)
        if lock_msg:
            Token.objects.filter(user=request.user).delete()
            return Response({"detail": lock_msg}, status=status.HTTP_403_FORBIDDEN)

        qs = UserNotification.objects.filter(user=request.user)
        unread_count = qs.filter(is_read=False).count()
        items = qs[:50]
        return Response(
            {
                "unread_count": unread_count,
                "notifications": UserNotificationSerializer(items, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class NotificationMarkReadView(APIView):
    """Mark one notification or all unread notifications for request.user as read."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        notification_id = request.data.get("notification_id")
        qs = UserNotification.objects.filter(user=request.user, is_read=False)
        if notification_id is not None:
            qs = qs.filter(pk=notification_id)
        qs.update(is_read=True)

        unread_count = UserNotification.objects.filter(user=request.user, is_read=False).count()
        return Response({"unread_count": unread_count}, status=status.HTTP_200_OK)
