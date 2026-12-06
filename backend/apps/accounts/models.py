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

    FORGOT_PASSWORD_MAX_ATTEMPTS = 6
    FORGOT_PASSWORD_SUSPEND_HOURS = 24
    ALLOWED_AVATAR_IDS = frozenset(
        {
            "",
            "woman-sadhika",
            "man-sadhaka",
            "woman-vidushi",
            "man-acharya",
            "shiva-nandi",
            "vishnu-garuda",
            "durga-lion",
            "ganesha-mushak",
            "krishna-cow",
            "saraswati-swan",
            "kartikeya-peacock",
            "hanuman",
        }
    )

    email = models.EmailField(unique=True, blank=True, null=True, max_length=254)
    full_name = models.CharField(max_length=150, unique=True)
    phone_number = models.CharField(max_length=24, blank=True)
    avatar_id = models.CharField(max_length=64, blank=True, default="")
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_banned = models.BooleanField(default=False)
    ban_reason = models.CharField(max_length=255, blank=True)
    banned_at = models.DateTimeField(null=True, blank=True)
    suspended_until = models.DateTimeField(null=True, blank=True)
    suspension_reason = models.CharField(max_length=255, blank=True)
    forgot_password_attempts = models.PositiveSmallIntegerField(default=0)
    forgot_password_window_start = models.DateTimeField(null=True, blank=True)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "full_name"
    REQUIRED_FIELDS: list[str] = []

    class Meta:
        ordering = ["-date_joined"]

    def is_currently_suspended(self, now=None) -> bool:
        """Return True while an active temporary suspension window has not yet expired."""
        if not self.suspended_until:
            return False
        current = now or timezone.now()
        return self.suspended_until > current

    def ban(self, reason: str = "") -> None:
        self.is_banned = True
        self.ban_reason = (reason or "").strip()[:255]
        self.banned_at = timezone.now()
        self.save(update_fields=["is_banned", "ban_reason", "banned_at"])

    def unban(self) -> None:
        self.is_banned = False
        self.ban_reason = ""
        self.banned_at = None
        self.save(update_fields=["is_banned", "ban_reason", "banned_at"])

    def suspend(self, duration: timedelta, reason: str = "") -> None:
        self.suspended_until = timezone.now() + duration
        self.suspension_reason = (reason or "").strip()[:255]
        self.save(update_fields=["suspended_until", "suspension_reason"])

    def unsuspend(self) -> None:
        self.suspended_until = None
        self.suspension_reason = ""
        self.forgot_password_attempts = 0
        self.forgot_password_window_start = None
        self.save(
            update_fields=[
                "suspended_until",
                "suspension_reason",
                "forgot_password_attempts",
                "forgot_password_window_start",
            ]
        )

    def clear_forgot_password_attempts(self) -> None:
        if self.forgot_password_attempts or self.forgot_password_window_start:
            self.forgot_password_attempts = 0
            self.forgot_password_window_start = None
            self.save(update_fields=["forgot_password_attempts", "forgot_password_window_start"])

    def record_forgot_password_attempt(self, now=None) -> bool:
        """Track forgot-password usage in a 24h window and auto-suspend after >6 attempts."""
        current = now or timezone.now()
        window_expired = (
            not self.forgot_password_window_start
            or (current - self.forgot_password_window_start)
            >= timedelta(hours=self.FORGOT_PASSWORD_SUSPEND_HOURS)
        )
        if window_expired:
            self.forgot_password_attempts = 0
            self.forgot_password_window_start = current

        self.forgot_password_attempts += 1
        if self.forgot_password_attempts > self.FORGOT_PASSWORD_MAX_ATTEMPTS:
            self.suspended_until = current + timedelta(hours=self.FORGOT_PASSWORD_SUSPEND_HOURS)
            self.suspension_reason = (
                "Exceeded 6 forgot-password attempts (automatically suspended for 24 hours)."
            )
            self.save(
                update_fields=[
                    "forgot_password_attempts",
                    "forgot_password_window_start",
                    "suspended_until",
                    "suspension_reason",
                ]
            )
            return True

        self.save(update_fields=["forgot_password_attempts", "forgot_password_window_start"])
        return False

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


class EmailChangeOTP(BaseOTP):
    """Short-lived, hashed 6-digit OTP sent to confirm a user's new email address."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="email_change_otps")
    new_email = models.EmailField(max_length=254, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    @classmethod
    def create_for_change(
        cls,
        *,
        user: User,
        new_email: str,
        raw_code: str,
    ) -> "EmailChangeOTP":
        clean_email = new_email.strip().lower()
        cls.objects.filter(user=user, is_used=False).update(is_used=True)
        return cls.objects.create(
            user=user,
            new_email=clean_email,
            code_hash=make_password(raw_code),
            expires_at=timezone.now() + timedelta(seconds=cls.OTP_TTL_SECONDS),
        )


class UserNotification(models.Model):
    """Per-account notification emitted when new content arrives or needs review."""

    class Category(models.TextChoices):
        TRADITION = "tradition", "Tradition"
        TEXT = "text", "Ancient Text"
        SHLOKA = "shloka", "Shloka of the Day"
        STORY = "story", "Living Archive Story"
        DEBATE = "debate", "Debate Thread"
        REVIEW = "review", "Story Review Request"

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    category = models.CharField(
        max_length=24,
        choices=Category.choices,
        default=Category.TRADITION,
    )
    title = models.CharField(max_length=200)
    title_hi = models.CharField(max_length=200, blank=True)
    message = models.TextField()
    message_hi = models.TextField(blank=True)
    target_page = models.CharField(max_length=40, default="home")
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"[{self.category}] {self.user}: {self.title}"
