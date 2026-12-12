"""DRF serializers for registration, email login, profile, and OTP password reset."""

from datetime import timedelta

from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.utils import timezone
from rest_framework import serializers

from .models import EmailSignupOTP, User, UserNotification

SIGNUP_VERIFY_SALT = "forgotten-india-signup-email-verify"
SIGNUP_TOKEN_MAX_AGE_SECONDS = 600


def get_account_lock_message(user: User) -> str | None:
    """Return a user-facing lock reason if the account is banned or suspended."""
    if user.is_banned:
        reason = f" Reason: {user.ban_reason}" if user.ban_reason else ""
        return f"This account has been permanently banned.{reason}"
    if user.is_currently_suspended():
        until = timezone.localtime(user.suspended_until)
        remaining = user.suspended_until - timezone.now()
        total_minutes = max(1, int(remaining.total_seconds() // 60))
        hours, minutes = divmod(total_minutes, 60)
        if hours > 0:
            time_note = f"{hours}h {minutes}m" if minutes else f"{hours}h"
        else:
            time_note = f"{minutes}m"
        reason = f" {user.suspension_reason}" if user.suspension_reason else ""
        return (
            f"This account is temporarily suspended for another {time_note} "
            f"(until {until.strftime('%d %b %Y, %H:%M %Z')}).{reason}"
        )
    return None


def sign_verified_signup_email(email: str) -> str:
    """Return a short-lived signed token attesting that `email` completed OTP verification."""
    return TimestampSigner(salt=SIGNUP_VERIFY_SALT).sign(email.strip().lower())


def unsign_verified_signup_email(token: str) -> str | None:
    """Validate and unwrap a signed signup verification token, or return None if invalid/expired."""
    try:
        return TimestampSigner(salt=SIGNUP_VERIFY_SALT).unsign(
            token, max_age=SIGNUP_TOKEN_MAX_AGE_SECONDS
        )
    except (BadSignature, SignatureExpired):
        return None


def normalize_phone_digits(phone: str) -> str:
    return "".join(ch for ch in (phone or "") if ch.isdigit())


def find_active_user_by_email(email: str) -> User | None:
    """Locate an active user by email address."""
    cleaned = (email or "").strip().lower()
    if not cleaned:
        return None
    return User.objects.filter(email__iexact=cleaned, is_active=True).first()


class UserProfileSerializer(serializers.ModelSerializer):
    is_suspended = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "full_name",
            "phone_number",
            "avatar_id",
            "date_joined",
            "is_staff",
            "is_superuser",
            "is_banned",
            "is_suspended",
            "suspended_until",
        )
        read_only_fields = fields

    def get_is_suspended(self, obj: User) -> bool:
        return obj.is_currently_suspended()


class AdminUserSummarySerializer(serializers.ModelSerializer):
    is_suspended = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "full_name",
            "email",
            "phone_number",
            "avatar_id",
            "date_joined",
            "last_login",
            "is_active",
            "is_staff",
            "is_superuser",
            "is_banned",
            "ban_reason",
            "banned_at",
            "is_suspended",
            "suspended_until",
            "suspension_reason",
            "forgot_password_attempts",
        )
        read_only_fields = fields

    def get_is_suspended(self, obj: User) -> bool:
        return obj.is_currently_suspended()


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone_number = serializers.CharField(max_length=24, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True)
    verification_token = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate_full_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Full name is required.")
        if User.objects.filter(full_name__iexact=cleaned).exists():
            raise serializers.ValidationError("An account with this full name already exists.")
        return cleaned

    def validate_email(self, value: str) -> str:
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return cleaned

    def validate_phone_number(self, value: str) -> str:
        cleaned = (value or "").strip()
        if not cleaned:
            return ""
        digits = normalize_phone_digits(cleaned)
        if len(digits) < 8:
            raise serializers.ValidationError("Please enter a valid phone number.")
        for existing in User.objects.exclude(phone_number="").values_list("phone_number", flat=True):
            ex_digits = normalize_phone_digits(existing)
            if ex_digits == digits or (
                len(digits) >= 10 and len(ex_digits) >= 10 and ex_digits[-10:] == digits[-10:]
            ):
                raise serializers.ValidationError("An account with this phone number already exists.")
        return cleaned

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value

    def validate(self, attrs: dict) -> dict:
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})

        token = (attrs.get("verification_token") or "").strip()
        signed_email = unsign_verified_signup_email(token) if token else None
        if not signed_email or signed_email != attrs["email"]:
            raise serializers.ValidationError(
                {"verification_token": "Please verify your email with OTP before creating an account."}
            )
        if not EmailSignupOTP.objects.filter(
            email__iexact=attrs["email"], is_verified=True
        ).exists():
            raise serializers.ValidationError(
                {"verification_token": "Please verify your email with OTP before creating an account."}
            )
        return attrs

    def create(self, validated_data: dict) -> User:
        user = User.objects.create_user(
            full_name=validated_data["full_name"],
            email=validated_data["email"],
            password=validated_data["password"],
            phone_number=validated_data.get("phone_number", ""),
        )
        EmailSignupOTP.objects.filter(email__iexact=validated_data["email"]).delete()
        return user


class RequestSignupOTPSerializer(serializers.Serializer):
    email = serializers.EmailField(
        error_messages={"invalid": "Enter a valid email address."}
    )

    def validate_email(self, value: str) -> str:
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return cleaned


class VerifySignupOTPSerializer(serializers.Serializer):
    email = serializers.EmailField(
        error_messages={"invalid": "Enter a valid email address."}
    )
    otp = serializers.RegexField(r"^\d{6}$", error_messages={"invalid": "Enter a 6-digit OTP."})

    def validate_email(self, value: str) -> str:
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return cleaned


