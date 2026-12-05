use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Serialize)]
pub struct TreeEntry {
    name: String,
    path: String,
    is_dir: bool,
    size: u64,
}

#[derive(Serialize)]
pub struct FileSummary {
    name: String,
    path: String,
    extension: String,
    size: u64,
    created: Option<u64>,
    modified: Option<u64>,
    kind: String,
}

fn read_dir_entries(path: &str) -> Result<Vec<TreeEntry>, String> {
    let mut entries = fs::read_dir(path)
        .map_err(|error| error.to_string())?
        .filter_map(Result::ok)
        .filter_map(|entry| {
            let metadata = entry.metadata().ok()?;
            let path = entry.path();
            Some(TreeEntry {
                name: entry.file_name().to_string_lossy().into_owned(),
                path: path.to_string_lossy().into_owned(),
                is_dir: metadata.is_dir(),
                size: if metadata.is_file() { metadata.len() } else { 0 },
            })
        })
        .collect::<Vec<_>>();

    entries.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase())));
    Ok(entries)
}

#[tauri::command]
async fn select_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;

    let (sender, receiver) = std::sync::mpsc::channel();
    app.dialog().file().pick_folder(move |path| {
        let _ = sender.send(path.map(|p| p.to_string()));
    });

    receiver
        .recv()
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn list_directory(path: String) -> Result<Vec<TreeEntry>, String> {
    read_dir_entries(&path)
}

#[tauri::command]
fn get_file_summary(path: String) -> Result<FileSummary, String> {
    let path = PathBuf::from(path);
    let metadata = fs::metadata(&path).map_err(|error| error.to_string())?;

    let extension = path
        .extension()
        .map(|value| value.to_string_lossy().to_uppercase())
        .unwrap_or_else(|| "—".to_string());

    let kind = if metadata.is_dir() {
        "Folder".to_string()
    } else if metadata.is_file() {
        match extension.as_str() {
            "PNG" | "JPG" | "JPEG" | "GIF" | "WEBP" | "BMP" | "SVG" => "Image",
            "MP4" | "MKV" | "AVI" | "MOV" | "WEBM" => "Video",
            "MP3" | "WAV" | "FLAC" | "AAC" | "OGG" => "Audio",
            "PDF" => "PDF document",
            "ZIP" | "RAR" | "7Z" | "TAR" | "GZ" => "Archive",
            "TXT" | "MD" | "LOG" | "CSV" => "Text document",
            "JS" | "TS" | "TSX" | "HTML" | "CSS" | "JSON" | "XML" | "RS" | "PY" | "JAVA" => "Source code",
            _ => "File",
        }
        .to_string()
    } else {
        "Other".to_string()
    };

    let modified = metadata
        .modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .and_then(|duration| u64::try_from(duration.as_millis()).ok());
    let created = metadata
        .created()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .and_then(|duration| u64::try_from(duration.as_millis()).ok());

    Ok(FileSummary {
        name: Path::new(&path)
            .file_name()
            .map(|value| value.to_string_lossy().into_owned())
            .unwrap_or_else(|| path.to_string_lossy().into_owned()),
        path: path.to_string_lossy().into_owned(),
        extension,
        size: metadata.len(),
        created,
        modified,
        kind,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![select_folder, list_directory, get_file_summary])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
