use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, Runtime};

#[derive(Clone, Default, Serialize)]
pub(crate) struct Snapshot {
    revision: u32,
    text: Option<String>,
}

#[derive(Default)]
pub(crate) struct Store(Mutex<Snapshot>);

impl Store {
    pub fn snapshot(&self) -> Snapshot {
        self.0.lock().unwrap().clone()
    }

    #[cfg(target_os = "linux")]
    fn set(&self, text: Option<String>) -> Option<Snapshot> {
        let mut current = self.0.lock().unwrap();
        if current.text == text {
            return None;
        }
        current.revision = current.revision.wrapping_add(1);
        current.text = text;
        Some(current.clone())
    }
}

pub(crate) fn start<R: Runtime>(app: &AppHandle<R>) {
    #[cfg(target_os = "linux")]
    linux::start(app);
    #[cfg(not(target_os = "linux"))]
    let _ = app;
}

pub(crate) fn stop<R: Runtime>(app: &AppHandle<R>) {
    #[cfg(target_os = "linux")]
    {
        let _ = app.run_on_main_thread(linux::stop);
    }
    #[cfg(not(target_os = "linux"))]
    let _ = app;
}

#[cfg(target_os = "linux")]
mod linux {
    use crate::Desktop;
    use gio::{glib, prelude::*};
    use std::{
        cell::RefCell,
        env,
        ffi::OsString,
        fs::OpenOptions,
        io::{self, Read},
        os::unix::fs::OpenOptionsExt,
        path::{Path, PathBuf},
        rc::Rc,
        time::Duration,
    };
    use tauri::{AppHandle, Emitter, EventTarget, Manager, Runtime};

    const MAX_BYTES: usize = 64 * 1024;
    const DEBOUNCE: Duration = Duration::from_millis(90);
    const THEME_EVENT: &str = "pleiades:theme";

    // The native GIO monitor and debounce timer live on GTK's main context.
    // Keep them off Tauri's Send + Sync state and cancel on plugin teardown.
    thread_local! {
        static WATCH: RefCell<Option<Rc<Watch>>> = const { RefCell::new(None) };
    }

    fn config_file(config_home: Option<OsString>, home: Option<OsString>) -> Option<PathBuf> {
        config_home
            .map(PathBuf::from)
            .filter(|path| path.is_absolute())
            .or_else(|| {
                home.map(PathBuf::from)
                    .filter(|path| path.is_absolute())
                    .map(|path| path.join(".config"))
            })
            .map(|path| path.join("pleiades/theme.json"))
    }

