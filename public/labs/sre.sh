#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
[[ -n "$workspace" ]] || { echo 'Использование: bash sre.sh setup|check ПАПКА' >&2; exit 2; }
case "$action" in
  setup) mkdir -- "$workspace"; printf '# Реализуй CLI для бюджета ошибок.\n' > "$workspace/budget.py" ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
import json
import subprocess
import sys
cases = [
    ({"total":10000,"bad":7,"allowance_ppm":1000}, {"allowed":10,"remaining":3,"breached":False}),
    ({"total":7200,"bad":10,"allowance_ppm":1000}, {"allowed":7,"remaining":-3,"breached":True}),
    ({"total":1000,"bad":1,"allowance_ppm":1000}, {"allowed":1,"remaining":0,"breached":False}),
    ({"total":0,"bad":0,"allowance_ppm":1000}, None),
]
for values, expected in cases:
    result=subprocess.run([sys.executable,"budget.py"],input=json.dumps(values),text=True,capture_output=True,timeout=4)
    if result.returncode or not result.stdout.strip():
        raise SystemExit("Ожидается один JSON-результат и код 0.")
    try:
        actual = json.loads(result.stdout)
    except ValueError:
        raise SystemExit("stdout не является JSON.") from None
    if json.dumps(actual,sort_keys=True)!=json.dumps(expected,sort_keys=True):
        raise SystemExit(f"Для {values!r} ожидалось {expected!r}, получено {actual!r}.")
print("Зачёт: нормальное окно, превышение, граница и отсутствие трафика.")
PY
    ;;
  *) exit 2 ;;
esac
