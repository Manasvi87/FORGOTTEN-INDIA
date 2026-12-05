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
        from .views import notify_story_published_to_archive

        count = 0
        for story in queryset:
            was_approved = story.status == ElderStory.ModerationStatus.APPROVED
            story.approve()
            if not was_approved:
                notify_story_published_to_archive(story)
            count += 1
        self.message_user(
            request,
            f"Approved {count} elder story submission(s).",
            level=messages.SUCCESS,
        )

    def save_model(self, request, obj, form, change) -> None:
        from apps.accounts.notifications import notify_submitter_of_story_decision
        from .views import notify_story_published_to_archive

        prior_status = None
        if change and obj.pk:
            prior_status = (
                ElderStory.objects.filter(pk=obj.pk).values_list("status", flat=True).first()
            )
        super().save_model(request, obj, form, change)
        if obj.status == ElderStory.ModerationStatus.APPROVED and prior_status != ElderStory.ModerationStatus.APPROVED:
            notify_story_published_to_archive(obj)
        elif obj.status == ElderStory.ModerationStatus.REJECTED and prior_status != ElderStory.ModerationStatus.REJECTED:
            notify_submitter_of_story_decision(obj, approved=False)

    @admin.action(description="Reject selected elder stories")
    def action_reject_stories(self, request, queryset):
        from apps.accounts.notifications import notify_submitter_of_story_decision

        count = 0
        for story in queryset:
            was_rejected = story.status == ElderStory.ModerationStatus.REJECTED
            story.reject()
            if not was_rejected:
                notify_submitter_of_story_decision(story, approved=False)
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
