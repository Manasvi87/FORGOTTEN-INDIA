"""Ask the Guide orchestration: live Colab RAG bridge with verified archive fallback."""

from __future__ import annotations

import http.client
import json
import logging
import re
import urllib.error
import urllib.request
from functools import reduce
from operator import or_
from typing import Any

from django.conf import settings
from django.db import DatabaseError
from django.db.models import Q

from .models import GuideEndpointConfig, ShlokaOfDay, Tradition, VerseEntry
from .serializers import serialize_tradition

logger = logging.getLogger(__name__)


def resolve_guide_endpoint() -> str:
    """Return active DB-configured Colab/LLM endpoint URL, falling back to env setting."""
    try:
        db_url = (
            GuideEndpointConfig.objects.filter(is_active=True)
            .exclude(api_url="")
            .order_by("-updated_at")
            .values_list("api_url", flat=True)
            .first()
        )
        if db_url:
            return db_url.strip().rstrip("/")
    except DatabaseError:
        pass
    return (getattr(settings, "CHATBOT_API_URL", "") or "").strip().rstrip("/")


def _format_source_label(source_path: str) -> str:
    """Convert internal markdown path into a concise human-readable section label."""
    cleaned = (source_path or "").replace("\\", "/").strip()
    if not cleaned:
        return ""
    stem = cleaned.rsplit("/", 1)[-1]
    if stem.endswith(".md"):
        stem = stem[:-3]
    return stem.replace("_", " ").strip().title()


def _call_colab_chat(
    endpoint: str,
    *,
    question: str,
    history: list[dict[str, str]],
    lang: str,
    visitor_language: str,
) -> dict[str, Any]:
    """Send chat query + recent turns to the Colab FastAPI endpoint."""
    payload = json.dumps(
        {
            "question": question,
            "history": history[-6:],
            "lang": lang,
            "visitor_language": visitor_language,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        f"{endpoint}/chat",
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "curl/8.5.0",
        },
    )
    timeout = int(getattr(settings, "CHATBOT_TIMEOUT_SECONDS", 45) or 45)
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
        raw = json.loads(resp.read().decode("utf-8"))

    answer_text = str(raw.get("answer") or "").strip()
    if not answer_text:
        raise ValueError("Colab endpoint returned an empty answer.")

    raw_sources = raw.get("sources") or []
    sources: list[str] = []
    for s in raw_sources:
        label = _format_source_label(str(s))
        if label and label not in sources:
            sources.append(label)

    return {
        "question": question,
        "answer": answer_text,
        "mode": "colab",
        "intent": str(raw.get("intent") or ""),
        "confidence": raw.get("confidence"),
        "sources": sources,
        "tradition": "",
        "today": "",
        "claims": [],
    }


_STOPWORDS = frozenset(
    {
        "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
        "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on",
        "or", "should", "tell", "that", "the", "this", "to", "what", "when",
        "where", "which", "who", "why", "will", "with", "you", "your", "most",
        "famous", "about", "indian", "tradition", "traditions", "website", "site",
    }
)


def _extract_query_terms(question: str) -> list[str]:
    tokens = re.findall(r"[a-z0-9\u0900-\u097f]+", (question or "").lower())
    meaningful = [t for t in tokens if len(t) >= 2 and t not in _STOPWORDS]
    return (meaningful or tokens)[:5]


