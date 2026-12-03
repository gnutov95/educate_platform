#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
course=${2:-}
workspace=${3:-}
usage() { echo 'Использование: bash workflow.sh setup|check КУРС ПАПКА' >&2; exit 2; }
[[ -n "$workspace" ]] || usage
case "$course" in
  helm-kustomize|ansible|terraform|rabbitmq|artifact-repos|devsecops|vault|cloud|gitops) ;;
  *) usage ;;
esac
case "$action" in
  setup)
    mkdir -- "$workspace"
    printf '# Реализуй solution.py по контракту лаборатории.\n' > "$workspace/solution.py"
    ;;
  check)
    cd -- "$workspace"
    python3 - "$course" <<'PY'
import hashlib
import json
from pathlib import Path
import stat
import subprocess
import sys
import tempfile

solution = Path("solution.py").resolve()

def need(value, message):
    if not value:
        raise ValueError(message)

def run(work, data, *args, expected):
    result = subprocess.run([sys.executable, str(solution), *map(str,args)], cwd=work,
                            input=json.dumps(data), text=True, capture_output=True, timeout=5)
    need(result.returncode == 0, result.stderr.strip() or f"Ошибка выполнения: {result.returncode}.")
    try:
        actual = json.loads(result.stdout)
    except ValueError:
        raise ValueError("Ожидается один JSON-результат на stdout.") from None
    need(json.dumps(actual,sort_keys=True)==json.dumps(expected,sort_keys=True),
         f"Получено {actual!r}, ожидается {expected!r}.")

def verify(work, course):
    if course == "helm-kustomize":
        manifests=[
            {"kind":"Deployment","metadata":{"name":"api"},"spec":{"replicas":1}},
            {"kind":"Service","metadata":{"name":"api"}},
            {"kind":"Deployment","metadata":{"name":"worker"},"spec":{"replicas":1}}
        ]
        for wanted in (2,4):
            expected=[{**manifests[0],"spec":{"replicas":wanted}},*manifests[1:]]
            run(work,{"manifests":manifests,"name":"api","replicas":wanted},expected=expected)
    elif course == "ansible":
        destination=work/"host config.ini"
        destination.write_text("workers=1\n",encoding="utf-8")
        destination.chmod(0o644)
        for value in (3,7):
            payload={"path":str(destination),"content":f"workers={value}\n"}
            run(work,payload,expected={"changed":True})
            need(destination.read_text()==payload["content"],"Не установлено ожидаемое содержимое.")
            need(stat.S_IMODE(destination.stat().st_mode)==0o640,"Требуется режим 0640.")
            before=destination.stat().st_mtime_ns
            run(work,payload,expected={"changed":False})
            need(destination.stat().st_mtime_ns==before,"Повторный запуск переписал файл.")
        destination.chmod(0o666)
        run(work,payload,expected={"changed":True})
        need(stat.S_IMODE(destination.stat().st_mode)==0o640,"Повтор должен исправлять расхождение прав.")
    elif course == "terraform":
        changes=[
            {"address":"aws_db_instance.main","change":{"actions":["delete","create"]}},
            {"address":"aws_instance.old","change":{"actions":["delete"]}},
            {"address":"aws_instance.new","change":{"actions":["create"]}},
            {"address":"aws_s3_bucket.safe","change":{"actions":["update"]}},
            {"address":"aws_instance.canary","change":{"actions":["create","delete"]}}
        ]
        run(work,{"resource_changes":changes},expected={"delete":["aws_instance.old"],"replace":["aws_db_instance.main","aws_instance.canary"]})
        run(work,{"resource_changes":changes[2:4]},expected={"delete":[],"replace":[]})
    elif course == "rabbitmq":
        events=[
            {"delivery":1,"id":"order-a","store_ok":True},{"delivery":2,"id":"order-a","store_ok":True},
            {"delivery":3,"id":"order-b","store_ok":False},{"delivery":4,"id":"order-b","store_ok":True},
            {"delivery":5,"id":"order-c","store_ok":False}
        ]
        run(work,events,expected={"ack":[1,2,4],"retry":[3,5],"written":["order-a","order-b"]})
        run(work,[{"delivery":8,"id":"x","store_ok":False},{"delivery":9,"id":"x","store_ok":True}],expected={"ack":[9],"retry":[8],"written":["x"]})
    elif course == "artifact-repos":
        first=work/"release one.tar"
        second=work/"release two.tar"
        payload=(work.name+"\0payload").encode()
        first.write_bytes(payload)
        second.write_bytes(payload+b"damaged")
        records=[{"file":path.name,"sha256":hashlib.sha256(payload).hexdigest()} for path in (first,second)]
        records.append({"file":"missing.tar","sha256":records[0]["sha256"]})
        run(work,records,expected={"verified":["release one.tar"],"invalid":["missing.tar","release two.tar"]})
        second.write_bytes(payload)
        run(work,records[:2],expected={"verified":["release one.tar","release two.tar"],"invalid":[]})
    elif course == "devsecops":
        # Deliberately use fabricated scan findings and non-production artifacts.
        policy={"threshold":8,"now":100}
        findings=[{"id":"F-3","score":8,"exception_until":100},{"id":"F-1","score":9,"exception_until":101},
                  {"id":"F-2","score":7,"exception_until":None},{"id":"F-5","score":10,"exception_until":None}]
        run(work,{**policy,"findings":findings},expected={"allowed":False,"blocking":["F-3","F-5"]})
        run(work,{**policy,"findings":findings[:3],"now":99},expected={"allowed":True,"blocking":[]})
    elif course == "vault":
        records=[{"id":"db","issued":80,"ttl":30,"renewable":True},
                 {"id":"queue","issued":70,"ttl":30,"renewable":True},
                 {"id":"git","issued":80,"ttl":25,"renewable":False},
                 {"id":"api","issued":90,"ttl":90,"renewable":True}]
        run(work,{"now":100,"window":12,"leases":records},expected={"renew":["db"],"replace":["git","queue"]})
        run(work,{"now":90,"window":4,"leases":records},expected={"renew":[],"replace":[]})
    elif course == "cloud":
        nodes=[{"id":"a","zone":"z1","capacity":100,"ready":True},{"id":"b","zone":"z2","capacity":90,"ready":True},
               {"id":"c","zone":"z3","capacity":40,"ready":False},{"id":"d","zone":"z2","capacity":35,"ready":True}]
        run(work,{"nodes":nodes,"zone":"z2","required":110},expected={"remaining":100,"fits":False})
        run(work,{"nodes":nodes,"zone":"z1","required":125},expected={"remaining":125,"fits":True})
    elif course == "gitops":
        desired={"api":"sha256:new","worker":"sha256:steady","web":"sha256:web"}
        live={"api":"sha256:old","worker":"sha256:steady","legacy":"sha256:legacy"}
        run(work,{"desired":desired,"live":live},expected={"create":["web"],"update":["api"],"prune_candidates":["legacy"]})
        run(work,{"desired":desired,"live":desired},expected={"create":[],"update":[],"prune_candidates":[]})

try:
    with tempfile.TemporaryDirectory(prefix="satl-workflow-") as work:
        verify(Path(work),sys.argv[1])
except (ValueError, OSError, subprocess.TimeoutExpired) as exc:
    raise SystemExit(str(exc)) from None
print("Зачёт: лаборатория проверена на разных входных данных.")
PY
    ;;
  *) usage ;;
esac
