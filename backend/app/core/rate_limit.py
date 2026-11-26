"""Small in-process sliding-window limiter for abuse-prone endpoints.

No new dependency is introduced. The limiter is per application instance;
with multiple Render instances each instance keeps its own window, so a shared
store is recommended if the service is scaled horizontally (see DEPLOYMENT.md).
"""

from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request


class RateLimiter:
    def __init__(self) -> None:
        self._events: dict[tuple[str, str], deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def allow(self, bucket: str, identity: str, limit: int, window_seconds: float = 60.0) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        key = (bucket, identity)
        with self._lock:
            events = self._events[key]
            while events and events[0] <= cutoff:
                events.popleft()
            if len(events) >= limit:
                return False
            events.append(now)
            if len(self._events) > 10_000:
                stale = [k for k, v in self._events.items() if not v or v[-1] <= cutoff]
                for k in stale:
                    self._events.pop(k, None)
            return True


def client_ip(request: Request, trust_proxy_headers: bool) -> str:
    """Prefer the platform-provided forwarded IP; never trust arbitrary headers
    unless the deployment is known to sit behind a single proxy (Render)."""
    if trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for", "")
        first = forwarded.split(",", 1)[0].strip()
        if first:
            return first[:128]
    return (request.client.host if request.client else "unknown")[:128]


def make_guard(
    limiter: RateLimiter,
    bucket: str,
    limit: int,
    trust_proxy_headers: bool,
) -> object:
    def guard(request: Request) -> None:
        identity = client_ip(request, trust_proxy_headers)
        if not limiter.allow(bucket, identity, max(1, limit)):
            raise HTTPException(
                status_code=429,
                detail="Too many requests. Please try again shortly.",
                headers={"Retry-After": "60"},
            )

    return guard
