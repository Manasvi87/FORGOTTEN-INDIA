"""Management command to seed Texts, Verses, and Daily Shlokas from frontend TS files."""

from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.notifications import suppress_content_notifications
from apps.traditions.models import ShlokaOfDay, TextCollection, VerseEntry
from apps.traditions.ts_importer import load_frontend_shlokas, load_frontend_texts


class Command(BaseCommand):
    help = "Import canonical TextCollections, VerseEntries, and ShlokasOfDay from frontend TS data."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--frontend-dir",
            type=str,
            default=str(settings.FRONTEND_DIR),
            help="Path to the frontend directory containing src/data/texts.ts and guideAndDebates.ts.",
        )

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        with suppress_content_notifications():
            self._run_seed(options)

    def _run_seed(self, options) -> None:
        frontend_dir = Path(options["frontend_dir"])
        if not (frontend_dir / "src" / "data" / "texts.ts").exists():
            raise CommandError(f"Could not find texts.ts under: {frontend_dir}")

        collections, texts_hi, verses_hi = load_frontend_texts(frontend_dir)
        shlokas, shlokas_hi = load_frontend_shlokas(frontend_dir)

        verse_count = 0
        for col_idx, col in enumerate(collections, start=1):
            col_slug = col["id"]
            col_hi = texts_hi.get(col_slug, {})
            collection, _ = TextCollection.objects.update_or_create(
                slug=col_slug,
                defaults={
                    "name": col["name"],
                    "name_hi": col_hi.get("name", ""),
                    "era_note": col["eraNote"],
                    "era_note_hi": col_hi.get("eraNote", ""),
                    "description": col["description"],
                    "description_hi": col_hi.get("description", ""),
                    "order": col_idx,
                },
            )
            for v_idx, verse in enumerate(col.get("verses", []), start=1):
                v_id = verse["id"]
                v_hi = verses_hi.get(v_id, {})
                div = verse.get("divergence") or {}
                div_hi = v_hi.get("divergence") or {}
                words_en = verse.get("wordMeanings", [])
                words_hi = v_hi.get("wordMeanings", [])
                merged_words = []
                for idx_w, w_item in enumerate(words_en):
                    entry = dict(w_item)
                    if idx_w < len(words_hi) and isinstance(words_hi[idx_w], dict):
                        if words_hi[idx_w].get("word"):
                            entry["word_hi"] = words_hi[idx_w]["word"]
                        if words_hi[idx_w].get("meaning"):
                            entry["meaning_hi"] = words_hi[idx_w]["meaning"]
                    merged_words.append(entry)
                VerseEntry.objects.update_or_create(
                    collection=collection,
                    verse_id=v_id,
                    defaults={
                        "section": verse.get("section", ""),
                        "section_hi": v_hi.get("section", ""),
                        "verse_number": verse.get("verseNumber", ""),
                        "reference": verse["reference"],
                        "reference_hi": v_hi.get("reference", ""),
                        "devanagari": verse["devanagari"],
                        "transliteration": verse["transliteration"],
                        "word_meanings": merged_words,
                        "line_meaning": verse["lineMeaning"],
                        "line_meaning_hi": v_hi.get("lineMeaning", ""),
                        "context": verse["context"],
                        "context_hi": v_hi.get("context", ""),
                        "version_note": verse.get("versionNote", ""),
                        "version_note_hi": v_hi.get("versionNote", ""),
                        "divergence_note": div.get("note", ""),
                        "divergence_note_hi": div_hi.get("note", ""),
                        "divergence_verse": div.get("verse", ""),
                        "divergence_verse_hi": div_hi.get("verse", ""),
                        "divergence_other_telling": div.get("otherTelling", ""),
                        "divergence_other_telling_hi": div_hi.get("otherTelling", ""),
                        "divergence_how_differs": div.get("howItDiffers", ""),
                        "divergence_how_differs_hi": div_hi.get("howItDiffers", ""),
                        "divergence_source": div.get("source", ""),
                        "divergence_source_hi": div_hi.get("source", ""),
                        "order": v_idx,
                    },
                )
                verse_count += 1

        for s_idx, shloka in enumerate(shlokas, start=1):
            s_slug = shloka["id"]
            s_hi = shlokas_hi.get(s_slug, {})
            ShlokaOfDay.objects.update_or_create(
                slug=s_slug,
                defaults={
                    "date_label": shloka["dateLabel"],
                    "date_label_hi": s_hi.get("dateLabel", ""),
                    "did_you_know": shloka["didYouKnow"],
                    "did_you_know_hi": s_hi.get("didYouKnow", ""),
                    "source": shloka["source"],
                    "devanagari_line": shloka["devanagariLine"],
                    "sanskrit_line": shloka["sanskritLine"],
                    "meaning": shloka["meaning"],
                    "meaning_hi": s_hi.get("meaning", ""),
                    "context": shloka["context"],
                    "context_hi": s_hi.get("context", ""),
                    "is_daily": s_idx == 1,
                    "order": s_idx,
                },
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {len(collections)} text collection(s), {verse_count} verse(s), and {len(shlokas)} shloka(s)."
            )
        )
