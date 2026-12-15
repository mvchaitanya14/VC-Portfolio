from django.urls import path

from . import views

urlpatterns = [
    path("portfolio", views.PortfolioView.as_view(), name="portfolio"),
    path("portfolio/<slug:section>", views.PortfolioSectionView.as_view(), name="portfolio-section"),
    path("resume", views.ResumeView.as_view(), name="resume"),
    path("contact", views.ContactView.as_view(), name="contact"),
    path("stats", views.StatsView.as_view(), name="stats"),
    path("health", views.HealthView.as_view(), name="health"),
]
