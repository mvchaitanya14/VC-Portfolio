from django.apps import AppConfig


class PortfolioConfig(AppConfig):
    name = "portfolio"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self):
        # Fail fast: a portfolio.json that doesn't match the schema stops the server from starting.
        from .repository import get_repository

        get_repository()
