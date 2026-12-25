# Pleiades Lightweight 0.1.0

Rust + Slint, without Tauri or a WebView. The build adapter reads the four
Core JSON files from this Git checkout. Use a pinned Git revision as a
build dependency. The crate depends on the repository layout.

```toml
[dependencies]
slint = { version = "=1.19.1", default-features = false, features = ["std", "compat-1-2", "backend-winit", "renderer-software"] }

[build-dependencies]
pleiades-lightweight = { path = "../pleiadesUIKit/crates/pleiades-lightweight" }
```

Call `pleiades_lightweight::compile("src/app.slint");` in build.rs main.
Use `slint::include_modules!();` and run the component with ComponentHandle.

```slint
import { DesktopWindow, Action, Theme, Core } from "@pleiades";
export component Demo inherits DesktopWindow {
    title: "Demo";
    min-width: 360px;
    preferred-height: 320px;
    menu => { self.dark = !self.dark; }
    Action { label: "Done"; triggered => { root.close(); } }
}
```

DesktopWindow provides draggable blank areas, double click maximize, guarded
close, back/forward, choose and menu callbacks. Bind controls-left, active
and tiled from the platform where available. WindowMoveArea and the resize
border require a compatible backend. Winit uses one resize width for all
edges and corners. Shadows outside the surface can be clipped. Theme is
shared by components in the same window. Action supports focus, Space and
Return. Source under Apache-2.0. Slint has its own licensing terms.
