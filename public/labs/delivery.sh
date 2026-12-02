#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then
  echo 'Использование: bash delivery.sh setup|check ПУТЬ' >&2
  exit 2
fi

case $action in
  setup)
    umask 077
    mkdir -- "$workspace"
    mkdir -p -- "$workspace/releases/1.0" "$workspace/releases/1.1"
    printf '%s\n' 'version=1.0' 'health=ok' > "$workspace/releases/1.0/service.env"
    printf '%s\n' 'version=1.1' 'health=failed' > "$workspace/releases/1.1/service.env"
    ln -s -- releases/1.1 "$workspace/current"
    ;;
  check)
    cd -- "$workspace"
    [[ -L current && current -ef releases/1.0 ]] || { echo 'Указатель current должен вести на заведомо исправный релиз.' >&2; exit 1; }
    diff -u -- <(printf '%s\n' 'version=1.0' 'health=ok') releases/1.0/service.env
    diff -u -- <(printf '%s\n' 'version=1.1' 'health=failed') releases/1.1/service.env
    diff -u -- <(printf '%s\n' 'version=1.0' 'health=ok') current/service.env
    echo 'Зачёт: активна исправная версия, оба артефакта сохранены.'
    ;;
  *) echo 'Использование: bash delivery.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
