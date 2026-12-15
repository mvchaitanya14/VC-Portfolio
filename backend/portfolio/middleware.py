import threading
import time
from datetime import datetime, timezone


class RequestMetrics:
    """Cheap in-memory counters surfaced by /api/stats (per process)."""

    def __init__(self):
        self.started_at = datetime.now(timezone.utc)
        self._lock = threading.Lock()
        self.api_requests = 0
        self.not_modified = 0
        self.total_ms = 0.0

    def record(self, status: int, ms: float) -> None:
        with self._lock:
            self.api_requests += 1
            self.total_ms += ms
            if status == 304:
                self.not_modified += 1

    @property
    def average_ms(self) -> float:
        return self.total_ms / self.api_requests if self.api_requests else 0.0


metrics = RequestMetrics()


class RequestMetricsMiddleware:
    """Times every /api request, exposes it as X-Response-Time and feeds the counters."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not request.path.startswith("/api/"):
            return self.get_response(request)
        start = time.perf_counter()
        response = self.get_response(request)
        ms = (time.perf_counter() - start) * 1000
        response["X-Response-Time"] = f"{ms:.2f}ms"
        metrics.record(response.status_code, ms)
        return response
