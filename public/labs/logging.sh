#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
[[ -n "$workspace" ]] || { echo 'Использование: bash logging.sh setup|check ПАПКА' >&2; exit 2; }
case "$action" in
  setup)
    mkdir -- "$workspace"
    printf '# Реализуй Python CLI по условию лаборатории.\n' > "$workspace/correlate.py"
    ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
import json
import subprocess
import sys
import tempfile
from pathlib import Path
with tempfile.TemporaryDirectory() as root:
    for marker in ("order-a", "payment-with-retry"):
        rows = [
            {"time":30,"trace_id":marker,"service":"db","level":"ERROR"},
            {"time":15,"trace_id":"unrelated","service":"api","level":"INFO"},
            {"time":20,"trace_id":marker,"service":"gateway","level":"INFO"},
            {"time":10,"trace_id":marker,"service":"api","level":"INFO"}
        ]
        path = Path(root) / "mixed log.ndjson"
        path.write_text("\n".join(map(json.dumps, rows))+"\n", encoding="utf-8")
        result = subprocess.run([sys.executable,"correlate.py",str(path),marker],text=True,capture_output=True,timeout=4)
        if result.returncode or [json.loads(row) for row in result.stdout.splitlines()] != [rows[3],rows[2],rows[0]]:
            raise SystemExit("Хронология должна содержать только нужный trace_id в порядке time.")
    bad = Path(root) / "invalid.ndjson"
    bad.write_text(json.dumps(rows[0])+"\n{bad}\n",encoding="utf-8")
    result = subprocess.run([sys.executable,"correlate.py",str(bad),marker],text=True,capture_output=True,timeout=4)
    if result.returncode != 2 or result.stdout or not result.stderr.strip():
        raise SystemExit("При битой строке ожидаются код 2, пустой stdout и сообщение в stderr.")
print("Зачёт: проверены два trace_id и ошибка парсинга.")
PY
    ;;
  *) exit 2 ;;
esac
