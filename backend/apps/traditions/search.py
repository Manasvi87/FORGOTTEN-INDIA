"""Bilingual archive search using Postgres FTS + pg_trgm (with SQLite fallback)."""

from functools import reduce
from operator import or_

from django.db import connection
from django.db.models import Q, QuerySet
from django.db.models.functions import Greatest

from apps.community.models import DebateThread
from apps.community.serializers import serialize_debate_thread

from .models import DidYouKnowFact, RegionalTradition, ShlokaOfDay, TextCollection, Tradition
from .serializers import (
    SiteLang,
    serialize_did_you_know,
    serialize_regional_tradition,
    serialize_shloka,
    serialize_text_collection,
    serialize_tradition,
)

TRADITION_SEARCH_FIELDS = (
    "title",
    "title_hi",
    "hindi_title",
    "sanskrit_or_local_term",
    "short_summary",
    "short_summary_hi",
    "then_summary",
    "then_summary_hi",
    "now_summary",
    "now_summary_hi",
    "myth_popular",
    "myth_popular_hi",
    "myth_reality",
    "myth_reality_hi",
    "claims__claim_text",
    "claims__claim_text_hi",
    "claims__citation",
    "claims__citation_hi",
)

TEXT_SEARCH_FIELDS = (
    "name",
    "name_hi",
    "era_note",
    "era_note_hi",
    "description",
    "description_hi",
    "verses__reference",
    "verses__devanagari",
    "verses__transliteration",
    "verses__line_meaning",
    "verses__line_meaning_hi",
    "verses__context",
    "verses__context_hi",
)

SHLOKA_SEARCH_FIELDS = (
    "source",
    "did_you_know",
    "did_you_know_hi",
    "devanagari_line",
    "sanskrit_line",
    "meaning",
    "meaning_hi",
    "context",
    "context_hi",
)

REGIONAL_SEARCH_FIELDS = (
    "title",
    "title_hi",
    "region",
    "also_known",
    "overview",
)

DYK_SEARCH_FIELDS = (
    "title",
    "title_hi",
    "category",
    "region",
    "fact",
    "fact_hi",
    "detail",
    "detail_hi",
    "source_label",
)

DEBATE_SEARCH_FIELDS = (
    "main_heading",
    "main_heading_hi",
    "posts__body",
    "posts__body_hi",
    "posts__citation",
)


def is_postgres_backend() -> bool:
    return connection.vendor == "postgresql"


def _postgres_fts_and_trigram_search(
    qs: QuerySet,
    query: str,
    fts_fields: tuple[str, ...],
    trigram_fields: tuple[str, ...],
    min_similarity: float = 0.12,
) -> QuerySet:
    """
    Search with PostgreSQL full-text search (`simple` dictionary so Hindi/Sanskrit
    tokens are preserved intact) combined with `pg_trgm` TrigramSimilarity.
    """
    from django.contrib.postgres.search import SearchQuery, SearchRank, SearchVector, TrigramSimilarity

    vector = SearchVector(*fts_fields, config="simple")
    search_query = SearchQuery(query, config="simple", search_type="websearch")
    trigram_expr = Greatest(
        *[TrigramSimilarity(field, query) for field in trigram_fields]
    )
    return (
        qs.annotate(
            fts_rank=SearchRank(vector, search_query),
            trgm_score=trigram_expr,
        )
        .filter(Q(fts_rank__gt=0.0) | Q(trgm_score__gte=min_similarity))
        .distinct()
        .order_by("-fts_rank", "-trgm_score", "id")
    )


def _fallback_icontains_search(qs: QuerySet, query: str, fields: tuple[str, ...]) -> QuerySet:
    """Portable case-insensitive search used for SQLite local development/tests."""
    predicate = reduce(or_, [Q(**{f"{field}__icontains": query}) for field in fields])
    return qs.filter(predicate).distinct()


def _dedupe_by_pk(items):
    seen = set()
    unique = []
    for obj in items:
        if obj.pk not in seen:
            seen.add(obj.pk)
            unique.append(obj)
    return unique


