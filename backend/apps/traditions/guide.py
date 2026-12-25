"""Ask the Guide orchestration: 24/7 Neon Postgres RAG + Groq (Llama 3.1 8B) with verified DB fallback."""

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
from django.db import DatabaseError, connection
from django.db.models import Q
from django.db.models.functions import Greatest

from .models import (
    DidYouKnowFact,
    GuideEndpointConfig,
    KnowledgeChunk,
    RegionalTradition,
    ShlokaOfDay,
    Tradition,
    VerseEntry,
)
from .serializers import serialize_tradition

logger = logging.getLogger(__name__)

GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"
OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions"
GEMINI_GENERATE_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

SYSTEM_PROMPT = (
    "You are the Forgotten India Guide—a warm, scholarly, source-grounded cultural guide to "
    "Indian traditions, rituals, regional cuisines, traditional attire, festivals, epics, "
    "and everyday practices. Always separate genuine textual/historical heritage from modern "
    "pseudoscientific myths. Answer directly in clear prose using the provided reference notes "
    "without ever referring to 'chunks', 'passages', 'context blocks', or 'the provided text'. "
    "If the reference notes do not cover a detail, state what is documented and acknowledge the gap "
    "honestly rather than inventing citations or facts."
)

_STOPWORDS = frozenset(
    {
        "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
        "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on",
        "or", "should", "tell", "that", "the", "this", "to", "what", "when",
        "where", "which", "who", "why", "will", "with", "you", "your", "most",
        "famous", "about", "indian", "tradition", "traditions", "website", "site",
        "explain", "know", "please", "mean", "meaning",
    }
)

_HI_TERM_BRIDGE: dict[str, str] = {
    "केरल": "kerala",
    "ओणम": "onam",
    "गुजरात": "gujarat",
    "तमिलनाडु": "tamil nadu",
    "पोंगल": "pongal",
    "दीपावली": "diwali",
    "दीवाली": "diwali",
    "होली": "holi",
    "छठ": "chhath",
    "रंगोली": "rangoli",
    "कोलम": "kolam",
    "तुलसी": "tulsi",
    "तिलक": "tilak",
    "बिंदी": "bindi",
    "कलावा": "kalava",
    "मौली": "mauli",
    "नमस्ते": "namaste",
    "दीया": "diya lamp",
    "दीपक": "diya lamp",
    "सूर्य": "surya",
    "अर्घ्य": "arghya",
    "व्रत": "vrat",
    "उपवास": "upavasa",
    "एकादशी": "ekadashi",
    "मंदिर": "temple",
    "जूते": "shoes",
    "चरण": "feet",
    "पैर": "feet",
    "रामायण": "ramayana",
    "गीता": "gita",
    "वेद": "veda",
    "उपनिषद": "upanishad",
    "असम": "assam",
    "बिहू": "bihu",
    "पंजाब": "punjab",
    "लोहड़ी": "lohri",
    "राजस्थान": "rajasthan",
    "महाराष्ट्र": "maharashtra",
    "बंगाल": "west bengal",
    "लॉगिन": "login",
    "ऑडियो": "audio",
}

_GREETING_RE = re.compile(
    r"^(hi|hello|hey|namaste|namaskar|vanakkam|good\s+(morning|afternoon|evening)|नमस्ते|प्रणाम)[!.\s?]*$",
    re.IGNORECASE,
)

_WEBSITE_HINT_RE = re.compile(
    r"\b(login|sign\s*in|sign\s*up|account|password|google|otp|audio|tts|voice|vagdhenu|"
    r"dropdown|sarga|toggle|eclipse|notification|search|today'?s\s+debate|ask\s+the\s+guide|"
    r"did\s+you\s+know|ancient\s+texts|forgot\s+password|email|profile)\b",
    re.IGNORECASE,
)


def resolve_guide_endpoint() -> str:
    """Return active DB-configured Colab/LLM endpoint URL if present (legacy admin config)."""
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


