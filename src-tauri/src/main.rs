#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::{Component, PathBuf};
use tauri_plugin_dialog::DialogExt;

/// Не даём вебвью писать в скрытые и системные каталоги.
fn validate_save_path(path: &str) -> Result<PathBuf, String> {
    if path.trim().is_empty() {
        return Err("пустой путь".into());
    }
    let target = PathBuf::from(path);
    if !target.is_absolute() {
        return Err("нужен абсолютный путь".into());
    }
    for component in target.components() {
        match component {
            Component::ParentDir => return Err("переход по .. запрещён".into()),
            Component::Normal(name) => {
                let name = name.to_string_lossy();
                if name.len() > 1 && name.starts_with('.') {
                    return Err("запись в скрытые папки запрещена".into());
                }
            }
            _ => {}
        }
    }
    let lower = target.to_string_lossy().replace('\\', "/").to_lowercase();
    let blocked = [
        "/etc/", "/system/", "/usr/", "/bin/", "/sbin/", "/var/", "/boot/",
        "/proc/", "/sys/", "/dev/", "/private/etc/", "/library/launchdaemons/",
        "/library/launchagents/", "/windows/", "/system32/", "/program files/", "/programdata/",
    ];
    if blocked.iter().any(|part| lower.contains(part)) {
        return Err("запись в системный каталог запрещена".into());
    }
    Ok(target)
}

const MAX_FILE_BYTES: usize = 256 * 1024 * 1024;

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let mut out = Vec::with_capacity(input.len() * 3 / 4);
    let mut buf: u32 = 0;
    let mut bits: u32 = 0;
    for b in input.bytes() {
        let v: u32 = match b {
            b'A'..=b'Z' => (b - b'A') as u32,
            b'a'..=b'z' => (b - b'a' + 26) as u32,
            b'0'..=b'9' => (b - b'0' + 52) as u32,
            b'+' => 62,
            b'/' => 63,
            b'=' | b'\n' | b'\r' | b' ' | b'\t' => continue,
            _ => return Err("повреждённые данные файла".into()),
        };
        buf = (buf << 6) | v;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((buf >> bits) as u8);
            buf &= (1 << bits) - 1;
        }
    }
    Ok(out)
}

/// Открывает системный диалог сохранения и пишет файл только в выбранный пользователем путь.
#[tauri::command]
async fn save_file_dialog(
    app: tauri::AppHandle,
    default_name: String,
    contents_b64: String,
) -> Result<Option<String>, String> {
    if contents_b64.len() > MAX_FILE_BYTES / 3 * 4 + 16 {
        return Err("файл больше 256 МБ".into());
    }
    let clean_name: String = default_name
        .chars()
        .filter(|c| !c.is_control() && *c != '/' && *c != '\\')
        .collect();
    let default_name = if clean_name.trim().is_empty() {
        "shirma-file".to_string()
    } else {
        clean_name
    };
    let picked = app.dialog().file().set_file_name(default_name).blocking_save_file();
    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path = file_path.into_path().map_err(|e| e.to_string())?;
    let path_str = path.to_string_lossy().to_string();
    validate_save_path(&path_str)?;
    let bytes = decode_base64(&contents_b64)?;
    if bytes.len() > MAX_FILE_BYTES {
        return Err("файл больше 256 МБ".into());
    }
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    Ok(Some(path_str))
}

/// Открывает внешнюю ссылку в системном браузере.
/// В вебвью нативные сборки не умеют открывать target="_blank" сами.
#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    let allowed = url.starts_with("https://") || url.starts_with("http://");
    if !allowed {
        return Err("разрешены только http(s)-ссылки".into());
    }
    if url.contains(|c: char| c.is_whitespace() || c.is_control() || c == '"' || c == '\'') {
        return Err("в ссылке недопустимые символы".into());
    }

    #[cfg(target_os = "macos")]
    let status = std::process::Command::new("open").arg(&url).status();
    #[cfg(target_os = "windows")]
    let status = std::process::Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", url.as_str()])
        .status();
    #[cfg(all(unix, not(target_os = "macos")))]
    let status = std::process::Command::new("xdg-open").arg(&url).status();

    match status {
        Ok(s) if s.success() => Ok(()),
        Ok(_) => Err("браузер не открылся".into()),
        Err(e) => Err(e.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::{decode_base64, validate_save_path};

    #[test]
    fn allows_normal_absolute_path() {
        assert!(validate_save_path("/tmp/shirma-test.json").is_ok());
    }

    #[test]
    fn rejects_relative_path() {
        assert!(validate_save_path("shirma-test.json").is_err());
    }

    #[test]
    fn rejects_parent_traversal() {
        assert!(validate_save_path("/tmp/../etc/passwd").is_err());
    }

    #[test]
    fn rejects_hidden_and_system_paths() {
        assert!(validate_save_path("/tmp/.hidden/file").is_err());
        assert!(validate_save_path("/etc/passwd").is_err());
        assert!(validate_save_path("/Users/x/Library/LaunchAgents/a.plist").is_err());
    }

    #[test]
    fn decodes_base64() {
        assert_eq!(decode_base64("0J/RgNC40LLQtdGC").unwrap(), "Привет".as_bytes());
        assert_eq!(decode_base64("SGVsbG8=").unwrap(), b"Hello");
        assert!(decode_base64("!!!").is_err());
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![save_file_dialog, open_external])
        .run(tauri::generate_context!())
        .expect("не удалось запустить приложение");
}
