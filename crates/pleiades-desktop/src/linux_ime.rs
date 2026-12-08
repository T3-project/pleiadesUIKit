use crate::LinuxIme;
use gtk::{
    glib::{translate::ToGlibPtr, Propagation},
    prelude::{IMContextExt, IMMulticontextExt, WidgetExt},
};
use std::os::raw::c_int;
use tauri::{Runtime, Webview};
use webkit2gtk::{InputMethodContextExt, WebViewExt};

extern "C" {
    fn pleiades_install_ime_context(view: *mut webkit2gtk::ffi::WebKitWebView) -> c_int;
    fn pleiades_ime_context_uses_fcitx(
        context: *mut webkit2gtk::ffi::WebKitInputMethodContext,
    ) -> c_int;
}

pub fn configure<R: Runtime>(webview: &Webview<R>, options: LinuxIme) -> tauri::Result<()> {
    webview.with_webview(move |webview| {
        let view = webview.inner();
        if options.inline_preedit && options.hide_preedit_underline {
            // Main thread; view stays alive for this synchronous C call.
            // The adapter uses public GTK/WebKit APIs and retains its own
            // IM context, with weak lifecycle connections to this widget.
            let installed = unsafe { pleiades_install_ime_context(view.to_glib_none().0) };
            if installed == 0 {
                eprintln!(
                    "Pleiades: could not configure preedit styling; using WebKit's input context."
                );
            }
        }
        if let Some(context) = view.input_method_context() {
            // Wry disables this by default; keep composition at the caret.
            context.set_enable_preedit(options.inline_preedit);
        }
        if options.fcitx_focus_guard {
            install_fcitx_focus_out_guard(&view);
        }
    })
}

fn install_fcitx_focus_out_guard(view: &webkit2gtk::WebView) {
    // A normal signal handler runs BEFORE WebKit's default focus-out handler.
    // Fcitx must commit while WebKit still owns the active composition. Otherwise
    // WebKit first confirms it locally, then Fcitx's reset commits it again.
    view.connect_focus_out_event(|view, _event| {
        let Some(context) = view.input_method_context() else {
            return Propagation::Proceed;
        };
        let route = unsafe { pleiades_ime_context_uses_fcitx(context.to_glib_none().0) };
        let uses_fcitx = match route {
            1 => true,
            0 => false,
            _ => {
                // Styling opt-out retains WebKit's private GTK context. Resolve
                // the same default module without focusing the probe or changing
                // settings. Re-probe so a settings change cannot leave a stale ID.
                let Some(window) = view.window() else {
                    return Propagation::Proceed;
                };
                let probe = gtk::IMMulticontext::new();
                probe.set_client_window(Some(&window));
                probe.set_use_preedit(true);
                probe.context_id().as_deref() == Some("fcitx")
            }
        };
        if uses_fcitx {
            // Fcitx commits synchronously, clears preedit and sets has_focus=false.
            // Its later focus-out is a no-op. Other GTK modules are untouched:
            // e.g. Wayland can clear preedit without committing on early focus-out.
            context.notify_focus_out();
        }
        // Never block normal focus-follows-mouse or force focus back to the app.
        Propagation::Proceed
    });
}
