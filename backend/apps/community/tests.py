"""Tests for Phase E Elder Story moderation queue and Sourced Debate Forum."""

from io import StringIO

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework import status
from rest_framework.test import APITestCase

from apps.community.models import DebateThread, ElderStory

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
