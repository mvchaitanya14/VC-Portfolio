package dev.portfolio.api.web;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.LongAdder;

/** Cheap in-memory counters surfaced by /api/stats (and the "Under the Hood" console on the site). */
@Component
public class RequestMetrics {

    private final Instant startedAt = Instant.now();
    private final LongAdder apiRequests = new LongAdder();
    private final LongAdder notModified = new LongAdder();
    private final AtomicLong totalNanos = new AtomicLong();

    public void record(int status, long nanos) {
        apiRequests.increment();
        totalNanos.addAndGet(nanos);
        if (status == 304) {
            notModified.increment();
        }
    }

    public Instant startedAt() {
        return startedAt;
    }

    public long apiRequests() {
        return apiRequests.sum();
    }

    public long notModified() {
        return notModified.sum();
    }

    public double averageMillis() {
        long count = apiRequests.sum();
        return count == 0 ? 0 : totalNanos.get() / 1_000_000.0 / count;
    }
}
