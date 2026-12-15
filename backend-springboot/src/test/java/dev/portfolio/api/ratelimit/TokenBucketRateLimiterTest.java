package dev.portfolio.api.ratelimit;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

class TokenBucketRateLimiterTest {

    /** A clock we can move by hand. */
    static class MutableClock extends Clock {
        Instant now = Instant.parse("2026-01-01T00:00:00Z");

        void advance(Duration d) { now = now.plus(d); }
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    @Test
    void allowsBurstUpToCapacityThenRejects() {
        MutableClock clock = new MutableClock();
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(3, Duration.ofMinutes(3), clock);

        assertThat(limiter.tryAcquire("ip").remaining()).isEqualTo(2);
        assertThat(limiter.tryAcquire("ip").allowed()).isTrue();
        assertThat(limiter.tryAcquire("ip").allowed()).isTrue();

        TokenBucketRateLimiter.Decision rejected = limiter.tryAcquire("ip");
        assertThat(rejected.allowed()).isFalse();
        assertThat(rejected.retryAfter()).isBetween(Duration.ofSeconds(59), Duration.ofSeconds(61));
    }

    @Test
    void refillsOverTimeAndKeysAreIndependent() {
        MutableClock clock = new MutableClock();
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(1, Duration.ofMinutes(1), clock);

        assertThat(limiter.tryAcquire("a").allowed()).isTrue();
        assertThat(limiter.tryAcquire("a").allowed()).isFalse();
        assertThat(limiter.tryAcquire("b").allowed()).isTrue();

        clock.advance(Duration.ofSeconds(61));
        assertThat(limiter.tryAcquire("a").allowed()).isTrue();
    }

    @Test
    void evictsBucketsThatHaveFullyRefilled() {
        MutableClock clock = new MutableClock();
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(2, Duration.ofMinutes(1), clock);
        limiter.tryAcquire("a");
        limiter.tryAcquire("b");
        assertThat(limiter.trackedKeys()).isEqualTo(2);

        clock.advance(Duration.ofMinutes(2));
        limiter.evictIdle();
        assertThat(limiter.trackedKeys()).isZero();
    }
}
