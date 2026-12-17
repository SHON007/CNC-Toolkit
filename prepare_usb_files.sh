#!/usr/bin/env bash
set -u

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="${1:-/sdcard/Download}"
STAGING_DIR="$(mktemp -d "${TMPDIR:-/data/data/com.termux/files/usr/tmp}/cnc_stage.XXXXXX")"

cleanup() {
  rm -rf "$STAGING_DIR" 2>/dev/null || true
}
trap cleanup EXIT

FILES=("cnc_diag.sh" "cnc_diag.bat")
prepared_count=0
missing_count=0
error_count=0

echo "=== CNC-Toolkit: Подготовка на файлове ==="
echo "Проект : $PROJECT_DIR"
echo "Цел    : $TARGET_DIR"
echo "-----------------------------------------"

if [ ! -d "$TARGET_DIR" ]; then
  if ! mkdir -p "$TARGET_DIR" 2>/dev/null; then
    echo "[ERR] Целевата директория не съществува и не може да бъде създадена: $TARGET_DIR"
    echo "STATUS: ERROR (target directory unavailable)"
    exit 2
  fi
fi

if [ ! -w "$TARGET_DIR" ]; then
  echo "[ERR] Няма права за запис в целевата директория: $TARGET_DIR"
  echo "STATUS: ERROR (target directory not writable)"
  exit 3
fi

for fname in "${FILES[@]}"; do
  src_file=""
  if [ -f "$PROJECT_DIR/$fname" ]; then
    src_file="$PROJECT_DIR/$fname"
  elif [ -f "/sdcard/Download/$fname" ]; then
    src_file="/sdcard/Download/$fname"
  fi

  if [ -z "$src_file" ]; then
    echo "[ERR] $fname -> Не е намерен нито в $PROJECT_DIR, нито в /sdcard/Download"
    missing_count=$((missing_count + 1))
    error_count=$((error_count + 1))
    continue
  fi

  if [ ! -s "$src_file" ]; then
    echo "[ERR] $fname -> Изходният файл е празен (0 байта): $src_file"
    error_count=$((error_count + 1))
    continue
  fi

  staged_file="$STAGING_DIR/$fname"
  final_file="$TARGET_DIR/$fname"

  if ! cp -f "$src_file" "$staged_file" 2>/dev/null; then
    echo "[ERR] $fname -> Неуспешно копиране в буфера за подготовка"
    error_count=$((error_count + 1))
    continue
  fi

  if ! cp -f "$staged_file" "$final_file" 2>/dev/null; then
    echo "[ERR] $fname -> Неуспешен запис в $final_file"
    error_count=$((error_count + 1))
    continue
  fi

  if [ ! -s "$final_file" ]; then
    echo "[ERR] $fname -> Записаният файл е празен: $final_file"
    error_count=$((error_count + 1))
    continue
  fi

  size_bytes=$(wc -c < "$final_file" 2>/dev/null || echo 0)
  echo "[OK ] $fname -> Готов в $final_file (${size_bytes} B) [източник: $src_file]"
  prepared_count=$((prepared_count + 1))
done

echo "-----------------------------------------"
echo "Обобщение: готови=${prepared_count}, липсващи=${missing_count}, грешки=${error_count}"

if [ "$error_count" -eq 0 ] && [ "$prepared_count" -eq "${#FILES[@]}" ]; then
  echo "STATUS: READY"
  exit 0
elif [ "$prepared_count" -gt 0 ]; then
  echo "STATUS: PARTIAL"
  exit 1
else
  echo "STATUS: ERROR"
  exit 2
fi
