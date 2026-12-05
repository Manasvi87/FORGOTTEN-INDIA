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
from .models import PasswordResetOTP
from .serializers import (
    LoginSerializer,
    RegisterSerializer,
    RequestOTPSerializer,
    UserProfileSerializer,
    VerifyOTPResetSerializer,
    find_active_user_by_email,
)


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

        try:
            delivery_mode = send_otp_email(user.email, code, recipient_name=user.full_name)
        except Exception as exc:
            logger.exception("OTP email delivery failed for user_id=%s", user.pk)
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
                "detail": "OTP sent to your registered email.",
                "channel": "email",
                "masked_destination": mask_destination(user.email, "email"),
                "expires_in_seconds": PasswordResetOTP.OTP_TTL_SECONDS,
                "delivery_mode": delivery_mode,
            },
            status=status.HTTP_200_OK,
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
        if not latest_otp:
            return Response(
                {"detail": "No active OTP found. Please generate a new OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if latest_otp.is_expired():
            return Response(
                {"detail": "This OTP has expired. Please generate a new OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if latest_otp.attempts >= PasswordResetOTP.MAX_ATTEMPTS:
            return Response(
                {"detail": "Too many incorrect OTP attempts. Please generate a new OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not latest_otp.verify_code(raw_otp):
            return Response(
                {"detail": "Incorrect OTP code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save(update_fields=["password"])
        Token.objects.filter(user=user).delete()

        return Response(
            {"detail": "OTP verified and password updated. You can now sign in."},
            status=status.HTTP_200_OK,
        )
