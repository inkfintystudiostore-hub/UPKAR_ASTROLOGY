use std::fs;
use std::path::PathBuf;

use crate::models::BirthData;

fn charts_dir() -> PathBuf {
    let base = std::env::var("XDG_DATA_HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|_| {
            let home = std::env::var("HOME").unwrap_or_else(|_| ".".to_string());
            PathBuf::from(home).join(".local/share")
        });
    base.join("upkar-jyotish").join("charts")
}

fn sanitize_filename(name: &str) -> String {
    let s: String = name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .collect();
    if s.is_empty() {
        "chart".to_string()
    } else {
        s
    }
}

pub fn list_saved_charts() -> Result<Vec<BirthData>, String> {
    let dir = charts_dir();
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let mut charts = Vec::new();
    let entries = fs::read_dir(&dir).map_err(|e| format!("Read charts dir failed: {e}"))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) == Some("json") {
            if let Ok(text) = fs::read_to_string(&path) {
                if let Ok(b) = serde_json::from_str::<BirthData>(&text) {
                    charts.push(b);
                }
            }
        }
    }
    charts.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(charts)
}

pub fn save_chart_to_disk(birth: &BirthData) -> Result<String, String> {
    let dir = charts_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Create charts dir failed: {e}"))?;
    let stem = sanitize_filename(&birth.name);
    let json_path = dir.join(format!("{stem}.json"));
    let jhd_path = dir.join(format!("{stem}.jhd"));

    let json = serde_json::to_string_pretty(birth).map_err(|e| e.to_string())?;
    fs::write(&json_path, json).map_err(|e| format!("Write JSON failed: {e}"))?;
    fs::write(&jhd_path, crate::jhd::export_jhd(birth)).map_err(|e| format!("Write JHD failed: {e}"))?;
    Ok(json_path.to_string_lossy().to_string())
}

pub fn delete_chart_from_disk(name: &str) -> Result<(), String> {
    let dir = charts_dir();
    let stem = sanitize_filename(name);
    let _ = fs::remove_file(dir.join(format!("{stem}.json")));
    let _ = fs::remove_file(dir.join(format!("{stem}.jhd")));
    Ok(())
}
