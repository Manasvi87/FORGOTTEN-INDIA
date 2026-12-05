from django.urls import path

from .views import (
    AdminUserBanView,
    AdminUsersListView,
    AdminUserSuspendView,
    AdminUserUnbanView,
    AdminUserUnsuspendView,
    DeleteAccountView,
    LoginView,
    LogoutView,
    MeView,
    NotificationListView,
    NotificationMarkReadView,
    RegisterView,
    RequestOTPView,
    RequestSignupOTPView,
    VerifyOTPResetView,
    VerifySignupOTPView,
)

urlpatterns = [
    path("signup/otp/request/", RequestSignupOTPView.as_view(), name="auth-signup-otp-request"),
    path("signup/otp/verify/", VerifySignupOTPView.as_view(), name="auth-signup-otp-verify"),
    path("register/", RegisterView.as_view(), name="auth-register"),
    path("login/", LoginView.as_view(), name="auth-login"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("me/", MeView.as_view(), name="auth-me"),
    path("me/delete/", DeleteAccountView.as_view(), name="auth-me-delete"),
    path("otp/request/", RequestOTPView.as_view(), name="auth-otp-request"),
    path("otp/verify-reset/", VerifyOTPResetView.as_view(), name="auth-otp-verify-reset"),
    path("admin/users/", AdminUsersListView.as_view(), name="auth-admin-users"),
    path("admin/users/<int:user_id>/ban/", AdminUserBanView.as_view(), name="auth-admin-user-ban"),
    path("admin/users/<int:user_id>/unban/", AdminUserUnbanView.as_view(), name="auth-admin-user-unban"),
    path("admin/users/<int:user_id>/suspend/", AdminUserSuspendView.as_view(), name="auth-admin-user-suspend"),
    path("admin/users/<int:user_id>/unsuspend/", AdminUserUnsuspendView.as_view(), name="auth-admin-user-unsuspend"),
    path("notifications/", NotificationListView.as_view(), name="auth-notifications"),
    path("notifications/mark-read/", NotificationMarkReadView.as_view(), name="auth-notifications-mark-read"),
]
