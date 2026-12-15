from django.conf import settings
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from portfolio.models import ContactMessage
from portfolio.ratelimit import reset_contact_limiter

VALID = {"name": "Ada", "email": "ada@example.com", "subject": "Hi", "message": "Hello there, nice portfolio!", "website": ""}


class ApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reset_contact_limiter()

    def test_serves_portfolio_with_etag_and_honours_if_none_match(self):
        first = self.client.get("/api/portfolio")
        self.assertEqual(first.status_code, 200)
        self.assertTrue(first.json()["profile"]["name"])
        self.assertIn("X-Response-Time", first)
        etag = first["ETag"]
        second = self.client.get("/api/portfolio", HTTP_IF_NONE_MATCH=etag)
        self.assertEqual(second.status_code, 304)

    def test_serves_single_sections_and_404s_unknown_ones(self):
        res = self.client.get("/api/portfolio/skills")
        self.assertEqual(res.status_code, 200)
        self.assertIsInstance(res.json()["categories"], list)
        missing = self.client.get("/api/portfolio/nope")
        self.assertEqual(missing.status_code, 404)
        self.assertEqual(missing["Content-Type"], "application/problem+json")
        self.assertEqual(missing.json()["status"], 404)

    def test_contact_validates_saves_and_ignores_honeypot(self):
        bad = self.client.post("/api/contact", {"name": "", "email": "nope", "message": "short"}, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertIn("email", bad.json()["errors"])
        self.assertIn("message", bad.json()["errors"])

        ok = self.client.post("/api/contact", VALID, format="json")
        self.assertEqual(ok.status_code, 202)
        self.assertEqual(ContactMessage.objects.count(), 1)

        bot = self.client.post("/api/contact", {**VALID, "website": "spam.example"}, format="json")
        self.assertEqual(bot.status_code, 202)
        self.assertEqual(ContactMessage.objects.count(), 1, "honeypot submissions are not stored")

    @override_settings(PORTFOLIO={**settings.PORTFOLIO, "CONTACT_BURST": 2, "CONTACT_REFILL_SECONDS": 3600})
    def test_contact_is_rate_limited_with_retry_after(self):
        reset_contact_limiter()
        for _ in range(2):
            self.assertEqual(self.client.post("/api/contact", VALID, format="json").status_code, 202)
        limited = self.client.post("/api/contact", VALID, format="json")
        self.assertEqual(limited.status_code, 429)
        self.assertIn("Retry-After", limited)
        self.assertGreater(limited.json()["retryAfterSeconds"], 0)

    def test_serves_resume_stats_and_health(self):
        resume = self.client.get("/api/resume")
        self.assertEqual(resume.status_code, 200)
        self.assertEqual(resume["Content-Type"], "application/pdf")
        stats = self.client.get("/api/stats").json()
        self.assertTrue(stats["dataVersion"])
        self.assertIn("Django", stats["runtime"])
        self.assertEqual(self.client.get("/api/health").json(), {"status": "UP"})
