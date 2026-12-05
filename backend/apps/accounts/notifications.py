"""Helpers to fan out in-app content notifications to signed-up users."""

from __future__ import annotations

import threading
from contextlib import contextmanager

from django.db.models import Q

from .models import User, UserNotification

_STATE = threading.local()


def is_notifications_suppressed() -> bool:
    return getattr(_STATE, "suppress_depth", 0) > 0


@contextmanager
def suppress_content_notifications():
    """Temporarily mute new-content fan-out during initial seed/fixture commands."""
    depth = getattr(_STATE, "suppress_depth", 0)
    _STATE.suppress_depth = depth + 1
    try:
        yield
    finally:
        _STATE.suppress_depth = max(0, getattr(_STATE, "suppress_depth", 1) - 1)


def notify_all_account_users(
    *,
    category: str,
    title: str,
    title_hi: str = "",
    message: str,
    message_hi: str = "",
    target_page: str = "home",
    exclude_user_id: int | None = None,
) -> int:
    """Create a notification for every active, non-banned registered user."""
    if is_notifications_suppressed():
        return 0

    qs = User.objects.filter(is_active=True, is_banned=False)
    if exclude_user_id is not None:
        qs = qs.exclude(pk=exclude_user_id)

    user_ids = list(qs.values_list("pk", flat=True))
    if not user_ids:
        return 0

    rows = [
        UserNotification(
            user_id=uid,
            category=category,
            title=title[:200],
            title_hi=(title_hi or "")[:200],
            message=message,
            message_hi=message_hi or "",
            target_page=target_page,
        )
        for uid in user_ids
    ]
    UserNotification.objects.bulk_create(rows)
    return len(rows)


def notify_submitter_of_story_decision(story, *, approved: bool) -> int:
    """Notify the author of a submitted elder story when it is approved or rejected."""
    author = getattr(story, "submitted_by", None)
    if not author or not author.is_active or author.is_banned:
        return 0

    notes = (getattr(story, "moderator_notes", "") or "").strip()
    if approved:
        note_en = f" Note: {notes}" if notes else ""
        note_hi = f" टिप्पणी: {notes}" if notes else ""
        UserNotification.objects.create(
            user=author,
            category=UserNotification.Category.STORY,
            title=f"Your story was approved: {story.elder_name}",
            title_hi=f"आपकी कहानी स्वीकृत हो गई: {story.elder_name}",
            message=f"Your submitted elder story ({story.region}) is now live in the Living Archive.{note_en}",
            message_hi=f"आपकी भेजी गई कहानी ({story.region}) समीक्षा के बाद जीवंत अभिलेख में जुड़ गई है।{note_hi}",
            target_page="traditions",
        )
        return 1

    reason_en = f" Reason: {notes}" if notes else ""
    reason_hi = f" कारण: {notes}" if notes else ""
    UserNotification.objects.create(
        user=author,
        category=UserNotification.Category.REVIEW,
        title=f"Story not published: {story.elder_name}",
        title_hi=f"कहानी स्वीकृत नहीं हुई: {story.elder_name}",
        message=(
            f"Your submitted elder story ({story.region}) was not added to the Living Archive."
            f"{reason_en}"
        ),
        message_hi=(
            f"आपकी भेजी गई कहानी ({story.region}) समीक्षा के बाद जीवंत अभिलेख में शामिल नहीं की गई।"
            f"{reason_hi}"
        ),
        target_page="traditions",
    )
    return 1


def notify_admins_of_story_submission(story) -> int:
    """Notify staff/owner accounts whenever an elder story enters the review queue."""
    admin_ids = list(
        User.objects.filter(is_active=True, is_banned=False)
        .filter(Q(is_staff=True) | Q(is_superuser=True))
        .values_list("pk", flat=True)
    )
    if not admin_ids:
        return 0

    submitter = story.submitted_name or "A reader"
    rows = [
        UserNotification(
            user_id=uid,
            category=UserNotification.Category.REVIEW,
            title=f"Story pending review: {story.elder_name}",
            title_hi=f"समीक्षा के लिए नई कहानी: {story.elder_name}",
            message=f"{submitter} submitted an elder story ({story.region}) for Living Archive review.",
            message_hi=f"{submitter} ने जीवंत अभिलेख की समीक्षा के लिए एक कहानी ({story.region}) भेजी है।",
            target_page="auth",
        )
        for uid in admin_ids
    ]
    UserNotification.objects.bulk_create(rows)
    return len(rows)


def notify_submitter_of_story_decision(story, *, approved: bool) -> int:
    """Notify the author of a submitted elder story when it is approved or rejected."""
    author = getattr(story, "submitted_by", None)
    if not author or not author.is_active or author.is_banned:
        return 0

    notes = (getattr(story, "moderator_notes", "") or "").strip()
    if approved:
        note_en = f" Note: {notes}" if notes else ""
        note_hi = f" टिप्पणी: {notes}" if notes else ""
        UserNotification.objects.create(
            user=author,
            category=UserNotification.Category.STORY,
            title=f"Your story was approved: {story.elder_name}",
            title_hi=f"आपकी कहानी स्वीकृत हो गई: {story.elder_name}",
            message=f"Your submitted elder story ({story.region}) is now live in the Living Archive.{note_en}",
            message_hi=f"आपकी भेजी गई कहानी ({story.region}) समीक्षा के बाद जीवंत अभिलेख में जुड़ गई है।{note_hi}",
            target_page="traditions",
        )
        return 1

    reason_en = f" Reason: {notes}" if notes else ""
    reason_hi = f" कारण: {notes}" if notes else ""
    UserNotification.objects.create(
        user=author,
        category=UserNotification.Category.REVIEW,
        title=f"Story not published: {story.elder_name}",
        title_hi=f"कहानी स्वीकृत नहीं हुई: {story.elder_name}",
        message=(
            f"Your submitted elder story ({story.region}) was not added to the Living Archive."
            f"{reason_en}"
        ),
        message_hi=(
            f"आपकी भेजी गई कहानी ({story.region}) समीक्षा के बाद जीवंत अभिलेख में शामिल नहीं की गई।"
            f"{reason_hi}"
        ),
        target_page="traditions",
    )
    return 1
