from datetime import timedelta

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from rest_framework.authtoken.models import Token

from .models import EmailChangeOTP, EmailSignupOTP, PasswordResetOTP, User, UserNotification


@admin.action(description="Ban selected users permanently")
def ban_selected_users(modeladmin, request, queryset) -> None:
    targets = queryset.exclude(pk=request.user.pk)
    for user in targets:
        user.ban(reason="Banned via Django Admin.")
    Token.objects.filter(user__in=targets).delete()


@admin.action(description="Unban selected users")
def unban_selected_users(modeladmin, request, queryset) -> None:
    for user in queryset:
        user.unban()


@admin.action(description="Suspend selected users for 24 hours")
def suspend_selected_users_24h(modeladmin, request, queryset) -> None:
    targets = queryset.exclude(pk=request.user.pk)
    for user in targets:
        user.suspend(timedelta(hours=24), reason="Suspended 24 hours via Django Admin.")
    Token.objects.filter(user__in=targets).delete()


@admin.action(description="Lift suspension for selected users")
def unsuspend_selected_users(modeladmin, request, queryset) -> None:
    for user in queryset:
        user.unsuspend()


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("-date_joined",)
    list_display = (
        "full_name",
        "email",
        "is_staff",
        "is_active",
        "is_banned",
        "suspended_until",
        "forgot_password_attempts",
        "date_joined",
    )
    list_filter = ("is_banned", "is_staff", "is_active")
    search_fields = ("full_name", "email", "phone_number")
    actions = (
        ban_selected_users,
        unban_selected_users,
        suspend_selected_users_24h,
        unsuspend_selected_users,
    )
    fieldsets = (
        (None, {"fields": ("full_name", "password")}),
        ("Profile", {"fields": ("email", "phone_number")}),
        (
            "Moderation & Security",
            {
                "fields": (
                    "is_banned",
                    "ban_reason",
                    "banned_at",
                    "suspended_until",
                    "suspension_reason",
                    "forgot_password_attempts",
                    "forgot_password_window_start",
                )
            },
        ),
        (
            "Permissions",
            {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")},
        ),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("full_name", "email", "phone_number", "password1", "password2"),
            },
        ),
    )


@admin.register(PasswordResetOTP)
class PasswordResetOTPAdmin(admin.ModelAdmin):
    list_display = ("user", "channel", "destination", "attempts", "is_used", "expires_at", "created_at")
    list_filter = ("channel", "is_used")
    search_fields = ("user__email", "destination")
    readonly_fields = ("code_hash", "created_at")


@admin.register(EmailSignupOTP)
class EmailSignupOTPAdmin(admin.ModelAdmin):
    list_display = ("email", "attempts", "is_verified", "is_used", "expires_at", "created_at")
    list_filter = ("is_verified", "is_used")
    search_fields = ("email",)
    readonly_fields = ("code_hash", "created_at")


@admin.register(UserNotification)
class UserNotificationAdmin(admin.ModelAdmin):
    list_display = ("user", "category", "title", "is_read", "created_at")
    list_filter = ("category", "is_read")
    search_fields = ("user__full_name", "title", "message")
    readonly_fields = ("created_at",)


@admin.register(EmailChangeOTP)
class EmailChangeOTPAdmin(admin.ModelAdmin):
    list_display = ("user", "new_email", "attempts", "is_used", "expires_at", "created_at")
    list_filter = ("is_used",)
    search_fields = ("user__full_name", "new_email")
    readonly_fields = ("code_hash", "created_at")
