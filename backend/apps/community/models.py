"""Community models for moderated Elder Stories and Sourced Debates (Phase E)."""

from django.conf import settings
from django.db import models
from django.utils import timezone


class ElderStory(models.Model):
    """Reader-submitted family elder memory queued for editorial moderation."""

    class ModerationStatus(models.TextChoices):
        PENDING = "pending", "Pending Review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    tradition_slug = models.SlugField(max_length=120, default="all")
    quote = models.TextField()
    elder_name = models.CharField(max_length=150)
    region = models.CharField(max_length=150)
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="elder_stories",
    )
    submitted_name = models.CharField(max_length=150, blank=True)
    status = models.CharField(
        max_length=20,
        choices=ModerationStatus.choices,
        default=ModerationStatus.PENDING,
    )
    moderator_notes = models.TextField(blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name = "Elder Story"
        verbose_name_plural = "Elder Stories"

    def approve(self, notes: str = "") -> None:
        self.status = self.ModerationStatus.APPROVED
        if notes:
            self.moderator_notes = notes
        self.reviewed_at = timezone.now()
        self.save(update_fields=["status", "moderator_notes", "reviewed_at"])

    def reject(self, notes: str = "") -> None:
        self.status = self.ModerationStatus.REJECTED
        if notes:
            self.moderator_notes = notes
        self.reviewed_at = timezone.now()
        self.save(update_fields=["status", "moderator_notes", "reviewed_at"])

    def __str__(self) -> str:
        return f"{self.elder_name} ({self.region}) [{self.status}]"


class DebateThread(models.Model):
    """Sourced debate topic with an opening critique and counter-POV posts."""

    slug = models.SlugField(max_length=140, unique=True)
    main_heading = models.CharField(max_length=300)
    main_heading_hi = models.CharField(max_length=300, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="debate_threads",
    )
    is_seeded = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return self.main_heading


class DebatePost(models.Model):
    """Either the opening critique or a counter-argument inside a DebateThread."""

    class Role(models.TextChoices):
        CRITIQUE = "critique", "Critique"
        COUNTER = "counter", "Counter-POV"

    thread = models.ForeignKey(
        DebateThread,
        related_name="posts",
        on_delete=models.CASCADE,
    )
    role = models.CharField(max_length=16, choices=Role.choices)
    post_slug = models.SlugField(max_length=120, blank=True)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="debate_posts",
    )
    author_name = models.CharField(max_length=150)
    author_name_hi = models.CharField(max_length=150, blank=True)
    body = models.TextField()
    body_hi = models.TextField(blank=True)
    citation = models.CharField(max_length=500, blank=True)
    base_votes = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    @property
    def total_votes(self) -> int:
        return self.base_votes + self.user_votes.count()

    def __str__(self) -> str:
        return f"{self.role} by {self.author_name} ({self.thread.slug})"


class DebateVote(models.Model):
    """Tracks one active position vote per authenticated user per debate thread."""

    thread = models.ForeignKey(
        DebateThread,
        related_name="votes",
        on_delete=models.CASCADE,
    )
    post = models.ForeignKey(
        DebatePost,
        related_name="user_votes",
        on_delete=models.CASCADE,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name="debate_votes",
        on_delete=models.CASCADE,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["thread", "user"],
                name="one_vote_per_user_per_thread",
            )
        ]

    def __str__(self) -> str:
        return f"{self.user} -> {self.post_id}"
