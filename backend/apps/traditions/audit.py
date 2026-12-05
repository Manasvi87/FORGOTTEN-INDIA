"""Strict citation auditor enforcing Forgotten India's 'every claim has a source' rule."""

import re
from dataclasses import dataclass

PLACEHOLDER_PATTERNS = (
    "tbd",
    "todo",
    "n/a",
    "none",
    "unknown",
    "unverified",
    "whatsapp",
    "viral post",
    "forward",
    "facebook",
    "instagram",
    "twitter",
    "blog",
    "wikipedia",
)

VAGUE_PHRASES = (
    "studies",
    "literature",
    "references",
    "reference",
    "archives",
    "monographs",
    "research",
    "surveys",
    "guidance",
    "commentary",
    "absence of",
    "folklore",
)

# Matches verse/chapter numbers (e.g. 1.3.28, 2.2), years (1950/2021), DOIs, URLs, or volume markers
SPECIFIC_LOCATOR_RE = re.compile(
    r"(\d+\.\d+|https?://|doi:|10\.\d{4,}/|\bvol\.?\s*[ivx\d]+|\b(19|20)\d{2}\b|\bed\.|\bp\.?\s*\d+)",
    re.IGNORECASE,
)

# Named canonical treatises/scholars when cited by exact work title without generic vague terms
NAMED_PRIMARY_TEXT_RE = re.compile(
    r"(upanishad|rigveda|atharvaveda|yajurveda|samaveda|gita|ramayana|manusmriti|dharmasutra|grihya\s*sutra|agama|aranyaka|purana|jan\s+gonda|p\.v\.\s*kane)",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class AuditResult:
    is_real_source: bool
    reason: str


def audit_citation(citation: str | None) -> AuditResult:
    """
    Evaluate whether a citation points to a real, verifiable source.

    Generic summaries such as 'microbiology studies', 'neurology references', or
    'folklore archives' without a specific paper title, year, URL, DOI, or verse
    locator fail the audit so those claims enter as `draft` instead of `verified`.
    """
    text = (citation or "").strip()
    if len(text) < 8:
        return AuditResult(False, "Missing or too-short citation.")

    lowered = text.lower()
    for token in PLACEHOLDER_PATTERNS:
        if re.search(rf"\b{re.escape(token)}\b", lowered):
            return AuditResult(False, f"Unreliable or placeholder citation token: '{token}'.")

    has_specific_locator = bool(SPECIFIC_LOCATOR_RE.search(text))
    has_vague_phrase = any(re.search(rf"\b{re.escape(p)}\b", lowered) for p in VAGUE_PHRASES)

    if has_vague_phrase and not has_specific_locator:
        return AuditResult(
            False,
            "Citation uses a generic category (e.g. studies/archives/guidance/references) "
            "without a specific paper title, year, edition, DOI, or URL.",
        )

    if has_specific_locator or NAMED_PRIMARY_TEXT_RE.search(text):
        return AuditResult(True, "Verified named primary text, scholar monograph, or specific locator.")

    return AuditResult(
        False,
        "Citation lacks a named primary scripture locator, scholar monograph, DOI, or URL.",
    )
