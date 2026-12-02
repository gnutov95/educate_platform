#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then
  echo 'Использование: bash protocols.sh setup|check ПУТЬ' >&2
  exit 2
fi

case $action in
  setup)
    umask 077
    mkdir -- "$workspace"
    cat > "$workspace/server.py" <<'PY'
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import sys

class Service(BaseHTTPRequestHandler):
    def do_GET(self):
        health = {"/health/live": 200, "/health/ready": int(sys.argv[2])}
        self.send_response(health.get(self.path, 404))
        self.end_headers()
        self.wfile.write(b"satl lab\n")

with HTTPServer(("127.0.0.1", 0), Service) as server:
    Path(sys.argv[1]).write_text(str(server.server_port), encoding="ascii")
    server.serve_forever()
PY
    printf '%s\n' '#!/usr/bin/env bash' '# Напиши проверку обоих HTTP-эндпоинтов.' > "$workspace/diagnose.sh"
    ;;
  check)
    cd -- "$workspace"
    work=$(mktemp -d)
    server_pid=''
    cleanup() {
      if [[ -n "$server_pid" ]]; then
        kill "$server_pid" 2>/dev/null || true
        wait "$server_pid" 2>/dev/null || true
      fi
      rm -rf -- "$work"
    }
    trap cleanup EXIT
    for ready in 503 200; do
      port_file="$work/port-$ready"
      python3 ./server.py "$port_file" "$ready" 2> "$work/server.log" &
      server_pid=$!
      for ((attempt=0; attempt<50; attempt++)); do
        [[ -s "$port_file" ]] && break
        sleep 0.05
      done
      [[ -s "$port_file" ]] || { cat "$work/server.log" >&2; exit 1; }
      NO_PROXY=127.0.0.1 no_proxy=127.0.0.1 timeout -k 1s 5s bash ./diagnose.sh "http://127.0.0.1:$(cat "$port_file")" > "$work/output"
      diff -u -- <(printf 'live=200\nready=%s\n' "$ready") "$work/output"
      kill "$server_pid"
      wait "$server_pid" 2>/dev/null || true
      server_pid=''
    done
    echo 'Зачёт: получены фактические статусы liveness и readiness в двух состояниях сервиса.'
    ;;
  *) echo 'Использование: bash protocols.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
