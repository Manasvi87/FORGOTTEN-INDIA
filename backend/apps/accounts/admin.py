from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import PasswordResetOTP, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("-date_joined",)
    list_display = ("full_name", "email", "phone_number", "is_staff", "is_active")
    search_fields = ("full_name", "email", "phone_number")
    fieldsets = (
        (None, {"fields": ("full_name", "password")}),
        ("Profile", {"fields": ("email", "phone_number")}),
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
