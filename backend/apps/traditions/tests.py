"""Tests for custom User, publish_tradition() source gate, Admin, and seed_traditions."""

from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import CommandError, call_command
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APITestCase

from apps.traditions.audit import audit_citation
from apps.traditions.models import Claim, ClaimSource, ShlokaOfDay, Source, TextCollection, Tradition, VerseEntry
from apps.traditions.search import _postgres_fts_and_trigram_search
from apps.traditions.services import TraditionPublishError, publish_tradition

User = get_user_model()


class CustomUserTests(TestCase):
    def test_create_email_user_with_phone(self) -> None:
        user = User.objects.create_user(
            email="reader@example.com",
            password="strong-password-123",
            full_name="Manasvi Chandra",
            phone_number="+91 98765 43210",
        )
        self.assertEqual(user.email, "reader@example.com")
        self.assertEqual(user.phone_number, "+91 98765 43210")
        self.assertTrue(user.check_password("strong-password-123"))
        self.assertFalse(user.is_staff)


class PublishTraditionRuleTests(TestCase):
    def _create_tradition(self, then_citation="Asvalayana Grihya Sutra 1.4") -> Tradition:
        return Tradition.objects.create(
            slug="sample-tradition",
            title="Sample Tradition",
            sanskrit_or_local_term="Sample",
            category=Tradition.Category.DAILY_RITUAL,
            short_summary="A test tradition.",
            then_summary="Began as a documented custom.",
            then_citation=then_citation,
            now_summary="Practised today.",
        )

    def test_cannot_publish_with_zero_claims(self) -> None:
        tradition = self._create_tradition()
        with self.assertRaises(TraditionPublishError):
            publish_tradition(tradition)
        tradition.refresh_from_db()
        self.assertEqual(tradition.status, Tradition.Status.DRAFT)

    def test_cannot_publish_when_claim_has_blank_source(self) -> None:
        tradition = self._create_tradition()
        Claim.objects.create(
            tradition=tradition,
            claim_id="unsourced-claim",
            claim_text="Claim without citation.",
            evidence_level=Claim.EvidenceLevel.SUPPORTED,
            explanation="Explanation.",
            citation="",
            verification_status=Claim.VerificationStatus.VERIFIED,
        )
        with self.assertRaises(TraditionPublishError) as ctx:
            publish_tradition(tradition)
        self.assertIn("no source citation", " ".join(ctx.exception.messages))
        tradition.refresh_from_db()
        self.assertEqual(tradition.status, Tradition.Status.DRAFT)

    def test_cannot_publish_when_claim_has_vague_source_or_draft_status(self) -> None:
        tradition = self._create_tradition()
        Claim.objects.create(
            tradition=tradition,
            claim_id="vague-claim",
            claim_text="Claim backed only by vague studies.",
            evidence_level=Claim.EvidenceLevel.UNCERTAIN,
            explanation="Needs exact study.",
            citation="Public microbiology studies",
            verification_status=Claim.VerificationStatus.DRAFT,
        )
        with self.assertRaises(TraditionPublishError):
            publish_tradition(tradition)
        tradition.refresh_from_db()
        self.assertEqual(tradition.status, Tradition.Status.DRAFT)

    def test_cannot_publish_when_then_citation_is_missing(self) -> None:
        tradition = self._create_tradition(then_citation="")
        Claim.objects.create(
            tradition=tradition,
            claim_id="good-claim",
            claim_text="Backed by Upanishad.",
            evidence_level=Claim.EvidenceLevel.SUPPORTED,
            explanation="Verified.",
            citation="Brihadaranyaka Upanishad 1.3.28",
            verification_status=Claim.VerificationStatus.VERIFIED,
        )
        with self.assertRaises(TraditionPublishError):
            publish_tradition(tradition)

    def test_publishes_successfully_when_all_claims_have_verified_real_sources(self) -> None:
        tradition = self._create_tradition()
        Claim.objects.create(
            tradition=tradition,
            claim_id="verified-claim-1",
            claim_text="Rooted in Upanishadic prayer.",
            evidence_level=Claim.EvidenceLevel.SUPPORTED,
            explanation="Verified citation.",
            citation="Brihadaranyaka Upanishad 1.3.28",
            verification_status=Claim.VerificationStatus.VERIFIED,
        )
        Claim.objects.create(
            tradition=tradition,
            claim_id="verified-claim-2",
            claim_text="Also documented in Dharmaśāstra.",
            evidence_level=Claim.EvidenceLevel.SUPPORTED,
            explanation="Verified scholar monograph.",
            citation="P.V. Kane, History of Dharmaśāstra Vol. II",
            verification_status=Claim.VerificationStatus.VERIFIED,
        )

        published = publish_tradition(tradition)
        self.assertEqual(published.status, Tradition.Status.PUBLISHED)
        self.assertIsNotNone(published.published_at)


