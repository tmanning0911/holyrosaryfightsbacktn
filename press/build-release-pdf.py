#!/usr/bin/env python3
"""Build press release PDF from site-styled HTML (Chrome headless)."""

from __future__ import annotations

import os
import shutil
import socket
import subprocess
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRESS = Path(__file__).resolve().parent
HTML = PRESS / "rams-fight-back-press-release-print.html"
OUT = PRESS / "rams-fight-back-press-release-25000-signatures.pdf"

CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
]


def find_chrome() -> Path:
    env = os.environ.get("CHROME_PATH")
    if env and Path(env).exists():
        return Path(env)
    for candidate in CHROME_CANDIDATES:
        if Path(candidate).exists():
            return Path(candidate)
    which = shutil.which("google-chrome") or shutil.which("chromium")
    if which:
        return Path(which)
    raise FileNotFoundError(
        "Chrome not found. Install Google Chrome or set CHROME_PATH."
    )


def pick_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def serve_root(port: int) -> ThreadingHTTPServer:
    handler = type(
        "Handler",
        (SimpleHTTPRequestHandler,),
        {"extensions_map": {**SimpleHTTPRequestHandler.extensions_map, ".ttf": "font/ttf"}},
    )

    class QuietHandler(handler):
        def log_message(self, format: str, *args) -> None:  # noqa: A003
            return

    httpd = ThreadingHTTPServer(("127.0.0.1", port), QuietHandler)
    httpd.daemon_threads = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main() -> None:
    if not HTML.exists():
        print("missing", HTML, file=sys.stderr)
        sys.exit(1)

    chrome = find_chrome()
    port = pick_port()
    os.chdir(ROOT)
    httpd = serve_root(port)

    rel = HTML.relative_to(ROOT).as_posix()
    url = f"http://127.0.0.1:{port}/{rel}"

    cmd = [
        str(chrome),
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--hide-scrollbars",
        "--window-size=816,1056",
        "--force-device-scale-factor=1",
        "--virtual-time-budget=12000",
        "--run-all-compositor-stages-before-draw",
        "--no-pdf-header-footer",
        f"--print-to-pdf={OUT.resolve()}",
        url,
    ]

    try:
        result = subprocess.run(cmd, capture_output=True, text=True, cwd=ROOT)
    finally:
        httpd.shutdown()

    if result.returncode != 0:
        print(result.stderr or result.stdout, file=sys.stderr)
        sys.exit(result.returncode)

    if not OUT.exists() or OUT.stat().st_size < 1000:
        print("PDF generation failed — output missing or too small", file=sys.stderr)
        sys.exit(1)

    print("wrote", OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
