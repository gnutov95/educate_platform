#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then echo 'Использование: bash docker.sh setup|check ПУТЬ' >&2; exit 2; fi

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    cat > app.sh <<'APP'
#!/bin/sh
set -eu
printf 'user=%s message=%s\n' "$(id -u)" "$1"
APP
    printf 'FROM busybox:1.37\n' > Dockerfile
    ;;
  check)
    cd -- "$workspace"
    grep -Eq '^[[:space:]]*[Uu][Ss][Ee][Rr][[:space:]]' Dockerfile || { echo 'Назначь UID через USER в Dockerfile.' >&2; exit 1; }
    work=$(mktemp -d)
    tag="satl-learner:$(basename "$work" | tr '[:upper:]' '[:lower:]')"
    name="satl-cli-$(basename "$work" | tr '[:upper:]' '[:lower:]')"
    cleanup() {
      docker rm -f "$name" >/dev/null 2>&1 || true
      docker image rm "$tag" >/dev/null 2>&1 || true
      rm -rf -- "$work"
    }
    trap cleanup EXIT
    timeout -k 3s 90s docker build -q --network=none -t "$tag" .
    limits=(--rm --name "$name" --network=none --read-only --cap-drop=ALL --memory=64m --pids-limit=32)
    actual_uid=$(timeout -k 2s 10s docker run "${limits[@]}" --entrypoint id "$tag" -u)
    [[ $actual_uid == 10001 ]] || { echo "Нужен UID 10001, получен $actual_uid." >&2; exit 1; }
    for message in 'green deploy' 'next release'; do
      timeout -k 2s 10s docker run "${limits[@]}" "$tag" "$message" > "$work/output"
      diff -u -- <(printf 'user=10001 message=%s\n' "$message") "$work/output"
    done
    echo 'Зачёт: контейнер запускается с UID 10001, проброс аргументов и read-only проверены.'
    ;;
  *) echo 'Использование: bash docker.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
