#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then echo 'Использование: bash deb.sh setup|check ПУТЬ' >&2; exit 2; fi

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    mkdir -p pkg/DEBIAN pkg/usr/bin
    chmod 0755 pkg pkg/DEBIAN pkg/usr pkg/usr/bin
    umask 022
    cat > pkg/DEBIAN/control <<'CONTROL'
Package: satl-health
Version: 0.1-1
Section: utils
Priority: optional
Architecture: all
Maintainer: Satl Lab <learner@example.test>
Description: Prints the local service health marker
CONTROL
    printf '%s\n' '#!/bin/sh' 'printf "health=ok\n"' > pkg/usr/bin/satl-health
    chmod 0644 pkg/usr/bin/satl-health
    ;;
  check)
    cd -- "$workspace"
    [[ -f satl-health.deb ]] || { echo 'Собери satl-health.deb.' >&2; exit 1; }
    [[ $(dpkg-deb -f satl-health.deb Package) == satl-health ]]
    [[ $(dpkg-deb -f satl-health.deb Version) == 0.1-1 ]]
    [[ $(dpkg-deb -f satl-health.deb Architecture) == all ]]
    work=$(mktemp -d)
    trap 'rm -rf -- "$work"' EXIT
    dpkg-deb -x satl-health.deb "$work"
    executable="$work/usr/bin/satl-health"
    [[ -f "$executable" && ! -L "$executable" && $(stat -c %a "$executable") == 755 ]] || { echo 'В пакете требуется обычный файл usr/bin/satl-health с правами 755.' >&2; exit 1; }
    grep -Eq 'root/root' <(dpkg-deb -c satl-health.deb | grep -F './usr/bin/satl-health') ||
      { echo 'У файла в архиве должен быть владелец root:root.' >&2; exit 1; }
    timeout -k 1s 3s "$executable" > "$work/output"
    diff -u -- <(printf 'health=ok\n') "$work/output"
    echo 'Зачёт: DEB имеет правильные метаданные, права и рабочую команду.'
    ;;
  *) echo 'Использование: bash deb.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
