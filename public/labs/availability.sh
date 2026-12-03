#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
[[ -n "$workspace" ]] || { echo 'Использование: bash availability.sh setup|check ПАПКА' >&2; exit 2; }
case "$action" in
  setup) mkdir -- "$workspace"; printf '# Реализуй клиент чтения с резервным источником.\n' > "$workspace/read.py" ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
import http.server
import subprocess
import sys
import threading
from contextlib import ExitStack

def launch(stack, status, payload):
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(status)
            self.end_headers()
            self.wfile.write(payload.encode())
        def log_message(self, *_):
            pass
    server=stack.enter_context(http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler))
    thread=threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    stack.callback(server.shutdown)
    return f"http://127.0.0.1:{server.server_port}/read"

with ExitStack() as stack:
    good=launch(stack,200,"primary\n")
    bad=launch(stack,503,"unavailable\n")
    reserve=launch(stack,200,"reserve\n")
    for first, second, expected in [(good,reserve,"primary\n"),(bad,reserve,"reserve\n"),(bad,bad,None)]:
        result=subprocess.run([sys.executable,"read.py",first,second],text=True,capture_output=True,timeout=4)
        if expected is None:
            if result.returncode!=2 or result.stdout or not result.stderr.strip():
                raise SystemExit("Оба backend недоступны: нужны код 2 и диагностика только в stderr.")
        elif result.returncode or result.stdout!=expected:
            raise SystemExit(f"Ожидалось {expected!r}, получено {result.stdout!r}.")
print("Зачёт: primary, failover и отказ обоих источников проверены на настоящих локальных HTTP-серверах.")
PY
    ;;
  *) exit 2 ;;
esac
