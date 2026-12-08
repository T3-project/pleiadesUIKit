//! Font discovery is invoked explicitly and cached for the app session.

use serde::Serialize;
use std::sync::{Arc, Mutex};

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SystemFont {
    family: String,
    monospace: bool,
    variable: bool,
    weights: Vec<u16>,
}

pub(crate) type FontCache = Arc<Mutex<Option<Vec<SystemFont>>>>;

pub(crate) fn cached_list(cache: &FontCache, refresh: bool) -> Result<Vec<SystemFont>, String> {
    let mut current = cache.lock().map_err(|_| "Font cache unavailable.")?;
    if refresh || current.is_none() {
        *current = Some(discover()?);
    }
    Ok(current.clone().unwrap_or_default())
}

#[cfg(not(target_os = "linux"))]
fn discover() -> Result<Vec<SystemFont>, String> {
    Ok(Vec::new())
}

#[cfg(target_os = "linux")]
fn discover() -> Result<Vec<SystemFont>, String> {
    // Fontconfig enumerates its own system cache. Arguments are fixed and no
    // shell or paths supplied by the webview are involved.
    let result = std::process::Command::new("fc-list")
        .args([
            "--format",
            "%{family[0]}\t%{spacing}\t%{weight}\t%{variable}\n",
        ])
        .output()
        .map_err(|_| "Fontconfig (fc-list) is unavailable.")?;
    if !result.status.success() {
        return Err("Fontconfig could not enumerate fonts.".to_owned());
    }
    Ok(parse_fonts(&String::from_utf8_lossy(&result.stdout)))
}

#[cfg(target_os = "linux")]
fn parse_fonts(text: &str) -> Vec<SystemFont> {
    use std::collections::BTreeMap;
    const WEIGHTS: [(u16, u16); 11] = [
        (0, 100),
        (40, 200),
        (50, 300),
        (55, 350),
        (75, 380),
        (80, 400),
        (100, 500),
        (180, 600),
        (200, 700),
        (205, 800),
        (210, 900),
    ];
    let mut families = BTreeMap::<String, SystemFont>::new();
    for entry in text.lines() {
        let [family, spacing, weight, variable] = entry.split('\t').collect::<Vec<_>>()[..] else {
            continue;
        };
        let family = family.trim();
        if family.is_empty()
            || family.chars().count() > 96
            || family
                .chars()
                .any(|c| c.is_control() || c == char::REPLACEMENT_CHARACTER)
        {
            continue;
        }
        let font = families
            .entry(family.to_lowercase())
            .or_insert_with(|| SystemFont {
                family: family.to_owned(),
                monospace: false,
                variable: false,
                weights: Vec::new(),
            });
        font.monospace |= matches!(spacing.trim(), "100" | "110");
        font.variable |= variable.eq_ignore_ascii_case("true");
        let range: Vec<u16> = weight
            .trim_matches(['[', ']'])
            .split_whitespace()
            .filter_map(|item| item.parse().ok())
            .collect();
        match range.as_slice() {
            [weight] => {
                if let Some((_, value)) = WEIGHTS.iter().min_by_key(|(fc, _)| fc.abs_diff(*weight))
                {
                    font.weights.push(*value);
                }
            }
            [min, max] => font.weights.extend(
                WEIGHTS
                    .iter()
                    .filter(|(fc, _)| (*min..=*max).contains(fc))
                    .map(|(_, weight)| *weight),
            ),
            _ => {}
        }
    }
    families
        .into_values()
        .map(|mut font| {
            font.weights.sort_unstable();
            font.weights.dedup();
            font
        })
        .collect()
}

#[cfg(all(test, target_os = "linux"))]
mod tests {
    use super::*;

    #[test]
    fn merges_font_styles_and_handles_variable_weights_and_unicode() {
        let fonts = parse_fonts("Noto Sans\t\t80\tFalse\nnoto sans\t\t200\tFalse\n            Élégant Mono\t100\t[40 200]\tTrue\nMalformed");
        assert_eq!(fonts.len(), 2);
        assert_eq!(fonts[0].family, "Noto Sans");
        assert_eq!(fonts[0].weights, [400, 700]);
        assert_eq!(fonts[1].family, "Élégant Mono");
        assert!(fonts[1].monospace && fonts[1].variable);
        assert!(fonts[1].weights.contains(&600));
    }
}