class CitationAuditAndSeedTests(TestCase):
    def test_audit_citation_distinguishes_real_vs_vague_sources(self) -> None:
        self.assertTrue(audit_citation("Rigveda 3.62.10").is_real_source)
        self.assertTrue(audit_citation("P.V. Kane, History of Dharmaśāstra Vol. II").is_real_source)
        self.assertFalse(audit_citation("Public microbiology studies").is_real_source)
        self.assertFalse(audit_citation("WhatsApp viral post").is_real_source)
        self.assertFalse(audit_citation("").is_real_source)

    def test_seed_traditions_imports_six_traditions_and_demotes_vague_claims_to_draft(self) -> None:
        out = StringIO()
        call_command(
            "seed_traditions",
            frontend_dir=str(settings.FRONTEND_DIR),
            stdout=out,
        )

        self.assertEqual(Tradition.objects.count(), 6)
        self.assertEqual(Claim.objects.count(), 18)

        verified_claims = Claim.objects.filter(verification_status=Claim.VerificationStatus.VERIFIED)
        draft_claims = Claim.objects.filter(verification_status=Claim.VerificationStatus.DRAFT)
        self.assertGreater(verified_claims.count(), 0)
        self.assertGreater(draft_claims.count(), 0)

        # Because starter traditions contain generic placeholder citations (e.g. 'studies'/'archives'),
        # none should slip into `published` prematurely.
        self.assertEqual(
            Tradition.objects.filter(status=Tradition.Status.PUBLISHED).count(),
            0,
        )


