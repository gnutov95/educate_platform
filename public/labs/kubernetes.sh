#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
[[ -n "$workspace" ]] || { echo 'Использование: bash kubernetes.sh setup|check ПАПКА' >&2; exit 2; }
case "$action" in
  setup)
    mkdir -- "$workspace"
    cat > "$workspace/deployment.json" <<'JSON'
{
  "apiVersion": "apps/v1",
  "kind": "Deployment",
  "metadata": {"name": "catalog"},
  "spec": {
    "replicas": 1,
    "selector": {"matchLabels": {"app": "catalog"}},
    "template": {"metadata": {"labels": {"app": "old-catalog"}},
      "spec": {"containers": [{"name": "api", "image": "example.invalid/catalog:1.4", "ports": [{"name":"http","containerPort":8080}]}]}
    }
  }
}
JSON
    cat > "$workspace/service.json" <<'JSON'
{"apiVersion":"v1","kind":"Service","metadata":{"name":"catalog"},
 "spec":{"selector":{"app":"catalog"},"ports":[{"port":80,"targetPort":"web"}]}}
JSON
    ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
import json
from pathlib import Path

def manifest(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

def require(ok, message):
    if not ok:
        raise ValueError(message)

try:
    deployment, service = manifest("deployment.json"), manifest("service.json")
    require((deployment["apiVersion"], deployment["kind"]) == ("apps/v1", "Deployment"), "Нужен Deployment apps/v1.")
    require((service["apiVersion"], service["kind"]) == ("v1", "Service"), "Нужен Service v1.")
    template = deployment["spec"]["template"]
    labels = template["metadata"]["labels"]
    selector = deployment["spec"]["selector"]
    require(deployment["spec"]["replicas"] == 2, "Нужны две реплики.")
    require(selector == {"matchLabels":{"app":"catalog"}}, "Сохрани селектор Deployment.")
    require(all(labels.get(key)==value for key,value in selector["matchLabels"].items()), "Шаблон не совпадает с селектором Deployment.")
    rule = service["spec"]
    require(rule.get("selector") and all(labels.get(key)==value for key,value in rule["selector"].items()), "Service не выбирает шаблон Pod.")
    require(rule.get("type","ClusterIP")=="ClusterIP", "Сервис должен оставаться внутренним ClusterIP.")
    api, = (item for item in template["spec"]["containers"] if item["name"]=="api")
    port, = (item for item in api["ports"] if item["containerPort"]==8080)
    require(any(item["port"]==80 and item["targetPort"] in (8080,port.get("name")) and item.get("protocol","TCP")=="TCP" for item in rule["ports"]), "Service port 80 должен вести на TCP 8080.")
    probe = api["readinessProbe"]["httpGet"]
    require(probe["path"]=="/ready" and probe["port"] in (8080,port.get("name")), "Readiness должна проверять /ready на 8080.")
except (OSError, KeyError, TypeError, ValueError) as error:
    raise SystemExit(f"Манифесты не соответствуют контракту: {error}") from None
print("Зачёт: согласованы селекторы, порты, реплики и readiness.")
PY
    ;;
  *) exit 2 ;;
esac
