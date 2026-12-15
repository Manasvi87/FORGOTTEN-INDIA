"""Read-only Phase D API views for traditions, texts/verses, daily shloka, and search."""

from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ShlokaOfDay, TextCollection, Tradition, VerseEntry
from .search import search_archive
from .serializers import (
    resolve_lang,
    serialize_shloka,
    serialize_text_collection,
    serialize_tradition,
)
from .tts import (
    ShlokaAudioNotFoundError,
    TtsInputError,
    TtsSynthesisError,
    get_or_create_tts_mp3,
    get_shloka_audio_from_storage,
    get_word_audio_from_storage,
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


class TextsAudioView(APIView):
    """Audio endpoint for object-storage Sanskrit shlokas and neural EN/HI word & line meanings."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        kind = (request.query_params.get("kind") or "line").strip().lower()
        lang = resolve_lang(request.query_params.get("lang"))
        verse_id = (request.query_params.get("verse_id") or "").strip()
        text = request.query_params.get("text") or ""

        if kind == "shloka":
            if verse_id:
                verse = VerseEntry.objects.filter(verse_id=verse_id).first()
                if verse is not None and verse.devanagari.strip():
                    text = verse.devanagari
            try:
                audio_bytes, content_type = get_shloka_audio_from_storage(text)
            except TtsInputError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
            except ShlokaAudioNotFoundError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)

            response = HttpResponse(audio_bytes, content_type=content_type)
            response["Cache-Control"] = "public, max-age=31536000, immutable"
            response["X-TTS-Voice"] = "vagdhenu"
            return response

        if kind == "word":
            try:
                stored_word = get_word_audio_from_storage(text)
            except TtsInputError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
            if stored_word is not None:
                audio_bytes, content_type = stored_word
                response = HttpResponse(audio_bytes, content_type=content_type)
                response["Cache-Control"] = "public, max-age=31536000, immutable"
                response["X-TTS-Voice"] = "vagdhenu"
                return response

        if kind == "line" and verse_id:
            verse = VerseEntry.objects.filter(verse_id=verse_id).first()
            if verse is not None:
                text = (
                    verse.line_meaning_hi
                    if lang == "hi" and verse.line_meaning_hi.strip()
                    else verse.line_meaning
                )

        try:
            audio_bytes, voice = get_or_create_tts_mp3(kind=kind, lang=lang, text=text)
        except TtsInputError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except TtsSynthesisError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        response = HttpResponse(audio_bytes, content_type="audio/mpeg")
        response["Cache-Control"] = "public, max-age=31536000, immutable"
        response["X-TTS-Voice"] = voice
        return response
