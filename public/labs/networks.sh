#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
workspace=${2:-}
if [[ -z "$workspace" ]]; then
  echo 'Использование: bash networks.sh setup|check ПУТЬ' >&2
  exit 2
fi

case $action in
  setup)
    umask 077
    mkdir -- "$workspace"
    cat > "$workspace/topology.json" <<'JSON'
{
  "vpc": "10.42.0.0/24",
  "reserved": ["10.42.0.0/27", "10.42.0.128/26"],
  "minimum_hosts": {"api": 40, "worker": 20}
}
JSON
    printf '%s\n' '{"api":"","worker":""}' > "$workspace/allocation.json"
    ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
import ipaddress
import json

def fail(message):
    raise SystemExit(message)

try:
    with open("allocation.json", encoding="utf-8") as stream:
        allocation = json.load(stream)
    if not isinstance(allocation, dict) or set(allocation) != {"api", "worker"}:
        fail("Укажи ровно два поля: api и worker.")
    api, worker = (ipaddress.IPv4Network(allocation[key], strict=True) for key in ("api", "worker"))
except (OSError, ValueError, TypeError):
    fail("Нужны корректные IPv4-сети в CIDR с нулевыми битами хоста.")

vpc = ipaddress.IPv4Network("10.42.0.0/24")
reserved = [ipaddress.IPv4Network(value) for value in ("10.42.0.0/27", "10.42.0.128/26")]
for name, block, needed in [("api", api, 40), ("worker", worker, 20)]:
    if not block.subnet_of(vpc):
        fail(f"{name}: адресный блок выходит за пределы VPC.")
    if block.num_addresses - 2 < needed:
        fail(f"{name}: недостаточно доступных адресов.")
    if any(block.overlaps(existing) for existing in reserved):
        fail(f"{name}: пересечение с зарезервированной подсетью.")
if api.overlaps(worker):
    fail("Новые подсети пересекаются.")
print("Зачёт: оба сегмента помещаются в VPC, выделена нужная ёмкость, пересечений нет.")
PY
    ;;
  *) echo 'Использование: bash networks.sh setup|check ПУТЬ' >&2; exit 2 ;;
esac
