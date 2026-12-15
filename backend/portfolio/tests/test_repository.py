import os
import shutil
import tempfile
from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase

from portfolio.repository import PortfolioRepository, PortfolioValidationError

REAL_DATA = settings.PORTFOLIO["DATA_DIR"]


class PortfolioRepositoryTests(SimpleTestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        for name in ("portfolio.json", "portfolio.schema.json"):
            shutil.copy(REAL_DATA / name, self.dir / name)
        self.data = self.dir / "portfolio.json"

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def repo(self):
        return PortfolioRepository(self.data, self.dir / "portfolio.schema.json", reload_interval=0)

    def bump_mtime(self, seconds):
        stat = self.data.stat()
        os.utime(self.data, ns=(stat.st_atime_ns, stat.st_mtime_ns + seconds * 1_000_000_000))

    def test_the_shipped_portfolio_json_is_valid(self):
        snap = self.repo().snapshot()
        self.assertEqual(snap.revision, 1)
        self.assertEqual(len(snap.version), 16)
        self.assertTrue(snap.text("profile", "name"))
        self.assertNotIn("$schema", snap.document)

    def test_refuses_to_start_with_an_invalid_document(self):
        self.data.write_text('{"meta": {}}')
        with self.assertRaises(PortfolioValidationError):
            self.repo()

    def test_hot_reloads_valid_edits_and_keeps_last_good_version_on_invalid_ones(self):
        repo = self.repo()
        original = self.data.read_text(encoding="utf-8")

        self.data.write_text(original.replace('"headline": "', '"headline": "Edited '), encoding="utf-8")
        self.bump_mtime(10)
        snap = repo.snapshot()
        self.assertEqual(snap.revision, 2)
        self.assertTrue(snap.text("profile", "headline").startswith("Edited "))

        self.data.write_text("{ not json")
        self.bump_mtime(20)
        self.assertEqual(repo.snapshot().revision, 2)
        self.assertIsNotNone(repo.last_reload_error)
