"""Serializers and validation for moderated Elder Stories and Sourced Debates."""

from django.utils import timezone
from django.utils.timesince import timesince
from rest_framework import serializers

from apps.traditions.audit import audit_citation
from apps.traditions.serializers import SiteLang

from .models import DebatePost, DebateThread, DebateVote, ElderStory


def _format_created(dt, lang: SiteLang) -> str:
    delta = timezone.now() - dt
    if delta.total_seconds() < 60:
        return "अभी" if lang == "hi" else "Just now"
    return f"{timesince(dt)} ago"


def serialize_elder_story(story: ElderStory, lang: SiteLang = "en") -> dict:
    return {
        "id": str(story.pk),
        "traditionId": story.tradition_slug,
        "quote": story.quote,
        "elderName": story.elder_name,
        "region": story.region,
        "submittedBy": story.submitted_name or None,
        "createdAt": _format_created(story.created_at, lang),
        "status": story.status,
        "moderatorNotes": story.moderator_notes or "",
        "reviewedAt": story.reviewed_at.isoformat() if story.reviewed_at else None,
    }


def serialize_debate_post(post: DebatePost, lang: SiteLang = "en") -> dict:
    author = (post.author_name_hi if lang == "hi" and post.author_name_hi else post.author_name)
    body = (post.body_hi if lang == "hi" and post.body_hi else post.body)
    payload: dict = {
        "id": post.post_slug or str(post.pk),
        "dbId": post.pk,
        "author": author,
        "body": body,
        "votes": post.total_votes,
        "createdAt": _format_created(post.created_at, lang),
    }
    if post.citation:
        payload["citation"] = post.citation
    return payload


def serialize_debate_thread(
    thread: DebateThread,
    lang: SiteLang = "en",
    user=None,
) -> dict:
    posts = list(thread.posts.all())
    critique = next((p for p in posts if p.role == DebatePost.Role.CRITIQUE), None)
    counters = [p for p in posts if p.role == DebatePost.Role.COUNTER]

    user_vote: str | None = None
    if user and getattr(user, "is_authenticated", False):
        vote = DebateVote.objects.filter(thread=thread, user=user).select_related("post").first()
        if vote:
            user_vote = (
                "critique"
                if vote.post.role == DebatePost.Role.CRITIQUE
                else (vote.post.post_slug or str(vote.post_id))
            )

    heading = (
        thread.main_heading_hi
        if lang == "hi" and thread.main_heading_hi
        else thread.main_heading
    )

    return {
        "id": thread.slug,
        "mainHeading": heading,
        "critique": serialize_debate_post(critique, lang) if critique else None,
        "counters": [serialize_debate_post(c, lang) for c in counters],
        "userVote": user_vote,
    }


class CreateElderStorySerializer(serializers.Serializer):
    tradition_id = serializers.SlugField(max_length=120, default="all", required=False)
    elder_name = serializers.CharField(max_length=150)
    region = serializers.CharField(max_length=150)
    quote = serializers.CharField()

    def validate_quote(self, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 12:
            raise serializers.ValidationError("Please share at least a sentence about your elder's perspective.")
        return cleaned


def _validate_optional_citation(value: str) -> str:
    cleaned = (value or "").strip()
    if not cleaned:
        return ""
    audit = audit_citation(cleaned)
    if not audit.is_real_source:
        raise serializers.ValidationError(audit.reason)
    return cleaned


class CreateDebateThreadSerializer(serializers.Serializer):
    main_heading = serializers.CharField(max_length=300)
    body = serializers.CharField()
    citation = serializers.CharField(max_length=500, required=False, allow_blank=True)

    def validate_citation(self, value: str) -> str:
        return _validate_optional_citation(value)


class CreateCounterPostSerializer(serializers.Serializer):
    body = serializers.CharField()
    citation = serializers.CharField(max_length=500, required=False, allow_blank=True)

    def validate_citation(self, value: str) -> str:
        return _validate_optional_citation(value)
