#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then
  echo 'Использование: bash processes.sh setup|check ПУТЬ' >&2
  exit 2
fi

case $action in
  setup)
    umask 077
    mkdir -- "$workspace"
    cat > "$workspace/worker.sh" <<'WORKER'
#!/usr/bin/env bash
set -u
audit() {
  if [[ -n ${SATL_LAB_TRACE:-} ]]; then
    printf "%s %s\n" "$1" "$$" >> "$SATL_LAB_TRACE"
  fi
}
trap 'printf "STOP %s\n" "$2" >> "$1"; audit stopped; exit 0' TERM
audit started
printf "READY %s\n" "$2" >> "$1"
while :; do
  sleep 0.1
done
WORKER
    printf '%s\n' '#!/usr/bin/env bash' '# Напиши управление дочерним процессом здесь.' > "$workspace/shutdown.sh"
    ;;
  check)
    cd -- "$workspace"
    work=$(mktemp -d)
    trap 'rm -rf -- "$work"' EXIT
    for name in 'job one' 'job two'; do
      log="$work/$name.log"
      trace="$work/$name.trace"
      if ! SATL_LAB_TRACE="$trace" timeout -k 1s 5s bash ./shutdown.sh "$log" "$name"; then
        echo 'Сценарий остановки завершился ошибкой или превысил лимит.' >&2
        exit 1
      fi
      [[ -f "$log" ]] || { echo 'Воркер не создал журнал.' >&2; exit 1; }
      diff -u -- <(printf 'READY %s\nSTOP %s\n' "$name" "$name") "$log"
      [[ -f "$trace" ]] || { echo 'Нужны запуск и остановка worker.sh.' >&2; exit 1; }
      read -r _ pid < "$trace"
      [[ "$pid" =~ ^[1-9][0-9]*$ ]] || { echo 'В журнале запуска нет PID.' >&2; exit 1; }
      diff -u -- <(printf 'started %s\nstopped %s\n' "$pid" "$pid") "$trace"
      if kill -0 "$pid" 2>/dev/null; then
        echo 'Дождись завершения дочернего процесса через wait.' >&2
        exit 1
      fi
    done
    echo 'Зачёт: воркер подтвердил готовность и обработал сигнал TERM.'
    ;;
  *) echo 'Использование: bash processes.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
