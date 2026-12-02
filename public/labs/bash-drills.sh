#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
exercise=${2:-}
workspace=${3:-}
usage() { echo 'Использование: bash bash-drills.sh setup|check ИДЕНТИФИКАТОР ПУТЬ' >&2; exit 2; }
[[ -n "$workspace" ]] || usage
case "$exercise" in
  preserve-args|validate-port|count-states|pipeline-status|bounded-retry|cli-options|publish-file|batch-status|cleanup-temp) ;;
  *) usage ;;
esac

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    printf '#!/usr/bin/env bash\n# Напиши решение здесь.\n' > solution.sh
    case "$exercise" in
      pipeline-status)
        cat > producer.sh <<'SCRIPT'
#!/usr/bin/env bash
printf 'alpha\nbeta\n'
[[ $1 == good ]] || { echo 'source unavailable' >&2; exit 1; }
SCRIPT
        ;;
      bounded-retry)
        cat > probe.sh <<'SCRIPT'
#!/usr/bin/env bash
set -euo pipefail
state=$1
count=0
if [[ -s "$state" ]]; then read -r count < "$state"; fi
printf '%s\n' "$((count+1))" > "$state"
(( count+1 >= $2 ))
SCRIPT
        ;;
      cleanup-temp)
        cat > worker.sh <<'SCRIPT'
#!/usr/bin/env bash
set -euo pipefail
[[ -d "$1" && $(basename "$1") == job.* ]] || exit 3
printf 'started\n' > "$1/result"
if [[ $2 == fail ]]; then exit 7; fi
SCRIPT
        ;;
    esac
    ;;
  check)
    cd -- "$workspace"
    work=$(mktemp -d)
    trap 'rm -rf -- "$work"' EXIT
    run() {
      local expected=$1 status=0
      shift
      timeout -k 1s 5s bash ./solution.sh "$@" > "$work/out" 2> "$work/err" || status=$?
      [[ $status == "$expected" ]] || { echo "Код выхода $status вместо $expected." >&2; return 1; }
    }
    out() { diff -u -- - "$work/out"; }
    verify() {
      case "$exercise" in
        preserve-args)
          run 0 'east zone' '' '--dry-run' && printf '1=east zone\n2=\n3=--dry-run\n' | out &&
            run 0 'node *' && printf '1=node *\n' | out
          ;;
        validate-port)
          PORT='' run 0 && printf '8080\n' | out &&
            PORT=65535 run 0 && printf '65535\n' | out &&
            PORT=65536 run 2 && [[ ! -s "$work/out" && -s "$work/err" ]] &&
            PORT='80http' run 2 && [[ ! -s "$work/out" && -s "$work/err" ]]
          ;;
        count-states)
          printf 'ready\nnot-ready\nready\nready\n' > "$work/states"
          : > "$work/empty"
          run 0 "$work/states" && printf '3\n' | out &&
            run 0 "$work/empty" && printf '0\n' | out
          ;;
        pipeline-status)
          run 0 good && printf '2\n' | out &&
            run 1 partial && [[ ! -s "$work/out" && -s "$work/err" ]]
          ;;
        bounded-retry)
          run 0 "$work/transient" 2 && printf '2\n' | diff -u -- - "$work/transient" &&
            run 1 "$work/permanent" 9 && printf '3\n' | diff -u -- - "$work/permanent"
          ;;
        cli-options)
          run 0 && printf 'target=local verbose=0\n' | out &&
            run 0 -v -n 'edge zone' && printf 'target=edge zone verbose=1\n' | out &&
            run 2 -x && [[ ! -s "$work/out" && -s "$work/err" ]]
          ;;
        publish-file)
          printf 'old\n' > "$work/live"
          printf 'new\n' > "$work/candidate"
          : > "$work/empty"
          run 1 "$work/empty" "$work/live" && printf 'old\n' | diff -u -- - "$work/live" &&
            run 0 "$work/candidate" "$work/live" && cmp "$work/candidate" "$work/live" &&
            run 1 "$work/missing" "$work/live" && cmp "$work/candidate" "$work/live"
          ;;
        batch-status)
          printf 'api ready\nworker failed\nweb ready\n' > "$work/mixed"
          printf 'edge ready\nproxy ready\n' > "$work/healthy"
          run 1 "$work/mixed" && printf 'api: ready\nworker: failed\nweb: ready\n' | out &&
            run 0 "$work/healthy" && printf 'edge: ready\nproxy: ready\n' | out
          ;;
        cleanup-temp)
          mkdir "$work/scratch"
          run 0 "$work/scratch" ok && [[ -z $(ls -A "$work/scratch") ]] &&
            run 7 "$work/scratch" fail && [[ -z $(ls -A "$work/scratch") ]]
          ;;
      esac
    }
    if ! verify; then echo 'Результат пока не соответствует условию.' >&2; exit 1; fi
    echo 'Зачёт: сценарии проверены.'
    ;;
  *) usage ;;
esac
