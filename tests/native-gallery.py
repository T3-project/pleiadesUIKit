"""Smoke-test the built Tauri Gallery UI in a real Wayland WebKitGTK window."""

import argparse
from contextlib import ExitStack
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
BINARY = ROOT / "target/debug/pleiades-gallery"


def process_tree(root_pid):
    processes = [root_pid]
    for pid in processes:
        for task in Path(f"/proc/{pid}/task").glob("*/children"):
            try:
                children = list(map(int, task.read_text().split()))
                processes.extend(child for child in children if child not in processes)
            except FileNotFoundError:
                pass
    return processes


def memory_sample(root_pid):
    memory = []
    for pid in process_tree(root_pid):
        try:
            name = Path(f"/proc/{pid}/comm").read_text().strip()
            stats = Path(f"/proc/{pid}/smaps_rollup").read_text()
            match = re.search(r"^Pss:\s+(\d+) kB", stats, re.M)
            if match:
                memory.append({"name": name, "pssKiB": int(match[1])})
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            pass
    return memory


def stop(process):
    if process.poll() is None:
        process.terminate()
        process.wait(4)


def wait_for_wayland(process, trace_path, started):
    first_buffer = None
    while time.monotonic() < started + 5:
        trace = trace_path.read_text(errors="replace")
        assert process.poll() is None, trace[-3000:]
        if first_buffer is None and re.search(r"wl_surface[@#]\d+\.attach\(wl_buffer[@#]", trace):
            first_buffer = round(1000 * (time.monotonic() - started))
        time.sleep(.1)
    assert first_buffer is not None and "xdg_wm_base" in trace, "Wayland surface missing"
    return first_buffer


def run(directory, apps):
    config = directory / "config"
    with ExitStack() as stack:
        ports = []
        for _ in apps:
            probe = stack.enter_context(socket.socket())
            probe.bind(("127.0.0.1", 0))
            ports.append(probe.getsockname()[1])
    with ExitStack() as stack:
        processes = []
        for index, (binary, port) in enumerate(zip(apps, ports)):
            app_home = directory / f"instance-{index}"
            app_home.mkdir()
            trace = app_home / "wayland.log"
            env = os.environ | {
                "GDK_BACKEND": "wayland",
                "WAYLAND_DEBUG": "1",
                "XDG_CONFIG_HOME": str(config),
                "XDG_DATA_HOME": str(app_home / "data"),
                "XDG_CACHE_HOME": str(app_home / "cache"),
                "WEBKIT_INSPECTOR_HTTP_SERVER": f"127.0.0.1:{port}",
            }
            stream = stack.enter_context(trace.open("wb"))
            started = time.monotonic()
            process = subprocess.Popen([binary], env=env, stdout=stream, stderr=stream)
            stack.callback(stop, process)
            processes.append(process)
            if index == 0:
                first_buffer = wait_for_wayland(process, trace, started)
                memory = memory_sample(process.pid)
            else:
                wait_for_wayland(process, trace, started)

        subprocess.run(
            ["node", ROOT / "tests/native-gallery.mjs", config, *map(str, ports)],
            check=True, timeout=20,
        )
        assert all(app.wait(5) == 0 for app in processes), "An app did not close normally"
        persisted = list(config.glob("*/pleiades-windows/*.json"))
        assert len(persisted) == len(processes), "Expected one saved size per app"
        print(json.dumps({
            "firstWaylandBufferMs": first_buffer,
            "processes": memory,
            "totalPssKiB": sum(entry["pssKiB"] for entry in memory),
        }, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--consumer", type=Path, help="built Tauri starter from a standalone repository")
    args = parser.parse_args()
    apps = [BINARY, args.consumer.resolve()] if args.consumer else [BINARY]
    if not os.environ.get("WAYLAND_DISPLAY") or not all(app.is_file() for app in apps):
        raise SystemExit("Run embedded-assets Tauri debug builds in a Wayland session.")
    with tempfile.TemporaryDirectory(prefix="pleiades-gallery-test-") as directory:
        run(Path(directory), apps)


if __name__ == "__main__":
    main()
