"""Async TTL cache with single-flight + stale-on-error.

No provider exposes catalog webhooks, so the platform syncs + caches catalogs and
serves reads from the cache (never blocking the marketplace on a provider call).
This is a small in-process implementation; swap for Redis when running >1 worker.
"""

from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass
from typing import Awaitable, Callable, Generic, TypeVar

T = TypeVar("T")


@dataclass
class _Entry(Generic[T]):
    value: T
    fetched_at: float
    stale: bool = False


class TTLCache(Generic[T]):
    def __init__(self, ttl: float, *, clock: Callable[[], float] = time.monotonic) -> None:
        self._ttl = ttl
        self._clock = clock
        self._entries: dict[str, _Entry[T]] = {}
        self._locks: dict[str, asyncio.Lock] = {}

    def _lock(self, key: str) -> asyncio.Lock:
        lock = self._locks.get(key)
        if lock is None:
            lock = self._locks[key] = asyncio.Lock()
        return lock

    async def get(self, key: str, loader: Callable[[], Awaitable[T]]) -> _Entry[T]:
        """Return a fresh entry, refetching via `loader` when expired.

        On loader failure, a previously cached value is served and flagged stale;
        if there is no prior value the exception propagates.
        """
        now = self._clock()
        entry = self._entries.get(key)
        if entry is not None and (now - entry.fetched_at) < self._ttl and not entry.stale:
            return entry

        async with self._lock(key):
            # Re-check: another waiter may have refreshed while we waited.
            entry = self._entries.get(key)
            now = self._clock()
            if entry is not None and (now - entry.fetched_at) < self._ttl and not entry.stale:
                return entry
            try:
                value = await loader()
                fresh = _Entry(value=value, fetched_at=self._clock(), stale=False)
                self._entries[key] = fresh
                return fresh
            except Exception:
                if entry is not None:
                    entry.stale = True
                    return entry
                raise

    def invalidate(self, key: str | None = None) -> None:
        if key is None:
            self._entries.clear()
        else:
            self._entries.pop(key, None)
