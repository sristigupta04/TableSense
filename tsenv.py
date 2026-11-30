"""Tiny .env loader (no extra package). Existing environment variables always win over the file."""
import os
from pathlib import Path


def load(path: Path | str | None = None) -> None:
    p = Path(path) if path else Path(__file__).resolve().parent / ".env"
    if not p.exists():
        return
    for line in p.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        v = v.split(" #")[0].strip().strip('"').strip("'")
        if v:                                   # empty value = keep the default
            os.environ.setdefault(k.strip(), v)
