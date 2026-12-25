"""URL routes for Phase D read-only archive endpoints."""

from django.urls import path

from .views import (
    ArchiveSearchView,
    DailyShlokaView,
    DidYouKnowListView,
    GuideAskView,
    GuideRegisterView,
    RegionalTraditionListView,
    ShlokaListView,
    TextCollectionDetailView,
    TextCollectionListView,
    TextsAudioView,
    TraditionDetailView,
    TraditionListView,
)

urlpatterns = [
    path("traditions/", TraditionListView.as_view(), name="tradition-list"),
    path("traditions/<slug:slug>/", TraditionDetailView.as_view(), name="tradition-detail"),
    path("regional-traditions/", RegionalTraditionListView.as_view(), name="regional-tradition-list"),
    path("did-you-know/", DidYouKnowListView.as_view(), name="did-you-know-list"),
    path("texts/", TextCollectionListView.as_view(), name="text-list"),
    path("texts/audio/", TextsAudioView.as_view(), name="text-audio"),
    path("texts/<slug:slug>/", TextCollectionDetailView.as_view(), name="text-detail"),
    path("shlokas/", ShlokaListView.as_view(), name="shloka-list"),
    path("shlokas/daily/", DailyShlokaView.as_view(), name="shloka-daily"),
    path("search/", ArchiveSearchView.as_view(), name="archive-search"),
    path("guide/ask/", GuideAskView.as_view(), name="guide-ask"),
    path("guide/register/", GuideRegisterView.as_view(), name="guide-register"),
]