class PhaseDReadOnlyAPITests(APITestCase):
    def setUp(self) -> None:
        out = StringIO()
        call_command("seed_traditions", frontend_dir=str(settings.FRONTEND_DIR), stdout=out)
        call_command("seed_archive", frontend_dir=str(settings.FRONTEND_DIR), stdout=out)

        # Verify & publish one starter tradition so `/api/traditions/` serves a real published item
        lamp = Tradition.objects.get(slug="lighting-a-lamp")
        lamp.claims.filter(claim_id="lamp-soot-ghee").update(
            citation="Indoor Biomass Particulate Study, Journal of Environmental Science 2019",
            verification_status=Claim.VerificationStatus.VERIFIED,
        )
        lamp.claims.filter(claim_id="lamp-oxygen-myth").update(
            citation="Standard Combustion Stoichiometry (OpenStax Chemistry 2020, Sec. 4.1)",
            verification_status=Claim.VerificationStatus.VERIFIED,
        )
        publish_tradition(lamp)

    def test_traditions_api_serves_published_only_and_matches_ts_shape(self) -> None:
        resp = self.client.get("/api/traditions/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 1)

        entry = resp.data["results"][0]
        self.assertEqual(entry["id"], "lighting-a-lamp")
        self.assertEqual(entry["category"], "Daily Ritual")
        self.assertIn("then", entry)
        self.assertIn("now", entry)
        self.assertIn("mythCheck", entry)
        self.assertIn("livingStory", entry)
        self.assertEqual(len(entry["claims"]), 3)
        self.assertIn("citation", entry["claims"][0])

        # Hindi localization query parameter works cleanly
        hi_resp = self.client.get("/api/traditions/lighting-a-lamp/?lang=hi")
        self.assertEqual(hi_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(hi_resp.data["title"], "पूजा से पहले दीप जलाना")

        # Draft traditions remain hidden from public detail endpoint
        draft_resp = self.client.get("/api/traditions/touching-elders-feet/")
        self.assertEqual(draft_resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_texts_and_shlokas_endpoints_match_ts_shapes(self) -> None:
        texts_resp = self.client.get("/api/texts/")
        self.assertEqual(texts_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(texts_resp.data["count"], 8)
        self.assertEqual(texts_resp.data["results"][0]["id"], "bhagavad-gita")
        self.assertGreaterEqual(len(texts_resp.data["results"][0]["verses"]), 2)
        bg_v1 = texts_resp.data["results"][0]["verses"][0]
        bg_v2 = texts_resp.data["results"][0]["verses"][1]
        self.assertEqual(bg_v1.get("verseNumber"), "2.47")
        self.assertIsNotNone(bg_v1.get("divergence"))
        # Verse without a divergence source omits `divergence`
        self.assertNotIn("divergence", bg_v2)

        texts_hi = self.client.get("/api/texts/valmiki-ramayana/?lang=hi")
        self.assertEqual(texts_hi.status_code, status.HTTP_200_OK)
        self.assertEqual(texts_hi.data["verses"][0]["section"], "बालकांड")
        self.assertEqual(texts_hi.data["verses"][0]["verseNumber"], "1.1")
        self.assertEqual(texts_hi.data["verses"][0]["reference"], "वाल्मीकि रामायण, बालकांड 1.1")
        self.assertEqual(texts_hi.data["verses"][0]["wordMeanings"][0]["word"], "तपः")
        self.assertEqual(texts_hi.data["verses"][0]["wordMeanings"][0]["meaning"], "तपस्या / साधना")
        vr_div = texts_hi.data["verses"][0].get("divergence")
        self.assertIsNotNone(vr_div)
        self.assertIn("तुलसीदास", vr_div["otherTelling"])

        shloka_daily = self.client.get("/api/shlokas/daily/?lang=hi")
        self.assertEqual(shloka_daily.status_code, status.HTTP_200_OK)
        self.assertEqual(shloka_daily.data["id"], "satyameva-jayate")
        self.assertEqual(shloka_daily.data["dateLabel"], "आज का श्लोक")

        shloka_list = self.client.get("/api/shlokas/")
        self.assertEqual(shloka_list.status_code, status.HTTP_200_OK)
        self.assertEqual(shloka_list.data["count"], 3)

    def test_search_across_english_hindi_and_postgres_fts_builder(self) -> None:
        # English search finds published tradition + text/verse
        res_lamp = self.client.get("/api/search/?q=lamp")
        self.assertEqual(res_lamp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_lamp.data["traditions"]), 1)
        self.assertEqual(res_lamp.data["traditions"][0]["id"], "lighting-a-lamp")

        # Hindi Devanagari search matches seeded tradition & shloka without Hindi FTS stemmer
        res_hi = self.client.get("/api/search/?q=सत्य&lang=hi")
        self.assertEqual(res_hi.status_code, status.HTTP_200_OK)
        self.assertEqual(res_hi.data["shlokas"][0]["id"], "satyameva-jayate")

        # Draft traditions do not leak into search results
        res_draft = self.client.get("/api/search/?q=elders")
        self.assertEqual(res_draft.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_draft.data["traditions"]), 0)

        # Verify the Postgres FTS + pg_trgm expression builder compiles valid SearchVector/TrigramSimilarity SQL
        with patch("apps.traditions.search.connection") as mock_conn:
            mock_conn.vendor = "postgresql"
            qs = _postgres_fts_and_trigram_search(
                ShlokaOfDay.objects.all(),
                "satyam",
                ("source", "sanskrit_line"),
                ("source", "sanskrit_line"),
            )
            sql = str(qs.query)
            self.assertIn("to_tsvector", sql.lower())
            self.assertIn("similarity", sql.lower())


class ContentYAMLImportTests(TestCase):
    def test_import_content_validates_and_imports_yaml_and_csv(self) -> None:
        out = StringIO()
        call_command("import_content", str(settings.PROJECT_ROOT / "content"), "--check", stdout=out)
        self.assertEqual(Tradition.objects.count(), 0)

        call_command("import_content", str(settings.PROJECT_ROOT / "content"), stdout=out)
        self.assertGreaterEqual(Source.objects.count(), 6)
        self.assertEqual(Tradition.objects.filter(slug="lighting-a-lamp").count(), 1)
        tradition = Tradition.objects.get(slug="lighting-a-lamp")
        self.assertEqual(tradition.status, Tradition.Status.DRAFT)
        self.assertGreater(ClaimSource.objects.filter(claim__tradition=tradition).count(), 0)
        self.assertEqual(TextCollection.objects.filter(slug="bhagavad-gita").count(), 1)
        ramayana_verse = VerseEntry.objects.get(verse_id="vr-1-1-1")
        self.assertEqual(ramayana_verse.collection.slug, "valmiki-ramayana")
        self.assertEqual(ramayana_verse.verse_number, "1.1")
        self.assertEqual(len(ramayana_verse.word_meanings), 10)
        self.assertEqual(ramayana_verse.word_meanings[0]["meaning_hi"], "तपस्या / साधना")
        self.assertNotIn("__line__", ramayana_verse.word_meanings[0])

        # Re-running is idempotent and does not duplicate
        call_command("import_content", str(settings.PROJECT_ROOT / "content"), stdout=out)
        self.assertEqual(Tradition.objects.filter(slug="lighting-a-lamp").count(), 1)

    def test_import_content_emits_grouped_notifications_for_new_verses(self) -> None:
        from apps.accounts.models import User, UserNotification

        active_user = User.objects.create_user(
            full_name="Active Reader",
            email="reader@example.com",
            password="Password123!",
        )
        TextCollection.objects.create(
            slug="test-gita",
            name="Bhagavad Gita",
            name_hi="भगवद्गीता",
            era_note="Mahabharata",
            description="Test scripture",
        )
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "sources.yaml").write_text(
                "sources:\n  - id: src-1\n    title: Valid Source\n    licence: Public Domain\n",
                encoding="utf-8",
            )
            texts_dir = root / "texts"
            texts_dir.mkdir()
            sample_yaml = texts_dir / "sample.yaml"
            sample_yaml.write_text(
                "\n".join(
                    [
                        "collection_slug: test-gita",
                        "verses:",
                        "  - verse_id: tg-1-1",
                        "    reference: Bhagavad Gita 1.1",
                        "    reference_hi: भगवद्गीता 1.1",
                        "    devanagari: धर्मक्षेत्रे कुरुक्षेत्रे",
                        "    transliteration: dharmakshetre kurukshetre",
                        "    line_meaning_en: On the field of dharma.",
                        "    context_en: Opening line.",
                        "  - verse_id: tg-1-2",
                        "    reference: Bhagavad Gita 1.2",
                        "    reference_hi: भगवद्गीता 1.2",
                        "    devanagari: दृष्ट्वा तु पाण्डवानीकम्",
                        "    transliteration: drishtva tu pandavanikam",
                        "    line_meaning_en: Seeing the Pandava army.",
                        "    context_en: Second line.",
                    ]
                ),
                encoding="utf-8",
            )

            out = StringIO()
            call_command("import_content", str(root), stdout=out)

            notifs = UserNotification.objects.filter(
                user=active_user, category=UserNotification.Category.TEXT
            )
            self.assertEqual(notifs.count(), 1)
            notif = notifs.first()
            assert notif is not None
            self.assertEqual(notif.title, "2 New Verses in Bhagavad Gita")
            self.assertIn("Bhagavad Gita 1.1 to Bhagavad Gita 1.2", notif.message)
            self.assertEqual(notif.target_page, "texts")

            # Re-running without changes does not emit duplicate notifications
            call_command("import_content", str(root), stdout=out)
            self.assertEqual(notifs.count(), 1)

            # Adding 1 more verse emits a single-verse notification
            sample_yaml.write_text(
                sample_yaml.read_text(encoding="utf-8")
                + "\n"
                + "\n".join(
                    [
                        "  - verse_id: tg-1-3",
                        "    reference: Bhagavad Gita 1.3",
                        "    reference_hi: भगवद्गीता 1.3",
                        "    devanagari: पश्यैतां पाण्डुपुत्राणाम्",
                        "    transliteration: pasyaitam panduputranam",
                        "    line_meaning_en: Behold this mighty army.",
                        "    context_en: Third line.",
                    ]
                ),
                encoding="utf-8",
            )
            call_command("import_content", str(root), stdout=out)
            self.assertEqual(notifs.count(), 2)
            latest = notifs.order_by("-id").first()
            assert latest is not None
            self.assertEqual(latest.title, "New Verse in Bhagavad Gita")
            self.assertIn("Bhagavad Gita 1.3", latest.message)

    def test_import_content_rejects_missing_source_id_with_file_and_line(self) -> None:
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "sources.yaml").write_text(
                "sources:\n  - id: src-1\n    title: Valid\n    licence: Public Domain\n",
                encoding="utf-8",
            )
            (root / "traditions").mkdir()
            bad_yaml = root / "traditions" / "sample.yaml"
            bad_yaml.write_text(
                "\n".join(
                    [
                        "slug: sample-item",
                        "title_en: Sample",
                        "category: daily-ritual",
                        "short_summary_en: Summary",
                        "then:",
                        "  summary_en: Then summary",
                        "  sources:",
                        "    - id: src-1",
                        "      locator: '1.1'",
                        "now:",
                        "  summary_en: Now summary",
                        "claims:",
                        "  - id: claim-1",
                        "    evidence: supported",
                        "    claim_en: A claim",
                        "    explanation_en: Because",
                        "    sources:",
                        "      - id: src-missing",
                        "        locator: '2.2'",
                    ]
                ),
                encoding="utf-8",
            )

            err_buf = StringIO()
            with self.assertRaises(CommandError):
                call_command("import_content", str(root), stderr=err_buf)

            err_text = err_buf.getvalue()
            self.assertIn("sample.yaml:18:", err_text)
            self.assertIn("src-missing", err_text)
            self.assertEqual(Tradition.objects.count(), 0)


