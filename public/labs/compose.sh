#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then echo 'Использование: bash compose.sh setup|check ПУТЬ' >&2; exit 2; fi

case "$action" in
  setup)
    mkdir -- "$workspace"
    cd -- "$workspace"
    cat > compose.yaml <<'YAML'
services:
  web:
    image: busybox:1.37
    command: ["sh", "-c", "mkdir -p /www && printf 'ready' > /www/ready && exec httpd -f -p 8080 -h /www"]
  probe:
    image: busybox:1.37
    command: ["sleep", "300"]
YAML
    ;;
  check)
    cd -- "$workspace"
    project="satl-check-${RANDOM}-$$"
    compose=(docker compose -p "$project" -f compose.yaml)
    "${compose[@]}" config --format json | python3 -c '
import json, sys
data = json.load(sys.stdin)
services = data.get("services", {})
web = services.get("web", {})
probe = services.get("probe", {})
if set(services) != {"web", "probe"}:
    sys.exit("Требуются сервисы web и probe.")
if probe.get("depends_on", {}).get("web", {}).get("condition") != "service_healthy":
    sys.exit("probe должен ожидать service_healthy от web.")
if not web.get("healthcheck", {}).get("test") or web["healthcheck"].get("disable"):
    sys.exit("Задай активный healthcheck.")
if any(service.get("ports") for service in services.values()):
    sys.exit("Проверка проходит по внутреннему DNS без публикации портов.")
'
    cleanup() { "${compose[@]}" down -t 1 >/dev/null 2>&1 || true; }
    trap cleanup EXIT
    "${compose[@]}" up -d --wait --wait-timeout 25
    observed=$("${compose[@]}" exec -T probe wget -Y off -q -T 3 -O - http://web:8080/ready)
    [[ $observed == ready ]] || { echo 'probe не получил ready по имени web.' >&2; exit 1; }
    echo 'Зачёт: Compose дождался готовности, probe получил ответ через внутренний DNS.'
    ;;
  *) echo 'Использование: bash compose.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
