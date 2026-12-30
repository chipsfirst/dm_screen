#!/usr/bin/env bash
# Собирает runtime-файлы приложения в dist/ (без исходников сборщиков и data/).
set -euo pipefail
cd "$(dirname "$0")/.."

OUT="${1:-dist}"
rm -rf "$OUT"
mkdir -p "$OUT"

FILES=(
  index.html
  themes.css
  style.css
  screens.css
  layout.css
  features.css
  afisha.css
  manifest.json
  player.html
  js/player-screen.js
  assets/logo.png
  assets/home-hero.jpg
  assets/logo.svg
  assets/icon.svg
  assets/hex.svg
  js/icons.js
  vendor/fonts.css
  vendor/fonts-extra.css
)

DIRS=(
  js/app
  js/data
  assets/svg
  assets/tiles
  assets/ambience
)

for f in "${FILES[@]}"; do
  if [ ! -f "$f" ]; then
    echo "Нет файла: $f" >&2
    exit 1
  fi
  mkdir -p "$OUT/$(dirname "$f")"
  cp "$f" "$OUT/$f"
done

for d in "${DIRS[@]}"; do
  if [ ! -d "$d" ]; then
    echo "Нет папки: $d" >&2
    exit 1
  fi
  mkdir -p "$OUT/$d"
  cp -R "$d/." "$OUT/$d/"
done

if [ -d vendor/fonts ]; then
  mkdir -p "$OUT/vendor"
  cp -R vendor/fonts "$OUT/vendor/fonts"
fi

# Один и тот же ?v= у тегов и импортов, чтобы модули не дублировались.
node packaging/stamp-modules.mjs "$OUT"

# version for player-screen.js to bust cache after updates
if [ -f "$OUT/player.html" ]; then
  APP_VER=$(grep -o '<span id="appVersion">[^<]*' "$OUT/index.html" | sed 's/.*>//')
  if [ -n "$APP_VER" ]; then
    sed -i '' -E 's|js/player-screen\.js(\?v=[^"]*)?|js/player-screen.js?v='"$APP_VER"'|g' "$OUT/player.html" 2>/dev/null || \
    sed -i -E 's|js/player-screen\.js(\?v=[^"]*)?|js/player-screen.js?v='"$APP_VER"'|g' "$OUT/player.html"
  fi
fi

# Классический бандл вместо ES-модулей: dist/index.html работает и по file://, и в Tauri.
node packaging/bundle-app.mjs "$OUT"

# bestiary-cos.js — промежуточный артефакт сборщика, приложение его не подключает
rm -f "$OUT/js/data/bestiary-cos.js"

# каждая часть приложения должна быть на месте — иначе приложение молча не запустится
for part in "$OUT"/js/app/*/*.js; do
  [ -f "$part" ] || { echo "В сборке нет частей приложения" >&2; exit 1; }
done

touch "$OUT/.nojekyll"

echo "Готово: $OUT ($(du -sh "$OUT" | cut -f1))"
