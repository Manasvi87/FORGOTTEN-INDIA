"""Content-publication signals that notify account holders of newly added material."""

from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver

from apps.accounts.models import UserNotification
from apps.accounts.notifications import is_notifications_suppressed, notify_all_account_users

from .models import ShlokaOfDay, Tradition, VerseEntry


@receiver(pre_save, sender=Tradition)
def capture_prior_tradition_status(sender, instance: Tradition, **kwargs) -> None:
    if instance.pk:
        instance._prior_status = (  # type: ignore[attr-defined]
            Tradition.objects.filter(pk=instance.pk).values_list("status", flat=True).first()
        )
    else:
        instance._prior_status = None  # type: ignore[attr-defined]


@receiver(post_save, sender=Tradition)
def notify_on_tradition_published(sender, instance: Tradition, created: bool, **kwargs) -> None:
    if is_notifications_suppressed():
        return
    prior = getattr(instance, "_prior_status", None)
    newly_published = instance.status == Tradition.Status.PUBLISHED and (
        created or prior != Tradition.Status.PUBLISHED
    )
    if not newly_published:
        return

    hi_name = instance.title_hi or instance.title
    notify_all_account_users(
        category=UserNotification.Category.TRADITION,
        title=f"New Tradition: {instance.title}",
        title_hi=f"नई परंपरा: {hi_name}",
        message=f"Explore the sourced breakdown and myth check for '{instance.title}'.",
        message_hi=f"'{hi_name}' का प्रमाण-सहित विवरण और मिथक जांच पढ़ें।",
        target_page="traditions",
    )


@receiver(post_save, sender=VerseEntry)
def notify_on_new_verse(sender, instance: VerseEntry, created: bool, **kwargs) -> None:
    if is_notifications_suppressed() or not created:
        return
    hi_ref = instance.reference_hi or instance.reference
    col_name = instance.collection.name if instance.collection_id else "Ancient Texts"
    col_name_hi = (
        instance.collection.name_hi
        if instance.collection_id and instance.collection.name_hi
        else col_name
    )
    notify_all_account_users(
        category=UserNotification.Category.TEXT,
        title=f"New Verse in {col_name}",
        title_hi=f"{col_name_hi} में नया श्लोक",
        message=f"Added {instance.reference} with word-by-word meanings and context.",
        message_hi=f"शब्दार्थ और संदर्भ सहित {hi_ref} जोड़ा गया।",
        target_page="texts",
    )


@receiver(post_save, sender=ShlokaOfDay)
def notify_on_new_shloka(sender, instance: ShlokaOfDay, created: bool, **kwargs) -> None:
    if is_notifications_suppressed() or not created:
        return
    notify_all_account_users(
        category=UserNotification.Category.SHLOKA,
        title=f"New Shloka Added: {instance.source}",
        title_hi=f"नया श्लोक जोड़ा गया: {instance.source}",
        message=f"“{instance.meaning}” — view it in the daily shloka spotlight.",
        message_hi=f"“{instance.meaning_hi or instance.meaning}” — होम पेज पर देखें।",
        target_page="home",
    )
