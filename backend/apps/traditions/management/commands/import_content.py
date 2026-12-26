"""Management command to validate and import content/ YAML traditions, sources, and CSV texts."""

import csv
import json
from pathlib import Path

import yaml
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.notifications import notify_new_verses_batch
from apps.traditions.audit import audit_citation
from apps.traditions.models import Claim, ClaimSource, Source, TextCollection, Tradition, VerseEntry
from apps.traditions.services import TraditionPublishError, publish_tradition

CATEGORY_MAP = {
    "daily ritual": Tradition.Category.DAILY_RITUAL,
    "daily-ritual": Tradition.Category.DAILY_RITUAL,
    "social etiquette": Tradition.Category.SOCIAL_ETIQUETTE,
    "social-etiquette": Tradition.Category.SOCIAL_ETIQUETTE,
    "sacred space": Tradition.Category.SACRED_SPACE,
    "sacred-space": Tradition.Category.SACRED_SPACE,
    "festival & vow": Tradition.Category.FESTIVAL_VOW,
    "festival-vow": Tradition.Category.FESTIVAL_VOW,
    "festival-and-vow": Tradition.Category.FESTIVAL_VOW,
}

EVIDENCE_MAP = {
    "supported": Claim.EvidenceLevel.SUPPORTED,
    "uncertain": Claim.EvidenceLevel.UNCERTAIN,
    "unsupported": Claim.EvidenceLevel.UNSUPPORTED,
}

SOURCE_TYPES = {choice.value for choice in Source.SourceType}


class _LineTrackedDict(dict):
    """Dictionary preserving its YAML source start line number."""


class _LineSafeLoader(yaml.SafeLoader):
    pass


def _construct_mapping(loader: yaml.SafeLoader, node: yaml.MappingNode, deep: bool = False):
    mapping = loader.construct_mapping(node, deep=deep)
    tracked = _LineTrackedDict(mapping)
    tracked["__line__"] = node.start_mark.line + 1
    return tracked


_LineSafeLoader.add_constructor(
    yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG,
    _construct_mapping,
)


def _line_of(obj, default: int = 1) -> int:
    if isinstance(obj, dict) and isinstance(obj.get("__line__"), int):
        return obj["__line__"]
    return default


def _load_yaml_with_lines(path: Path) -> tuple[dict | None, str | None]:
    try:
        raw = path.read_text(encoding="utf-8")
        data = yaml.load(raw, Loader=_LineSafeLoader)
        if not isinstance(data, dict):
            return None, f"{path}:1: Expected a YAML mapping at top level."
        return data, None
    except yaml.YAMLError as exc:
        mark = getattr(exc, "problem_mark", None)
        line = (mark.line + 1) if mark else 1
        return None, f"{path}:{line}: Invalid YAML syntax ({exc})."


def _format_sources_citation(
    source_refs: list[dict],
    source_index: dict[str, dict],
    *,
    hindi: bool = False,
) -> str:
    parts: list[str] = []
    for ref in source_refs:
        src = source_index[ref["id"]]
        title = str((src.get("title_hi") if hindi else src.get("title")) or src["title"]).strip()
        locator = str((ref.get("locator_hi") if hindi else ref.get("locator")) or ref.get("locator") or "").strip()
        parts.append(f"{title}, {locator}" if locator else title)
    return "; ".join(parts)


