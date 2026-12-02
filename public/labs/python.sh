#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then
  echo 'Использование: bash python.sh setup|check ПУТЬ' >&2
  exit 2
fi

case $action in
  setup)
    umask 077
    mkdir -- "$workspace"
    printf '%s\n' '# Напиши функцию main или сделай исполняемый модуль.' > "$workspace/summarize.py"
    printf '%s\n' '{"service":"api","status":503}' '{"service":"worker","status":200}' '{"service":"api","status":502}' > "$workspace/events.jsonl"
    ;;
  check)
    cd -- "$workspace"
    [[ -f summarize.py ]] || { echo 'Нужен файл summarize.py.' >&2; exit 1; }
    work=$(mktemp -d)
    trap 'rm -rf -- "$work"' EXIT
    printf '%s\n' '{"service":"web","status":599}' '{"service":"db","status":500}' '{"service":"web","status":404}' '{"service":"web","status":503}' '{"service":"api","status":600}' > "$work/service events.jsonl"
    printf '%s\n' '{"service":"web","status":200}' '{"service":"api","status":499}' > "$work/success.jsonl"
    printf '%s\n' '{"service":"web","status":500}' '{broken}' > "$work/broken.jsonl"
    verify_json() {
      timeout 5s python3 ./summarize.py "$1" > "$work/stdout" 2> "$work/stderr" || { cat "$work/stderr" >&2; return 1; }
      [[ ! -s "$work/stderr" ]] || { echo 'При успехе stderr должен быть пуст.' >&2; return 1; }
      python3 - "$work/stdout" "$2" <<'PY'
import json
import sys
with open(sys.argv[1], encoding="utf-8") as output:
    observed = json.load(output)
expected = json.loads(sys.argv[2])
if type(observed) is not dict or any(type(value) is not int for value in observed.values()) or observed != expected:
    raise SystemExit(f"Ожидалось {expected!r}, получено {observed!r}")
PY
    }
    verify_json "$work/service events.jsonl" '{"db":1,"web":2}'
    verify_json "$work/success.jsonl" '{}'
    set +e
    timeout 5s python3 ./summarize.py "$work/broken.jsonl" > "$work/stdout" 2> "$work/stderr"
    status=$?
    set -e
    [[ $status == 2 && -s "$work/stderr" && ! -s "$work/stdout" ]] || { echo 'Некорректный JSON требует кода 2, диагностики в stderr и пустого stdout.' >&2; exit 1; }
    echo 'Зачёт: разбивка 5xx по сервисам, пустая сводка, повреждённая строка.'
    ;;
  *) echo 'Использование: bash python.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
