"""URL routes for moderated Elder Stories and Debate Forum."""

from django.urls import path

from .views import (
    AdminElderStoryApproveView,
    AdminElderStoryRejectView,
    AdminElderStoryReviewListView,
    DebateCounterCreateView,
    DebateThreadListCreateView,
    DebateVoteToggleView,
    ElderStoryListCreateView,
)

urlpatterns = [
    path("stories/", ElderStoryListCreateView.as_view(), name="story-list-create"),
    path("admin/stories/", AdminElderStoryReviewListView.as_view(), name="admin-story-list"),
    path("admin/stories/<int:story_id>/approve/", AdminElderStoryApproveView.as_view(), name="admin-story-approve"),
    path("admin/stories/<int:story_id>/reject/", AdminElderStoryRejectView.as_view(), name="admin-story-reject"),
    path("debates/", DebateThreadListCreateView.as_view(), name="debate-list-create"),
    path("debates/<slug:slug>/counters/", DebateCounterCreateView.as_view(), name="debate-counter-create"),
    path("debates/<slug:slug>/vote/", DebateVoteToggleView.as_view(), name="debate-vote-toggle"),
]
