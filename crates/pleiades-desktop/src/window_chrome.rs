//! GTK supplies the outer CSD shadow, input regions and resize geometry.

use crate::SharedWindow;
use tauri::{Runtime, Window};

pub(crate) fn configure<R: Runtime>(window: &Window<R>, state: SharedWindow) -> tauri::Result<()> {
    #[cfg(target_os = "linux")]
    configure_linux(window, state)?;
    #[cfg(not(target_os = "linux"))]
    let _ = (window, state);
    Ok(())
}

#[cfg(target_os = "linux")]
fn configure_linux<R: Runtime>(window: &Window<R>, state: SharedWindow) -> tauri::Result<()> {
    use gtk::{glib::Propagation, prelude::*};

    let gtk_window = window.gtk_window()?;
    if let Some(surface) = gtk_window.window() {
        update_mode(&state, surface.state());
    }
    watch_decoration_layout(window, &gtk_window, &state);

    let event_window = window.clone();
    gtk_window.connect_window_state_event(move |_widget, event| {
        if let Some(frame) = update_mode(&state, event.new_window_state()) {
            emit_frame(&event_window, frame);
        }
        Propagation::Proceed
    });

    if gtk_window.display().type_().name() != "GdkWaylandDisplay" || window.is_decorated()? {
        return Ok(());
    }
    // Tao 0.38 installs an empty EventBox titlebar for undecorated Wayland
    // windows. Installing a replacement can recreate the surface and IME.
    let Some(titlebar) = gtk_window.titlebar() else {
        eprintln!("Pleiades: missing Tao client titlebar. GTK chrome adjustment skipped.");
        return Ok(());
    };
    let provider = gtk::CssProvider::new();
    if let Err(error) = provider.load_from_data(include_bytes!("window_chrome.css")) {
        eprintln!("Pleiades: could not configure window shadow: {error}");
        return Ok(());
    }
    let context = gtk_window.style_context();
    context.add_class("pleiades-csd");
    context.add_provider(&provider, gtk::STYLE_PROVIDER_PRIORITY_APPLICATION + 1);
    titlebar.set_no_show_all(true);
    titlebar.hide();
    // Activate GTK's native shadow on the existing client decorations.
    gtk_window.set_decorated(true);
    Ok(())
}

#[cfg(target_os = "linux")]
fn watch_decoration_layout<R: Runtime>(
    window: &Window<R>,
    gtk_window: &gtk::ApplicationWindow,
    state: &SharedWindow,
) {
    use gtk::prelude::*;
    use std::cell::Cell;

    let Some(settings) = gtk_window.settings() else {
        return;
    };
    state.lock().unwrap().decoration_layout = settings.gtk_decoration_layout().map(String::from);
    let state = state.clone();
    let event_window = window.clone();
    let handler = settings.connect_gtk_decoration_layout_notify(move |settings| {
        let layout = settings.gtk_decoration_layout().map(String::from);
        let frame = {
            let mut state = state.lock().unwrap();
            if state.decoration_layout == layout {
                return;
            }
            state.decoration_layout = layout;
            state.frame_state()
        };
        emit_frame(&event_window, frame);
    });
    // Settings are shared by every GTK window on the screen.
    let handler = Cell::new(Some(handler));
    gtk_window.connect_destroy(move |_| {
        if let Some(handler) = handler.take() {
            settings.disconnect(handler);
        }
    });
}

#[cfg(target_os = "linux")]
fn emit_frame<R: Runtime>(window: &Window<R>, frame: crate::FrameState) {
    use tauri::{Emitter, EventTarget};

    let _ = window.emit_to(
        EventTarget::labeled(window.label()),
        crate::FRAME_EVENT,
        frame,
    );
}

#[cfg(target_os = "linux")]
fn update_mode(state: &SharedWindow, flags: gtk::gdk::WindowState) -> Option<crate::FrameState> {
    use gtk::gdk::WindowState;
    let tiled = is_tiled(flags);
    let maximized = Some(flags.contains(WindowState::MAXIMIZED));
    let fullscreen = Some(flags.contains(WindowState::FULLSCREEN));
    let mut state = state.lock().unwrap();
    if (state.tiled, state.maximized, state.fullscreen) == (tiled, maximized, fullscreen) {
        return None;
    }
    (state.tiled, state.maximized, state.fullscreen) = (tiled, maximized, fullscreen);
    Some(state.frame_state())
}

#[cfg(target_os = "linux")]
fn is_tiled(state: gtk::gdk::WindowState) -> bool {
    use gtk::gdk::WindowState;
    state.intersects(
        WindowState::TILED
            | WindowState::TOP_TILED
            | WindowState::RIGHT_TILED
            | WindowState::BOTTOM_TILED
            | WindowState::LEFT_TILED,
    )
}

#[cfg(all(test, target_os = "linux"))]
mod tests {
    use super::*;
    use gtk::gdk::WindowState;

    #[test]
    fn only_meaningful_window_modes_request_an_event() {
        let state = SharedWindow::default();
        assert!(update_mode(&state, WindowState::empty()).is_some());
        assert!(update_mode(&state, WindowState::FOCUSED).is_none());
        assert!(update_mode(&state, WindowState::MAXIMIZED)
            .unwrap()
            .maximized
            .unwrap());
        assert!(update_mode(&state, WindowState::MAXIMIZED | WindowState::FOCUSED).is_none());
        assert!(update_mode(&state, WindowState::FULLSCREEN)
            .unwrap()
            .fullscreen
            .unwrap());
    }
}