def _build_archive_fallback(question: str, lang: str) -> dict[str, Any]:
    """Lightweight single-row DB fallback when Colab is offline (safe on 512MB Render)."""
    resolved_lang = "hi" if lang == "hi" else "en"
    terms = _extract_query_terms(question)

    if terms:
        tradition_q = reduce(
            or_,
            [
                Q(title__icontains=t)
                | Q(title_hi__icontains=t)
                | Q(sanskrit_or_local_term__icontains=t)
                | Q(short_summary__icontains=t)
                | Q(short_summary_hi__icontains=t)
                for t in terms
            ],
        )
        matched_tradition = (
            Tradition.objects.filter(status=Tradition.Status.PUBLISHED)
            .filter(tradition_q)
            .prefetch_related("claims")
            .first()
        )
        if matched_tradition is not None:
            item = serialize_tradition(matched_tradition, resolved_lang)
            claims = [
                {
                    "claim": c["claim"],
                    "level": c["level"],
                    "labelOverride": c.get("labelOverride") or "",
                    "citation": c.get("citation") or "",
                }
                for c in (item.get("claims") or [])[:2]
            ]
            summary_parts = [p for p in (item.get("shortSummary"), item.get("thenSummary")) if p]
            return {
                "question": question,
                "answer": " ".join(summary_parts).strip(),
                "mode": "archive_fallback",
                "intent": "tradition_question",
                "confidence": None,
                "sources": [item.get("title") or "Traditions Archive"],
                "tradition": item.get("thenSummary") or "",
                "today": item.get("nowSummary") or "",
                "claims": claims,
            }

        verse_q = reduce(
            or_,
            [
                Q(collection__name__icontains=t)
                | Q(collection__name_hi__icontains=t)
                | Q(reference__icontains=t)
                | Q(line_meaning__icontains=t)
                | Q(line_meaning_hi__icontains=t)
                | Q(context__icontains=t)
                for t in terms
            ],
        )
        verse = (
            VerseEntry.objects.select_related("collection")
            .only(
                "verse_id",
                "reference",
                "reference_hi",
                "devanagari",
                "line_meaning",
                "line_meaning_hi",
                "context",
                "context_hi",
                "collection__name",
                "collection__name_hi",
            )
            .filter(verse_q)
            .first()
        )
        if verse is not None:
            col_name = (
                verse.collection.name_hi
                if resolved_lang == "hi" and verse.collection.name_hi
                else verse.collection.name
            )
            ref = (
                verse.reference_hi
                if resolved_lang == "hi" and verse.reference_hi
                else verse.reference
            ) or col_name
            meaning = (
                verse.line_meaning_hi
                if resolved_lang == "hi" and verse.line_meaning_hi
                else verse.line_meaning
            )
            ctx = (
                verse.context_hi
                if resolved_lang == "hi" and verse.context_hi
                else verse.context
            )
            return {
                "question": question,
                "answer": f"{ref}: {meaning}".strip(),
                "mode": "archive_fallback",
                "intent": "tradition_question",
                "confidence": None,
                "sources": [col_name or "Ancient Texts"],
                "tradition": f"{verse.devanagari} — {meaning}".strip(" —"),
                "today": ctx,
                "claims": [
                    {
                        "claim": meaning or ref,
                        "level": "Supported",
                        "labelOverride": "",
                        "citation": ref,
                    }
                ],
            }

        shloka_q = reduce(
            or_,
            [
                Q(source__icontains=t)
                | Q(meaning__icontains=t)
                | Q(meaning_hi__icontains=t)
                | Q(did_you_know__icontains=t)
                for t in terms
            ],
        )
        shloka = ShlokaOfDay.objects.filter(shloka_q).first()
        if shloka is not None:
            meaning = shloka.meaning_hi if resolved_lang == "hi" and shloka.meaning_hi else shloka.meaning
            ctx = shloka.context_hi if resolved_lang == "hi" and shloka.context_hi else shloka.context
            did_you_know = (
                shloka.did_you_know_hi
                if resolved_lang == "hi" and shloka.did_you_know_hi
                else shloka.did_you_know
            )
            return {
                "question": question,
                "answer": f"{shloka.source}: {meaning}".strip(": "),
                "mode": "archive_fallback",
                "intent": "tradition_question",
                "confidence": None,
                "sources": [shloka.source or "Today's Shloka"],
                "tradition": meaning,
                "today": ctx,
                "claims": [
                    {
                        "claim": did_you_know or meaning,
                        "level": "Supported",
                        "labelOverride": "",
                        "citation": shloka.source or "Primary Scripture",
                    }
                ],
            }

    if lang == "hi":
        answer_hi = (
            "अभी लाइव AI गाइड सर्वर जुड़ा नहीं है और इस प्रश्न के लिए अभिलेख में सीधा प्रविष्टि मिलान नहीं मिला। "
            "आप ऊपर खोज बार, 'परंपराएँ', या 'प्राचीन ग्रंथ' में विषय देख सकते हैं, या सामान्य परंपरा प्रश्न पूछ सकते हैं।"
        )
        return {
            "question": question,
            "answer": answer_hi,
            "mode": "archive_fallback",
            "intent": "unclear",
            "confidence": None,
            "sources": [],
            "tradition": "",
            "today": "",
            "claims": [],
        }

    return {
        "question": question,
        "answer": (
            "I don't have a verified archive entry matching that exact question right now while the live AI Guide notebook is offline. "
            "Try asking about everyday Indian customs (like temple footwear, lighting a diya, touching elders' feet, or kalava), "
            "festivals, or explore Traditions and Ancient Texts in the navigation bar."
        ),
        "mode": "archive_fallback",
        "intent": "unclear",
        "confidence": None,
        "sources": [],
        "tradition": "",
        "today": "",
        "claims": [],
    }


def ask_guide(
    question: str,
    *,
    history: list[dict[str, str]] | None = None,
    lang: str = "en",
    visitor_language: str = "English",
) -> dict[str, Any]:
    """Query the live Colab chatbot first and fall back to verified DB search on failure."""
    normalized_history: list[dict[str, str]] = []
    for item in history or []:
        if not isinstance(item, dict):
            continue
        role = str(item.get("role") or "").strip().lower()
        content = str(item.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            normalized_history.append({"role": role, "content": content})

    endpoint = resolve_guide_endpoint()
    fallback_reason = ""
    if endpoint:
        try:
            return _call_colab_chat(
                endpoint,
                question=question,
                history=normalized_history,
                lang=lang,
                visitor_language=visitor_language,
            )
        except (
            urllib.error.URLError,
            http.client.HTTPException,
            TimeoutError,
            OSError,
            ValueError,
            json.JSONDecodeError,
        ) as exc:
            fallback_reason = f"{type(exc).__name__}: {exc}"[:160]
            logger.warning("Colab Guide endpoint %s failed (%s); falling back to archive.", endpoint, exc)

    fallback = _build_archive_fallback(question, lang)
    if endpoint:
        fallback["colab_url"] = endpoint
        fallback["fallback_reason"] = fallback_reason
    return fallback
