"""Django Admin moderation queue for Elder Stories and Debate Forum."""

from django.contrib import admin, messages

from .models import DebatePost, DebateThread, DebateVote, ElderStory


@admin.register(ElderStory)
class ElderStoryAdmin(admin.ModelAdmin):
    list_display = (
        "elder_name",
        "region",
        "tradition_slug",
        "status",
        "submitted_name",
        "created_at",
    )
    list_filter = ("status", "tradition_slug")
    search_fields = ("elder_name", "region", "quote", "submitted_name")
    readonly_fields = ("created_at", "reviewed_at")
    actions = ["action_approve_stories", "action_reject_stories"]

    @admin.action(description="Approve selected elder stories for public archive")
    def action_approve_stories(self, request, queryset):
        count = 0
        for story in queryset:
            story.approve()
            count += 1
        self.message_user(
            request,
            f"Approved {count} elder story submission(s).",
            level=messages.SUCCESS,
        )

    @admin.action(description="Reject selected elder stories")
    def action_reject_stories(self, request, queryset):
        count = 0
        for story in queryset:
            story.reject()
            count += 1
        self.message_user(
            request,
            f"Rejected {count} elder story submission(s).",
            level=messages.WARNING,
        )


class DebatePostInline(admin.StackedInline):
    model = DebatePost
    extra = 0
    fields = (
        ("role", "post_slug", "base_votes"),
        ("author_name", "author_name_hi"),
        ("body", "body_hi"),
        "citation",
    )


@admin.register(DebateThread)
class DebateThreadAdmin(admin.ModelAdmin):
    inlines = [DebatePostInline]
    list_display = ("main_heading", "slug", "is_seeded", "post_count", "created_at")
    list_filter = ("is_seeded",)
    search_fields = ("main_heading", "main_heading_hi", "slug")
    prepopulated_fields = {"slug": ("main_heading",)}

    @admin.display(description="Posts")
    def post_count(self, obj: DebateThread) -> int:
        return obj.posts.count()


@admin.register(DebateVote)
class DebateVoteAdmin(admin.ModelAdmin):
    list_display = ("thread", "post", "user", "created_at")