class LoginSerializer(serializers.Serializer):
    email = serializers.CharField(required=False, allow_blank=True)
    identifier = serializers.CharField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs: dict) -> dict:
        raw_identifier = (attrs.get("identifier") or attrs.get("email") or "").strip()
        password = attrs["password"]
        if not raw_identifier:
            raise serializers.ValidationError("Please enter your email address or full name.")

        candidate = None
        if "@" in raw_identifier:
            candidate = User.objects.filter(email__iexact=raw_identifier).first()
        if candidate is None:
            candidate = User.objects.filter(full_name__iexact=raw_identifier).first()

        if candidate is None:
            raise serializers.ValidationError(
                {
                    "detail": "You don't have an account with this email yet. Redirecting to Create Account.",
                    "code": "account_not_found",
                }
            )

        user = authenticate(full_name=candidate.full_name, password=password)
        if not user:
            raise serializers.ValidationError("Incorrect email or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account is inactive.")
        lock_msg = get_account_lock_message(user)
        if lock_msg:
            raise serializers.ValidationError(lock_msg)
        attrs["user"] = user
        return attrs


class GoogleAuthSerializer(serializers.Serializer):
    access_token = serializers.CharField(required=False, allow_blank=True)
    credential = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs: dict) -> dict:
        access_token = (attrs.get("access_token") or "").strip()
        credential = (attrs.get("credential") or "").strip()
        if not access_token and not credential:
            raise serializers.ValidationError("Google credential or access_token is required.")
        attrs["access_token"] = access_token
        attrs["credential"] = credential
        return attrs


class DeleteAccountSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True)


class AdminBanSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=255)


class AdminSuspendSerializer(serializers.Serializer):
    hours = serializers.IntegerField(required=False, min_value=1, max_value=8760, default=24)
    reason = serializers.CharField(required=False, allow_blank=True, max_length=255)

    def get_duration(self) -> timedelta:
        return timedelta(hours=self.validated_data.get("hours", 24))


class UserNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserNotification
        fields = (
            "id",
            "category",
            "title",
            "title_hi",
            "message",
            "message_hi",
            "target_page",
            "is_read",
            "created_at",
        )
        read_only_fields = fields


class RequestOTPSerializer(serializers.Serializer):
    contact = serializers.EmailField(
        error_messages={"invalid": "Enter a valid registered email address."}
    )


class VerifyOTPResetSerializer(serializers.Serializer):
    contact = serializers.EmailField(
        error_messages={"invalid": "Enter a valid registered email address."}
    )
    otp = serializers.RegexField(r"^\d{6}$", error_messages={"invalid": "Enter a 6-digit OTP."})
    new_password = serializers.CharField(write_only=True, min_length=6)

    def validate_new_password(self, value: str) -> str:
        validate_password(value)
        return value


class UpdateProfileSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150, required=False)
    avatar_id = serializers.CharField(max_length=64, required=False, allow_blank=True)

    def validate_full_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Username / full name cannot be empty.")
        user = self.context.get("user")
        qs = User.objects.filter(full_name__iexact=cleaned)
        if user is not None:
            qs = qs.exclude(pk=user.pk)
        if qs.exists():
            raise serializers.ValidationError("This username is already taken.")
        return cleaned

    def validate_avatar_id(self, value: str) -> str:
        cleaned = (value or "").strip()
        if cleaned not in User.ALLOWED_AVATAR_IDS:
            raise serializers.ValidationError("Please choose a valid profile avatar option.")
        return cleaned


def _validate_new_email_for_user(user: User | None, raw_email: str) -> str:
    cleaned = raw_email.strip().lower()
    if user and (user.email or "").strip().lower() == cleaned:
        raise serializers.ValidationError("New email must be different from your current email.")
    qs = User.objects.filter(email__iexact=cleaned)
    if user is not None:
        qs = qs.exclude(pk=user.pk)
    if qs.exists():
        raise serializers.ValidationError("An account with this email already exists.")
    return cleaned


def _validate_new_password_for_user(
    user: User | None,
    raw_password: str,
    confirm_password: str | None = None,
) -> str:
    """Validate password strength, confirmation match, and ensure it differs from current password."""
    validate_password(raw_password, user=user)
    if confirm_password is not None and confirm_password != "" and confirm_password != raw_password:
        raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
    if user is not None and user.check_password(raw_password):
        raise serializers.ValidationError(
            {"new_password": "Please choose a new password different from your current password."}
        )
    return raw_password


class RequestEmailChangeOTPSerializer(serializers.Serializer):
    new_email = serializers.EmailField(
        error_messages={"invalid": "Enter a valid new email address."}
    )

    def validate_new_email(self, value: str) -> str:
        return _validate_new_email_for_user(self.context.get("user"), value)


class VerifyEmailChangeOTPSerializer(serializers.Serializer):
    new_email = serializers.EmailField(
        error_messages={"invalid": "Enter a valid new email address."}
    )
    otp = serializers.RegexField(r"^\d{6}$", error_messages={"invalid": "Enter a 6-digit OTP."})
    new_password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate_new_email(self, value: str) -> str:
        return _validate_new_email_for_user(self.context.get("user"), value)

    def validate(self, attrs: dict) -> dict:
        _validate_new_password_for_user(
            self.context.get("user"),
            attrs["new_password"],
            attrs.get("confirm_password"),
        )
        return attrs


class VerifyPasswordChangeOTPSerializer(serializers.Serializer):
    otp = serializers.RegexField(r"^\d{6}$", error_messages={"invalid": "Enter a 6-digit OTP."})
    new_password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate(self, attrs: dict) -> dict:
        _validate_new_password_for_user(
            self.context.get("user"),
            attrs["new_password"],
            attrs.get("confirm_password"),
        )
        return attrs
