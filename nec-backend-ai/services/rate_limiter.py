"""
Lightweight in-memory sliding-window rate limiter for FastAPI endpoints.
Protects Gemini API and TTS resources from spam/abuse.
"""
import os
import time
import threading
from collections import defaultdict, deque
from fastapi import HTTPException, Request


class SlidingWindowRateLimiter:
    def __init__(self, max_requests: int, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            q = self._hits[key]
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= self.max_requests:
                retry_after = max(1, int(self.window_seconds - (now - q[0])))
                raise HTTPException(
                    status_code=429,
                    detail=f"Rate limit exceeded. Please wait {retry_after}s before trying again.",
                    headers={"Retry-After": str(retry_after)},
                )
            q.append(now)


chat_limiter = SlidingWindowRateLimiter(
    max_requests=int(os.getenv("RATE_LIMIT_CHAT", "30")),
    window_seconds=60,
)
voice_limiter = SlidingWindowRateLimiter(
    max_requests=int(os.getenv("RATE_LIMIT_VOICE", "15")),
    window_seconds=60,
)
tts_limiter = SlidingWindowRateLimiter(
    max_requests=int(os.getenv("RATE_LIMIT_TTS", "40")),
    window_seconds=60,
)


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"

