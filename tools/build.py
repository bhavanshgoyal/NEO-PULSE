#!/usr/bin/env python3
"""Static-site build step (Python stdlib equivalent of tools/build.js).

Copies frontend/ to dist/ at the repo root (omitting frontend/partials/) and
resolves <!-- @include NAME --> placeholders in .html files. Used on Render's
native Python runtime where Node.js is not installed.
"""

from pathlib import Path
import re
import shutil
import time

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "frontend"
OUT = ROOT / "dist"
PARTIALS_DIR = SRC / "partials"
INCLUDE_RE = re.compile(r"<!--\s*@include\s+([\w-]+)\s*-->")


def read_partial(name: str) -> str:
    partial_file = PARTIALS_DIR / f"{name}.html"
    if not partial_file.is_file():
        raise FileNotFoundError(
            f"@include {name} — no such partial at {partial_file.relative_to(ROOT)}"
        )
    text = partial_file.read_bytes().decode("utf-8")
    return text[:-1] if text.endswith("\n") else text


def resolve_includes(html: str) -> str:
    return INCLUDE_RE.sub(lambda match: read_partial(match.group(1)), html)


def copy_dir(src_dir: Path, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    for entry in src_dir.iterdir():
        if entry.name == "partials":
            continue  # build-time only, not served

        out_path = out_dir / entry.name
        if entry.is_dir():
            copy_dir(entry, out_path)
        elif entry.name.endswith(".html"):
            raw = entry.read_bytes().decode("utf-8")
            out_path.write_bytes(resolve_includes(raw).encode("utf-8"))
        else:
            shutil.copy2(entry, out_path)


def build() -> None:
    started = time.monotonic()
    if OUT.exists():
        shutil.rmtree(OUT)
    copy_dir(SRC, OUT)
    elapsed_ms = int((time.monotonic() - started) * 1000)
    print(f"[build] frontend/ -> dist/ ({elapsed_ms}ms)")


if __name__ == "__main__":
    build()
