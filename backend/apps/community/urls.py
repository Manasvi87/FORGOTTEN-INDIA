"""URL routes for moderated Elder Stories and Debate Forum."""

from django.urls import path

from .views import (
    DebateCounterCreateView,
    DebateThreadListCreateView,
    DebateVoteToggleView,
    ElderStoryListCreateView,
)

urlpatterns = [
    path("stories/", ElderStoryListCreateView.as_view(), name="story-list-create"),
    path("debates/", DebateThreadListCreateView.as_view(), name="debate-list-create"),
    path("debates/<slug:slug>/counters/", DebateCounterCreateView.as_view(), name="debate-counter-create"),
    path("debates/<slug:slug>/vote/", DebateVoteToggleView.as_view(), name="debate-vote-toggle"),
]
