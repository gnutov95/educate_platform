#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then
  echo 'Использование: bash git.sh setup|check ПУТЬ' >&2
  exit 2
fi

case $action in
  setup)
    umask 077
    mkdir -- "$workspace"
    cd -- "$workspace"
    git init --quiet -b main
    git config core.hooksPath /dev/null
    git config commit.gpgSign false
    git config user.name 'Satl Academy Learner'
    git config user.email 'learner@example.test'
    printf 'timeout_seconds=1\nretries=2\n' > service.conf
    printf '# Учебный сервис\n' > README.md
    git add -- README.md service.conf
    git commit --quiet -m 'Initialize service configuration'
    git tag lab-start
    ;;
  check)
    cd -- "$workspace"
    git rev-parse --verify 'lab-start^{commit}' >/dev/null
    test "$(git rev-parse main)" = "$(git rev-parse lab-start)" || { echo 'main должна указывать на исходный коммит.' >&2; exit 1; }
    git merge-base --is-ancestor lab-start fix/timeout || { echo 'Создай fix/timeout от исходного коммита.' >&2; exit 1; }
    diff -u -- <(printf 'service.conf\n') <(git diff --name-only lab-start fix/timeout --)
    diff -u -- <(printf 'timeout_seconds=5\nretries=2\n') <(git show fix/timeout:service.conf)
    test -z "$(git status --porcelain)" || { echo 'Зафиксируй правку. Рабочая копия должна быть чистой.' >&2; exit 1; }
    echo 'Зачёт: правка находится в отдельной ветке, main сохранена.'
    ;;
  *) echo 'Использование: bash git.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