def _extract_query_terms(question: str) -> list[str]:
    tokens = re.findall(r"[a-z0-9\u0900-\u097f]+", (question or "").lower())
    expanded: list[str] = []
    for tok in tokens:
        if len(tok) >= 2 and tok not in _STOPWORDS:
            expanded.append(tok)
            if tok in _HI_TERM_BRIDGE:
                expanded.extend(_HI_TERM_BRIDGE[tok].split())
    seen: list[str] = []
    for item in expanded or tokens:
        if item not in seen:
            seen.append(item)
    return seen[:6]


def _classify_intent(question: str) -> tuple[str, float]:
    q = (question or "").strip()
    if _GREETING_RE.match(q):
        return "greeting", 0.96
    if _WEBSITE_HINT_RE.search(q):
        return "website_help", 0.91
    return "tradition_question", 0.92


def _translate_hi_query_via_groq(question: str, api_key: str, model: str) -> str:
    """Convert Devanagari question to concise English search terms for Postgres retrieval."""
    if not re.search(r"[\u0900-\u097F]", question) or not api_key:
        return question
    body = json.dumps(
        {
            "model": model,
            "messages": [
                {
                    "role": "system",
                    "content": "Translate the user's question into concise English search keywords. Output ONLY the English keywords.",
                },
                {"role": "user", "content": question},
            ],
            "temperature": 0.0,
            "max_tokens": 36,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        GROQ_CHAT_URL,
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
            "User-Agent": "ForgottenIndia/1.0",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:  # noqa: S310
            raw = json.loads(resp.read().decode("utf-8"))
            translated = (
                raw.get("choices", [{}])[0].get("message", {}).get("content", "") or ""
            ).strip()
            return translated or question
    except Exception:
        return question


def _score_chunk(chunk: KnowledgeChunk, terms: list[str], full_query: str) -> float:
    title_l = chunk.title.lower()
    region_l = chunk.region.lower()
    heading_l = chunk.section_heading.lower()
    content_l = chunk.content.lower()

    score = 0.0
    if full_query and full_query in title_l:
        score += 6.0
    if full_query and full_query in region_l:
        score += 5.0
    for term in terms:
        if term in region_l:
            score += 4.5
        if term in title_l:
            score += 3.5
        if term in heading_l:
            score += 2.0
        if term in content_l:
            score += 1.2
    return score


def _retrieve_knowledge_chunks(
    search_query: str,
    *,
    scope: str | None = None,
    limit: int = 5,
) -> list[KnowledgeChunk]:
    """Retrieve the best matching KnowledgeChunk rows using Postgres FTS/trgm or portable scoring."""
    terms = _extract_query_terms(search_query)
    base_qs = KnowledgeChunk.objects.all()
    if scope:
        scoped_qs = base_qs.filter(scope=scope)
        if scoped_qs.exists():
            base_qs = scoped_qs

    candidates: list[KnowledgeChunk] = []
    seen_ids: set[int] = set()

    if connection.vendor == "postgresql" and search_query.strip():
        try:
            from django.contrib.postgres.search import SearchQuery, SearchRank, SearchVector, TrigramSimilarity

            vector = SearchVector("title", "region", "section_heading", "content", config="simple")
            sq = SearchQuery(search_query.strip(), config="simple", search_type="websearch")
            trgm = Greatest(
                TrigramSimilarity("title", search_query.strip()),
                TrigramSimilarity("region", search_query.strip()),
            )
            pg_hits = list(
                base_qs.annotate(fts_rank=SearchRank(vector, sq), trgm_score=trgm)
                .filter(Q(fts_rank__gt=0.0) | Q(trgm_score__gte=0.12))
                .order_by("-fts_rank", "-trgm_score", "order")[:18]
            )
            for c in pg_hits:
                if c.pk not in seen_ids:
                    seen_ids.add(c.pk)
                    candidates.append(c)
        except Exception as exc:
            logger.debug("Postgres FTS chunk retrieval skipped (%s)", exc)

    if terms:
        term_q = reduce(
            or_,
            [
                Q(region__icontains=t)
                | Q(title__icontains=t)
                | Q(section_heading__icontains=t)
                | Q(content__icontains=t)
                for t in terms
            ],
        )
        for c in base_qs.filter(term_q).order_by("order")[:25]:
            if c.pk not in seen_ids:
                seen_ids.add(c.pk)
                candidates.append(c)

    if not candidates:
        return []

    lowered_q = search_query.strip().lower()
    ranked = sorted(
        candidates,
        key=lambda c: (_score_chunk(c, terms, lowered_q), -c.order),
        reverse=True,
    )
    return ranked[:limit]


def _build_prompt_messages(
    *,
    question: str,
    history: list[dict[str, str]],
    lang: str,
    visitor_language: str,
    chunks: list[KnowledgeChunk],
    intent: str,
) -> list[dict[str, str]]:
    lang_instruction = ""
    if lang == "hi" or re.search(r"[\u0900-\u097F]", question):
        lang_instruction = "\nReply in clear, natural Hindi (Devanagari script)."
    elif visitor_language and visitor_language != "English":
        lang_instruction = (
            f"\nKeep your answer warm and clear; accommodate {visitor_language} phrasing where helpful."
        )

    if intent == "greeting":
        user_prompt = (
            f"User message: {question}\n\n"
            "Greet the visitor warmly in 1–2 sentences and invite them to ask about Indian traditions, "
            "regional festivals, rituals, clothing, food, ancient texts, or using Forgotten India."
            f"{lang_instruction}"
        )
    elif chunks:
        notes = "\n\n---\n\n".join(
            f"[{c.title} — {c.section_heading}]\n{c.content}" for c in chunks
        )
        user_prompt = (
            f"Reference notes:\n{notes}\n\n"
            f"Question: {question}\n\n"
            "Answer directly and concisely in 2–4 sentences in your own words based on these facts. "
            "Do not say 'according to the notes' or 'provided passages'."
            f"{lang_instruction}"
        )
    else:
        user_prompt = (
            f"Question: {question}\n\n"
            "No exact archive match was found for that topic. Politely answer if it is a general question "
            "about Indian heritage while staying accurate and brief, or guide them toward Traditions, "
            "Ancient Texts, Today's Debate, or Search on Forgotten India."
            f"{lang_instruction}"
        )

    messages: list[dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]
    for item in history[-6:]:
        messages.append({"role": item["role"], "content": item["content"]})
    messages.append({"role": "user", "content": user_prompt})
    return messages


def _format_rag_response(
    *,
    question: str,
    answer_text: str,
    mode: str,
    intent: str,
    confidence: float,
    chunks: list[KnowledgeChunk],
) -> dict[str, Any]:
    sources: list[str] = []
    for c in chunks:
        label = c.source_label.strip() or c.title.strip()
        if label and label not in sources:
            sources.append(label)
    return {
        "question": question,
        "answer": answer_text,
        "mode": mode,
        "intent": intent,
        "confidence": round(confidence, 2),
        "sources": sources[:4],
        "tradition": "",
        "today": "",
        "claims": [],
    }


def _call_openai_compat_chat(
    *,
    endpoint_url: str,
    api_key: str,
    model: str,
    mode: str,
    question: str,
    history: list[dict[str, str]],
    lang: str,
    visitor_language: str,
    chunks: list[KnowledgeChunk],
    intent: str,
    confidence: float,
) -> dict[str, Any]:
    messages = _build_prompt_messages(
        question=question,
        history=history,
        lang=lang,
        visitor_language=visitor_language,
        chunks=chunks,
        intent=intent,
    )
    timeout = int(getattr(settings, "GROQ_TIMEOUT_SECONDS", 30) or 30)
    payload = json.dumps(
        {
            "model": model,
            "messages": messages,
            "temperature": 0.2,
            "max_tokens": 450,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        endpoint_url,
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "Authorization": f"Bearer {api_key}",
            "User-Agent": "ForgottenIndia/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
        raw = json.loads(resp.read().decode("utf-8"))

    answer_text = str(
        raw.get("choices", [{}])[0].get("message", {}).get("content") or ""
    ).strip()
    if not answer_text:
        raise ValueError(f"{mode} returned an empty response.")
    return _format_rag_response(
        question=question,
        answer_text=answer_text,
        mode=mode,
        intent=intent,
        confidence=confidence,
        chunks=chunks,
    )


def _call_groq_chat(
    *,
    question: str,
    history: list[dict[str, str]],
    lang: str,
    visitor_language: str,
    chunks: list[KnowledgeChunk],
    intent: str,
    confidence: float,
) -> dict[str, Any]:
    """Query Groq (Llama 3.1 8B Instant) grounded on Neon Postgres KnowledgeChunks."""
    api_key = (getattr(settings, "GROQ_API_KEY", "") or "").strip()
    if not api_key:
        raise ValueError("GROQ_API_KEY is not configured.")
    model = (getattr(settings, "GROQ_MODEL", "") or "llama-3.1-8b-instant").strip()
    return _call_openai_compat_chat(
        endpoint_url=GROQ_CHAT_URL,
        api_key=api_key,
        model=model,
        mode="groq",
        question=question,
        history=history,
        lang=lang,
        visitor_language=visitor_language,
        chunks=chunks,
        intent=intent,
        confidence=confidence,
    )


def _call_gemini_chat(
    *,
    question: str,
    history: list[dict[str, str]],
    lang: str,
    visitor_language: str,
    chunks: list[KnowledgeChunk],
    intent: str,
    confidence: float,
) -> dict[str, Any]:
    """Query Google Gemini API grounded on Neon Postgres KnowledgeChunks."""
    api_key = (getattr(settings, "GEMINI_API_KEY", "") or "").strip()
    if not api_key:
        raise ValueError("GEMINI_API_KEY is not configured.")
    model = (getattr(settings, "GEMINI_MODEL", "") or "gemini-3.5-flash-lite").strip()
    timeout = int(getattr(settings, "GROQ_TIMEOUT_SECONDS", 30) or 30)
    messages = _build_prompt_messages(
        question=question,
        history=history,
        lang=lang,
        visitor_language=visitor_language,
        chunks=chunks,
        intent=intent,
    )
    contents = [
        {
            "role": "model" if msg["role"] == "assistant" else "user",
            "parts": [{"text": msg["content"]}],
        }
        for msg in messages
        if msg["role"] != "system"
    ]
    payload = json.dumps(
        {
            "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.2, "maxOutputTokens": 450},
        }
    ).encode("utf-8")
    url = f"{GEMINI_GENERATE_URL.format(model=model)}?key={api_key}"
    req = urllib.request.Request(
        url,
        data=payload,
        method="POST",
        headers={"Content-Type": "application/json", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
        raw = json.loads(resp.read().decode("utf-8"))

    parts = raw.get("candidates", [{}])[0].get("content", {}).get("parts", [])
    answer_text = "".join(str(p.get("text") or "") for p in parts).strip()
    if not answer_text:
        raise ValueError("Gemini returned an empty response.")
    return _format_rag_response(
        question=question,
        answer_text=answer_text,
        mode="gemini",
        intent=intent,
        confidence=confidence,
        chunks=chunks,
    )


def _call_openrouter_chat(
    *,
    question: str,
    history: list[dict[str, str]],
    lang: str,
    visitor_language: str,
    chunks: list[KnowledgeChunk],
    intent: str,
    confidence: float,
) -> dict[str, Any]:
    """Query OpenRouter free Llama model grounded on Neon Postgres KnowledgeChunks."""
    api_key = (getattr(settings, "OPENROUTER_API_KEY", "") or "").strip()
    if not api_key:
        raise ValueError("OPENROUTER_API_KEY is not configured.")
    model = (getattr(settings, "OPENROUTER_MODEL", "") or "meta-llama/llama-3.3-70b-instruct:free").strip()
    return _call_openai_compat_chat(
        endpoint_url=OPENROUTER_CHAT_URL,
        api_key=api_key,
        model=model,
        mode="openrouter",
        question=question,
        history=history,
        lang=lang,
        visitor_language=visitor_language,
        chunks=chunks,
        intent=intent,
        confidence=confidence,
    )


def _build_archive_fallback(question: str, lang: str) -> dict[str, Any]:
    """Lightweight DB fallback (Tradition -> RegionalTradition -> DidYouKnow -> Verse -> Shloka)."""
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
                "answer": " ".join(summary_parts) or item["title"],
                "mode": "archive_fallback",
                "intent": "tradition_question",
                "confidence": None,
                "sources": [item["title"]],
                "tradition": item["then"]["summary"],
                "today": item["now"]["summary"],
                "claims": claims,
            }

        reg_q = reduce(
            or_,
            [Q(region__icontains=t) | Q(title__icontains=t) | Q(overview__icontains=t) for t in terms],
        )
        matched_reg = RegionalTradition.objects.filter(reg_q).first()
        if matched_reg is not None:
            sec_snippet = ""
            if isinstance(matched_reg.sections, list) and matched_reg.sections:
                first_sec = matched_reg.sections[0]
                if isinstance(first_sec, dict) and first_sec.get("body"):
                    sec_snippet = str(first_sec["body"])[:450]
            return {
                "question": question,
                "answer": matched_reg.overview,
                "mode": "archive_fallback",
                "intent": "tradition_question",
                "confidence": None,
                "sources": [f"{matched_reg.title} ({matched_reg.region})"],
                "tradition": matched_reg.overview,
                "today": sec_snippet,
                "claims": [],
            }

        dyk_q = reduce(
            or_,
            [
                Q(title__icontains=t)
                | Q(title_hi__icontains=t)
                | Q(fact__icontains=t)
                | Q(fact_hi__icontains=t)
                for t in terms
            ],
        )
        matched_dyk = DidYouKnowFact.objects.filter(dyk_q).first()
        if matched_dyk is not None:
            fact_text = matched_dyk.fact_hi if resolved_lang == "hi" and matched_dyk.fact_hi else matched_dyk.fact
            detail_text = matched_dyk.detail_hi if resolved_lang == "hi" and matched_dyk.detail_hi else matched_dyk.detail
            return {
                "question": question,
                "answer": f"{fact_text} {detail_text}".strip(),
                "mode": "archive_fallback",
                "intent": "tradition_question",
                "confidence": None,
                "sources": [matched_dyk.source_label],
                "tradition": fact_text,
                "today": detail_text,
                "claims": [],
            }

        verse_q = reduce(
            or_,
            [
                Q(reference__icontains=t)
                | Q(reference_hi__icontains=t)
                | Q(line_meaning__icontains=t)
                | Q(line_meaning_hi__icontains=t)
                | Q(context__icontains=t)
                | Q(context_hi__icontains=t)
                for t in terms
            ],
        )
        matched_verse = (
            VerseEntry.objects.select_related("collection")
            .only(
                "collection__name",
                "collection__name_hi",
                "reference",
                "reference_hi",
                "devanagari",
                "line_meaning",
                "line_meaning_hi",
                "context",
                "context_hi",
            )
            .filter(verse_q)
            .first()
        )
        if matched_verse is not None:
            col_name = (
                matched_verse.collection.name_hi
                if resolved_lang == "hi" and matched_verse.collection.name_hi
                else matched_verse.collection.name
            )
            ref = (
                matched_verse.reference_hi
                if resolved_lang == "hi" and matched_verse.reference_hi
                else matched_verse.reference
            )
            meaning = (
                matched_verse.line_meaning_hi
                if resolved_lang == "hi" and matched_verse.line_meaning_hi
                else matched_verse.line_meaning
            )
            ctx = (
                matched_verse.context_hi
                if resolved_lang == "hi" and matched_verse.context_hi
                else matched_verse.context
            )
            return {
                "question": question,
                "answer": f"{ref}: {meaning}".strip(": "),
                "mode": "archive_fallback",
                "intent": "tradition_question",
                "confidence": None,
                "sources": [col_name],
                "tradition": f"{matched_verse.devanagari} — {meaning}".strip(" —"),
                "today": ctx,
                "claims": [
                    {
                        "claim": meaning,
                        "level": "Supported",
                        "labelOverride": "",
                        "citation": ref or col_name,
                    }
                ],
            }

    if lang == "hi":
        return {
            "question": question,
            "answer": (
                "अभी इस प्रश्न का सीधा अभिलेख मिलान नहीं मिला और लाइव Groq AI कुंजी सेट नहीं है। "
                "आप 'परंपराएँ', 'प्राचीन ग्रंथ', या ऊपर खोज बार से विषय देख सकते हैं।"
            ),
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
            "I don't have a direct archive row matching that exact phrasing right now. "
            "Try asking about any Indian state's rituals, food, or attire (e.g. Kerala, Gujarat, Tamil Nadu), "
            "everyday customs, or ancient texts."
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
    """Query Postgres RAG + Groq (Llama 3.1 8B) 24/7, falling back cleanly to DB search."""
    normalized_history: list[dict[str, str]] = []
    for item in history or []:
        if not isinstance(item, dict):
            continue
        role = str(item.get("role") or "").strip().lower()
        content = str(item.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            normalized_history.append({"role": role, "content": content})

    intent, confidence = _classify_intent(question)
    groq_key = (getattr(settings, "GROQ_API_KEY", "") or "").strip()
    gemini_key = (getattr(settings, "GEMINI_API_KEY", "") or "").strip()
    openrouter_key = (getattr(settings, "OPENROUTER_API_KEY", "") or "").strip()
    model = (getattr(settings, "GROQ_MODEL", "") or "llama-3.1-8b-instant").strip()

    search_query = question
    if groq_key and re.search(r"[\u0900-\u097F]", question):
        search_query = _translate_hi_query_via_groq(question, groq_key, model)

    scope = KnowledgeChunk.Scope.WEBSITE if intent == "website_help" else None
    chunks = (
        _retrieve_knowledge_chunks(search_query, scope=scope, limit=5)
        if intent != "greeting"
        else []
    )

    fallback_reason = ""
    providers = []
    if groq_key:
        providers.append(("groq", _call_groq_chat))
    if gemini_key:
        providers.append(("gemini", _call_gemini_chat))
    if openrouter_key:
        providers.append(("openrouter", _call_openrouter_chat))

    for provider_name, provider_fn in providers:
        try:
            return provider_fn(
                question=question,
                history=normalized_history,
                lang=lang,
                visitor_language=visitor_language,
                chunks=chunks,
                intent=intent,
                confidence=confidence,
            )
        except (
            urllib.error.URLError,
            http.client.HTTPException,
            TimeoutError,
            OSError,
            ValueError,
            json.JSONDecodeError,
        ) as exc:
            fallback_reason = f"{provider_name} {type(exc).__name__}: {exc}"[:160]
            logger.warning("%s Guide endpoint failed (%s); trying next/fallback.", provider_name, exc)

    fallback = _build_archive_fallback(question, lang)
    if fallback_reason:
        fallback["fallback_reason"] = fallback_reason
    return fallback
