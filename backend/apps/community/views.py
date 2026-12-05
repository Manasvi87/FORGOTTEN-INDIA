"""API views for moderated Elder Stories and Sourced Debates (Phase E)."""

import uuid

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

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
        return Response(
            {
                "detail": "Submitted for moderation review. Approved stories appear in the Living Archive.",
                "story": serialize_elder_story(story, lang),
            },
            status=status.HTTP_201_CREATED,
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
