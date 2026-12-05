from django.urls import path

from .views import (
    LoginView,
    LogoutView,
    MeView,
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
    path("otp/request/", RequestOTPView.as_view(), name="auth-otp-request"),
    path("otp/verify-reset/", VerifyOTPResetView.as_view(), name="auth-otp-verify-reset"),
]
