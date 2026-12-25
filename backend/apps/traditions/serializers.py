"""Read-only serializers emitting exact TypeScript shapes for Phase D endpoints."""

from typing import Literal

from .models import (
    Claim,
    DidYouKnowFact,
    RegionalTradition,
    ShlokaOfDay,
    TextCollection,
    Tradition,
    VerseEntry,
)

SiteLang = Literal["en", "hi"]


def resolve_lang(raw_lang: str | None) -> SiteLang:
    return "hi" if (raw_lang or "").strip().lower() == "hi" else "en"


def _loc(obj, field: str, lang: SiteLang) -> str:
    if lang == "hi":
        hi_val = getattr(obj, f"{field}_hi", "")
        if hi_val:
            return hi_val
    return getattr(obj, field, "")


def serialize_claim(claim: Claim, lang: SiteLang = "en") -> dict:
    payload: dict = {
        "id": claim.claim_id,
        "claim": _loc(claim, "claim_text", lang),
        "level": claim.evidence_level,
        "explanation": _loc(claim, "explanation", lang),
        "citation": _loc(claim, "citation", lang),
    }
    label_override = _loc(claim, "label_override", lang)
    if label_override:
        payload["labelOverride"] = label_override
    return payload


def serialize_tradition(tradition: Tradition, lang: SiteLang = "en") -> dict:
    return {
        "id": tradition.slug,
        "title": _loc(tradition, "title", lang),
        "hindiTitle": tradition.hindi_title or tradition.title_hi,
        "sanskritOrLocalTerm": tradition.sanskrit_or_local_term,
        "category": tradition.category,
        "shortSummary": _loc(tradition, "short_summary", lang),
        "then": {
            "summary": _loc(tradition, "then_summary", lang),
            "citation": _loc(tradition, "then_citation", lang),
        },
        "now": {
            "summary": _loc(tradition, "now_summary", lang),
            "shiftNote": _loc(tradition, "now_shift_note", lang),
        },
        "claims": [serialize_claim(c, lang) for c in tradition.claims.all()],
        "mythCheck": {
            "popularMyth": _loc(tradition, "myth_popular", lang),
            "reality": _loc(tradition, "myth_reality", lang),
            "citation": _loc(tradition, "myth_citation", lang),
        },
        "livingStory": {
            "quote": _loc(tradition, "living_story_quote", lang),
            "elderName": _loc(tradition, "living_story_elder", lang),
            "region": _loc(tradition, "living_story_region", lang),
        },
    }


def _serialize_word_meanings(raw_items, lang: SiteLang) -> list[dict]:
    """Return word glosses localized for English or Hindi without internal YAML line keys."""
    if not isinstance(raw_items, list):
        return []
    result: list[dict] = []
    for item in raw_items:
        if not isinstance(item, dict):
            continue
        word_hi = str(item.get("word_hi") or "").strip()
        if lang == "hi":
            word = word_hi or str(item.get("word") or "")
            meaning = str(item.get("meaning_hi") or item.get("meaning") or "")
        else:
            word = str(item.get("word") or "")
            meaning = str(item.get("meaning") or "")
        entry: dict[str, str] = {"word": word, "meaning": meaning}
        if word_hi:
            entry["wordDevanagari"] = word_hi
        result.append(entry)
    return result


def serialize_verse(verse: VerseEntry, lang: SiteLang = "en") -> dict:
    payload: dict = {
        "id": verse.verse_id,
        "reference": _loc(verse, "reference", lang),
        "transliteration": verse.transliteration,
        "devanagari": verse.devanagari,
        "wordMeanings": _serialize_word_meanings(verse.word_meanings, lang),
        "lineMeaning": _loc(verse, "line_meaning", lang),
        "context": _loc(verse, "context", lang),
    }
    section = _loc(verse, "section", lang)
    if section:
        payload["section"] = section
    if verse.verse_number:
        payload["verseNumber"] = verse.verse_number

    version_note = _loc(verse, "version_note", lang)
    if version_note:
        payload["versionNote"] = version_note

    if (
        verse.divergence_source.strip()
        and (
            verse.divergence_note
            or verse.divergence_other_telling
            or verse.divergence_how_differs
        )
    ):
        payload["divergence"] = {
            "note": _loc(verse, "divergence_note", lang),
            "verse": _loc(verse, "divergence_verse", lang),
            "otherTelling": _loc(verse, "divergence_other_telling", lang),
            "howItDiffers": _loc(verse, "divergence_how_differs", lang),
            "source": _loc(verse, "divergence_source", lang),
        }
    return payload


def serialize_text_collection(collection: TextCollection, lang: SiteLang = "en") -> dict:
    return {
        "id": collection.slug,
        "name": _loc(collection, "name", lang),
        "eraNote": _loc(collection, "era_note", lang),
        "description": _loc(collection, "description", lang),
        "verses": [serialize_verse(v, lang) for v in collection.verses.all()],
    }


def serialize_shloka(shloka: ShlokaOfDay, lang: SiteLang = "en") -> dict:
    return {
        "id": shloka.slug,
        "dateLabel": _loc(shloka, "date_label", lang),
        "didYouKnow": _loc(shloka, "did_you_know", lang),
        "source": shloka.source,
        "devanagariLine": shloka.devanagari_line,
        "sanskritLine": shloka.sanskrit_line,
        "meaning": _loc(shloka, "meaning", lang),
        "context": _loc(shloka, "context", lang),
    }


def serialize_regional_tradition(entry: RegionalTradition, lang: SiteLang = "en") -> dict:
    sections = entry.sections_hi if lang == "hi" and entry.sections_hi else entry.sections
    return {
        "id": entry.slug,
        "domain": entry.domain,
        "region": entry.region,
        "title": _loc(entry, "title", lang),
        "alsoKnown": entry.also_known,
        "overview": _loc(entry, "overview", lang),
        "sections": sections if isinstance(sections, list) else [],
        "relatedPages": entry.related_pages,
        "sourceFile": entry.source_file,
    }


def serialize_did_you_know(item: DidYouKnowFact, lang: SiteLang = "en") -> dict:
    return {
        "id": item.slug,
        "title": _loc(item, "title", lang),
        "category": _loc(item, "category", lang),
        "region": item.region,
        "fact": _loc(item, "fact", lang),
        "detail": _loc(item, "detail", lang),
        "source": _loc(item, "source_label", lang),
    }
