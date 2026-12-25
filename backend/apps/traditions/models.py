"""Core models for Traditions and per-claim sourced evidence."""

from django.db import models

from .audit import audit_citation


class Tradition(models.Model):
    class Category(models.TextChoices):
        DAILY_RITUAL = "Daily Ritual", "Daily Ritual"
        SOCIAL_ETIQUETTE = "Social Etiquette", "Social Etiquette"
        SACRED_SPACE = "Sacred Space", "Sacred Space"
        FESTIVAL_VOW = "Festival & Vow", "Festival & Vow"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=200)
    title_hi = models.CharField(max_length=200, blank=True)
    hindi_title = models.CharField(max_length=120, blank=True)
    sanskrit_or_local_term = models.CharField(max_length=160)
    category = models.CharField(max_length=40, choices=Category.choices)
    short_summary = models.TextField()
    short_summary_hi = models.TextField(blank=True)

    # 1. Then
    then_summary = models.TextField()
    then_citation = models.CharField(max_length=500, blank=True)
    then_summary_hi = models.TextField(blank=True)
    then_citation_hi = models.CharField(max_length=500, blank=True)

    # 2. Now
    now_summary = models.TextField()
    now_shift_note = models.TextField(blank=True)
    now_summary_hi = models.TextField(blank=True)
    now_shift_note_hi = models.TextField(blank=True)

    # 4. Myth Check
    myth_popular = models.TextField(blank=True)
    myth_reality = models.TextField(blank=True)
    myth_citation = models.CharField(max_length=500, blank=True)
    myth_popular_hi = models.TextField(blank=True)
    myth_reality_hi = models.TextField(blank=True)
    myth_citation_hi = models.CharField(max_length=500, blank=True)

    # Living Story
    living_story_quote = models.TextField(blank=True)
    living_story_elder = models.CharField(max_length=150, blank=True)
    living_story_region = models.CharField(max_length=150, blank=True)
    living_story_quote_hi = models.TextField(blank=True)
    living_story_elder_hi = models.CharField(max_length=150, blank=True)
    living_story_region_hi = models.CharField(max_length=150, blank=True)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.title} [{self.status}]"


class Claim(models.Model):
    class EvidenceLevel(models.TextChoices):
        SUPPORTED = "Supported", "Supported"
        UNCERTAIN = "Uncertain", "Uncertain"
        UNSUPPORTED = "Unsupported", "Unsupported"

    class VerificationStatus(models.TextChoices):
        DRAFT = "draft", "Draft"
        VERIFIED = "verified", "Verified"

    tradition = models.ForeignKey(
        Tradition,
        related_name="claims",
        on_delete=models.CASCADE,
    )
    claim_id = models.SlugField(max_length=120)
    claim_text = models.TextField()
    claim_text_hi = models.TextField(blank=True)
    evidence_level = models.CharField(max_length=20, choices=EvidenceLevel.choices)
    label_override = models.CharField(max_length=100, blank=True)
    label_override_hi = models.CharField(max_length=100, blank=True)
    explanation = models.TextField()
    explanation_hi = models.TextField(blank=True)

    # Source / citation fields
    citation = models.TextField(blank=True)
    citation_hi = models.TextField(blank=True)
    source_url = models.URLField(blank=True)

    verification_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.DRAFT,
    )
    audit_notes = models.TextField(blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["tradition", "claim_id"],
                name="unique_claim_id_per_tradition",
            )
        ]

    def has_real_source(self) -> bool:
        """Return True only when this claim cites a real, audited source."""
        return audit_citation(self.citation).is_real_source

    def __str__(self) -> str:
        return f"{self.claim_id} ({self.verification_status})"


class TextCollection(models.Model):
    """Canonical scripture or corpus grouping (e.g. Bhagavad Gita, Rigveda)."""

    slug = models.SlugField(max_length=120, unique=True)
    name = models.CharField(max_length=200)
    name_hi = models.CharField(max_length=200, blank=True)
    era_note = models.CharField(max_length=200)
    era_note_hi = models.CharField(max_length=200, blank=True)
    description = models.TextField()
    description_hi = models.TextField(blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self) -> str:
        return self.name


