"""Custom email-first User model and OTP verification tokens."""

from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    """Manager for User accounts using full_name as USERNAME_FIELD."""

    def create_user(
        self,
        full_name: str = "",
        email: str | None = None,
        password: str | None = None,
        phone_number: str = "",
        **extra_fields,
    ):
        clean_name = (full_name or "").strip()
        if not clean_name:
            raise ValueError("Users must provide a full_name.")
        clean_email = (email or "").strip()
        normalized_email = self.normalize_email(clean_email) if clean_email else None
        user = self.model(
            full_name=clean_name,
            email=normalized_email,
            phone_number=(phone_number or "").strip(),
            **extra_fields,
        )
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(
        self,
        full_name: str,
        password: str | None = None,
        email: str | None = None,
        **extra_fields,
    ):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self.create_user(
            full_name=full_name,
            email=email,
            password=password,
            **extra_fields,
        )


class User(AbstractBaseUser, PermissionsMixin):
    """Custom user using full_name as USERNAME_FIELD with optional email."""

    email = models.EmailField(unique=True, blank=True, null=True, max_length=254)
    full_name = models.CharField(max_length=150, unique=True)
    phone_number = models.CharField(max_length=24, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "full_name"
    REQUIRED_FIELDS: list[str] = []

    class Meta:
        ordering = ["-date_joined"]

    def __str__(self) -> str:
        return self.full_name or self.email or f"User #{self.pk}"


class BaseOTP(models.Model):
    """Shared hashed 6-digit OTP verification behavior with TTL and attempt caps."""

    OTP_TTL_SECONDS = 300
    MAX_ATTEMPTS = 5

    code_hash = models.CharField(max_length=128)
    attempts = models.PositiveSmallIntegerField(default=0)
    is_used = models.BooleanField(default=False)
    expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True
        ordering = ["-created_at"]

    def is_expired(self) -> bool:
        return timezone.now() > self.expires_at

    def verify_code(self, raw_code: str) -> bool:
        if self.is_used or self.is_expired() or self.attempts >= self.MAX_ATTEMPTS:
            return False
        self.attempts += 1
        if check_password(raw_code, self.code_hash):
            self.is_used = True
            self.save(update_fields=["attempts", "is_used"])
            return True
        self.save(update_fields=["attempts"])
        return False


class PasswordResetOTP(BaseOTP):
    """Short-lived, hashed 6-digit OTP sent to a user's email or phone number."""

    class Channel(models.TextChoices):
        EMAIL = "email", "Email"
        SMS = "sms", "SMS"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="reset_otps")
    channel = models.CharField(max_length=10, choices=Channel.choices)
    destination = models.CharField(max_length=254)

    class Meta:
        ordering = ["-created_at"]

    @classmethod
    def create_for_user(
        cls,
        *,
        user: User,
        channel: str,
        destination: str,
        raw_code: str,
    ) -> "PasswordResetOTP":
        cls.objects.filter(user=user, is_used=False).update(is_used=True)
        return cls.objects.create(
            user=user,
            channel=channel,
            destination=destination,
            code_hash=make_password(raw_code),
            expires_at=timezone.now() + timedelta(seconds=cls.OTP_TTL_SECONDS),
        )


class EmailSignupOTP(BaseOTP):
    """Short-lived, hashed 6-digit OTP sent to verify an email before account creation."""

    email = models.EmailField(max_length=254, db_index=True)
    is_verified = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]

    @classmethod
    def create_for_email(cls, *, email: str, raw_code: str) -> "EmailSignupOTP":
        clean_email = email.strip().lower()
        cls.objects.filter(email__iexact=clean_email, is_used=False).update(is_used=True)
        return cls.objects.create(
            email=clean_email,
            code_hash=make_password(raw_code),
            expires_at=timezone.now() + timedelta(seconds=cls.OTP_TTL_SECONDS),
        )
