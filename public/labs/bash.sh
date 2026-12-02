#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then
  echo 'Использование: bash bash.sh setup|check ПУТЬ' >&2
  exit 2
fi

case $action in
  setup)
    umask 077
    mkdir -- "$workspace"
    printf '%s\n' '#!/usr/bin/env bash' '# Напиши решение здесь.' > "$workspace/count-errors.sh"
    printf '%s\n' 'INFO ready' 'ERROR timeout' 'INFO string ERROR' 'ERROR connection reset' > "$workspace/sample log.txt"
    ;;
  check)
    cd -- "$workspace"
    [[ -f count-errors.sh ]] || { echo 'Нужен файл count-errors.sh.' >&2; exit 1; }
    work=$(mktemp -d)
    trap 'rm -rf -- "$work"' EXIT
    printf '%s\n' 'INFO ready' 'ERROR timeout' 'INFO string ERROR' 'ERROR connection reset' > "$work/two errors.log"
    printf '%s\n' 'WARN retry' 'INFO string ERROR' 'ERRORISH malformed' > "$work/zero.log"
    : > "$work/empty.log"
    check_count() {
      if ! timeout 5s bash ./count-errors.sh "$1" > "$work/stdout" 2> "$work/stderr"; then
        echo "Скрипт завершился ошибкой: $1" >&2
        cat "$work/stderr" >&2
        exit 1
      fi
      diff -u -- <(printf '%s\n' "$2") "$work/stdout"
      [[ ! -s "$work/stderr" ]] || { echo 'При успехе stderr должен быть пуст.' >&2; exit 1; }
    }
    check_count "$work/two errors.log" 2
    check_count "$work/zero.log" 0
    check_count "$work/empty.log" 0
    set +e
    timeout 5s bash ./count-errors.sh "$work/missing.log" > "$work/stdout" 2> "$work/stderr"
    status=$?
    set -e
    [[ $status == 2 && -s "$work/stderr" && ! -s "$work/stdout" ]] || { echo 'Для отсутствующего файла нужны код 2, диагностика в stderr и пустой stdout.' >&2; exit 1; }
    set +e
    timeout 5s bash ./count-errors.sh > "$work/stdout" 2> "$work/stderr"
    status=$?
    set -e
    [[ $status == 2 && -s "$work/stderr" && ! -s "$work/stdout" ]] || { echo 'Без аргументов нужны код 2, диагностика в stderr и пустой stdout.' >&2; exit 1; }
    echo 'Зачёт: два совпадения, ноль совпадений, пустой журнал, отсутствующий файл и пропущенный аргумент.'
    ;;
  *) echo 'Использование: bash bash.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
