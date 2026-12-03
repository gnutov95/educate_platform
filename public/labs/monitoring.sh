#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
[[ -n "$workspace" ]] || { echo 'Использование: bash monitoring.sh setup|check ПАПКА' >&2; exit 2; }
case "$action" in
  setup) mkdir -- "$workspace"; printf '# Реализуй экспорт снимка счётчиков.\n' > "$workspace/export.py" ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
import json
import re
import subprocess
import sys
cases=[
    ({"api":{"200":10,"503":2},"jobs":{"200":5}},
     {("api","200"):10,("api","503"):2,("jobs","200"):5}),
    ({"edge":{"200":0,"504":16}}, {("edge","200"):0,("edge","504"):16}),
]
line=re.compile(r'^satl_http_requests_total\{([^}]+)\}\s+(\d+)$')
labels=re.compile(r'([a-z]+)="([a-zA-Z0-9_-]+)"')
for data,expected in cases:
    result=subprocess.run([sys.executable,"export.py"],input=json.dumps(data),text=True,capture_output=True,timeout=4)
    if result.returncode:
        raise SystemExit(result.stderr or "Экспортёр завершился ошибкой.")
    actual={}
    lines = result.stdout.splitlines()
    if not lines or lines[0] != "# TYPE satl_http_requests_total counter":
        raise SystemExit("Первая строка должна объявлять тип counter.")
    for raw in lines[1:]:
        match=line.fullmatch(raw)
        if not match:
            raise SystemExit(f"Ожидалась строка с метрикой: {raw!r}")
        parts=match[1].split(",")
        pairs=[labels.fullmatch(part) for part in parts]
        if len(pairs) != 2 or any(pair is None for pair in pairs):
            raise SystemExit(f"Ожидались две метки: {raw!r}")
        attrs=dict(pair.groups() for pair in pairs)
        if set(attrs)!={"service","code"}:
            raise SystemExit(f"Некорректный набор меток: {raw!r}")
        key=(attrs["service"],attrs["code"])
        if key in actual:
            raise SystemExit(f"Повтор временного ряда: {key!r}")
        actual[key]=int(match[2])
    if actual!=expected:
        raise SystemExit(f"Полученные ряды {actual!r} не совпадают с {expected!r}.")
print("Зачёт: экспозиция counter, набор меток, значения и уникальность рядов проверены.")
PY
    ;;
  *) exit 2 ;;
esac