class VerseEntry(models.Model):
    """Individual verse with word-by-word gloss and verified textual context."""

    collection = models.ForeignKey(
        TextCollection,
        related_name="verses",
        on_delete=models.CASCADE,
    )
    verse_id = models.SlugField(max_length=120)
    section = models.CharField(max_length=120, blank=True)
    section_hi = models.CharField(max_length=120, blank=True)
    verse_number = models.CharField(max_length=60, blank=True)
    reference = models.CharField(max_length=200)
    reference_hi = models.CharField(max_length=200, blank=True)
    devanagari = models.TextField()
    transliteration = models.TextField()
    word_meanings = models.JSONField(default=list, blank=True)
    line_meaning = models.TextField()
    line_meaning_hi = models.TextField(blank=True)
    context = models.TextField()
    context_hi = models.TextField(blank=True)
    version_note = models.TextField(blank=True)
    version_note_hi = models.TextField(blank=True)
    divergence_note = models.CharField(max_length=300, blank=True)
    divergence_note_hi = models.CharField(max_length=300, blank=True)
    divergence_verse = models.TextField(blank=True)
    divergence_verse_hi = models.TextField(blank=True)
    divergence_other_telling = models.CharField(max_length=300, blank=True)
    divergence_other_telling_hi = models.CharField(max_length=300, blank=True)
    divergence_how_differs = models.TextField(blank=True)
    divergence_how_differs_hi = models.TextField(blank=True)
    divergence_source = models.CharField(max_length=400, blank=True)
    divergence_source_hi = models.CharField(max_length=400, blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["collection", "verse_id"],
                name="unique_verse_id_per_collection",
            )
        ]

    def __str__(self) -> str:
        return self.reference


class ShlokaOfDay(models.Model):
    """Curated daily or featured Sanskrit verse paired with verified source context."""

    slug = models.SlugField(max_length=120, unique=True)
    date_label = models.CharField(max_length=80)
    date_label_hi = models.CharField(max_length=80, blank=True)
    did_you_know = models.TextField()
    did_you_know_hi = models.TextField(blank=True)
    source = models.CharField(max_length=250)
    devanagari_line = models.TextField()
    sanskrit_line = models.TextField()
    meaning = models.TextField()
    meaning_hi = models.TextField(blank=True)
    context = models.TextField()
    context_hi = models.TextField(blank=True)
    is_daily = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Shloka of the Day"
        verbose_name_plural = "Shlokas of the Day"

    def __str__(self) -> str:
        return f"{self.slug} ({self.source})"


class Source(models.Model):
    """Canonical citable reference imported from content/sources.yaml."""

    class SourceType(models.TextChoices):
        PRIMARY_SCRIPTURE = "primary_scripture", "Primary Scripture"
        HISTORICAL_SCHOLARSHIP = "historical_scholarship", "Historical Scholarship"
        PEER_REVIEWED_STUDY = "peer_reviewed_study", "Peer-Reviewed Study"
        ARCHIVAL_RECORD = "archival_record", "Archival Record"

    source_id = models.SlugField(max_length=80, unique=True)
    title = models.CharField(max_length=300)
    title_hi = models.CharField(max_length=300, blank=True)
    author_or_corpus = models.CharField(max_length=200, blank=True)
    source_type = models.CharField(
        max_length=40,
        choices=SourceType.choices,
        default=SourceType.PRIMARY_SCRIPTURE,
    )
    licence = models.CharField(max_length=120)
    url = models.URLField(blank=True)

    class Meta:
        ordering = ["source_id"]

    def __str__(self) -> str:
        return f"{self.source_id}: {self.title}"


