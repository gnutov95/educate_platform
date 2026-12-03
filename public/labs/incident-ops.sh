#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
[[ -n "$workspace" ]] || { echo 'Использование: bash incident-ops.sh setup|check ПАПКА' >&2; exit 2; }
case "$action" in
  setup) mkdir -- "$workspace"; printf '# Реализуй сбор доказательств восстановления.\n' > "$workspace/verify.py" ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
import json
import subprocess
import sys
cases=[
    ({"restored_after":110,"checks":[{"at":80,"name":"checkout","ok":True},{"at":120,"name":"queue","ok":True},{"at":130,"name":"checkout","ok":True}]}, {"closed":True,"pending":[]}),
    ({"restored_after":20,"checks":[{"at":19,"name":"checkout","ok":True},{"at":22,"name":"queue","ok":True}]}, {"closed":False,"pending":["checkout"]}),
    ({"restored_after":20,"checks":[{"at":22,"name":"checkout","ok":True},{"at":24,"name":"checkout","ok":False},{"at":23,"name":"queue","ok":True}]}, {"closed":False,"pending":["checkout"]}),
    ({"restored_after":20,"checks":[]}, {"closed":False,"pending":["checkout","queue"]})
]
for payload,expected in cases:
    result=subprocess.run([sys.executable,"verify.py"],input=json.dumps(payload),text=True,capture_output=True,timeout=4)
    if result.returncode or not result.stdout.strip():
        raise SystemExit(result.stderr or "Ожидается JSON-результат с closed и pending.")
    try:
        actual=json.loads(result.stdout)
    except ValueError:
        raise SystemExit("Некорректный JSON.") from None
    if json.dumps(actual,sort_keys=True)!=json.dumps(expected,sort_keys=True):
        raise SystemExit(f"Ожидалось {expected!r}, получено {actual!r}.")
print("Зачёт: восстановление подтверждается свежими последними проверками каждого сценария.")
PY
    ;;
  *) exit 2 ;;
esac
