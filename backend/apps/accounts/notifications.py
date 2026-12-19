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


def notify_new_verses_batch(verses, *, collections_by_id: dict[int, object] | None = None) -> int:
    """Emit per-collection notifications after bulk-inserting new VerseEntry rows."""
    if is_notifications_suppressed() or not verses:
        return 0

    grouped: dict[int, list] = {}
    for verse in verses:
        grouped.setdefault(verse.collection_id, []).append(verse)

    if collections_by_id is None:
        from apps.traditions.models import TextCollection

        collections_by_id = {
            c.pk: c for c in TextCollection.objects.filter(pk__in=list(grouped.keys()))
        }

    total_created = 0
    for col_id, col_verses in grouped.items():
        col = collections_by_id.get(col_id)
        col_name = getattr(col, "name", "") or "Ancient Texts"
        col_name_hi = getattr(col, "name_hi", "") or col_name
        count = len(col_verses)
        first = col_verses[0]
        last = col_verses[-1]
        first_ref = first.reference or first.verse_id
        first_ref_hi = first.reference_hi or first_ref
        last_ref = last.reference or last.verse_id
        last_ref_hi = last.reference_hi or last_ref

        if count == 1:
            total_created += notify_all_account_users(
                category=UserNotification.Category.TEXT,
                title=f"New Verse in {col_name}",
                title_hi=f"{col_name_hi} में नया श्लोक",
                message=f"Added {first_ref} with word-by-word meanings and context.",
                message_hi=f"शब्दार्थ और संदर्भ सहित {first_ref_hi} जोड़ा गया।",
                target_page="texts",
            )
        else:
            range_en = first_ref if first_ref == last_ref else f"{first_ref} to {last_ref}"
            range_hi = first_ref_hi if first_ref_hi == last_ref_hi else f"{first_ref_hi} से {last_ref_hi}"
            total_created += notify_all_account_users(
                category=UserNotification.Category.TEXT,
                title=f"{count} New Verses in {col_name}",
                title_hi=f"{col_name_hi} में {count} नए श्लोक",
                message=f"Added {range_en} ({count} shlokas) with word-by-word meanings and context.",
                message_hi=f"शब्दार्थ और संदर्भ सहित {range_hi} ({count} नए श्लोक) जोड़े गए।",
                target_page="texts",
            )
    return total_created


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