class TextsAudioViewTests(APITestCase):
    def test_audio_endpoint_caches_and_selects_expected_voices(self) -> None:
        with TemporaryDirectory() as tmp:
            cache_dir = Path(tmp)
            with (
                patch("apps.traditions.tts.get_tts_cache_dir", return_value=cache_dir),
                patch(
                    "apps.traditions.tts.synthesize_tts_mp3",
                    return_value=b"ID3-mock-mp3-bytes",
                ) as mock_synth,
            ):
                resp_meaning = self.client.get(
                    "/api/texts/audio/",
                    {"kind": "meaning", "lang": "en", "text": "penance / austerity"},
                )
                self.assertEqual(resp_meaning.status_code, status.HTTP_200_OK)
                self.assertEqual(resp_meaning["Content-Type"], "audio/mpeg")
                self.assertEqual(resp_meaning["X-TTS-Voice"], "en-IN-NeerjaNeural")
                self.assertIn("max-age=31536000", resp_meaning["Cache-Control"])
                mock_synth.assert_called_once_with(
                    "penance, austerity", "en-IN-NeerjaNeural", "-3%"
                )

                # Repeat request hits temp disk cache without calling edge-tts again.
                resp_cached = self.client.get(
                    "/api/texts/audio/",
                    {"kind": "meaning", "lang": "en", "text": "penance / austerity"},
                )
                self.assertEqual(resp_cached.status_code, status.HTTP_200_OK)
                self.assertEqual(resp_cached.content, b"ID3-mock-mp3-bytes")
                self.assertEqual(mock_synth.call_count, 1)

                # Sanskrit word falls back cleanly to Hindi neural voice when not yet in storage.
                with patch(
                    "apps.traditions.tts.fetch_public_storage_object",
                    return_value=None,
                ):
                    resp_word = self.client.get(
                        "/api/texts/audio/",
                        {"kind": "word", "lang": "en", "text": "तपः॥"},
                    )
                    self.assertEqual(resp_word.status_code, status.HTTP_200_OK)
                    self.assertEqual(resp_word["X-TTS-Voice"], "hi-IN-MadhurNeural")
                    mock_synth.assert_called_with("तपः", "hi-IN-MadhurNeural", "-6%")

                # Uploaded Vagdhenu word clip takes precedence over edge-tts.
                with patch(
                    "apps.traditions.tts.fetch_public_storage_object",
                    side_effect=[b"ID3-vagdhenu-word"],
                ) as mock_word_fetch:
                    resp_vagdhenu_word = self.client.get(
                        "/api/texts/audio/",
                        {"kind": "word", "lang": "en", "text": "वाग्विदाम्"},
                    )
                    self.assertEqual(resp_vagdhenu_word.status_code, status.HTTP_200_OK)
                    self.assertEqual(resp_vagdhenu_word["X-TTS-Voice"], "vagdhenu")
                    self.assertEqual(resp_vagdhenu_word.content, b"ID3-vagdhenu-word")
                    self.assertIn("/words/", mock_word_fetch.call_args.args[0])

    def test_line_audio_resolves_verse_from_database_and_validates_inputs(self) -> None:
        collection = TextCollection.objects.create(
            slug="gita-test",
            name="Bhagavad Gita",
            era_note="Epics",
            description="Test collection",
        )
        VerseEntry.objects.create(
            collection=collection,
            verse_id="bg-2-47-test",
            reference="Bhagavad Gita 2.47",
            devanagari="कर्मण्येवाधिकारस्ते",
            transliteration="karmaṇy evādhikāras te",
            line_meaning="Your right is to action alone.",
            line_meaning_hi="कर्म करने में ही तुम्हारा अधिकार है।",
            context="Context",
        )
        with TemporaryDirectory() as tmp:
            with (
                patch("apps.traditions.tts.get_tts_cache_dir", return_value=Path(tmp)),
                patch(
                    "apps.traditions.tts.synthesize_tts_mp3",
                    return_value=b"ID3-hi-line",
                ) as mock_synth,
            ):
                resp_line = self.client.get(
                    "/api/texts/audio/",
                    {"kind": "line", "lang": "hi", "verse_id": "bg-2-47-test"},
                )
                self.assertEqual(resp_line.status_code, status.HTTP_200_OK)
                self.assertEqual(resp_line["X-TTS-Voice"], "hi-IN-SwaraNeural")
                mock_synth.assert_called_once_with(
                    "कर्म करने में ही तुम्हारा अधिकार है।", "hi-IN-SwaraNeural", "-4%"
                )

                bad_kind = self.client.get("/api/texts/audio/", {"kind": "other", "text": "abc"})
                self.assertEqual(bad_kind.status_code, status.HTTP_400_BAD_REQUEST)

                empty_text = self.client.get("/api/texts/audio/", {"kind": "word", "text": "   "})
                self.assertEqual(empty_text.status_code, status.HTTP_400_BAD_REQUEST)

    def test_shloka_audio_fetches_from_storage_caches_and_returns_404_when_missing(self) -> None:
        collection = TextCollection.objects.create(
            slug="ramayana-test",
            name="Valmiki Ramayana",
            era_note="Epics",
            description="Test collection",
        )
        VerseEntry.objects.create(
            collection=collection,
            verse_id="vr-1-1-1-test",
            reference="Valmiki Ramayana 1.1",
            devanagari="तपःस्वाध्यायनिरतं तपस्वी वाग्विदां वरम् । नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुंगवम् ॥",
            transliteration="tapaḥsvādhyāyanirataṁ...",
            line_meaning="Valmiki asked Narada...",
            context="Context",
        )
        with TemporaryDirectory() as tmp:
            with (
                patch("apps.traditions.tts.get_tts_cache_dir", return_value=Path(tmp)),
                patch(
                    "apps.traditions.tts.fetch_public_storage_object",
                    side_effect=[b"ID3-vagdhenu-mp3"],
                ) as mock_fetch,
            ):
                resp_hit = self.client.get(
                    "/api/texts/audio/",
                    {"kind": "shloka", "verse_id": "vr-1-1-1-test"},
                )
                self.assertEqual(resp_hit.status_code, status.HTTP_200_OK)
                self.assertEqual(resp_hit["Content-Type"], "audio/mpeg")
                self.assertEqual(resp_hit["X-TTS-Voice"], "vagdhenu")
                self.assertEqual(resp_hit.content, b"ID3-vagdhenu-mp3")
                self.assertIn("79b1b5651b0b.mp3", mock_fetch.call_args.args[0])

                # Repeat request reads from local temp disk cache without re-fetching storage.
                resp_cached = self.client.get(
                    "/api/texts/audio/",
                    {"kind": "shloka", "verse_id": "vr-1-1-1-test"},
                )
                self.assertEqual(resp_cached.status_code, status.HTTP_200_OK)
                self.assertEqual(mock_fetch.call_count, 1)

            with (
                patch("apps.traditions.tts.get_tts_cache_dir", return_value=Path(tmp)),
                patch("apps.traditions.tts.fetch_public_storage_object", return_value=None),
            ):
                resp_miss = self.client.get(
                    "/api/texts/audio/",
                    {"kind": "shloka", "text": "धर्मक्षेत्रे कुरुक्षेत्रे"},
                )
                self.assertEqual(resp_miss.status_code, status.HTTP_404_NOT_FOUND)


