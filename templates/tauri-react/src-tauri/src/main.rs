#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .plugin(pleiades_desktop::init())
        .run(tauri::generate_context!())
        .expect("Pleiades Starter could not start");
}
