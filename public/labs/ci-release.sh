#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then echo 'Использование: bash ci-release.sh setup|check ПУТЬ' >&2; exit 2; fi

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    cat > test-release.sh <<'SCRIPT'
#!/usr/bin/env bash
set -euo pipefail
printf 'test\n' >> "$SATL_TRACE"
grep -qx 'status=ready' "$1"
SCRIPT
    cat > build-release.sh <<'SCRIPT'
#!/usr/bin/env bash
set -euo pipefail
printf 'build\n' >> "$SATL_TRACE"
cp -- "$1" "$2"
SCRIPT
    printf '#!/usr/bin/env bash\n# Реализуй выпуск здесь.\n' > release.sh
    ;;
  check)
    cd -- "$workspace"
    work=$(mktemp -d)
    trap 'rm -rf -- "$work"' EXIT
    mkdir "$work/releases"
    printf 'status=broken\n' > "$work/bad"
    printf 'status=ready\nversion=2.0\n' > "$work/good"
    export SATL_TRACE="$work/events"
    run() { timeout -k 1s 5s bash ./release.sh "$@" "$work/releases"; }
    if run "$work/bad" 1.0; then echo 'При провале теста команда должна завершиться с ошибкой.' >&2; exit 1; fi
    diff -u -- <(printf 'test\n') "$SATL_TRACE"
    [[ -z $(ls -A "$work/releases") ]] || { echo 'Не публикуй артефакт после провала тестов.' >&2; exit 1; }
    : > "$SATL_TRACE"
    run "$work/good" 2.0
    diff -u -- <(printf 'test\nbuild\n') "$SATL_TRACE"
    cmp "$work/good" "$work/releases/2.0/service.env"
    (
      cd "$work/releases/2.0"
      sha256sum service.env | diff -u - SHA256SUMS
    )
    printf 'status=ready\nversion=overwritten\n' > "$work/replacement"
    if run "$work/replacement" 2.0; then echo 'Повторный выпуск по тому же номеру должен быть отклонён.' >&2; exit 1; fi
    cmp "$work/good" "$work/releases/2.0/service.env"
    echo 'Зачёт: соблюдены ворота тестирования, продвижение артефакта и неизменность версии.'
    ;;
  *) echo 'Использование: bash ci-release.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
