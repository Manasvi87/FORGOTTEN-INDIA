"""Django Admin configuration with Claim inline under Tradition."""

from django.contrib import admin, messages
from django.forms.models import BaseInlineFormSet

from .models import (
    Claim,
    ClaimSource,
    DidYouKnowFact,
    GuideEndpointConfig,
    KnowledgeChunk,
    RegionalTradition,
    ShlokaOfDay,
    Source,
    TextCollection,
    Tradition,
    VerseEntry,
)
from .services import TraditionPublishError, publish_tradition


class ClaimInlineFormSet(BaseInlineFormSet):
    """Prevents publishing a Tradition from Admin if any inline Claim lacks a verified source."""

    def clean(self) -> None:
        super().clean()
        if self.instance.status != Tradition.Status.PUBLISHED:
            return

        active_claims = [
            form.cleaned_data
            for form in self.forms
            if form.cleaned_data and not form.cleaned_data.get("DELETE", False)
        ]
        if not active_claims:
            raise TraditionPublishError("Cannot publish a tradition with zero claims.")

        for data in active_claims:
            citation = (data.get("citation") or "").strip()
            status = data.get("verification_status")
            claim_id = data.get("claim_id") or data.get("claim_text", "")[:40]
            if not citation:
                raise TraditionPublishError(
                    f"Claim '{claim_id}' must have a source citation before publishing."
                )
            if status != Claim.VerificationStatus.VERIFIED:
                raise TraditionPublishError(
                    f"Claim '{claim_id}' must be verified before the tradition can be published."
                )


class ClaimInline(admin.StackedInline):
    model = Claim
    formset = ClaimInlineFormSet
    extra = 0
    ordering = ("order", "id")
    fields = (
        ("order", "claim_id", "evidence_level", "verification_status"),
        ("claim_text", "claim_text_hi"),
        ("label_override", "label_override_hi"),
        ("explanation", "explanation_hi"),
        ("citation", "citation_hi"),
        "source_url",
        "audit_notes",
    )


@admin.register(Tradition)
class TraditionAdmin(admin.ModelAdmin):
    inlines = [ClaimInline]
    list_display = (
        "title",
        "category",
        "status",
        "claim_count",
        "verified_claim_count",
        "published_at",
    )
    list_filter = ("status", "category")
    search_fields = ("title", "title_hi", "slug", "sanskrit_or_local_term")
    prepopulated_fields = {"slug": ("title",)}
    readonly_fields = ("published_at", "created_at", "updated_at")
    actions = ["action_publish_traditions"]

    fieldsets = (
        (
            "Identity",
            {
                "fields": (
                    ("slug", "category", "status"),
                    ("title", "title_hi"),
                    ("hindi_title", "sanskrit_or_local_term"),
                    ("short_summary", "short_summary_hi"),
                )
            },
        ),
        (
            "1. Then & 2. Now",
            {
                "fields": (
                    ("then_summary", "then_summary_hi"),
                    ("then_citation", "then_citation_hi"),
                    ("now_summary", "now_summary_hi"),
                    ("now_shift_note", "now_shift_note_hi"),
                )
            },
        ),
        (
            "4. Myth Check",
            {
                "fields": (
                    ("myth_popular", "myth_popular_hi"),
                    ("myth_reality", "myth_reality_hi"),
                    ("myth_citation", "myth_citation_hi"),
                )
            },
        ),
        (
            "Living Story",
            {
                "fields": (
                    ("living_story_quote", "living_story_quote_hi"),
                    ("living_story_elder", "living_story_elder_hi"),
                    ("living_story_region", "living_story_region_hi"),
                )
            },
        ),
        ("Timestamps", {"fields": ("published_at", "created_at", "updated_at")}),
    )

    @admin.display(description="Claims")
    def claim_count(self, obj: Tradition) -> int:
        return obj.claims.count()

    @admin.display(description="Verified Claims")
    def verified_claim_count(self, obj: Tradition) -> int:
        return obj.claims.filter(verification_status=Claim.VerificationStatus.VERIFIED).count()

    @admin.action(description="Publish selected traditions (enforce source rule)")
    def action_publish_traditions(self, request, queryset):
        published = 0
        for tradition in queryset:
            try:
                publish_tradition(tradition)
                published += 1
            except TraditionPublishError as exc:
                self.message_user(
                    request,
                    f"Could not publish '{tradition.title}': {'; '.join(exc.messages)}",
                    level=messages.ERROR,
                )
        if published:
            self.message_user(
                request,
                f"Published {published} tradition(s) with verified sources.",
                level=messages.SUCCESS,
            )


class VerseEntryInline(admin.StackedInline):
    model = VerseEntry
    extra = 0
    ordering = ("order", "id")
    fields = (
        ("order", "verse_id", "verse_number"),
        ("section", "section_hi"),
        ("reference", "reference_hi"),
        ("devanagari", "transliteration"),
        "word_meanings",
        ("line_meaning", "line_meaning_hi"),
        ("context", "context_hi"),
        ("version_note", "version_note_hi"),
        ("divergence_note", "divergence_note_hi"),
        ("divergence_verse", "divergence_verse_hi"),
        ("divergence_other_telling", "divergence_other_telling_hi"),
        ("divergence_how_differs", "divergence_how_differs_hi"),
        ("divergence_source", "divergence_source_hi"),
    )


@admin.register(TextCollection)
class TextCollectionAdmin(admin.ModelAdmin):
    inlines = [VerseEntryInline]
    list_display = ("name", "slug", "era_note", "verse_count", "order")
    search_fields = ("name", "name_hi", "slug", "era_note")
    prepopulated_fields = {"slug": ("name",)}

    @admin.display(description="Verses")
    def verse_count(self, obj: TextCollection) -> int:
        return obj.verses.count()


@admin.register(ShlokaOfDay)
class ShlokaOfDayAdmin(admin.ModelAdmin):
    list_display = ("slug", "date_label", "source", "is_daily", "order")
    list_filter = ("is_daily",)
    search_fields = ("slug", "source", "did_you_know", "meaning", "sanskrit_line")
    prepopulated_fields = {"slug": ("source",)}


@admin.register(Source)
class SourceAdmin(admin.ModelAdmin):
    list_display = ("source_id", "title", "source_type", "licence")
    list_filter = ("source_type", "licence")
    search_fields = ("source_id", "title", "title_hi", "author_or_corpus")


@admin.register(ClaimSource)
class ClaimSourceAdmin(admin.ModelAdmin):
    list_display = ("claim", "source", "locator")
    search_fields = ("claim__claim_id", "source__source_id", "locator")


@admin.register(GuideEndpointConfig)
class GuideEndpointConfigAdmin(admin.ModelAdmin):
    list_display = ("name", "api_url", "is_active", "updated_at")
    list_filter = ("is_active",)


@admin.register(RegionalTradition)
class RegionalTraditionAdmin(admin.ModelAdmin):
    list_display = ("title", "domain", "region", "source_file")
    list_filter = ("domain", "region")
    search_fields = ("title", "title_hi", "region", "also_known", "overview")


@admin.register(DidYouKnowFact)
class DidYouKnowFactAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "region", "source_label", "order")
    list_filter = ("category", "region")
    search_fields = ("title", "title_hi", "fact", "fact_hi", "source_label")


@admin.register(KnowledgeChunk)
class KnowledgeChunkAdmin(admin.ModelAdmin):
    list_display = ("title", "scope", "domain", "region", "section_heading")
    list_filter = ("scope", "domain")
    search_fields = ("title", "region", "section_heading", "content")
