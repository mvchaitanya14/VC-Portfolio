"""
Owns the portfolio document.

- Loads and schema-validates portfolio.json at startup (fail fast).
- Hot reload: on access, at most every RELOAD_INTERVAL seconds, checks the file's mtime and
  swaps in a new snapshot if it changed, so editing the JSON updates the live site without
  a restart. Polling on access (instead of a file watcher thread) works everywhere,
  including Docker bind mounts and multi-worker gunicorn.
- Fail-safe: an invalid edit is logged and ignored; the last good snapshot keeps serving.
"""
from __future__ import annotations

import hashlib
import json
import logging
import threading
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from django.conf import settings
from jsonschema import Draft7Validator, FormatChecker

log = logging.getLogger(__name__)


class PortfolioValidationError(Exception):
    def __init__(self, message: str, errors: list[str] | None = None):
        self.errors = errors or []
        super().__init__(message + (": " + "; ".join(self.errors) if self.errors else ""))


@dataclass(frozen=True)
class Snapshot:
    """Immutable view of the data; readers never see a half-loaded document."""

    document: dict[str, Any]
    version: str            # content hash: used as the HTTP ETag
    loaded_at: datetime
    revision: int           # 1 = initial load, +1 per successful reload

    def text(self, *path: str) -> str:
        node: Any = self.document
        for key in path:
            if not isinstance(node, dict):
                return ""
            node = node.get(key)
        return node if isinstance(node, str) else ""


@dataclass
class PortfolioRepository:
    data_file: Path
    schema_file: Path
    reload_interval: float = 3.0
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def __post_init__(self):
        schema = json.loads(self.schema_file.read_text(encoding="utf-8"))
        self._validator = Draft7Validator(schema, format_checker=FormatChecker())
        self._mtime = self.data_file.stat().st_mtime_ns
        self._snapshot = self._load(revision=1)
        self._last_check = time.monotonic()
        self.last_reload_error: str | None = None
        log.info("Loaded portfolio from %s (version %s)", self.data_file, self._snapshot.version)

    def snapshot(self) -> Snapshot:
        self.reload_if_changed()
        return self._snapshot

    def reload_if_changed(self, force: bool = False) -> None:
        now = time.monotonic()
        if not force and now - self._last_check < self.reload_interval:
            return
        with self._lock:  # one thread checks; others keep reading the current snapshot
            self._last_check = now
            try:
                mtime = self.data_file.stat().st_mtime_ns
            except OSError as e:
                self.last_reload_error = str(e)
                return
            if mtime == self._mtime:
                return
            self._mtime = mtime  # remember even if invalid, so a broken file isn't re-parsed every check
            try:
                fresh = self._load(revision=self._snapshot.revision + 1)
            except PortfolioValidationError as e:
                self.last_reload_error = str(e)
                log.warning("Ignoring invalid portfolio edit, still serving last good version: %s", e)
                return
            if fresh.version != self._snapshot.version:
                log.info("Hot-reloaded portfolio: %s -> %s", self._snapshot.version, fresh.version)
                self._snapshot = fresh
            self.last_reload_error = None

    def _load(self, revision: int) -> Snapshot:
        raw = self.data_file.read_bytes()
        try:
            document = json.loads(raw)
        except json.JSONDecodeError as e:
            raise PortfolioValidationError("portfolio.json is not valid JSON", [str(e)]) from e
        errors = sorted(
            f"{'/'.join(map(str, err.absolute_path)) or '/'}: {err.message}"
            for err in self._validator.iter_errors(document)
        )
        if errors:
            raise PortfolioValidationError("portfolio.json does not match the schema", errors)
        document.pop("$schema", None)
        return Snapshot(
            document=document,
            version=hashlib.sha256(raw).hexdigest()[:16],
            loaded_at=datetime.now(timezone.utc),
            revision=revision,
        )


_repository: PortfolioRepository | None = None
_init_lock = threading.Lock()


def get_repository() -> PortfolioRepository:
    """Process-wide singleton, built from settings on first use."""
    global _repository
    if _repository is None:
        with _init_lock:
            if _repository is None:
                cfg = settings.PORTFOLIO
                _repository = PortfolioRepository(
                    data_file=cfg["DATA_DIR"] / cfg["DATA_FILE"],
                    schema_file=cfg["DATA_DIR"] / cfg["SCHEMA_FILE"],
                    reload_interval=cfg["RELOAD_INTERVAL"],
                )
    return _repository
