#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
task=${2:-}
workspace=${3:-}
usage() { echo 'Использование: bash networks-drills.sh setup|check ЗАДАНИЕ ПАПКА' >&2; exit 2; }
[[ -n "$workspace" ]] || usage
case "$task" in
  normalize-cidr|split-cidr|detect-overlap|select-route|summarize-routes|dual-stack|check-gateway|compare-plans|loopback-tcp) ;;
  *) usage ;;
esac
case "$action" in
  setup)
    mkdir -- "$workspace"
    printf '# Напиши решение в этом файле. Вход и формат результата описаны в задании.\n' > "$workspace/solution.py"
    ;;
  check)
    cd -- "$workspace"
    python3 - "$task" <<'PY'
import ipaddress as ip
import json
from pathlib import Path
import socket
import subprocess
import sys

def check(data, expected, port=None):
    command = [sys.executable, str(Path("solution.py").resolve())]
    if port is not None:
        command.append(str(port))
    result = subprocess.run(command, input=json.dumps(data), text=True, capture_output=True, timeout=4)
    if result.returncode:
        raise ValueError(result.stderr.strip() or f"Код выхода: {result.returncode}")
    try:
        observed = json.loads(result.stdout)
    except ValueError:
        raise ValueError("В stdout ожидался один JSON-результат.") from None
    if json.dumps(observed, sort_keys=True) != json.dumps(expected, sort_keys=True):
        raise ValueError(f"Получено: {observed!r}. Ожидалось: {expected!r}.")

def verify(task):
    if task == "normalize-cidr":
        check(["10.20.3.8/24", "172.19.1.255/25", "192.0.2.15/32"], ["10.20.3.0/24", "172.19.1.128/25", "192.0.2.15/32"])
        check(["192.0.2.127/26"], ["192.0.2.64/26"])
    elif task == "split-cidr":
        for network, prefix in [("10.33.0.0/25", 27), ("192.0.2.64/26", 28)]:
            check({"network": network, "prefix": prefix}, [str(n) for n in ip.ip_network(network).subnets(new_prefix=prefix)])
    elif task == "detect-overlap":
        check(["10.0.0.0/24","10.0.0.128/25","10.0.1.0/24","10.0.0.224/27"], [[0,1],[0,3],[1,3]])
        check(["192.0.2.0/26","192.0.2.64/26"], [])
    elif task == "select-route":
        routes = [{"cidr":"0.0.0.0/0","via":"wan"},{"cidr":"10.0.0.0/8","via":"corp"},{"cidr":"10.4.1.0/24","via":"lab"}]
        check({"ip":"10.4.1.9","routes":routes}, "lab")
        check({"ip":"10.4.2.9","routes":routes}, "corp")
        check({"ip":"192.0.2.8","routes":routes[1:]}, None)
    elif task == "summarize-routes":
        check(["10.8.1.128/25","10.8.1.0/25","10.8.2.0/24"], ["10.8.1.0/24","10.8.2.0/24"])
        check(["192.0.2.32/27","192.0.2.0/27","192.0.2.128/27"], ["192.0.2.0/26","192.0.2.128/27"])
    elif task == "dual-stack":
        check({"networks":["10.0.0.0/8","2001:db8:abcd::/48"],"addresses":["10.1.2.3","192.0.2.1","2001:db8:abcd::2","2001:db8:ffff::1"]}, [True,False,True,False])
        check({"networks":["2001:db8::/32"],"addresses":["10.0.0.1","2001:db8:3::1"]}, [False,True])
    elif task == "check-gateway":
        for gateway, expected in [("192.0.2.1",True),("192.0.2.127",False),("192.0.2.0",False),("192.0.2.128",False),("192.0.2.25",False)]:
            check({"interface":"192.0.2.25/25","gateway":gateway}, expected)
    elif task == "compare-plans":
        check({"old":{"api":"10.8.0.0/24","db":"10.8.1.0/24","cache":"10.8.2.0/24"},"new":{"api":"10.8.0.0/24","db":"10.8.3.0/24","jobs":"10.8.4.0/24"}}, {"added":["jobs"],"removed":["cache"],"moved":["db"]})
        check({"old":{},"new":{}}, {"added":[],"removed":[],"moved":[]})
    elif task == "loopback-tcp":
        with socket.socket() as listener:
            listener.bind(("127.0.0.1",0))
            port = listener.getsockname()[1]
            check(None, False, port)
            listener.listen(2)
            check(None, True, port)

try:
    verify(sys.argv[1])
except (ValueError, OSError, subprocess.TimeoutExpired) as exc:
    raise SystemExit(str(exc)) from None
print("Зачёт: сетевые результаты соответствуют проверке.")
PY
    ;;
  *) usage ;;
esac
