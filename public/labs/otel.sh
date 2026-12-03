#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
[[ -n "$workspace" ]] || { echo 'Использование: bash otel.sh setup|check ПАПКА' >&2; exit 2; }
case "$action" in
  setup) mkdir -- "$workspace"; printf '# Реализуй отчёт по спанам OTLP.\n' > "$workspace/spans.py" ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
import json
import subprocess
import sys
a="47e45b16f22a9a0123456789abcdef01"
b="a012b1046d2abab123456789acde5421"
data={"resourceSpans":[
    {"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"gateway"}}]},"scopeSpans":[
        {"spans":[{"traceId":a,"spanId":"0102030405060708","name":"ingress","startTimeUnixNano":"1000000","endTimeUnixNano":"11000000"},
                  {"traceId":b,"spanId":"1111111111111111","name":"other","startTimeUnixNano":"0","endTimeUnixNano":"2000000"}]}]},
    {"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"orders"}}]},"scopeSpans":[
        {"spans":[{"traceId":a,"spanId":"a102030405060708","name":"SELECT","startTimeUnixNano":"3000000","endTimeUnixNano":"6000000"}]}]}
]}
for trace_id,expected in [(a,[{"service":"gateway","span":"ingress","duration_ms":10},{"service":"orders","span":"SELECT","duration_ms":3}]),(b,[{"service":"gateway","span":"other","duration_ms":2}]),("0"*32,[])]:
    result=subprocess.run([sys.executable,"spans.py",trace_id],input=json.dumps(data),text=True,capture_output=True,timeout=4)
    if result.returncode or not result.stdout.strip():
        raise SystemExit(result.stderr or "Ожидается JSON-массив для выбранного trace.")
    try:
        actual=json.loads(result.stdout)
    except ValueError:
        raise SystemExit("Некорректный JSON на stdout.") from None
    if actual!=expected:
        raise SystemExit(f"Ожидалось {expected!r}, получено {actual!r}.")
print("Зачёт: извлечены service.name, спаны и длительность из структуры OTLP.")
PY
    ;;
  *) exit 2 ;;
esac
