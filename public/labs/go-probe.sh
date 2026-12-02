#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then echo 'Использование: bash go-probe.sh setup|check ПУТЬ' >&2; exit 2; fi

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    printf 'module satl.example/probe\n\ngo 1.22\n' > go.mod
    printf 'package main\n\nfunc main() {}\n' > main.go
    ;;
  check)
    cd -- "$workspace"
    work=$(mktemp -d)
    server=''
    cleanup() {
      if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true; fi
      rm -rf -- "$work"
    }
    trap cleanup EXIT
    GOPROXY=off GOTOOLCHAIN=local go build -buildvcs=false -o "$work/probe" .
    python3 - "$work/port" <<'PY' &
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import time

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/slow":
            time.sleep(6)
        code = {"/ok": 204, "/busy": 503, "/slow": 200}.get(self.path, 404)
        self.send_response(code)
        self.end_headers()
    def log_message(self, *args):
        pass

with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as httpd:
    Path(sys.argv[1]).write_text(str(httpd.server_port), encoding="ascii")
    httpd.serve_forever()
PY
    server=$!
    for ((i=0;i<60;i++)); do
      [[ -s "$work/port" ]] && break
      sleep 0.05
    done
    [[ -s "$work/port" ]] || { echo 'Не удалось запустить тестовый HTTP-сервер.' >&2; exit 1; }
    base="http://127.0.0.1:$(cat "$work/port")"
    probe() {
      local expected=$1 path=$2 status=0
      timeout -k 1s 4s "$work/probe" "$base/$path" > "$work/out" 2> "$work/err" || status=$?
      [[ "$status" == "$expected" ]] || { echo "Для /$path ожидается код $expected, получен $status." >&2; exit 1; }
    }
    probe 0 ok
    diff -u -- <(printf 'status=204\n') "$work/out"
    probe 1 busy
    diff -u -- <(printf 'status=503\n') "$work/out"
    probe 2 slow
    [[ ! -s "$work/out" && -s "$work/err" ]] || { echo 'Ошибка ожидания должна писаться в stderr без HTTP-статуса.' >&2; exit 1; }
    echo 'Зачёт: CLI различает 204, 503 и превышение дедлайна.'
    ;;
  *) echo 'Использование: bash go-probe.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