    fn read(path: &Path) -> io::Result<Option<String>> {
        let file = match OpenOptions::new()
            .read(true)
            .custom_flags(libc::O_NOFOLLOW | libc::O_NONBLOCK)
            .open(path)
        {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(None),
            Err(error) => return Err(error),
        };
        if !file.metadata()?.is_file() {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Theme must be a regular file",
            ));
        }
        let mut data = String::new();
        file.take(MAX_BYTES as u64 + 1).read_to_string(&mut data)?;
        if data.len() > MAX_BYTES {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Theme exceeds 64 KiB",
            ));
        }
        Ok(Some(data))
    }

    struct Watch {
        path: PathBuf,
        monitor: RefCell<Option<gio::FileMonitor>>,
        timer: RefCell<Option<glib::SourceId>>,
        changed: Box<dyn Fn(Option<String>)>,
    }

    impl Watch {
        fn start(path: PathBuf, changed: impl Fn(Option<String>) + 'static) -> Rc<Self> {
            let watch = Rc::new(Self {
                path,
                monitor: RefCell::new(None),
                timer: RefCell::new(None),
                changed: Box::new(changed),
            });
            watch.bind();
            watch.refresh();
            watch
        }

        fn refresh(&self) {
            if let Ok(text) = read(&self.path) {
                (self.changed)(text);
            }
        }

        fn bind(self: &Rc<Self>) {
            let Some(directory) = self.path.ancestors().skip(1).find(|path| path.is_dir()) else {
                return;
            };
            let Ok(monitor) = gio::File::for_path(directory)
                .monitor_directory(gio::FileMonitorFlags::WATCH_MOVES, gio::Cancellable::NONE)
            else {
                return;
            };
            let weak = Rc::downgrade(self);
            monitor.connect_changed(move |_, source, destination, _| {
                let Some(watch) = weak.upgrade() else { return };
                if source
                    .path()
                    .is_some_and(|path| watch.path.starts_with(path))
                    || destination
                        .and_then(gio::File::path)
                        .is_some_and(|path| watch.path.starts_with(path))
                {
                    watch.debounce();
                }
            });
            if let Some(previous) = self.monitor.replace(Some(monitor)) {
                previous.cancel();
            }
        }

        fn debounce(self: &Rc<Self>) {
            if let Some(previous) = self.timer.take() {
                previous.remove();
            }
            let weak = Rc::downgrade(self);
            self.timer
                .replace(Some(glib::timeout_add_local_once(DEBOUNCE, move || {
                    if let Some(watch) = weak.upgrade() {
                        watch.timer.take();
                        watch.bind();
                        watch.refresh();
                    }
                })));
        }
    }

    impl Drop for Watch {
        fn drop(&mut self) {
            if let Some(timer) = self.timer.take() {
                timer.remove();
            }
            if let Some(monitor) = self.monitor.take() {
                monitor.cancel();
            }
        }
    }

    pub(super) fn start<R: Runtime>(app: &AppHandle<R>) {
        let Some(path) = config_file(env::var_os("XDG_CONFIG_HOME"), env::var_os("HOME")) else {
            return;
        };
        let app = app.clone();
        let watch = Watch::start(path, move |text| {
            let desktop = app.state::<Desktop>();
            if let Some(snapshot) = desktop.theme.set(text) {
                for label in &desktop.options.window_labels {
                    let _ = app.emit_to(EventTarget::labeled(label), THEME_EVENT, &snapshot);
                }
            }
        });
        WATCH.replace(Some(watch));
    }

    pub(super) fn stop() {
        WATCH.take();
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        use std::{fs, time::Instant};

        #[test]
        fn xdg_uses_an_absolute_path_and_falls_back_to_home() {
            let home = Some("/home/person".into());
            assert_eq!(
                config_file(Some("/custom".into()), home.clone()).unwrap(),
                PathBuf::from("/custom/pleiades/theme.json")
            );
            assert_eq!(
                config_file(Some("relative".into()), home).unwrap(),
                PathBuf::from("/home/person/.config/pleiades/theme.json")
            );
        }

        #[test]
        fn only_reads_small_regular_theme_files() {
            let dir = tempfile::tempdir().unwrap();
            let path = dir.path().join("theme.json");
            let source = dir.path().join("another-file");
            assert_eq!(read(&path).unwrap(), None);
            fs::write(&source, b"{}").unwrap();
            std::os::unix::fs::symlink(&source, &path).unwrap();
            assert!(read(&path).is_err());
            let large = dir.path().join("large");
            fs::write(&large, vec![b'x'; MAX_BYTES + 1]).unwrap();
            assert!(read(&large).is_err());
        }

        #[test]
        fn watcher_observes_directory_creation_atomic_replacement_and_removal() {
            let dir = tempfile::tempdir().unwrap();
            let config = dir.path().join("config/pleiades");
            let path = config.join("theme.json");
            let latest = Rc::new(RefCell::new(None));
            let output = latest.clone();
            let context = glib::MainContext::default();
            let _guard = context.acquire().unwrap();
            let _watch = Watch::start(path.clone(), move |value| *output.borrow_mut() = value);

            fs::create_dir_all(&config).unwrap();
            fs::write(&path, r#"{"schemaVersion":1}"#).unwrap();
            let wait_for = |expected: Option<&str>| {
                let deadline = Instant::now() + Duration::from_secs(4);
                while latest.borrow().as_deref() != expected {
                    assert!(
                        Instant::now() < deadline,
                        "watcher did not deliver {expected:?}"
                    );
                    context.iteration(false);
                    std::thread::sleep(Duration::from_millis(5));
                }
            };
            wait_for(Some(r#"{"schemaVersion":1}"#));
            let next = config.join("next.json");
            fs::write(&next, r#"{"schemaVersion":1,"appearance":{"mode":"dark"}}"#).unwrap();
            fs::rename(next, &path).unwrap();
            wait_for(Some(r#"{"schemaVersion":1,"appearance":{"mode":"dark"}}"#));
            fs::remove_file(&path).unwrap();
            wait_for(None);
        }
    }
}
