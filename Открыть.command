#!/bin/bash
# Лаунчер «Ширма мастера» — открывает приложение в браузере по умолчанию без установки Node.
# Работает на macOS. Двойной клик по этому файлу откроет приложение.
cd "$(dirname "$0")" || exit 1
if [[ ! -f dist/index.html ]]; then
  echo "Сборка не найдена. Выполните в каталоге приложения bash packaging/pack_web.sh dist"
  exit 1
fi
open dist/index.html
