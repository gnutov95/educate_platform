#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
exercise=${2:-}
workspace=${3:-}
usage() { echo 'Использование: bash linux-drills.sh setup|check ИДЕНТИФИКАТОР ПУТЬ' >&2; exit 2; }
[[ -n "$workspace" ]] || usage
case "$exercise" in
  hidden-files|safe-modes|hard-link|relative-link|restore-config|compress-log|file-inventory|open-descriptor|separate-streams) ;;
  *) usage ;;
esac

report() { diff -u -- - "$1"; }
case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    case "$exercise" in
      hidden-files)
        mkdir config config/.cache
        touch config/service.conf config/.runtime config/.tokens
        ;;
      safe-modes)
        mkdir private
        chmod 0755 private
        printf 'token=training-only\n' > private/service.env
        chmod 0644 private/service.env
        ;;
      hard-link)
        printf 'immutable release 1.4\n' > release.bin
        mkdir cache
        ;;
      relative-link)
        mkdir -p config/releases/v2
        printf 'port=8081\n' > config/releases/v2/service.conf
        ;;
      restore-config)
        mkdir -p backup recovered
        printf 'port=8080\n' > backup/service.conf
        printf 'preserve this file\n' > recovered/notes.txt
        printf 'old notes\n' > backup/notes.txt
        tar -cf snapshot.tar -C backup .
        rm -- backup/service.conf backup/notes.txt
        rmdir -- backup
        ;;
      compress-log)
        printf 'boot completed\nhealth=ok\n' > service.log
        ;;
      file-inventory)
        mkdir -p logs/archive
        printf '123456\n' > logs/app.log
        printf '123456\n123456\n' > logs/archive/error.log
        printf 'x\n' > logs/tiny.log
        printf 'ignore this text file\n' > logs/notes.txt
        ;;
      open-descriptor)
        printf 'still readable\n' > open.log
        printf '#!/usr/bin/env bash\n# Открой существующий файл, затем убери его имя и прочитай через дескриптор.\n' > inspect.sh
        ;;
      separate-streams)
        printf '#!/bin/sh\nprintf "ready\\n"\nprintf "warning: queue growing\\n" >&2\n' > probe.sh
        ;;
    esac
    ;;
  check)
    cd -- "$workspace"
    verify() {
      case "$exercise" in
        hidden-files)
          [[ -f hidden.txt ]] && printf '.runtime\n.tokens\n' | report hidden.txt
          ;;
        safe-modes)
          [[ -d private && -f private/service.env ]] &&
            [[ $(stat -c %a private) == 700 && $(stat -c %a private/service.env) == 600 ]] &&
            printf 'token=training-only\n' | report private/service.env
          ;;
        hard-link)
          [[ -f cache/release.bin && ! -L cache/release.bin && release.bin -ef cache/release.bin ]] &&
            printf 'immutable release 1.4\n' | report cache/release.bin
          ;;
        relative-link)
          [[ -L config/current && $(readlink config/current) == releases/v2 ]] &&
            printf 'port=8081\n' | report config/current/service.conf
          ;;
        restore-config)
          [[ -f recovered/service.conf ]] &&
            printf 'port=8080\n' | report recovered/service.conf &&
            printf 'preserve this file\n' | report recovered/notes.txt &&
            [[ -f snapshot.tar ]]
          ;;
        compress-log)
          [[ -f service.log.gz && -f service.log ]] &&
            gzip -t service.log.gz &&
            gzip -cd service.log.gz | report service.log &&
            printf 'boot completed\nhealth=ok\n' | report service.log
          ;;
        file-inventory)
          [[ -f inventory.txt ]] &&
            printf 'logs/app.log\nlogs/archive/error.log\n' | report inventory.txt
          ;;
        open-descriptor)
          work=$(mktemp -d)
          trap 'rm -rf -- "$work"' EXIT
          printf 'marker %s\n' "$(basename "$work")" > "$work/input"
          cp "$work/input" "$work/open.log" &&
            cp ./inspect.sh "$work/inspect.sh" &&
            (cd -- "$work" && timeout -k 1s 5s bash ./inspect.sh > output) &&
            diff -u "$work/input" "$work/output" &&
            [[ ! -e "$work/open.log" && ! -L "$work/open.log" ]]
          ;;
        separate-streams)
          [[ -f status.txt && -f warnings.txt ]] &&
            printf 'ready\n' | report status.txt &&
            printf 'warning: queue growing\n' | report warnings.txt
          ;;
      esac
    }
    if ! verify; then echo 'Результат пока не соответствует условию.' >&2; exit 1; fi
    echo 'Зачёт: результат проверен.'
    ;;
  *) usage ;;
esac
