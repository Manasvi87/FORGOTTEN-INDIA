"""API views for moderated Elder Stories and Sourced Debates (Phase E)."""

import uuid

from django.db import transaction
from django.db.models import Case, IntegerField, Value, When
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import UserNotification
from apps.accounts.notifications import (
    notify_admins_of_story_submission,
    notify_all_account_users,
    notify_submitter_of_story_decision,
)
from apps.traditions.serializers import resolve_lang

from .models import DebatePost, DebateThread, DebateVote, ElderStory
from .serializers import (
    CreateCounterPostSerializer,
    CreateDebateThreadSerializer,
    CreateElderStorySerializer,
    serialize_debate_thread,
    serialize_elder_story,
)


class ElderStoryListCreateView(APIView):
    """
    GET: Public list of APPROVED elder stories (optional ?tradition_id=...).
    POST: Authenticated submission queued as PENDING for editorial moderation.
    """

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        tradition_id = (request.query_params.get("tradition_id") or "").strip()

        qs = ElderStory.objects.filter(status=ElderStory.ModerationStatus.APPROVED)
        if tradition_id and tradition_id != "all":
            qs = qs.filter(tradition_slug__in=[tradition_id, "all"])

        results = [serialize_elder_story(item, lang) for item in qs]
        return Response({"count": len(results), "results": results}, status=status.HTTP_200_OK)

    def post(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        serializer = CreateElderStorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        story = ElderStory.objects.create(
            tradition_slug=data.get("tradition_id") or "all",
            elder_name=data["elder_name"].strip(),
            region=data["region"].strip(),
            quote=data["quote"],
            submitted_by=request.user,
            submitted_name=request.user.full_name,
            status=ElderStory.ModerationStatus.PENDING,
        )
        notify_admins_of_story_submission(story)
        return Response(
            {
                "detail": "Submitted for moderation review. Approved stories appear in the Living Archive.",
                "story": serialize_elder_story(story, lang),
            },
            status=status.HTTP_201_CREATED,
        )


def notify_story_published_to_archive(story: ElderStory) -> None:
    """Broadcast a content notification when an elder story enters the Living Archive."""
    notify_submitter_of_story_decision(story, approved=True)
    notify_all_account_users(
        category=UserNotification.Category.STORY,
        title=f"New Living Archive Story: {story.elder_name}",
        title_hi=f"जीवंत अभिलेख में नई कहानी: {story.elder_name}",
        message=f"An elder perspective from {story.region} was reviewed and published to the Living Archive.",
        message_hi=f"{story.region} से एक बुज़ुर्ग की कहानी समीक्षा के बाद जीवंत अभिलेख में जुड़ गई है।",
        target_page="traditions",
        exclude_user_id=story.submitted_by_id,
    )


class AdminElderStoryReviewListView(APIView):
    """GET: Owner/admin queue of Elder Stories (pending, approved, rejected)."""

    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        status_filter = (request.query_params.get("status") or "all").strip().lower()

        all_stories = ElderStory.objects.all()
        pending_count = all_stories.filter(status=ElderStory.ModerationStatus.PENDING).count()
        approved_count = all_stories.filter(status=ElderStory.ModerationStatus.APPROVED).count()
        rejected_count = all_stories.filter(status=ElderStory.ModerationStatus.REJECTED).count()

        qs = all_stories.annotate(
            status_rank=Case(
                When(status=ElderStory.ModerationStatus.PENDING, then=Value(0)),
                When(status=ElderStory.ModerationStatus.APPROVED, then=Value(1)),
                default=Value(2),
                output_field=IntegerField(),
            )
        ).order_by("status_rank", "-created_at", "-id")

        if status_filter in (
            ElderStory.ModerationStatus.PENDING,
            ElderStory.ModerationStatus.APPROVED,
            ElderStory.ModerationStatus.REJECTED,
        ):
            qs = qs.filter(status=status_filter)

        return Response(
            {
                "pending_count": pending_count,
                "approved_count": approved_count,
                "rejected_count": rejected_count,
                "stories": [serialize_elder_story(item, lang) for item in qs[:200]],
            },
            status=status.HTTP_200_OK,
        )


class AdminElderStoryApproveView(APIView):
    """POST: Owner/admin approves a submitted story for the Living Archive."""

    permission_classes = [permissions.IsAdminUser]

    def post(self, request, story_id: int):
        lang = resolve_lang(request.query_params.get("lang"))
        story = get_object_or_404(ElderStory, pk=story_id)
        was_already_approved = story.status == ElderStory.ModerationStatus.APPROVED
        notes = (request.data.get("notes") or "").strip()

        story.approve(notes=notes)
        if not was_already_approved:
            notify_story_published_to_archive(story)

        return Response(
            {
                "detail": f"Approved story from {story.elder_name}. It is now live in the Living Archive.",
                "story": serialize_elder_story(story, lang),
            },
            status=status.HTTP_200_OK,
        )


class AdminElderStoryRejectView(APIView):
    """POST: Owner/admin rejects a submitted story so it stays out of the Living Archive."""

    permission_classes = [permissions.IsAdminUser]

    def post(self, request, story_id: int):
        lang = resolve_lang(request.query_params.get("lang"))
        story = get_object_or_404(ElderStory, pk=story_id)
        was_already_rejected = story.status == ElderStory.ModerationStatus.REJECTED
        notes = (request.data.get("notes") or "").strip()
        story.reject(notes=notes)
        if not was_already_rejected:
            notify_submitter_of_story_decision(story, approved=False)
        return Response(
            {
                "detail": f"Rejected story from {story.elder_name}.",
                "story": serialize_elder_story(story, lang),
            },
            status=status.HTTP_200_OK,
        )


class DebateThreadListCreateView(APIView):
    """
    GET: Public list of sourced debate threads + counters + vote counts.
    POST: Authenticated user publishes a new debate heading & opening critique.
    """

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        threads = DebateThread.objects.prefetch_related("posts", "posts__user_votes")
        results = [serialize_debate_thread(th, lang, request.user) for th in threads]
        return Response({"count": len(results), "results": results}, status=status.HTTP_200_OK)

    @transaction.atomic
    def post(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        serializer = CreateDebateThreadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        base_slug = slugify(data["main_heading"])[:110] or "debate"
        slug = f"{base_slug}-{uuid.uuid4().hex[:6]}"
        thread = DebateThread.objects.create(
            slug=slug,
            main_heading=data["main_heading"].strip(),
            created_by=request.user,
        )
        critique = DebatePost.objects.create(
            thread=thread,
            role=DebatePost.Role.CRITIQUE,
            post_slug=f"critique-{uuid.uuid4().hex[:8]}",
            author=request.user,
            author_name=request.user.full_name,
            body=data["body"].strip(),
            citation=data.get("citation", ""),
        )
        DebateVote.objects.create(thread=thread, post=critique, user=request.user)
        notify_all_account_users(
            category=UserNotification.Category.DEBATE,
            title=f"New Debate: {thread.main_heading[:120]}",
            title_hi=f"नई बहस: {thread.main_heading[:120]}",
            message=f"{request.user.full_name} started a new community discussion.",
            message_hi=f"{request.user.full_name} ने एक नई बहस शुरू की है।",
            target_page="todays-debate",
            exclude_user_id=request.user.pk,
        )
        return Response(
            serialize_debate_thread(thread, lang, request.user),
            status=status.HTTP_201_CREATED,
        )


class DebateCounterCreateView(APIView):
    """POST a counter-POV to an existing DebateThread (authenticated)."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, slug: str):
        lang = resolve_lang(request.query_params.get("lang"))
        thread = get_object_or_404(DebateThread, slug=slug)
        serializer = CreateCounterPostSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        DebatePost.objects.create(
            thread=thread,
            role=DebatePost.Role.COUNTER,
            post_slug=f"counter-{uuid.uuid4().hex[:8]}",
            author=request.user,
            author_name=request.user.full_name,
            body=data["body"].strip(),
            citation=data.get("citation", ""),
        )
        return Response(
            serialize_debate_thread(thread, lang, request.user),
            status=status.HTTP_201_CREATED,
        )


class DebateVoteToggleView(APIView):
    """Toggle or switch an authenticated user's position vote in a DebateThread."""

    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, slug: str):
        lang = resolve_lang(request.query_params.get("lang"))
        thread = get_object_or_404(DebateThread, slug=slug)
        target = (request.data.get("target") or "").strip()
        if not target:
            return Response(
                {"detail": "Specify 'target' ('critique' or a counter post id)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if target == "critique":
            post = thread.posts.filter(role=DebatePost.Role.CRITIQUE).first()
        else:
            post = thread.posts.filter(role=DebatePost.Role.COUNTER, post_slug=target).first()
            if not post and target.isdigit():
                post = thread.posts.filter(role=DebatePost.Role.COUNTER, pk=int(target)).first()

        if not post:
            return Response({"detail": "Debate post not found."}, status=status.HTTP_404_NOT_FOUND)

        existing = DebateVote.objects.filter(thread=thread, user=request.user).first()
        if existing and existing.post_id == post.pk:
            existing.delete()
        elif existing:
            existing.post = post
            existing.save(update_fields=["post"])
        else:
            DebateVote.objects.create(thread=thread, post=post, user=request.user)

        return Response(
            serialize_debate_thread(thread, lang, request.user),
            status=status.HTTP_200_OK,
        )
