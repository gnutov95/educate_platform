#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then echo 'Использование: bash artifact.sh setup|check ПУТЬ' >&2; exit 2; fi

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    mkdir -p payload
    printf 'version=1.4.0\n' > payload/release.env
    printf 'timeout=5\n' > payload/runtime.conf
    printf '#!/usr/bin/env bash\n# Собери архив в выходном каталоге из аргумента.\n' > build.sh
    ;;
  check)
    cd -- "$workspace"
    work=$(mktemp -d)
    trap 'rm -rf -- "$work"' EXIT
    mkdir -p "$work/first" "$work/second" "$work/third" "$work/changed"
    build() {
      timeout -k 1s 5s bash ./build.sh "$1"
      [[ -f "$1/service.tar.gz" && -f "$1/SHA256SUMS" ]] || { echo 'Нужны service.tar.gz и SHA256SUMS.' >&2; exit 1; }
      (
        cd -- "$1"
        sha256sum service.tar.gz | diff -u - SHA256SUMS
        tar -tzf service.tar.gz | LC_ALL=C sort | diff -u <(printf 'payload/\npayload/release.env\npayload/runtime.conf\n') -
      )
    }
    build "$work/first"
    # Копируем входы в отдельное рабочее дерево, чтобы проверка сама не меняла решение.
    cp -r -- payload build.sh "$work/changed/"
    (
      cd -- "$work/changed"
      touch -t 200101010000 payload payload/*
      build "$work/second"
      for member in release.env runtime.conf; do
        tar -xzOf "$work/second/service.tar.gz" "payload/$member" | diff -u "payload/$member" -
      done
    )
    cmp "$work/first/service.tar.gz" "$work/second/service.tar.gz" || { echo 'Метаданные времени попали в архив.' >&2; exit 1; }
    (
      cd -- "$work/changed"
      printf 'timeout=8\n' > payload/runtime.conf
      build "$work/third"
      tar -xzOf "$work/third/service.tar.gz" payload/runtime.conf | diff -u payload/runtime.conf -
    )
    echo 'Зачёт: два архива побайтно совпадают, изменение конфигурации попадёт в новый выпуск.'
    ;;
  *) echo 'Использование: bash artifact.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
