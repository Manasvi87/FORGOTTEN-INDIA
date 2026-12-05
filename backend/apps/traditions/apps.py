from django.apps import AppConfig


class TraditionsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.traditions"
    verbose_name = "Traditions & Claims"

    def ready(self) -> None:
        from . import signals  # noqa: F401
