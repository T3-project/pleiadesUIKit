const COMMANDS: &[&str] = &[
    "theme_snapshot",
    "system_fonts",
    "frame_state",
    "close_ready",
    "close_response",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).build();

    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("linux") {
        println!("cargo:rerun-if-changed=src/linux_ime_context.c");
        println!("cargo:rerun-if-changed=src/linux_ime_context.h");
        let webkit = pkg_config::Config::new()
            .atleast_version("2.40")
            .cargo_metadata(false)
            .probe("webkit2gtk-4.1")
            .expect("Install WebKitGTK 4.1 development headers, version 2.40 or later.");
        cc::Build::new()
            .file("src/linux_ime_context.c")
            .includes(&webkit.include_paths)
            .flag_if_supported("-std=c11")
            .warnings(true)
            .compile("pleiades_linux_ime");
        // Emit the native libraries after the static adapter.
        pkg_config::Config::new()
            .atleast_version("2.40")
            .probe("webkit2gtk-4.1")
            .expect("WebKitGTK 4.1 linker configuration is unavailable.");
    }
}
