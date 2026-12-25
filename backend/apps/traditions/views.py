"""Read-only Phase D API views for traditions, texts/verses, daily shloka, and search."""

import hmac

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .guide import ask_guide
from .models import (
    DidYouKnowFact,
    GuideEndpointConfig,
    RegionalTradition,
    ShlokaOfDay,
    TextCollection,
    Tradition,
    VerseEntry,
)
from .search import search_archive
from .serializers import (
    resolve_lang,
    serialize_did_you_know,
    serialize_regional_tradition,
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


class RegionalTraditionListView(APIView):
    """List state/UT and pan-Indian traditions across rituals, food, clothing, and guides."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        domain = (request.query_params.get("domain") or "").strip().lower()
        region = (request.query_params.get("region") or "").strip()

        qs = RegionalTradition.objects.all()
        if domain and domain != "all":
            qs = qs.filter(domain=domain)
        if region and region.lower() != "all":
            qs = qs.filter(region__iexact=region)

        results = [serialize_regional_tradition(item, lang) for item in qs]
        return Response({"count": len(results), "results": results}, status=status.HTTP_200_OK)


class DidYouKnowListView(APIView):
    """List curated, sourced Did You Know cultural and historical facts from the database."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        lang = resolve_lang(request.query_params.get("lang"))
        category = (request.query_params.get("category") or "").strip()
        qs = DidYouKnowFact.objects.all()
        if category and category.lower() != "all":
            qs = qs.filter(category__iexact=category)
        results = [serialize_did_you_know(item, lang) for item in qs]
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


class GuideAskView(APIView):
    """Answer cultural & platform questions via live Colab LLM/RAG with archive fallback."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        question = str(request.data.get("question") or "").strip()
        if not question:
            return Response(
                {"detail": "Please enter a question for the Guide."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        lang = resolve_lang(request.data.get("lang") or request.query_params.get("lang"))
        visitor_language = str(request.data.get("visitor_language") or "English").strip()[:60]
        raw_history = request.data.get("history")
        history = raw_history if isinstance(raw_history, list) else []

        payload = ask_guide(
            question,
            history=history,
            lang=lang,
            visitor_language=visitor_language,
        )
        return Response(payload, status=status.HTTP_200_OK)


class GuideRegisterView(APIView):
    """Update the active Colab endpoint URL via staff session or CHATBOT_REGISTER_SECRET."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        configured_secret = (getattr(settings, "CHATBOT_REGISTER_SECRET", "") or "").strip()
        provided_secret = str(
            request.headers.get("X-Guide-Secret") or request.data.get("secret") or ""
        ).strip()
        is_staff = bool(
            request.user
            and request.user.is_authenticated
            and (request.user.is_staff or request.user.is_superuser)
        )
        secret_ok = bool(
            configured_secret
            and provided_secret
            and hmac.compare_digest(configured_secret, provided_secret)
        )
        if not (is_staff or secret_ok):
            return Response(
                {"detail": "Staff sign-in or valid X-Guide-Secret header required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        api_url = str(request.data.get("api_url") or "").strip().rstrip("/")
        if api_url:
            validator = URLValidator(schemes=["http", "https"])
            try:
                validator(api_url)
            except ValidationError:
                return Response(
                    {"detail": "Invalid api_url; expected an http(s) URL."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        is_active = bool(request.data.get("is_active", bool(api_url)))
        config, _ = GuideEndpointConfig.objects.update_or_create(
            name="default",
            defaults={"api_url": api_url, "is_active": is_active},
        )
        return Response(
            {
                "name": config.name,
                "api_url": config.api_url,
                "is_active": config.is_active,
            },
            status=status.HTTP_200_OK,
        )
