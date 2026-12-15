from django.test import SimpleTestCase

from portfolio.ratelimit import TokenBucketLimiter


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


class TokenBucketLimiterTests(SimpleTestCase):
    def test_allows_burst_up_to_capacity_then_rejects(self):
        clock = FakeClock()
        limiter = TokenBucketLimiter(capacity=3, refill_seconds=180, clock=clock)
        self.assertEqual([limiter.try_acquire("ip")[0] for _ in range(3)], [True, True, True])
        allowed, wait = limiter.try_acquire("ip")
        self.assertFalse(allowed)
        self.assertAlmostEqual(wait, 60, delta=1)

    def test_refills_over_time_and_keys_are_independent(self):
        clock = FakeClock()
        limiter = TokenBucketLimiter(capacity=1, refill_seconds=60, clock=clock)
        self.assertTrue(limiter.try_acquire("a")[0])
        self.assertFalse(limiter.try_acquire("a")[0])
        self.assertTrue(limiter.try_acquire("b")[0])
        clock.now += 61
        self.assertTrue(limiter.try_acquire("a")[0])

    def test_evicts_buckets_that_have_fully_refilled(self):
        clock = FakeClock()
        limiter = TokenBucketLimiter(capacity=2, refill_seconds=60, clock=clock)
        limiter.try_acquire("a")
        limiter.try_acquire("b")
        self.assertEqual(len(limiter), 2)
        clock.now += 120
        limiter.evict_idle()
        self.assertEqual(len(limiter), 0)