def search_archive(query: str, lang: SiteLang = "en") -> dict:
    cleaned = (query or "").strip()
    if not cleaned:
        return {
            "query": "",
            "engine": "postgres_fts_trgm" if is_postgres_backend() else "sqlite_icontains",
            "count": 0,
            "traditions": [],
            "regionalTraditions": [],
            "didYouKnow": [],
            "texts": [],
            "shlokas": [],
            "debates": [],
        }

    traditions_base = Tradition.objects.filter(status=Tradition.Status.PUBLISHED).prefetch_related("claims")
    regional_base = RegionalTradition.objects.all()
    dyk_base = DidYouKnowFact.objects.all()
    texts_base = TextCollection.objects.prefetch_related("verses")
    shlokas_base = ShlokaOfDay.objects.all()
    debates_base = DebateThread.objects.prefetch_related("posts", "posts__user_votes")

    if is_postgres_backend():
        traditions_qs = _postgres_fts_and_trigram_search(
            traditions_base,
            cleaned,
            TRADITION_SEARCH_FIELDS,
            ("title", "title_hi", "sanskrit_or_local_term", "short_summary", "short_summary_hi"),
        )
        regional_qs = _postgres_fts_and_trigram_search(
            regional_base,
            cleaned,
            REGIONAL_SEARCH_FIELDS,
            ("title", "region", "also_known", "overview"),
        )
        dyk_qs = _postgres_fts_and_trigram_search(
            dyk_base,
            cleaned,
            DYK_SEARCH_FIELDS,
            ("title", "title_hi", "fact", "fact_hi", "region"),
        )
        texts_qs = _postgres_fts_and_trigram_search(
            texts_base,
            cleaned,
            TEXT_SEARCH_FIELDS,
            ("name", "name_hi", "description", "description_hi"),
        )
        shlokas_qs = _postgres_fts_and_trigram_search(
            shlokas_base,
            cleaned,
            SHLOKA_SEARCH_FIELDS,
            ("source", "sanskrit_line", "devanagari_line", "meaning", "meaning_hi"),
        )
        debates_qs = _postgres_fts_and_trigram_search(
            debates_base,
            cleaned,
            DEBATE_SEARCH_FIELDS,
            ("main_heading", "main_heading_hi"),
        )
        engine = "postgres_fts_trgm"
    else:
        traditions_qs = _fallback_icontains_search(traditions_base, cleaned, TRADITION_SEARCH_FIELDS)
        regional_qs = _fallback_icontains_search(regional_base, cleaned, REGIONAL_SEARCH_FIELDS)
        dyk_qs = _fallback_icontains_search(dyk_base, cleaned, DYK_SEARCH_FIELDS)
        texts_qs = _fallback_icontains_search(texts_base, cleaned, TEXT_SEARCH_FIELDS)
        shlokas_qs = _fallback_icontains_search(shlokas_base, cleaned, SHLOKA_SEARCH_FIELDS)
        debates_qs = _fallback_icontains_search(debates_base, cleaned, DEBATE_SEARCH_FIELDS)
        engine = "sqlite_icontains"

    traditions = [serialize_tradition(t, lang) for t in _dedupe_by_pk(traditions_qs)]
    regional_traditions = [serialize_regional_tradition(r, lang) for r in _dedupe_by_pk(regional_qs)[:12]]
    did_you_know = [serialize_did_you_know(d, lang) for d in _dedupe_by_pk(dyk_qs)[:8]]
    texts = [serialize_text_collection(c, lang) for c in _dedupe_by_pk(texts_qs)]
    shlokas = [serialize_shloka(s, lang) for s in _dedupe_by_pk(shlokas_qs)]
    debates = [serialize_debate_thread(d, lang) for d in _dedupe_by_pk(debates_qs)]

    return {
        "query": cleaned,
        "engine": engine,
        "count": (
            len(traditions)
            + len(regional_traditions)
            + len(did_you_know)
            + len(texts)
            + len(shlokas)
            + len(debates)
        ),
        "traditions": traditions,
        "regionalTraditions": regional_traditions,
        "didYouKnow": did_you_know,
        "texts": texts,
        "shlokas": shlokas,
        "debates": debates,
    }
