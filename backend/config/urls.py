"""Root URL configuration for Forgotten India."""

from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path

admin.site.site_header = "Forgotten India — Editorial Archive"
admin.site.site_title = "Forgotten India Admin"
admin.site.index_title = "Sources, Traditions & Verification"


def health_check(_request):
    """Lightweight liveness endpoint for load balancers and Render/Railway probes."""
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("api/health/", health_check, name="api-health"),
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/", include("apps.traditions.urls")),
    path("api/", include("apps.community.urls")),
]
