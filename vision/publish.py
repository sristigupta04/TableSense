
"""Send vision events and queue heartbeats to the backend."""

import time
from collections import deque
from datetime import datetime, timezone


def iso_utc(epoch: float) -> str:
    return datetime.fromtimestamp(
        epoch, tz=timezone.utc
    ).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


class Publisher:
    def __init__(
        self,
        api: str = "http://localhost:8000",
        api_key: str = "",
        camera_id: str = "cam1",
        dry_run: bool = False,
        retry: int = 3,
        buffer_max: int = 500,
        heartbeat_seconds: float = 30
    ):
        self.api = api.rstrip("/")
        self.camera_id = camera_id
        self.dry_run = dry_run
        self.retry = retry

        self.headers = {"X-API-Key": api_key} if api_key else {}
        self.buffer: deque = deque(maxlen=buffer_max)

        self.heartbeat_seconds = heartbeat_seconds
        self._last_hb = -1e9
        self._last_queue = -1
        self._client = None

    def _post(self, path: str, payload: dict) -> bool:
        if self.dry_run:
            print("[dry-run]", path, payload)
            return True

        import httpx

        if self._client is None:
            self._client = httpx.Client(
                timeout=5.0,
                headers=self.headers
            )

        for i in range(self.retry):
            try:
                response = self._client.post(
                    self.api + path,
                    json=payload
                )

                if response.status_code < 300:
                    return True

                if 400 <= response.status_code < 500:
                    print(
                        f"[publish] {path} rejected "
                        f"{response.status_code}: {response.text[:200]}"
                    )
                    return False

            except Exception as ex:
                print(
                    f"[publish] {path} failed ({ex}); "
                    f"try {i + 1}/{self.retry}"
                )

            time.sleep(min(2 ** i, 4))

        return False

    def send_event(self, event: dict, epoch: float):
        payload = dict(
            event,
            camera_id=self.camera_id,
            ts=iso_utc(epoch)
        )

        self.flush()

        if not self._post("/api/events", payload):
            self.buffer.append(("/api/events", payload))

    def flush(self):
        while self.buffer:
            path, payload = self.buffer[0]

            if not self._post(path, payload):
                return

            self.buffer.popleft()

    def heartbeat(
        self,
        queue_count: int,
        now: float,
        force: bool = False
    ):
        """Publish queue count periodically or when it changes."""

        if not (
            force
            or queue_count != self._last_queue
            or now - self._last_hb >= self.heartbeat_seconds
        ):
            return

        # Avoid sending updates too frequently.
        if now - self._last_hb < 2:
            return

        payload = {
            "camera_id": self.camera_id,
            "queue_count": int(queue_count),
            "ts": iso_utc(time.time())
        }

        if self._post("/api/heartbeat", payload):
            self._last_hb = now
            self._last_queue = queue_count
        else:
            # Keep the latest heartbeat for a future retry.
            self.buffer.append(("/api/heartbeat", payload))

    def close(self):
        """Close the HTTP client cleanly."""
        if self._client is not None:
            self._client.close()
            self._client = None
