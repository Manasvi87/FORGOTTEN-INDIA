"""DRF serializers for registration, email login, profile, and OTP password reset."""

from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from rest_framework import serializers

from .models import EmailSignupOTP, User

SIGNUP_VERIFY_SALT = "forgotten-india-signup-email-verify"
SIGNUP_TOKEN_MAX_AGE_SECONDS = 600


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
    class Meta:
        model = User
        fields = ("id", "email", "full_name", "phone_number", "date_joined")
        read_only_fields = fields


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
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs: dict) -> dict:
        email = attrs["email"].strip().lower()
        password = attrs["password"]
        candidate = User.objects.filter(email__iexact=email).first()
        user = (
            authenticate(full_name=candidate.full_name, password=password)
            if candidate
            else None
        )
        if not user:
            raise serializers.ValidationError("Invalid email address or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account is inactive.")
        attrs["user"] = user
        return attrs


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