class ClaimSource(models.Model):
    """Join table linking a Claim to a canonical Source and specific locator."""

    claim = models.ForeignKey(
        Claim,
        related_name="claim_sources",
        on_delete=models.CASCADE,
    )
    source = models.ForeignKey(
        Source,
        related_name="claim_links",
        on_delete=models.PROTECT,
    )
    locator = models.CharField(max_length=160)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["claim", "source", "locator"],
                name="unique_claim_source_locator",
            )
        ]

    def __str__(self) -> str:
        return f"{self.source.source_id} ({self.locator})"


class GuideEndpointConfig(models.Model):
    """Stores the live external Ask the Guide Colab/LLM endpoint URL without redeploying."""

    name = models.CharField(max_length=80, default="default", unique=True)
    api_url = models.URLField(max_length=400, blank=True)
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Guide Endpoint Config"
        verbose_name_plural = "Guide Endpoint Config"

    def __str__(self) -> str:
        status_label = "active" if self.is_active else "inactive"
        return f"{self.name} ({status_label}): {self.api_url or 'unset'}"


class RegionalTradition(models.Model):
    """State/UT-specific or pan-Indian rituals, food, clothing, and cultural overviews."""

    class Domain(models.TextChoices):
        RITUALS = "rituals", "Rituals"
        FOOD = "food", "Food"
        CLOTHING = "clothing", "Clothing"
        OVERVIEW = "overview", "Overview"

    slug = models.SlugField(max_length=160, unique=True)
    domain = models.CharField(max_length=24, choices=Domain.choices, db_index=True)
    region = models.CharField(max_length=120, db_index=True)
    title = models.CharField(max_length=220)
    title_hi = models.CharField(max_length=220, blank=True)
    also_known = models.CharField(max_length=300, blank=True)
    overview = models.TextField()
    overview_hi = models.TextField(blank=True)
    sections = models.JSONField(default=list, blank=True)
    sections_hi = models.JSONField(default=list, blank=True)
    related_pages = models.CharField(max_length=500, blank=True)
    source_file = models.CharField(max_length=250, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["domain", "region", "order", "id"]
        verbose_name = "Regional Tradition"
        verbose_name_plural = "Regional Traditions"

    def __str__(self) -> str:
        return f"{self.title} ({self.region})"


class DidYouKnowFact(models.Model):
    """Curated, source-grounded cultural and historical facts served on Home & Search."""

    slug = models.SlugField(max_length=160, unique=True)
    title = models.CharField(max_length=220)
    title_hi = models.CharField(max_length=220, blank=True)
    category = models.CharField(max_length=80, default="Heritage")
    category_hi = models.CharField(max_length=80, blank=True)
    region = models.CharField(max_length=120, default="Pan-Indian")
    fact = models.TextField()
    fact_hi = models.TextField(blank=True)
    detail = models.TextField(blank=True)
    detail_hi = models.TextField(blank=True)
    source_label = models.CharField(max_length=300)
    source_label_hi = models.CharField(max_length=300, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Did You Know Fact"
        verbose_name_plural = "Did You Know Facts"

    def __str__(self) -> str:
        return f"{self.title} [{self.region}]"


class KnowledgeChunk(models.Model):
    """Indexed knowledge-base passages from content/knowledge/ for 24/7 Postgres RAG."""

    class Scope(models.TextChoices):
        TRADITIONS = "traditions", "Traditions"
        WEBSITE = "website", "Website"

    slug = models.SlugField(max_length=180, unique=True)
    scope = models.CharField(max_length=24, choices=Scope.choices, default=Scope.TRADITIONS, db_index=True)
    domain = models.CharField(max_length=80, db_index=True)
    region = models.CharField(max_length=120, blank=True, db_index=True)
    title = models.CharField(max_length=220)
    section_heading = models.CharField(max_length=220, blank=True)
    source_label = models.CharField(max_length=250)
    content = models.TextField()
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Knowledge Chunk"
        verbose_name_plural = "Knowledge Chunks"

    def __str__(self) -> str:
        return f"[{self.domain}] {self.title} - {self.section_heading}"
