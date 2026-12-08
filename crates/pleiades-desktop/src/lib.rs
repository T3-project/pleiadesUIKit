//! Desktop integration for Pleiades applications.

mod fonts;
mod lifecycle;
#[cfg(target_os = "linux")]
mod linux_ime;
mod placement;
mod theme;
mod window_chrome;

use serde::Serialize;
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
};
use tauri::{
    plugin::{Builder, TauriPlugin},
    Emitter, EventTarget, Manager, RunEvent, Runtime, State, Webview, WindowEvent,
};

const FRAME_EVENT: &str = "pleiades:window-state";
const CLOSE_EVENT: &str = "pleiades:close-request";

/// Native facilities to enable for the specified window labels.
#[derive(Debug, Clone)]
pub struct Options {
    pub window_labels: Vec<String>,
    pub linux_ime: LinuxIme,
    pub persist_window_size: bool,
    pub shared_theme: bool,
}

impl Default for Options {
    fn default() -> Self {
        Self {
            window_labels: vec!["main".to_owned()],
            linux_ime: LinuxIme::default(),
            persist_window_size: true,
            shared_theme: true,
        }
    }
}

/// Linux compatibility controls for applications with custom IME needs.
#[derive(Debug, Clone, Copy)]
pub struct LinuxIme {
    pub inline_preedit: bool,
    pub hide_preedit_underline: bool,
    pub fcitx_focus_guard: bool,
}

impl Default for LinuxIme {
    fn default() -> Self {
        Self {
            inline_preedit: true,
            hide_preedit_underline: true,
            fcitx_focus_guard: true,
        }
    }
}

#[derive(Default)]
struct WindowData {
    tiled: bool,
    maximized: Option<bool>,
    fullscreen: Option<bool>,
    decoration_layout: Option<String>,
    lifecycle: lifecycle::Gate,
    placement: placement::Placement,
}

type SharedWindow = Arc<Mutex<WindowData>>;

struct Desktop {
    options: Options,
    windows: Mutex<HashMap<String, SharedWindow>>,
    theme: theme::Store,
    fonts: fonts::FontCache,
}

impl Desktop {
    fn manages(&self, label: &str) -> bool {
        self.options
            .window_labels
            .iter()
            .any(|value| value == label)
    }

    fn window(&self, label: &str) -> Option<SharedWindow> {
        if !self.manages(label) {
            return None;
        }
        Some(
            self.windows
                .lock()
                .unwrap()
                .entry(label.to_owned())
                .or_default()
                .clone(),
        )
    }

