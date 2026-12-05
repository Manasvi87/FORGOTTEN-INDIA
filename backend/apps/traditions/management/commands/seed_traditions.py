"""Management command to import and audit starter traditions from frontend/src/data/traditions.ts."""

from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.notifications import suppress_content_notifications
from apps.traditions.audit import audit_citation
from apps.traditions.models import Claim, Tradition
from apps.traditions.services import TraditionPublishError, publish_tradition
from apps.traditions.ts_importer import load_frontend_traditions


class Command(BaseCommand):
    help = (
        "Import the 6 starter traditions from frontend/src/data/traditions.ts, "
        "auditing every claim's citation so unsourced/vague claims enter as draft."
    )

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--frontend-dir",
            type=str,
            default=str(settings.FRONTEND_DIR),
            help="Path to the frontend directory containing src/data/traditions.ts.",
        )

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        with suppress_content_notifications():
            self._run_seed(options)

    def _run_seed(self, options) -> None:
        frontend_dir = Path(options["frontend_dir"])
        traditions_file = frontend_dir / "src" / "data" / "traditions.ts"
        if not traditions_file.exists():
            raise CommandError(f"Could not find traditions.ts at: {traditions_file}")

        traditions_data, hi_map = load_frontend_traditions(frontend_dir)

        total_verified = 0
        total_draft = 0
        published_count = 0

        self.stdout.write(
            self.style.MIGRATE_HEADING(
                f"Auditing & importing {len(traditions_data)} traditions from {traditions_file}..."
            )
        )

        for entry in traditions_data:
            slug = entry["id"]
            hi = hi_map.get(slug, {})
            hi_claims = hi.get("claims", {})

            tradition, _ = Tradition.objects.update_or_create(
                slug=slug,
                defaults={
                    "title": entry["title"],
                    "title_hi": hi.get("title", ""),
                    "hindi_title": entry.get("hindiTitle", ""),
                    "sanskrit_or_local_term": entry["sanskritOrLocalTerm"],
                    "category": entry["category"],
                    "short_summary": entry["shortSummary"],
                    "short_summary_hi": hi.get("shortSummary", ""),
                    "then_summary": entry["then"]["summary"],
                    "then_citation": entry["then"]["citation"],
                    "then_summary_hi": hi.get("thenSummary", ""),
                    "then_citation_hi": hi.get("thenCitation", ""),
                    "now_summary": entry["now"]["summary"],
                    "now_shift_note": entry["now"]["shiftNote"],
                    "now_summary_hi": hi.get("nowSummary", ""),
                    "now_shift_note_hi": hi.get("shiftNote", ""),
                    "myth_popular": entry["mythCheck"]["popularMyth"],
                    "myth_reality": entry["mythCheck"]["reality"],
                    "myth_citation": entry["mythCheck"]["citation"],
                    "myth_popular_hi": hi.get("mythPopular", ""),
                    "myth_reality_hi": hi.get("mythReality", ""),
                    "myth_citation_hi": hi.get("mythCitation", ""),
                    "living_story_quote": entry["livingStory"]["quote"],
                    "living_story_elder": entry["livingStory"]["elderName"],
                    "living_story_region": entry["livingStory"]["region"],
                    "living_story_quote_hi": hi.get("livingQuote", ""),
                    "living_story_elder_hi": hi.get("livingElder", ""),
                    "living_story_region_hi": hi.get("livingRegion", ""),
                },
            )

            seen_claim_ids: list[str] = []
            for order, raw_claim in enumerate(entry["claims"]):
                cid = raw_claim["id"]
                seen_claim_ids.append(cid)
                c_hi = hi_claims.get(cid, {})
                audit = audit_citation(raw_claim.get("citation", ""))

                if audit.is_real_source:
                    verification = Claim.VerificationStatus.VERIFIED
                    total_verified += 1
                    badge = self.style.SUCCESS("VERIFIED")
                else:
                    verification = Claim.VerificationStatus.DRAFT
                    total_draft += 1
                    badge = self.style.WARNING("DRAFT")

                Claim.objects.update_or_create(
                    tradition=tradition,
                    claim_id=cid,
                    defaults={
                        "claim_text": raw_claim["claim"],
                        "claim_text_hi": c_hi.get("claim", ""),
                        "evidence_level": raw_claim["level"],
                        "label_override": raw_claim.get("labelOverride", ""),
                        "label_override_hi": c_hi.get("labelOverride", ""),
                        "explanation": raw_claim["explanation"],
                        "explanation_hi": c_hi.get("explanation", ""),
                        "citation": raw_claim.get("citation", ""),
                        "citation_hi": c_hi.get("citation", ""),
                        "verification_status": verification,
                        "audit_notes": audit.reason,
                        "order": order,
                    },
                )
                self.stdout.write(
                    f"  - [{badge}] {slug}/{cid}: {raw_claim.get('citation', '')} -> {audit.reason}"
                )

            tradition.claims.exclude(claim_id__in=seen_claim_ids).delete()

            # Enforce publish gate automatically: stays draft if any claim failed audit
            try:
                publish_tradition(tradition)
                published_count += 1
                self.stdout.write(self.style.SUCCESS(f"  => Published '{tradition.title}'"))
            except TraditionPublishError:
                tradition.status = Tradition.Status.DRAFT
                tradition.published_at = None
                tradition.save(update_fields=["status", "published_at", "updated_at"])
                self.stdout.write(
                    self.style.WARNING(
                        f"  => Kept '{tradition.title}' as DRAFT (contains unverified/draft claims)"
                    )
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"\nSeed complete: {len(traditions_data)} traditions imported "
                f"({published_count} published, {len(traditions_data) - published_count} draft); "
                f"claims: {total_verified} verified, {total_draft} draft."
            )
        )
