"""P4 rate-limit atomicity under concurrent requests."""

from __future__ import annotations

import threading
import time
from concurrent.futures import ThreadPoolExecutor

from app.core.rate_limit import AiBudgetLimiter, RateLimiter


def test_sliding_window_limit_is_atomic_under_concurrency() -> None:
    limiter = RateLimiter()
    with ThreadPoolExecutor(max_workers=32) as pool:
        results = list(pool.map(lambda _: limiter.allow("audit", "203.0.113.7", 10), range(100)))
    assert sum(results) == 10


def test_ai_budget_concurrency_cap_is_atomic() -> None:
    limiter = AiBudgetLimiter(max_concurrent=3)
    active = 0
    max_active = 0
    lock = threading.Lock()

    def attempt(_: int) -> None:
        nonlocal active, max_active
        ok = limiter.acquire("203.0.113.7", per_ip_limit=100, global_limit=100)
        if not ok:
            return
        with lock:
            active += 1
            max_active = max(max_active, active)
        time.sleep(0.02)
        with lock:
            active -= 1
        limiter.release()

    with ThreadPoolExecutor(max_workers=16) as pool:
        list(pool.map(attempt, range(50)))
    assert max_active <= 3
