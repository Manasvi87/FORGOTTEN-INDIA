"""Read-only Phase D API views for traditions, texts/verses, daily shloka, and search."""

from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ShlokaOfDay, TextCollection, Tradition
from .search import search_archive
from .serializers import (
    resolve_lang,
    serialize_shloka,
    serialize_text_collection,
    serialize_tradition,
)


class TraditionListView(APIView):
    """List published traditions only (with verified claims and sources)."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        category = (request.query_params.get("category") or "").strip()

        qs = Tradition.objects.filter(status=Tradition.Status.PUBLISHED).prefetch_related("claims")
        if category and category.lower() != "all":
            qs = qs.filter(category=category)

        results = [serialize_tradition(item, lang) for item in qs]
        return Response({"count": len(results), "results": results}, status=status.HTTP_200_OK)


class TraditionDetailView(APIView):
    """Retrieve one published tradition by slug (drafts return 404)."""

    permission_classes = [permissions.AllowAny]

    def get(self, request, slug: str):
        lang = resolve_lang(request.query_params.get("lang"))
        tradition = get_object_or_404(
            Tradition.objects.filter(status=Tradition.Status.PUBLISHED).prefetch_related("claims"),
            slug=slug,
        )
        return Response(serialize_tradition(tradition, lang), status=status.HTTP_200_OK)


class TextCollectionListView(APIView):
    """List ancient text collections along with their nested verses."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        qs = TextCollection.objects.prefetch_related("verses")
        results = [serialize_text_collection(col, lang) for col in qs]
        return Response({"count": len(results), "results": results}, status=status.HTTP_200_OK)


class TextCollectionDetailView(APIView):
    """Retrieve one ancient text collection and its verses by slug."""

    permission_classes = [permissions.AllowAny]

    def get(self, request, slug: str):
        lang = resolve_lang(request.query_params.get("lang"))
        col = get_object_or_404(TextCollection.objects.prefetch_related("verses"), slug=slug)
        return Response(serialize_text_collection(col, lang), status=status.HTTP_200_OK)


class ShlokaListView(APIView):
    """List featured Shlokas of the Day."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        qs = ShlokaOfDay.objects.all()
        results = [serialize_shloka(item, lang) for item in qs]
        return Response({"count": len(results), "results": results}, status=status.HTTP_200_OK)


class DailyShlokaView(APIView):
    """Retrieve today's featured shloka."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        shloka = ShlokaOfDay.objects.filter(is_daily=True).first() or ShlokaOfDay.objects.first()
        if not shloka:
            return Response({"detail": "No daily shloka is configured yet."}, status=status.HTTP_404_NOT_FOUND)
        return Response(serialize_shloka(shloka, lang), status=status.HTTP_200_OK)


class ArchiveSearchView(APIView):
    """Search traditions, texts/verses, and shlokas across English, Hindi, and Sanskrit."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        query = request.query_params.get("q", "")
        return Response(search_archive(query, lang), status=status.HTTP_200_OK)