    fn webview<R: Runtime>(&self, webview: &Webview<R>) -> Result<SharedWindow, String> {
        // Default facilities apply to a Window/WebviewWindow pair with the same
        // label. Auxiliary webviews cannot answer another webview's close guard.
        let window = webview.window_ref();
        if window.label() != webview.label() {
            return Err("Pleiades requires a managed WebviewWindow.".to_owned());
        }
        self.window(window.label())
            .ok_or_else(|| "Unmanaged Pleiades window.".to_owned())
    }
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct FrameState {
    tiled: bool,
    maximized: Option<bool>,
    fullscreen: Option<bool>,
    decoration_layout: Option<String>,
}

impl WindowData {
    fn frame_state(&self) -> FrameState {
        FrameState {
            tiled: self.tiled,
            maximized: self.maximized,
            fullscreen: self.fullscreen,
            decoration_layout: self.decoration_layout.clone(),
        }
    }
}

#[tauri::command]
fn frame_state<R: Runtime>(
    desktop: State<'_, Desktop>,
    webview: Webview<R>,
) -> Result<FrameState, String> {
    let window = desktop.webview(&webview)?;
    let state = window.lock().unwrap().frame_state();
    Ok(state)
}

#[tauri::command]
async fn system_fonts<R: Runtime>(
    desktop: State<'_, Desktop>,
    webview: Webview<R>,
    refresh: Option<bool>,
) -> Result<Vec<fonts::SystemFont>, String> {
    desktop.webview(&webview)?;
    let cache = desktop.fonts.clone();
    tauri::async_runtime::spawn_blocking(move || {
        fonts::cached_list(&cache, refresh.unwrap_or(false))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
fn theme_snapshot<R: Runtime>(
    desktop: State<'_, Desktop>,
    webview: Webview<R>,
) -> Result<theme::Snapshot, String> {
    desktop.webview(&webview)?;
    Ok(desktop.theme.snapshot())
}

#[tauri::command]
fn close_ready<R: Runtime>(
    desktop: State<'_, Desktop>,
    webview: Webview<R>,
    ready: Option<bool>,
) -> Result<(), String> {
    let window = desktop.webview(&webview)?;
    window
        .lock()
        .unwrap()
        .lifecycle
        .set_ready(ready.unwrap_or(true));
    Ok(())
}

#[tauri::command]
fn close_response<R: Runtime>(
    desktop: State<'_, Desktop>,
    webview: Webview<R>,
    request_id: u32,
    allow: bool,
) -> Result<(), String> {
    let state = desktop.webview(&webview)?;
    state.lock().unwrap().lifecycle.resolve(request_id)?;
    if allow {
        let window = webview.window();
        if desktop.options.persist_window_size {
            placement::save(&window, &state);
        }
        // Rust is the sole path to final destruction after the matching guard
        // has approved. Javascript receives no core destroy capability.
        window.destroy().map_err(|error| error.to_string())?;
    }
    Ok(())
}

/// Enable the standard facilities for the `main` window.
pub fn init<R: Runtime>() -> TauriPlugin<R> {
    with_options(Options::default())
}

/// Enable facilities for the selected window labels.
pub fn with_options<R: Runtime>(options: Options) -> TauriPlugin<R> {
    Builder::new("pleiades-desktop")
        .invoke_handler(tauri::generate_handler![
            frame_state,
            theme_snapshot,
            system_fonts,
            close_ready,
            close_response
        ])
        .setup(move |app, _api| {
            let shared_theme = options.shared_theme;
            app.manage(Desktop {
                options,
                windows: Mutex::new(HashMap::new()),
                theme: theme::Store::default(),
                fonts: fonts::FontCache::default(),
            });
            if shared_theme {
                theme::start(app);
            }
            Ok(())
        })
        .on_window_ready(|window| {
            let desktop = window.state::<Desktop>();
            let Some(state) = desktop.window(window.label()) else {
                return;
            };
            if let Err(error) = window_chrome::configure(&window, state.clone()) {
                eprintln!("Pleiades: window chrome unavailable: {error}");
            }
            if desktop.options.persist_window_size {
                placement::restore(&window, &state);
            }
        })
        .on_webview_ready(|webview| {
            #[cfg(target_os = "linux")]
            {
                let desktop = webview.state::<Desktop>();
                if desktop.webview(&webview).is_ok() {
                    if let Err(error) = linux_ime::configure(&webview, desktop.options.linux_ime) {
                        eprintln!("Pleiades: WebKitGTK IME configuration unavailable: {error}");
                    }
                }
            }
            #[cfg(not(target_os = "linux"))]
            let _ = webview;
        })
        .on_event(|app, event| {
            let RunEvent::WindowEvent { label, event, .. } = event else {
                return;
            };
            let desktop = app.state::<Desktop>();
            let Some(state) = desktop.window(label) else {
                return;
            };
            match event {
                WindowEvent::Resized(_) if desktop.options.persist_window_size => {
                    if let Some(window) = app.get_webview_window(label) {
                        placement::remember(&window.as_ref().window(), &state);
                    }
                }
                WindowEvent::CloseRequested { api, .. } => {
                    let flow = state.lock().unwrap().lifecycle.request();
                    match flow {
                        lifecycle::Request::Pass => {
                            if desktop.options.persist_window_size {
                                if let Some(window) = app.get_webview_window(label) {
                                    placement::save(&window.as_ref().window(), &state);
                                }
                            }
                        }
                        lifecycle::Request::Await => api.prevent_close(),
                        lifecycle::Request::Begin(request) => {
                            api.prevent_close();
                            if app
                                .emit_to(EventTarget::labeled(label), CLOSE_EVENT, request)
                                .is_err()
                            {
                                let _ = state.lock().unwrap().lifecycle.resolve(request.request_id);
                            }
                        }
                    }
                }
                WindowEvent::Destroyed => {
                    desktop.windows.lock().unwrap().remove(label);
                }
                _ => {}
            }
        })
        .on_drop(|app| theme::stop(&app))
        .build()
}
