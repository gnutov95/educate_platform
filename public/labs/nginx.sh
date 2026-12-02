#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then echo 'Использование: bash nginx.sh setup|check ПУТЬ' >&2; exit 2; fi

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    cat > nginx.conf <<'CONF'
events {}
http {
    access_log off;
    server {
        listen 8081;
        location = /catalog { return 200 "blue\n"; }
    }
    server {
        listen 8082;
        location = /catalog { return 200 "green\n"; }
    }
    server {
        listen 8080;
        location = /catalog { proxy_pass http://127.0.0.1:8081; }
        location = /healthz { return 200 "ready\n"; }
    }
}
CONF
    ;;
  check)
    cd -- "$workspace"
    work=$(mktemp -d)
    suffix=$(basename "$work" | tr '[:upper:]' '[:lower:]')
    gateway="satl-nginx-$suffix"
    network="satl-net-$suffix"
    cleanup() {
      docker rm -f "$gateway" >/dev/null 2>&1 || true
      docker network rm "$network" >/dev/null 2>&1 || true
      rm -rf -- "$work"
    }
    trap cleanup EXIT
    docker network create --internal "$network" >/dev/null
    docker create --name "$gateway" --network "$network" --entrypoint nginx nginx:alpine -g 'daemon off;' >/dev/null
    docker cp nginx.conf "$gateway:/etc/nginx/nginx.conf"
    docker start "$gateway" >/dev/null
    if ! timeout -k 2s 20s docker run --rm --network "$network" busybox:1.37 sh -ec '
      endpoint="http://$1:8080"
      test "$(wget -Y off -T 2 -qO- "$endpoint/healthz")" = ready
      for i in 1 2 3 4 5 6; do
        wget -Y off -T 2 -qO- "$endpoint/catalog"
      done
    ' shell "$gateway" > "$work/out"; then
      docker logs "$gateway" >&2
      echo 'Запрос через gateway не прошёл.' >&2
      exit 1
    fi
    sort "$work/out" | diff -u <(printf 'blue\nblue\nblue\ngreen\ngreen\ngreen\n') - ||
      { echo 'Шесть запросов должны поровну попасть на два upstream.' >&2; exit 1; }
    echo 'Зачёт: действующий Nginx распределяет запросы и отдаёт healthz.'
    ;;
  *) echo 'Использование: bash nginx.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
