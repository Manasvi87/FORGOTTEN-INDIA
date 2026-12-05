"""DRF views for real user accounts, token auth, and email OTP password reset."""

import logging

from rest_framework import permissions, status
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)

from .delivery import (
    generate_otp_code,
    mask_destination,
    send_otp_email,
)
from .models import EmailSignupOTP, PasswordResetOTP
from .serializers import (
    LoginSerializer,
    RegisterSerializer,
    RequestOTPSerializer,
    RequestSignupOTPSerializer,
    UserProfileSerializer,
    VerifyOTPResetSerializer,
    VerifySignupOTPSerializer,
    find_active_user_by_email,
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
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({"user": UserProfileSerializer(request.user).data}, status=status.HTTP_200_OK)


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
        email = serializer.validated_data["contact"]

        user = find_active_user_by_email(email)
        if not user:
            return Response(
                {"detail": "No active account matches that email address."},
                status=status.HTTP_404_NOT_FOUND,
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

        email = serializer.validated_data["contact"]
        raw_otp = serializer.validated_data["otp"]
        new_password = serializer.validated_data["new_password"]

        user = find_active_user_by_email(email)
        if not user:
            return Response(
                {"detail": "No active account matches that email address."},
                status=status.HTTP_404_NOT_FOUND,
            )

        latest_otp = PasswordResetOTP.objects.filter(user=user, is_used=False).first()
        err = _validate_otp_record(latest_otp, raw_otp)
        if err is not None:
            return err

        user.set_password(new_password)
        user.save(update_fields=["password"])
        Token.objects.filter(user=user).delete()

        return Response(
            {"detail": "OTP verified and password updated. You can now sign in."},
            status=status.HTTP_200_OK,
        )
