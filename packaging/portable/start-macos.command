#!/bin/bash
# Портативный запуск «Ширмы мастера» на macOS: локальный сервер + браузер.
# Нужен python3 (входит в Command Line Tools). Данные хранятся в браузере.
cd "$(dirname "$0")" || exit 1

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 не найден — открываю файл напрямую (часть функций может не работать)."
  open index.html
  exit 0
fi

# Адрес должен совпадать при каждом запуске для localStorage и IndexedDB.
python3 - <<'PYTHON'
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import subprocess
import sys

address = ("127.0.0.1", 18764)
url = "http://127.0.0.1:18764/"
try:
    server = ThreadingHTTPServer(address, SimpleHTTPRequestHandler)
except OSError as error:
    sys.exit(f"Не удалось запустить Ширму на {url} Закройте предыдущий запуск и повторите. {error}")

with server:
    print(f"Ширма мастера {url}  (закройте это окно, чтобы остановить)", flush=True)
    subprocess.Popen(["open", url])
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
PYTHON
