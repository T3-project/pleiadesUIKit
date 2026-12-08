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
    use crate::{FrameState, FRAME_EVENT};
    use gtk::{glib::Propagation, prelude::*};
    use tauri::{Emitter, EventTarget};

    let gtk_window = window.gtk_window()?;
    if let Some(surface) = gtk_window.window() {
        state.lock().unwrap().tiled = is_tiled(surface.state());
    }
    let event_window = window.clone();
    gtk_window.connect_window_state_event(move |_widget, event| {
        let tiled = is_tiled(event.new_window_state());
        state.lock().unwrap().tiled = tiled;
        let _ = event_window.emit_to(
            EventTarget::labeled(event_window.label()),
            FRAME_EVENT,
            FrameState { tiled },
        );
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
