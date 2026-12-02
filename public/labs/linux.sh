#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then
  echo 'Использование: bash linux.sh setup|check ПУТЬ' >&2
  exit 2
fi

case $action in
  setup)
    umask 077
    mkdir -- "$workspace"
    mkdir -- "$workspace/archive"
    printf '%s\n' '2026-12-02T10:00:00Z INFO startup' '2026-12-02T10:01:00Z ERROR upstream timeout' '2026-12-02T10:01:01Z INFO replay of ERROR marker' '2026-12-02T10:02:00Z ERROR failed to open socket' > "$workspace/service.log"
    ;;
  check)
    cd -- "$workspace"
    [[ -f archive/errors.log && ! -L archive/errors.log ]] || { echo 'Создай обычный файл archive/errors.log.' >&2; exit 1; }
    [[ $(stat -c '%a' -- archive/errors.log) == 600 ]] || { echo 'У отчёта должны быть права 600.' >&2; exit 1; }
    diff -u -- <(printf '%s\n' '2026-12-02T10:01:00Z ERROR upstream timeout' '2026-12-02T10:02:00Z ERROR failed to open socket') archive/errors.log
    diff -u -- <(printf '%s\n' '2026-12-02T10:00:00Z INFO startup' '2026-12-02T10:01:00Z ERROR upstream timeout' '2026-12-02T10:01:01Z INFO replay of ERROR marker' '2026-12-02T10:02:00Z ERROR failed to open socket') service.log
    echo 'Зачёт: отобраны строки нужного уровня, исходный журнал сохранён, права 600.'
    ;;
  *) echo 'Использование: bash linux.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
