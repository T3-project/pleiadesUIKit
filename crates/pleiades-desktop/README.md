# pleiades-desktop

Tauri 2 plugin for GTK/Wayland client decorations, WebKitGTK input methods, shared theme updates, and orderly window closure.

```rust
tauri::Builder::default()
    .plugin(pleiades_desktop::init())
    .run(tauri::generate_context!())
    .expect("desktop application failed");
```

`init()` manages the `main` window. Use `with_options(Options)` for different labels or to disable persistence, shared theme monitoring, or individual Linux IME adjustments. Give each window a matching `WebviewWindow` label. Use `decorations: false` and `transparent: true` for the SDK frame on Linux. The app owns its local CSP, window capability scopes, and minimum window sizes.

## Native behavior

- GTK 3 on Wayland uses Tao's existing CSD titlebar and installs a per-window stylesheet. Active and inactive shadows share extents. GTK owns input shape and resize geometry. Native shadow and its eight-pixel corner radius are fixed in this version.
- Linux uses WebKitGTK 4.1 with the 2.40+ API. The adapter masks the preedit underline and preserves GTK's original text, composition and key filtering. The focus-out guard applies only to the Fcitx route and allows the normal GTK event to proceed.
- Linux reads `$XDG_CONFIG_HOME/pleiades/theme.json`, with `~/.config/pleiades/theme.json` as fallback. GIO watches the directory or the closest existing parent, debounces changes for 90 ms, and handles atomic replacement. Native reads accept UTF-8 regular files up to 64 KiB. A deletion yields defaults and read failures leave the running value in place. Applications use `@pleiades/theme` to migrate and validate the content and retain the latest valid theme.
- Window size is persisted under each application's config directory as logical dimensions and a maximized flag on normal close. The compositor controls placement, fullscreen, and tiling across launches.
- Use the Gallery's scoped capability as a starting point. `close_ready` installs the per-window close guard and `close_response` accepts only the matching request. The plugin closes an approved window on the Rust side. Application exits and OS process termination remain separate lifecycle events.

Other desktop platforms have the shared IPC surface and basic placement and close coordination code. Native acceptance testing currently targets Linux.

## Verify on Wayland

Run the following from the SDK root in a Wayland session. The smoke test starts a local fixture on the Gallery dev port and launches the debug binary with temporary XDG directories. Keep port 1420 available.

```sh
npm ci
cargo build --locked -p pleiades-gallery
python3 crates/pleiades-desktop/tests/wayland_smoke.py
```

The fixture checks targeted WebKitGTK IPC, the Wayland maximize state event, the application zoom command, scoped close permissions, live theme updates, close cancellation and approval, and window size persistence.