class Command(BaseCommand):
    help = "Validate and import YAML sources/traditions and UTF-8 CSV texts from a content/ directory."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "content_dir",
            nargs="?",
            default=None,
            help="Path to the content/ directory (defaults to project_root/content).",
        )
        parser.add_argument(
            "--check",
            action="store_true",
            help="Validate all files and report errors without writing to the database.",
        )
        parser.add_argument(
            "--publish-traditions",
            action="store_true",
            help="Audit claims on imported YAML traditions and publish every tradition that passes.",
        )

    def handle(self, *args, **options) -> None:
        from django.conf import settings

        default_dir = settings.PROJECT_ROOT / "content"
        content_dir = Path(options["content_dir"] or default_dir)
        sources_file = content_dir / "sources.yaml"

        errors: list[str] = []
        source_index: dict[str, dict] = {}

        if not sources_file.exists():
            raise CommandError(f"{sources_file}:1: Missing required sources.yaml file.")

        sources_doc, err = _load_yaml_with_lines(sources_file)
        if err:
            raise CommandError(err)

        raw_sources = (sources_doc or {}).get("sources")
        if not isinstance(raw_sources, list) or not raw_sources:
            errors.append(f"{sources_file}:{_line_of(sources_doc)}: 'sources' must be a non-empty list.")
        else:
            for item in raw_sources:
                line = _line_of(item)
                if not isinstance(item, dict):
                    errors.append(f"{sources_file}:{line}: Each source entry must be a mapping.")
                    continue
                src_id = str(item.get("id") or "").strip()
                title = str(item.get("title") or "").strip()
                licence = str(item.get("licence") or "").strip()
                src_type = str(item.get("source_type") or Source.SourceType.PRIMARY_SCRIPTURE).strip()

                if not src_id:
                    errors.append(f"{sources_file}:{line}: Source entry missing required 'id'.")
                    continue
                if src_id in source_index:
                    errors.append(f"{sources_file}:{line}: Duplicate source id '{src_id}'.")
                if not title:
                    errors.append(f"{sources_file}:{line}: Source '{src_id}' missing 'title'.")
                if not licence:
                    errors.append(f"{sources_file}:{line}: Source '{src_id}' missing 'licence'.")
                if src_type not in SOURCE_TYPES:
                    errors.append(
                        f"{sources_file}:{line}: Source '{src_id}' has invalid source_type '{src_type}'."
                    )
                source_index[src_id] = item

        # Validate traditions/*.yaml
        tradition_docs: list[tuple[Path, dict]] = []
        traditions_dir = content_dir / "traditions"
        if traditions_dir.exists():
            for yaml_path in sorted(traditions_dir.glob("*.yaml")):
                doc, y_err = _load_yaml_with_lines(yaml_path)
                if y_err:
                    errors.append(y_err)
                    continue
                assert doc is not None
                tradition_docs.append((yaml_path, doc))
                t_line = _line_of(doc)

                slug = str(doc.get("slug") or "").strip()
                title_en = str(doc.get("title_en") or doc.get("title") or "").strip()
                raw_cat = str(doc.get("category") or "").strip().lower()
                short_en = str(doc.get("short_summary_en") or "").strip()

                if not slug:
                    errors.append(f"{yaml_path}:{t_line}: Missing required 'slug'.")
                if not title_en:
                    errors.append(f"{yaml_path}:{t_line}: Missing required 'title_en'.")
                if raw_cat not in CATEGORY_MAP:
                    errors.append(f"{yaml_path}:{t_line}: Invalid category '{doc.get('category', '')}'.")
                if not short_en:
                    errors.append(f"{yaml_path}:{t_line}: Missing required 'short_summary_en'.")

                then_block = doc.get("then")
                if not isinstance(then_block, dict) or not str(then_block.get("summary_en") or "").strip():
                    errors.append(f"{yaml_path}:{_line_of(then_block, t_line)}: 'then.summary_en' is required.")
                else:
                    self._validate_source_refs(
                        yaml_path,
                        _line_of(then_block, t_line),
                        then_block.get("sources"),
                        source_index,
                        errors,
                        context="then.sources",
                    )

                now_block = doc.get("now")
                if not isinstance(now_block, dict) or not str(now_block.get("summary_en") or "").strip():
                    errors.append(f"{yaml_path}:{_line_of(now_block, t_line)}: 'now.summary_en' is required.")

                myth_block = doc.get("myth_check")
                if isinstance(myth_block, dict) and myth_block.get("sources"):
                    self._validate_source_refs(
                        yaml_path,
                        _line_of(myth_block, t_line),
                        myth_block.get("sources"),
                        source_index,
                        errors,
                        context="myth_check.sources",
                    )

                claims = doc.get("claims")
                if not isinstance(claims, list) or not claims:
                    errors.append(f"{yaml_path}:{t_line}: Tradition must define at least one claim.")
                else:
                    seen_claim_ids: set[str] = set()
                    for c_item in claims:
                        c_line = _line_of(c_item, t_line)
                        if not isinstance(c_item, dict):
                            errors.append(f"{yaml_path}:{c_line}: Each claim must be a YAML mapping.")
                            continue
                        cid = str(c_item.get("id") or "").strip()
                        ev = str(c_item.get("evidence") or "").strip().lower()
                        ctext = str(c_item.get("claim_en") or c_item.get("text_en") or "").strip()
                        cexpl = str(c_item.get("explanation_en") or "").strip()

                        if not cid:
                            errors.append(f"{yaml_path}:{c_line}: Claim missing required 'id'.")
                        elif cid in seen_claim_ids:
                            errors.append(f"{yaml_path}:{c_line}: Duplicate claim id '{cid}'.")
                        seen_claim_ids.add(cid)

                        if ev not in EVIDENCE_MAP:
                            errors.append(
                                f"{yaml_path}:{c_line}: Claim '{cid}' has invalid evidence '{c_item.get('evidence', '')}'."
                            )
                        if not ctext:
                            errors.append(f"{yaml_path}:{c_line}: Claim '{cid}' missing 'claim_en'.")
                        if not cexpl:
                            errors.append(f"{yaml_path}:{c_line}: Claim '{cid}' missing 'explanation_en'.")

                        self._validate_source_refs(
                            yaml_path,
                            c_line,
                            c_item.get("sources"),
                            source_index,
                            errors,
                            context=f"claim '{cid}' sources",
                        )

        # Validate texts/*.csv and texts/*.yaml
        csv_rows: list[tuple[Path, int, dict]] = []
        yaml_verses: list[tuple[Path, int, dict]] = []
        texts_dir = content_dir / "texts"
        if texts_dir.exists():
            for csv_path in sorted(texts_dir.glob("*.csv")):
                with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
                    reader = csv.DictReader(handle)
                    for row_num, row in enumerate(reader, start=2):
                        src_id = (row.get("source_id") or "").strip()
                        if src_id and src_id not in source_index:
                            errors.append(f"{csv_path}:{row_num}: Unknown source_id '{src_id}'.")
                        if not (row.get("verse_id") or "").strip() or not (row.get("collection_slug") or "").strip():
                            errors.append(f"{csv_path}:{row_num}: Missing 'verse_id' or 'collection_slug'.")
                        raw_words = (row.get("word_meanings") or "").strip()
                        if raw_words:
                            try:
                                parsed_words = json.loads(raw_words)
                                if not isinstance(parsed_words, list):
                                    raise ValueError("must be a JSON list")
                            except (ValueError, TypeError) as exc:
                                errors.append(f"{csv_path}:{row_num}: Invalid JSON in 'word_meanings' ({exc}).")
                        csv_rows.append((csv_path, row_num, row))

            for y_path in sorted(texts_dir.glob("*.yaml")):
                doc, y_err = _load_yaml_with_lines(y_path)
                if y_err:
                    errors.append(y_err)
                    continue
                assert doc is not None
                entries = doc.get("verses") if isinstance(doc.get("verses"), list) else [doc]
                default_col_slug = str(doc.get("collection_slug") or "").strip()
                default_col_id = doc.get("collection_id")
                for item in entries:
                    v_line = _line_of(item, _line_of(doc))
                    if not isinstance(item, dict):
                        errors.append(f"{y_path}:{v_line}: Each verse entry must be a YAML mapping.")
                        continue
                    v_id = str(item.get("verse_id") or item.get("id") or "").strip()
                    col_slug = str(item.get("collection_slug") or default_col_slug).strip()
                    col_id = item.get("collection_id") or default_col_id
                    if not v_id:
                        errors.append(f"{y_path}:{v_line}: Verse missing 'verse_id'.")
                    if not col_slug and not col_id:
                        errors.append(f"{y_path}:{v_line}: Verse '{v_id}' missing 'collection_slug' or 'collection_id'.")
                    src_id = str(item.get("source_id") or "").strip()
                    if src_id and src_id not in source_index:
                        errors.append(f"{y_path}:{v_line}: Unknown source_id '{src_id}'.")
                    merged = dict(item)
                    if col_slug:
                        merged["collection_slug"] = col_slug
                    if col_id and not col_slug:
                        merged["collection_id"] = col_id
                    for col_key in (
                        "collection_name_en",
                        "collection_name_hi",
                        "era_note_en",
                        "era_note_hi",
                        "description_en",
                        "description_hi",
                    ):
                        if col_key not in merged and doc.get(col_key):
                            merged[col_key] = doc[col_key]
                    yaml_verses.append((y_path, v_line, merged))

        if errors:
            for msg in errors:
                self.stderr.write(self.style.ERROR(msg))
            raise CommandError(f"Validation failed with {len(errors)} error(s). Nothing imported.")

        if options["check"]:
            total_verses = len(csv_rows) + len(yaml_verses)
            self.stdout.write(
                self.style.SUCCESS(
                    f"Validation passed cleanly: {len(source_index)} source(s), "
                    f"{len(tradition_docs)} tradition(s), {total_verses} text verse(s)."
                )
            )
            return

        self._apply_import(
            source_index,
            tradition_docs,
            csv_rows,
            yaml_verses,
            publish_traditions=bool(options.get("publish_traditions")),
        )

    def _validate_source_refs(
        self,
        yaml_path: Path,
        parent_line: int,
        refs,
        source_index: dict[str, dict],
        errors: list[str],
        *,
        context: str,
    ) -> None:
        if not isinstance(refs, list) or not refs:
            errors.append(f"{yaml_path}:{parent_line}: {context} must cite at least one source.")
            return
        for ref in refs:
            r_line = _line_of(ref, parent_line)
            if not isinstance(ref, dict):
                errors.append(f"{yaml_path}:{r_line}: {context} entry must have 'id' and 'locator'.")
                continue
            ref_id = str(ref.get("id") or "").strip()
            locator = str(ref.get("locator") or "").strip()
            if not ref_id:
                errors.append(f"{yaml_path}:{r_line}: {context} entry missing 'id'.")
            elif ref_id not in source_index:
                errors.append(
                    f"{yaml_path}:{r_line}: Unknown source id '{ref_id}' in {context} (not in sources.yaml)."
                )
            if not locator:
                errors.append(f"{yaml_path}:{r_line}: Source '{ref_id}' in {context} missing 'locator'.")

    @transaction.atomic
    def _apply_import(
        self,
        source_index: dict[str, dict],
        tradition_docs: list[tuple[Path, dict]],
        csv_rows: list[tuple[Path, int, dict]],
        yaml_verses: list[tuple[Path, int, dict]],
        *,
        publish_traditions: bool = False,
    ) -> None:
        sources_by_id: dict[str, Source] = {}
        for src_id, data in source_index.items():
            src_obj, _ = Source.objects.update_or_create(
                source_id=src_id,
                defaults={
                    "title": str(data["title"]).strip(),
                    "title_hi": str(data.get("title_hi") or "").strip(),
                    "author_or_corpus": str(data.get("author_or_corpus") or "").strip(),
                    "source_type": str(data.get("source_type") or Source.SourceType.PRIMARY_SCRIPTURE).strip(),
                    "licence": str(data["licence"]).strip(),
                    "url": str(data.get("url") or "").strip(),
                },
            )
            sources_by_id[src_id] = src_obj

        claim_count = 0
        published_count = 0
        for _, doc in tradition_docs:
            slug = str(doc["slug"]).strip()
            then_b = doc["then"]
            now_b = doc["now"]
            myth_b = doc.get("myth_check") or {}
            living_b = doc.get("living_story") or {}

            then_citation = _format_sources_citation(then_b["sources"], source_index)
            then_citation_hi = _format_sources_citation(then_b["sources"], source_index, hindi=True)
            myth_citation = (
                _format_sources_citation(myth_b["sources"], source_index)
                if myth_b.get("sources")
                else ""
            )
            myth_citation_hi = (
                _format_sources_citation(myth_b["sources"], source_index, hindi=True)
                if myth_b.get("sources")
                else ""
            )

            # Notice we do NOT overwrite existing Tradition.status unless --publish-traditions passes audit
            tradition, _ = Tradition.objects.update_or_create(
                slug=slug,
                defaults={
                    "title": str(doc["title_en"]).strip(),
                    "title_hi": str(doc.get("title_hi") or "").strip(),
                    "hindi_title": str(doc.get("hindi_title") or "").strip(),
                    "sanskrit_or_local_term": str(doc.get("sanskrit_or_local_term") or "").strip(),
                    "category": CATEGORY_MAP[str(doc["category"]).strip().lower()],
                    "short_summary": str(doc["short_summary_en"]).strip(),
                    "short_summary_hi": str(doc.get("short_summary_hi") or "").strip(),
                    "then_summary": str(then_b["summary_en"]).strip(),
                    "then_summary_hi": str(then_b.get("summary_hi") or "").strip(),
                    "then_citation": then_citation,
                    "then_citation_hi": then_citation_hi,
                    "now_summary": str(now_b["summary_en"]).strip(),
                    "now_summary_hi": str(now_b.get("summary_hi") or "").strip(),
                    "now_shift_note": str(now_b.get("shift_note_en") or "").strip(),
                    "now_shift_note_hi": str(now_b.get("shift_note_hi") or "").strip(),
                    "myth_popular": str(myth_b.get("popular_en") or "").strip(),
                    "myth_popular_hi": str(myth_b.get("popular_hi") or "").strip(),
                    "myth_reality": str(myth_b.get("reality_en") or "").strip(),
                    "myth_reality_hi": str(myth_b.get("reality_hi") or "").strip(),
                    "myth_citation": myth_citation,
                    "myth_citation_hi": myth_citation_hi,
                    "living_story_quote": str(living_b.get("quote_en") or "").strip(),
                    "living_story_quote_hi": str(living_b.get("quote_hi") or "").strip(),
                    "living_story_elder": str(living_b.get("elder_en") or "").strip(),
                    "living_story_elder_hi": str(living_b.get("elder_hi") or "").strip(),
                    "living_story_region": str(living_b.get("region_en") or "").strip(),
                    "living_story_region_hi": str(living_b.get("region_hi") or "").strip(),
                },
            )

            seen_claim_ids: list[str] = []
            for idx, c_item in enumerate(doc["claims"], start=1):
                cid = str(c_item["id"]).strip()
                seen_claim_ids.append(cid)
                new_text = str(c_item.get("claim_en") or c_item.get("text_en")).strip()
                new_citation = _format_sources_citation(c_item["sources"], source_index)
                new_citation_hi = _format_sources_citation(c_item["sources"], source_index, hindi=True)
                existing_claim = Claim.objects.filter(tradition=tradition, claim_id=cid).first()

                if publish_traditions:
                    audit = audit_citation(new_citation)
                    verification_status = (
                        Claim.VerificationStatus.VERIFIED
                        if audit.is_real_source
                        else Claim.VerificationStatus.DRAFT
                    )
                    audit_notes = audit.reason
                else:
                    # Reset claim to draft only if new or content/citation changed
                    keep_verified = (
                        existing_claim is not None
                        and existing_claim.verification_status == Claim.VerificationStatus.VERIFIED
                        and existing_claim.claim_text == new_text
                        and existing_claim.citation == new_citation
                    )
                    verification_status = (
                        Claim.VerificationStatus.VERIFIED
                        if keep_verified
                        else Claim.VerificationStatus.DRAFT
                    )
                    audit_notes = existing_claim.audit_notes if existing_claim is not None else ""

                claim, _ = Claim.objects.update_or_create(
                    tradition=tradition,
                    claim_id=cid,
                    defaults={
                        "claim_text": new_text,
                        "claim_text_hi": str(c_item.get("claim_hi") or c_item.get("text_hi") or "").strip(),
                        "evidence_level": EVIDENCE_MAP[str(c_item["evidence"]).strip().lower()],
                        "label_override": str(c_item.get("label_override_en") or "").strip(),
                        "label_override_hi": str(c_item.get("label_override_hi") or "").strip(),
                        "explanation": str(c_item["explanation_en"]).strip(),
                        "explanation_hi": str(c_item.get("explanation_hi") or "").strip(),
                        "citation": new_citation,
                        "citation_hi": new_citation_hi,
                        "verification_status": verification_status,
                        "audit_notes": audit_notes,
                        "order": idx,
                    },
                )
                claim.claim_sources.all().delete()
                for ref in c_item["sources"]:
                    ClaimSource.objects.create(
                        claim=claim,
                        source=sources_by_id[str(ref["id"]).strip()],
                        locator=str(ref["locator"]).strip(),
                    )
                claim_count += 1

            tradition.claims.exclude(claim_id__in=seen_claim_ids).delete()
            if publish_traditions:
                try:
                    publish_tradition(tradition)
                    published_count += 1
                except TraditionPublishError as exc:
                    self.stderr.write(
                        self.style.WARNING(
                            f"Kept '{slug}' as draft: {'; '.join(exc.messages)}"
                        )
                    )

        # Import UTF-8 CSV and YAML verses in batches so remote Postgres imports stay fast.
        collections_seen: dict[str, TextCollection] = {}
        imported_verse_ids_by_col: dict[int, set[str]] = {}
        pending_verse_rows: dict[tuple[int, str], dict] = {}

        for idx, (_, _, row) in enumerate(csv_rows, start=1):
            c_slug = row["collection_slug"].strip()
            if c_slug not in collections_seen:
                col_obj, _ = TextCollection.objects.update_or_create(
                    slug=c_slug,
                    defaults={
                        "name": (row.get("collection_name_en") or c_slug).strip(),
                        "name_hi": (row.get("collection_name_hi") or "").strip(),
                        "era_note": (row.get("era_note_en") or "").strip(),
                        "era_note_hi": (row.get("era_note_hi") or "").strip(),
                        "description": (row.get("description_en") or "").strip(),
                        "description_hi": (row.get("description_hi") or "").strip(),
                    },
                )
                collections_seen[c_slug] = col_obj

            raw_words = (row.get("word_meanings") or "").strip()
            word_meanings = json.loads(raw_words) if raw_words else []
            csv_defaults: dict = {
                "reference": (row.get("reference") or "").strip(),
                "devanagari": (row.get("devanagari") or "").strip(),
                "transliteration": (row.get("transliteration") or "").strip(),
                "line_meaning": (row.get("line_meaning_en") or "").strip(),
                "line_meaning_hi": (row.get("line_meaning_hi") or "").strip(),
                "context": (row.get("context_en") or "").strip(),
                "context_hi": (row.get("context_hi") or "").strip(),
                "order": idx,
            }
            if raw_words:
                csv_defaults["word_meanings"] = word_meanings
            for opt_col in (
                "section",
                "section_hi",
                "verse_number",
                "reference_hi",
                "divergence_note",
                "divergence_note_hi",
                "divergence_verse",
                "divergence_verse_hi",
                "divergence_other_telling",
                "divergence_other_telling_hi",
                "divergence_how_differs",
                "divergence_how_differs_hi",
                "divergence_source",
                "divergence_source_hi",
            ):
                if opt_col in row:
                    csv_defaults[opt_col] = (row.get(opt_col) or "").strip()

            csv_col = collections_seen[c_slug]
            csv_verse_id = row["verse_id"].strip()
            pending_verse_rows[(csv_col.pk, csv_verse_id)] = csv_defaults
            imported_verse_ids_by_col.setdefault(csv_col.pk, set()).add(csv_verse_id)

        for idx, (_, _, item) in enumerate(yaml_verses, start=1):
            c_slug = str(item.get("collection_slug") or "").strip()
            col_obj = None
            if c_slug:
                col_obj = collections_seen.get(c_slug) or TextCollection.objects.filter(slug=c_slug).first()
                if col_obj is None:
                    col_obj, _ = TextCollection.objects.update_or_create(
                        slug=c_slug,
                        defaults={
                            "name": str(item.get("collection_name_en") or c_slug.replace("-", " ").title()).strip(),
                            "name_hi": str(item.get("collection_name_hi") or "").strip(),
                            "era_note": str(item.get("era_note_en") or "").strip(),
                            "era_note_hi": str(item.get("era_note_hi") or "").strip(),
                            "description": str(item.get("description_en") or "").strip(),
                            "description_hi": str(item.get("description_hi") or "").strip(),
                        },
                    )
                collections_seen[c_slug] = col_obj
            elif item.get("collection_id"):
                col_obj = TextCollection.objects.filter(pk=item["collection_id"]).first()

            if col_obj is None:
                raise CommandError(
                    f"TextCollection not found for verse '{item.get('verse_id')}'."
                )

            v_id = str(item.get("verse_id") or item.get("id")).strip()
            raw_word_meanings = item.get("word_meanings")
            cleaned_word_meanings = (
                [
                    {k: v for k, v in entry.items() if k != "__line__"}
                    for entry in raw_word_meanings
                    if isinstance(entry, dict)
                ]
                if isinstance(raw_word_meanings, list)
                else None
            )
            yaml_defaults: dict = {
                "section": str(item.get("section") or "").strip(),
                "section_hi": str(item.get("section_hi") or "").strip(),
                "verse_number": str(item.get("verse_number") or "").strip(),
                "reference": str(item.get("reference") or "").strip(),
                "reference_hi": str(item.get("reference_hi") or "").strip(),
                "devanagari": str(item.get("devanagari") or "").strip(),
                "transliteration": str(item.get("transliteration") or "").strip(),
                "line_meaning": str(item.get("line_meaning") or item.get("line_meaning_en") or "").strip(),
                "line_meaning_hi": str(item.get("line_meaning_hi") or "").strip(),
                "context": str(item.get("context") or item.get("context_en") or "").strip(),
                "context_hi": str(item.get("context_hi") or "").strip(),
                "divergence_note": str(item.get("divergence_note") or "").strip(),
                "divergence_note_hi": str(item.get("divergence_note_hi") or "").strip(),
                "divergence_verse": str(item.get("divergence_verse") or "").strip(),
                "divergence_verse_hi": str(item.get("divergence_verse_hi") or "").strip(),
                "divergence_other_telling": str(item.get("divergence_other_telling") or "").strip(),
                "divergence_other_telling_hi": str(item.get("divergence_other_telling_hi") or "").strip(),
                "divergence_how_differs": str(item.get("divergence_how_differs") or "").strip(),
                "divergence_how_differs_hi": str(item.get("divergence_how_differs_hi") or "").strip(),
                "divergence_source": str(item.get("divergence_source") or "").strip(),
                "divergence_source_hi": str(item.get("divergence_source_hi") or "").strip(),
                "order": int(item.get("order") or idx),
            }
            if cleaned_word_meanings is not None:
                yaml_defaults["word_meanings"] = cleaned_word_meanings

            pending_verse_rows[(col_obj.pk, v_id)] = yaml_defaults
            imported_verse_ids_by_col.setdefault(col_obj.pk, set()).add(v_id)

        if pending_verse_rows:
            verse_update_fields = [
                "section",
                "section_hi",
                "verse_number",
                "reference",
                "reference_hi",
                "devanagari",
                "transliteration",
                "word_meanings",
                "line_meaning",
                "line_meaning_hi",
                "context",
                "context_hi",
                "divergence_note",
                "divergence_note_hi",
                "divergence_verse",
                "divergence_verse_hi",
                "divergence_other_telling",
                "divergence_other_telling_hi",
                "divergence_how_differs",
                "divergence_how_differs_hi",
                "divergence_source",
                "divergence_source_hi",
                "order",
            ]
            existing_verses = {
                (v.collection_id, v.verse_id): v
                for v in VerseEntry.objects.filter(collection_id__in=list(imported_verse_ids_by_col.keys()))
            }
            to_create: list[VerseEntry] = []
            to_update: list[VerseEntry] = []
            for (col_pk, v_id), field_values in pending_verse_rows.items():
                existing = existing_verses.get((col_pk, v_id))
                if existing is None:
                    to_create.append(
                        VerseEntry(collection_id=col_pk, verse_id=v_id, **field_values)
                    )
                    continue
                changed = False
                for key, val in field_values.items():
                    if getattr(existing, key) != val:
                        setattr(existing, key, val)
                        changed = True
                if changed:
                    to_update.append(existing)

            if to_create:
                VerseEntry.objects.bulk_create(to_create, batch_size=250)
                collections_by_id = {col.pk: col for col in collections_seen.values()}
                missing_col_ids = {
                    v.collection_id for v in to_create if v.collection_id not in collections_by_id
                }
                if missing_col_ids:
                    for col in TextCollection.objects.filter(pk__in=missing_col_ids):
                        collections_by_id[col.pk] = col
                notify_new_verses_batch(to_create, collections_by_id=collections_by_id)
            if to_update:
                VerseEntry.objects.bulk_update(to_update, fields=verse_update_fields, batch_size=250)

        # Remove stale verses in imported collections that were deleted or renamed in content files
        pruned_count = 0
        for col_pk, keep_ids in imported_verse_ids_by_col.items():
            deleted_count, _ = (
                VerseEntry.objects.filter(collection_id=col_pk)
                .exclude(verse_id__in=keep_ids)
                .delete()
            )
            pruned_count += deleted_count

        pub_note = f" ({published_count} published)" if publish_traditions else ""
        prune_note = f" (pruned {pruned_count} stale verse(s))" if pruned_count else ""
        self.stdout.write(
            self.style.SUCCESS(
                f"Imported {len(sources_by_id)} source(s), {len(tradition_docs)} tradition(s){pub_note}, "
                f"{claim_count} claim(s), and {len(csv_rows) + len(yaml_verses)} text verse(s) cleanly{prune_note}."
            )
        )
