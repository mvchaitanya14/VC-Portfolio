"""
Per-client token bucket, exposed to DRF as a throttle class.

Each client starts with CONTACT_BURST tokens and regains one every
CONTACT_REFILL_SECONDS / CONTACT_BURST seconds. Unlike DRF's built-in fixed-window
throttles it allows short bursts and refills smoothly. In-memory per process: fine for
one instance; for many instances the buckets would move to Redis.
"""
from __future__ import annotations

import math
import threading
import time
from dataclasses import dataclass
from typing import Callable

from django.conf import settings
from rest_framework.throttling import BaseThrottle


@dataclass
class _Bucket:
    tokens: float
    updated: float


class TokenBucketLimiter:
    def __init__(self, capacity: int, refill_seconds: float, clock: Callable[[], float] = time.monotonic):
        if capacity < 1 or refill_seconds <= 0:
            raise ValueError("capacity must be >= 1 and refill_seconds > 0")
        self.capacity = capacity
        self.rate = capacity / refill_seconds  # tokens per second
        self.clock = clock
        self._buckets: dict[str, _Bucket] = {}
        self._lock = threading.Lock()

    def _refilled(self, bucket: _Bucket, now: float) -> float:
        return min(self.capacity, bucket.tokens + (now - bucket.updated) * self.rate)

    def try_acquire(self, key: str) -> tuple[bool, float]:
        """Returns (allowed, seconds_until_next_token)."""
        with self._lock:
            now = self.clock()
            bucket = self._buckets.get(key)
            tokens = self.capacity if bucket is None else self._refilled(bucket, now)
            if tokens >= 1:
                self._buckets[key] = _Bucket(tokens - 1, now)
                return True, 0.0
            self._buckets[key] = _Bucket(tokens, now)
            return False, (1 - tokens) / self.rate

    def evict_idle(self) -> None:
        """Drop buckets that have fully refilled, so memory stays bounded."""
        with self._lock:
            now = self.clock()
            for key in [k for k, b in self._buckets.items() if self._refilled(b, now) >= self.capacity]:
                del self._buckets[key]

    def __len__(self) -> int:
        return len(self._buckets)


_limiter: TokenBucketLimiter | None = None


def get_contact_limiter() -> TokenBucketLimiter:
    global _limiter
    if _limiter is None:
        cfg = settings.PORTFOLIO
        _limiter = TokenBucketLimiter(cfg["CONTACT_BURST"], cfg["CONTACT_REFILL_SECONDS"])
    return _limiter


def reset_contact_limiter() -> None:
    """Tests only."""
    global _limiter
    _limiter = None


class ContactThrottle(BaseThrottle):
    """DRF throttle backed by the token bucket. DRF turns a refusal into 429 + Retry-After."""

    def allow_request(self, request, view) -> bool:
        limiter = get_contact_limiter()
        limiter.evict_idle()
        allowed, self._wait = limiter.try_acquire(self.get_ident(request))
        return allowed

    def wait(self) -> float:
        return math.ceil(getattr(self, "_wait", 0))
