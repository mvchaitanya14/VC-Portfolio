package dev.portfolio.api.ratelimit;

import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Per-key token bucket. Each key starts with {@code capacity} tokens and regains one token every
 * {@code refillPeriod / capacity}. Lock-free per key via {@link ConcurrentHashMap#compute}.
 * Idle buckets that have fully refilled are evicted so memory stays bounded.
 */
public class TokenBucketRateLimiter {

    private final int capacity;
    private final double tokensPerNano;
    private final Clock clock;
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    public TokenBucketRateLimiter(int capacity, Duration refillPeriod, Clock clock) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be >= 1");
        if (refillPeriod.isZero() || refillPeriod.isNegative()) throw new IllegalArgumentException("refillPeriod must be positive");
        this.capacity = capacity;
        this.tokensPerNano = (double) capacity / refillPeriod.toNanos();
        this.clock = clock;
    }

    /** Tries to take one token for {@code key}. */
    public Decision tryAcquire(String key) {
        long now = nanos();
        Decision[] result = new Decision[1];
        buckets.compute(key, (k, bucket) -> {
            Bucket b = bucket == null ? new Bucket(capacity, now) : bucket.refill(now, capacity, tokensPerNano);
            if (b.tokens >= 1) {
                result[0] = Decision.allowed((int) Math.floor(b.tokens - 1));
                return new Bucket(b.tokens - 1, now);
            }
            long waitNanos = (long) Math.ceil((1 - b.tokens) / tokensPerNano);
            result[0] = Decision.rejected(Duration.ofNanos(waitNanos));
            return b;
        });
        return result[0];
    }

    /** Drops buckets that are full again; call periodically. */
    public void evictIdle() {
        long now = nanos();
        buckets.entrySet().removeIf(e -> e.getValue().refill(now, capacity, tokensPerNano).tokens >= capacity);
    }

    int trackedKeys() {
        return buckets.size();
    }

    private long nanos() {
        java.time.Instant now = clock.instant();
        return now.getEpochSecond() * 1_000_000_000L + now.getNano();
    }

    private record Bucket(double tokens, long updatedAt) {
        Bucket refill(long now, int capacity, double tokensPerNano) {
            double refilled = Math.min(capacity, tokens + (now - updatedAt) * tokensPerNano);
            return new Bucket(refilled, now);
        }
    }

    public record Decision(boolean allowed, int remaining, Duration retryAfter) {
        static Decision allowed(int remaining) {
            return new Decision(true, remaining, Duration.ZERO);
        }

        static Decision rejected(Duration retryAfter) {
            return new Decision(false, 0, retryAfter);
        }
    }
}
