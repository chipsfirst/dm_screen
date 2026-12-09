#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::{Component, PathBuf};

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
        "/windows/", "/system32/", "/program files/", "/programdata/",
    ];
    if blocked.iter().any(|part| lower.contains(part)) {
        return Err("запись в системный каталог запрещена".into());
    }
    Ok(target)
}

#[tauri::command]
fn save_file(path: String, contents: Vec<u8>) -> Result<(), String> {
    if contents.len() > 256 * 1024 * 1024 {
        return Err("файл больше 256 МБ".into());
    }
    let target = validate_save_path(&path)?;
    std::fs::write(target, contents).map_err(|e| e.to_string())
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
    use super::validate_save_path;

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
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![save_file, open_external])
        .run(tauri::generate_context!())
        .expect("не удалось запустить приложение");
}
