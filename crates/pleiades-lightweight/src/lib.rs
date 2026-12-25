//! Build adapter for Pleiades Lightweight. Call compile from the consumer build.rs.
use std::{
    collections::HashMap,
    env, fs,
    path::{Path, PathBuf},
};

pub fn compile(ui: impl AsRef<Path>) {
    let base = Path::new(env!("CARGO_MANIFEST_DIR"));
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("pleiades.slint");
    let mut source = String::from("export global Core {\n");
    for name in ["geometry", "controls", "titlebar", "shadow"] {
        let path = base.join(format!("../../core/window/{name}.json"));
        println!("cargo:rerun-if-changed={}", path.display());
        let json: serde_json::Value = serde_json::from_slice(&fs::read(path).unwrap()).unwrap();
        if name == "shadow" {
            for (i, layer) in json.as_array().unwrap().iter().enumerate() {
                for key in ["y", "blur", "active", "backdrop"] {
                    let (ty, unit) = if matches!(key, "y" | "blur") {
                        ("length", "px")
                    } else {
                        ("float", "")
                    };
                    source.push_str(&format!(
                        "out property <{ty}> s{i}{key}: {}{unit};\n",
                        layer[key]
                    ));
                }
            }
        } else {
            for (key, value) in json.as_object().unwrap() {
                source.push_str(&format!("out property <length> {key}: {value}px;\n"));
            }
        }
    }
    source.push_str("}\n");
    source.push_str(include_str!("components.slint"));
    fs::write(&out, source).unwrap();
    let config = slint_build::CompilerConfiguration::new()
        .with_library_paths(HashMap::from([("pleiades".into(), out)]));
    slint_build::compile_with_config(ui, config).unwrap();
}
