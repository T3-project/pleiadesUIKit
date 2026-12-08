"""Exercise the native plugin through a live Gallery debug binary on Wayland."""

import http.server
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading

REPO = Path(__file__).resolve().parents[3]
API = REPO / "node_modules/@tauri-apps/api"
BINARY = REPO / "target/debug/pleiades-gallery"
FIXTURE = Path(__file__).resolve().parent / "wayland"


class Server(http.server.ThreadingHTTPServer):
    def __init__(self):
        super().__init__(("127.0.0.1", 1420), Handler)
        self.events = []
        self.ready = threading.Event()
        self.done = threading.Event()


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/":
            path, mime = FIXTURE / "index.html", "text/html"
        elif self.path == "/smoke.js":
            path, mime = FIXTURE / "smoke.js", "text/javascript"
        elif self.path.startswith("/api/") and ".." not in self.path:
            path, mime = API / self.path.removeprefix("/api/"), "text/javascript"
        else:
            self.send_error(404)
            return
        if not path.is_file():
            self.send_error(404)
            return
        payload = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        if self.path != "/report" or not 0 < length <= 4096:
            self.send_error(400)
            return
        entry = json.loads(self.rfile.read(length))
        self.server.events.append(entry)
        self.send_response(204)
        self.end_headers()
        if entry.get("step") == "ready" or "error" in entry:
            self.server.ready.set()
        if entry.get("step") == "close-accepted" or "error" in entry:
            self.server.done.set()

    def log_message(self, format, *args):
        pass


def run(server, temporary):
    logfile = temporary / "wayland.log"
    config = temporary / "config"
    config.mkdir()
    env = os.environ | {
        "GDK_BACKEND": "wayland",
        "WAYLAND_DEBUG": "1",
        "XDG_CONFIG_HOME": str(config),
        "XDG_DATA_HOME": str(temporary / "data"),
        "XDG_CACHE_HOME": str(temporary / "cache"),
    }
    with logfile.open("wb") as log:
        process = subprocess.Popen([BINARY], env=env, stdout=log, stderr=log)
        try:
            assert server.ready.wait(17), f"Native frontend did not load, exit={process.poll()}"
            assert not any("error" in entry for entry in server.events), server.events

            theme = config / "pleiades"
            theme.mkdir()
            fixture = theme / ".new-theme"
            fixture.write_text('{"schemaVersion":1,"appearance":{"mode":"dark"}}')
            fixture.replace(theme / "theme.json")

            assert server.done.wait(8), "Native theme or close event missing"
            assert process.wait(8) == 0, "Gallery did not exit cleanly"
            steps = [entry.get("step") for entry in server.events]
            assert steps == ["ready", "theme-update", "close-denied", "close-accepted"], server.events

            persisted = next(config.glob("dev.pleiades.gallery/pleiades-windows/*.json"))
            assert json.loads(persisted.read_text())["width"] >= 400
            assert "xdg_wm_base" in logfile.read_text(errors="replace")
            print(json.dumps(server.events, ensure_ascii=False))
            print("Wayland xdg-shell connection and application-local size persistence verified.")
        except Exception:
            print(logfile.read_text(errors="replace")[-6000:])
            raise
        finally:
            if process.poll() is None:
                process.terminate()
                process.wait(4)


def main():
    if not os.environ.get("WAYLAND_DISPLAY"):
        raise SystemExit("Run this test in a Wayland session.")
    if not BINARY.is_file() or not API.is_dir():
        raise SystemExit("Run npm ci and cargo build --locked -p pleiades-gallery first.")
    with Server() as server, tempfile.TemporaryDirectory(prefix="pleiades-wayland-") as directory:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(server, Path(directory))
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
