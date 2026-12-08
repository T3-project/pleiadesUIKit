use crate::SharedWindow;
use serde::{Deserialize, Serialize};
use std::{
    fs::{create_dir_all, File},
    io::{Read, Write},
    path::{Path, PathBuf},
};
use tauri::{LogicalSize, Manager, Runtime, Window};

#[derive(Debug, Clone, Copy, Default)]
pub(crate) struct Placement {
    floating: Option<LogicalSize<f64>>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
struct Saved {
    schema_version: u8,
    width: f64,
    height: f64,
    maximized: bool,
}

impl Saved {
    fn size(&self) -> Option<LogicalSize<f64>> {
        const RANGE: std::ops::RangeInclusive<f64> = 64.0..=8192.0;
        (self.schema_version == 1 && RANGE.contains(&self.width) && RANGE.contains(&self.height))
            .then(|| LogicalSize::new(self.width, self.height))
    }
}

fn path<R: Runtime>(window: &Window<R>) -> tauri::Result<PathBuf> {
    // Window labels may contain a slash and therefore cannot be raw filenames.
    let label: String = window
        .label()
        .as_bytes()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    Ok(window
        .path()
        .app_config_dir()?
        .join("pleiades-windows")
        .join(format!("{label}.json")))
}

fn read(path: &Path) -> Option<Saved> {
    let mut bytes = Vec::new();
    File::open(path)
        .ok()?
        .take(513)
        .read_to_end(&mut bytes)
        .ok()?;
    if bytes.len() > 512 {
        return None;
    }
    serde_json::from_slice(&bytes).ok()
}

pub(crate) fn restore<R: Runtime>(window: &Window<R>, state: &SharedWindow) {
    if !window.is_resizable().unwrap_or(false) {
        return;
    }
    let Some(saved) = path(window).ok().and_then(|path| read(&path)) else {
        remember(window, state);
        return;
    };
    let Some(size) = saved.size() else { return };
    state.lock().unwrap().placement.floating = Some(size);
    let _ = window.set_size(size);
    if saved.maximized {
        let _ = window.maximize();
    }
}

pub(crate) fn remember<R: Runtime>(window: &Window<R>, state: &SharedWindow) {
    if state.lock().unwrap().tiled
        || window.is_maximized().unwrap_or(true)
        || window.is_minimized().unwrap_or(true)
        || window.is_fullscreen().unwrap_or(true)
    {
        return;
    }
    if let (Ok(size), Ok(scale)) = (window.inner_size(), window.scale_factor()) {
        let size = size.to_logical(scale);
        if size.width >= 64.0 && size.height >= 64.0 {
            state.lock().unwrap().placement.floating = Some(size);
        }
    }
}

pub(crate) fn save<R: Runtime>(window: &Window<R>, state: &SharedWindow) {
    if !window.is_resizable().unwrap_or(false) {
        return;
    }
    remember(window, state);
    let Some(size) = state.lock().unwrap().placement.floating else {
        return;
    };
    let saved = Saved {
        schema_version: 1,
        width: size.width,
        height: size.height,
        maximized: window.is_maximized().unwrap_or(false),
    };
    if let Ok(path) = path(window) {
        if let Err(error) = write(&path, &saved) {
            eprintln!("Pleiades: could not save window size: {error}");
        }
    }
}

fn write(path: &Path, saved: &Saved) -> std::io::Result<()> {
    let parent = path.parent().expect("window state has a parent directory");
    create_dir_all(parent)?;
    let mut file = tempfile::NamedTempFile::new_in(parent)?;
    serde_json::to_writer(&mut file, saved)?;
    file.flush()?;
    file.persist(path)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips_logical_floating_dimensions_and_maximized_flag() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("main.json");
        assert!(read(&path).is_none());
        let saved = Saved {
            schema_version: 1,
            width: 840.5,
            height: 724.0,
            maximized: true,
        };
        write(&path, &saved).unwrap();
        let value = read(&path).unwrap();
        assert_eq!(value.size(), Some(LogicalSize::new(840.5, 724.0)));
        assert!(value.maximized);
    }

    #[test]
    fn refuses_invalid_or_unsupported_saved_dimensions() {
        let mut saved = Saved {
            schema_version: 2,
            width: 840.5,
            height: 724.0,
            maximized: true,
        };
        assert!(saved.size().is_none());
        saved.schema_version = 1;
        saved.height = 0.0;
        assert!(saved.size().is_none());
    }
}
