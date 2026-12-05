"""Tests for Phase E Elder Story moderation queue and Sourced Debate Forum."""

from io import StringIO

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import UserNotification
from apps.community.models import DebateThread, ElderStory
from apps.traditions.models import ShlokaOfDay, TextCollection, Tradition, VerseEntry

User = get_user_model()


class PhaseECommunityTests(APITestCase):
    def setUp(self) -> None:
        self.user = User.objects.create_user(
            full_name="Ananya Rao",
            email="ananya@example.com",
            password="StrongArchivePassword123!",
        )

    def test_elder_story_requires_login_and_stays_hidden_until_approved(self) -> None:
        # Unauthenticated POST is rejected
        unauth = self.client.post(
            "/api/stories/",
            {
                "tradition_id": "lighting-a-lamp",
                "elder_name": "Dadi Shanta",
                "region": "Varanasi, UP",
                "quote": "We always lit a ghee lamp at dusk before evening study.",
            },
            format="json",
        )
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        # Authenticated submit enters moderation queue as pending
        self.client.force_authenticate(user=self.user)
        created = self.client.post(
            "/api/stories/",
            {
                "tradition_id": "lighting-a-lamp",
                "elder_name": "Dadi Shanta",
                "region": "Varanasi, UP",
                "quote": "We always lit a ghee lamp at dusk before evening study.",
            },
            format="json",
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        self.assertEqual(created.data["story"]["status"], "pending")

        # Public GET hides pending stories
        public_before = self.client.get("/api/stories/")
        self.assertEqual(public_before.data["count"], 0)

        # Moderator approves in queue -> now public GET serves it
        story = ElderStory.objects.get()
        story.approve(notes="Verified cultural memory.")
        public_after = self.client.get("/api/stories/?tradition_id=lighting-a-lamp")
        self.assertEqual(public_after.data["count"], 1)
        self.assertEqual(public_after.data["results"][0]["elderName"], "Dadi Shanta")

    def test_seed_debates_and_create_counter_and_vote_flow(self) -> None:
        out = StringIO()
        call_command("seed_debates", frontend_dir=str(settings.FRONTEND_DIR), stdout=out)
        self.assertEqual(DebateThread.objects.count(), 2)

        # Public GET returns seeded sourced debates
        listed = self.client.get("/api/debates/?lang=hi")
        self.assertEqual(listed.status_code, status.HTTP_200_OK)
        self.assertEqual(listed.data["count"], 2)

        # Authenticated user creates a sourced debate thread
        self.client.force_authenticate(user=self.user)
        bad_citation = self.client.post(
            "/api/debates/",
            {
                "main_heading": "Should temple lamps use ghee only?",
                "body": "Traditional lamps vary by region across India.",
                "citation": "WhatsApp viral post",
            },
            format="json",
        )
        self.assertEqual(bad_citation.status_code, status.HTTP_400_BAD_REQUEST)

        created = self.client.post(
            "/api/debates/",
            {
                "main_heading": "Should temple lamps use sesame oil in coastal regions?",
                "body": "South Indian Agamas commonly prescribe sesame oil or ghee depending on availability.",
                "citation": "Kamikagama; P.V. Kane, History of Dharmaśāstra Vol. II",
            },
            format="json",
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        thread_slug = created.data["id"]
        self.assertEqual(created.data["userVote"], "critique")

        # Post a counter-POV and vote for it
        counter = self.client.post(
            f"/api/debates/{thread_slug}/counters/",
            {
                "body": "Festive offerings often prefer cow ghee as documented in Grihya Sutras.",
                "citation": "Asvalayana Grihya Sutra 1.4",
            },
            format="json",
        )
        self.assertEqual(counter.status_code, status.HTTP_201_CREATED)
        counter_id = counter.data["counters"][0]["id"]

        voted = self.client.post(
            f"/api/debates/{thread_slug}/vote/",
            {"target": counter_id},
            format="json",
        )
        self.assertEqual(voted.status_code, status.HTTP_200_OK)
        self.assertEqual(voted.data["userVote"], counter_id)
        self.assertEqual(voted.data["critique"]["votes"], 0)
        self.assertEqual(voted.data["counters"][0]["votes"], 1)

    def test_owner_story_review_queue_and_living_archive_notifications(self) -> None:
        owner = User.objects.create_superuser(
            full_name="Archive Owner",
            password="OwnerPassword123!",
        )
        fellow_reader = User.objects.create_user(
            full_name="Kabir Sen",
            email="kabir@example.com",
            password="KabirPassword123!",
        )

        # Non-admin user cannot open admin review queue
        self.client.force_authenticate(user=self.user)
        self.assertEqual(
            self.client.get("/api/admin/stories/").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Reader submits first story -> goes to review queue + owner receives review notification
        sub1 = self.client.post(
            "/api/stories/",
            {
                "tradition_id": "lighting-a-lamp",
                "elder_name": "Nana Raghu",
                "region": "Pune, Maharashtra",
                "quote": "Evening oil lamps marked stillness after dusk.",
            },
            format="json",
        )
        self.assertEqual(sub1.status_code, status.HTTP_201_CREATED)
        story1_id = sub1.data["story"]["id"]
        self.assertEqual(
            UserNotification.objects.filter(
                user=owner,
                category=UserNotification.Category.REVIEW,
            ).count(),
            1,
        )

        # Owner lists queue & approves first story -> Living Archive + notifies all account users
        self.client.force_authenticate(user=owner)
        queue = self.client.get("/api/admin/stories/?status=pending")
        self.assertEqual(queue.status_code, status.HTTP_200_OK)
        self.assertEqual(queue.data["pending_count"], 1)
        self.assertEqual(queue.data["stories"][0]["id"], story1_id)

        approved = self.client.post(
            f"/api/admin/stories/{story1_id}/approve/",
            {"notes": "Clear elder memory."},
            format="json",
        )
        self.assertEqual(approved.status_code, status.HTTP_200_OK)
        self.assertEqual(approved.data["story"]["status"], "approved")

        # Story is now live in public Living Archive
        public_list = self.client.get("/api/stories/")
        self.assertEqual(public_list.data["count"], 1)
        self.assertEqual(public_list.data["results"][0]["elderName"], "Nana Raghu")

        # Fellow reader received notification of approved Living Archive story
        self.client.force_authenticate(user=fellow_reader)
        notif_res = self.client.get("/api/auth/notifications/")
        self.assertEqual(notif_res.status_code, status.HTTP_200_OK)
        self.assertEqual(notif_res.data["unread_count"], 1)
        self.assertEqual(notif_res.data["notifications"][0]["category"], "story")

        # Second story rejected -> stays out of public Living Archive & emits no public story notice
        self.client.force_authenticate(user=self.user)
        sub2 = self.client.post(
            "/api/stories/",
            {
                "tradition_id": "all",
                "elder_name": "Test Elder",
                "region": "Delhi",
                "quote": "Off-topic test quote submitted for moderation rejection check.",
            },
            format="json",
        )
        story2_id = sub2.data["story"]["id"]

        self.client.force_authenticate(user=owner)
        rejected = self.client.post(
            f"/api/admin/stories/{story2_id}/reject/",
            {"notes": "Not relevant."},
            format="json",
        )
        self.assertEqual(rejected.status_code, status.HTTP_200_OK)
        self.assertEqual(rejected.data["story"]["status"], "rejected")
        self.assertEqual(self.client.get("/api/stories/").data["count"], 1)

        # Submitter receives personal rejection notification with reviewer reason; others do not
        self.client.force_authenticate(user=self.user)
        submitter_notifs = self.client.get("/api/auth/notifications/").data["notifications"]
        rejection_notif = next(
            (n for n in submitter_notifs if "Story not published" in n["title"]), None
        )
        self.assertIsNotNone(rejection_notif)
        self.assertIn("Not relevant.", rejection_notif["message"])

        self.client.force_authenticate(user=fellow_reader)
        fellow_notifs = self.client.get("/api/auth/notifications/").data["notifications"]
        self.assertFalse(any("Story not published" in n["title"] for n in fellow_notifs))

    def test_new_content_notifies_registered_users_and_mark_read(self) -> None:
        banned_user = User.objects.create_user(
            full_name="Banned Account",
            email="banned@example.com",
            password="Password123!",
        )
        banned_user.ban(reason="Rule violation")

        # Initial seed commands must not emit notifications
        call_command("seed_debates", frontend_dir=str(settings.FRONTEND_DIR), stdout=StringIO())
        self.assertEqual(UserNotification.objects.filter(user=self.user).count(), 0)

        # Publishing a Tradition notifies active user, skips banned user
        Tradition.objects.create(
            slug="tulsi-courtyard",
            title="Tulsi Courtyard",
            sanskrit_or_local_term="Tulsi Vrindavan",
            category=Tradition.Category.DAILY_RITUAL,
            short_summary="Tending basil in household courtyards.",
            then_summary="Documented in household treatises.",
            now_summary="Practised across Indian homes.",
            status=Tradition.Status.PUBLISHED,
        )
        self.assertTrue(
            UserNotification.objects.filter(
                user=self.user, category=UserNotification.Category.TRADITION
            ).exists()
        )
        self.assertFalse(UserNotification.objects.filter(user=banned_user).exists())

        # Adding a new VerseEntry & ShlokaOfDay triggers text and shloka notifications
        col = TextCollection.objects.create(
            slug="rigveda",
            name="Rigveda",
            era_note="Vedic",
            description="Hymns",
        )
        VerseEntry.objects.create(
            collection=col,
            verse_id="rv-1-1",
            reference="Rigveda 1.1.1",
            devanagari="अग्निमीळे पुरोहितं",
            transliteration="agnim īḷe purohitaṁ",
            line_meaning="I praise Agni.",
            context="Opening verse.",
        )
        ShlokaOfDay.objects.create(
            slug="shloka-test",
            date_label="Today",
            did_you_know="Featured verse.",
            devanagari_line="ॐ शांति",
            sanskrit_line="om shanti",
            meaning="Peace.",
            context="Vedic chant.",
            source="Rigveda",
        )

        self.client.force_authenticate(user=self.user)
        notif_res = self.client.get("/api/auth/notifications/")
        self.assertEqual(notif_res.status_code, status.HTTP_200_OK)
        self.assertEqual(notif_res.data["unread_count"], 3)

        first_id = notif_res.data["notifications"][0]["id"]
        mark_one = self.client.post(
            "/api/auth/notifications/mark-read/",
            {"notification_id": first_id},
            format="json",
        )
        self.assertEqual(mark_one.status_code, status.HTTP_200_OK)
        self.assertEqual(mark_one.data["unread_count"], 2)

        mark_all = self.client.post("/api/auth/notifications/mark-read/", {}, format="json")
        self.assertEqual(mark_all.status_code, status.HTTP_200_OK)
        self.assertEqual(mark_all.data["unread_count"], 0)