class GuideEndpointTests(APITestCase):
    def test_guide_ask_uses_groq_rag_and_falls_back_to_archive(self) -> None:
        from apps.traditions.models import DidYouKnowFact, KnowledgeChunk, RegionalTradition

        tradition = Tradition.objects.create(
            slug="diya-lighting",
            title="Lighting a Lamp",
            sanskrit_or_local_term="Deepa Prajwalana",
            category=Tradition.Category.DAILY_RITUAL,
            short_summary="Oil or ghee lamps mark the shift into focused prayer.",
            then_summary="Historically lit before dusk in household shrines.",
            now_summary="Lit at home altars and school openings.",
            status=Tradition.Status.PUBLISHED,
        )
        Claim.objects.create(
            tradition=tradition,
            claim_id="diya-1",
            claim_text="Agni serves as a traditional witness for domestic rituals.",
            evidence_level=Claim.EvidenceLevel.SUPPORTED,
            explanation="Vedic and Grhya sources open rites with sacred fire.",
            citation="Ashvalayana Grhyasutra 1.9",
            verification_status=Claim.VerificationStatus.VERIFIED,
        )
        RegionalTradition.objects.create(
            slug="rituals-kerala",
            domain=RegionalTradition.Domain.RITUALS,
            region="Kerala",
            title="Rituals of Kerala",
            overview="Kerala's ritual heritage includes nilavilakku lamps, sarpakkavu groves, and Onam.",
            sections=[{"heading": "Household Rituals", "body": "Onam and Vishu anchor seasonal rites."}],
        )
        DidYouKnowFact.objects.create(
            slug="dyk-mundaka-test",
            title="National Motto",
            category="Texts & Ideas",
            region="Pan-Indian",
            fact="Satyameva Jayate originates from Mundaka Upanishad 3.1.6.",
            detail="Adopted beneath the Ashoka Lion Capital.",
            source_label="Mundaka Upanishad 3.1.6",
        )
        KnowledgeChunk.objects.create(
            slug="chunk-kerala-onam",
            scope=KnowledgeChunk.Scope.TRADITIONS,
            domain="rituals",
            region="Kerala",
            title="Rituals of Kerala",
            section_heading="Seasonal Rituals",
            source_label="Rituals of Kerala",
            content="Onam is Kerala's harvest festival celebrated with Pookkalam and Sadya.",
        )

        # Successful Groq RAG flow
        with self.settings(GROQ_API_KEY="gsk_test_dummy", GEMINI_API_KEY="", OPENROUTER_API_KEY=""):
            with patch(
                "apps.traditions.guide._call_groq_chat",
                return_value={
                    "question": "What is Kerala's famous festival?",
                    "answer": "Onam is Kerala's signature harvest festival featuring Pookkalam and Sadya.",
                    "mode": "groq",
                    "intent": "tradition_question",
                    "confidence": 0.92,
                    "sources": ["Rituals of Kerala"],
                    "tradition": "",
                    "today": "",
                    "claims": [],
                },
            ) as mock_groq:
                resp = self.client.post(
                    "/api/guide/ask/",
                    {"question": "What is Kerala's famous festival?", "lang": "en"},
                    format="json",
                )
                self.assertEqual(resp.status_code, status.HTTP_200_OK)
                self.assertEqual(resp.data["mode"], "groq")
                self.assertEqual(resp.data["intent"], "tradition_question")
                mock_groq.assert_called_once()
                self.assertTrue(len(mock_groq.call_args.kwargs["chunks"]) >= 1)

        # Automatic fallback to Gemini when Groq is absent/fails, then to live DB archive
        with self.settings(GROQ_API_KEY="", GEMINI_API_KEY="AIza_test_dummy", OPENROUTER_API_KEY=""):
            with patch(
                "apps.traditions.guide._call_gemini_chat",
                return_value={
                    "question": "What is Kerala's famous festival?",
                    "answer": "Onam is Kerala's harvest festival celebrated with Pookkalam and Sadya.",
                    "mode": "gemini",
                    "intent": "tradition_question",
                    "confidence": 0.92,
                    "sources": ["Rituals of Kerala"],
                    "tradition": "",
                    "today": "",
                    "claims": [],
                },
            ) as mock_gemini:
                gem_resp = self.client.post(
                    "/api/guide/ask/",
                    {"question": "What is Kerala's famous festival?", "lang": "en"},
                    format="json",
                )
                self.assertEqual(gem_resp.status_code, status.HTTP_200_OK)
                self.assertEqual(gem_resp.data["mode"], "gemini")
                mock_gemini.assert_called_once()

        with self.settings(GROQ_API_KEY="gsk_test_dummy", GEMINI_API_KEY="", OPENROUTER_API_KEY=""):
            with patch("apps.traditions.guide._call_groq_chat", side_effect=TimeoutError("timed out")):
                fallback = self.client.post(
                    "/api/guide/ask/",
                    {"question": "Lighting a Lamp", "lang": "en"},
                    format="json",
                )
                self.assertEqual(fallback.status_code, status.HTTP_200_OK)
                self.assertEqual(fallback.data["mode"], "archive_fallback")
                self.assertIn("Lighting a Lamp", fallback.data["sources"])
                self.assertEqual(len(fallback.data["claims"]), 1)

        # Regional traditions and Did You Know endpoints serve DB records cleanly
        reg_resp = self.client.get("/api/regional-traditions/", {"domain": "rituals", "region": "Kerala"})
        self.assertEqual(reg_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(reg_resp.data["count"], 1)
        self.assertEqual(reg_resp.data["results"][0]["region"], "Kerala")

        dyk_resp = self.client.get("/api/did-you-know/")
        self.assertEqual(dyk_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(dyk_resp.data["count"], 1)
        self.assertEqual(dyk_resp.data["results"][0]["id"], "dyk-mundaka-test")

        # Global search covers RegionalTradition and DidYouKnowFact too
        search_resp = self.client.get("/api/search/", {"q": "Kerala"})
        self.assertEqual(search_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(search_resp.data["regionalTraditions"]), 1)
