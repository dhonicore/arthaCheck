"""Small in-process sliding-window limiter for abuse-prone endpoints.

No new dependency is introduced. The limiter is per application instance;
with multiple Render instances each instance keeps its own window, so a shared
store is recommended if the service is scaled horizontally (see DEPLOYMENT.md).
"""

from __future__ import annotations

import ipaddress
import time
from collections import defaultdict, deque
from threading import BoundedSemaphore, Lock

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


class AiBudgetLimiter:
    def __init__(self, max_concurrent: int) -> None:
        self._slots = BoundedSemaphore(max(1, max_concurrent))
        self._global_events: deque[float] = deque()
        self._per_ip_events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    @staticmethod
    def _prune(events: deque[float], cutoff: float) -> None:
        while events and events[0] <= cutoff:
            events.popleft()

    def acquire(
        self,
        identity: str,
        per_ip_limit: int,
        global_limit: int,
        window_seconds: float = 60.0,
    ) -> bool:
        if not self._slots.acquire(blocking=False):
            return False
        allowed = False
        try:
            now = time.monotonic()
            cutoff = now - window_seconds
            identity = identity[:128]
            with self._lock:
                self._prune(self._global_events, cutoff)
                stale = [key for key, events in self._per_ip_events.items() if not events or events[-1] <= cutoff]
                for key in stale:
                    self._per_ip_events.pop(key, None)
                if per_ip_limit <= 0 or global_limit <= 0:
                    return False
                if len(self._global_events) >= global_limit:
                    return False
                events = self._per_ip_events[identity]
                self._prune(events, cutoff)
                if len(events) >= per_ip_limit:
                    return False
                self._global_events.append(now)
                events.append(now)
                allowed = True
                return True
        finally:
            if not allowed:
                self._slots.release()

    def consume(
        self,
        identity: str,
        per_ip_limit: int,
        global_limit: int,
        window_seconds: float = 60.0,
    ) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        identity = identity[:128]
        with self._lock:
            self._prune(self._global_events, cutoff)
            stale = [key for key, events in self._per_ip_events.items() if not events or events[-1] <= cutoff]
            for key in stale:
                self._per_ip_events.pop(key, None)
            if per_ip_limit <= 0 or global_limit <= 0:
                return False
            if len(self._global_events) >= global_limit:
                return False
            events = self._per_ip_events[identity]
            self._prune(events, cutoff)
            if len(events) >= per_ip_limit:
                return False
            self._global_events.append(now)
            events.append(now)
            return True

    def release(self) -> None:
        try:
            self._slots.release()
        except ValueError:
            pass


def _valid_ip(value: str) -> bool:
    try:
        ipaddress.ip_address(value)
        return True
    except ValueError:
        return False


def _trusted_peer(value: str, trusted_proxy_cidrs: tuple[str, ...] | list[str]) -> bool:
    if not _valid_ip(value):
        return False
    address = ipaddress.ip_address(value)
    for cidr in trusted_proxy_cidrs:
        try:
            network = ipaddress.ip_network(cidr, strict=False)
        except ValueError:
            continue
        if address in network:
            return True
    return False


def client_ip(
    request: Request,
    trust_proxy_headers: bool,
    trusted_proxy_hops: int = 1,
    trusted_proxy_cidrs: tuple[str, ...] | list[str] = (),
) -> str:
    peer = (request.client.host if request.client else "unknown")[:128]
    if not trust_proxy_headers or not _trusted_peer(peer, trusted_proxy_cidrs):
        return peer
    forwarded = request.headers.get("x-forwarded-for", "")[:1024]
    parts = [part.strip() for part in forwarded.split(",") if part.strip()]
    if parts:
        index = min(max(1, trusted_proxy_hops), len(parts))
        candidate = parts[-index]
        if _valid_ip(candidate):
            return candidate[:128]
    return peer


def make_guard(
    limiter: RateLimiter,
    bucket: str,
    limit: int,
    trust_proxy_headers: bool,
    trusted_proxy_hops: int = 1,
    trusted_proxy_cidrs: tuple[str, ...] | list[str] = (),
) -> object:
    def guard(request: Request) -> None:
        identity = client_ip(
            request,
            trust_proxy_headers,
            trusted_proxy_hops,
            trusted_proxy_cidrs,
        )
        if not limiter.allow(bucket, identity, max(1, limit)):
            raise HTTPException(
                status_code=429,
                detail="Too many requests. Please try again shortly.",
                headers={"Retry-After": "60"},
            )

    return guard
