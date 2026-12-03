#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
context=${1:-}
mode=${2:-}
if [[ -z "$context" || ( "$mode" != readiness && "$mode" != istio ) ]]; then
  echo 'Использование: bash kubernetes.sh ИМЯ_ТЕСТОВОГО_КОНТЕКСТА readiness|istio' >&2
  exit 2
fi
kubectl --context "$context" cluster-info >/dev/null
if [[ "$mode" == istio ]]; then
  istioctl --context "$context" version
fi
ns=$(kubectl --context "$context" create -f - -o jsonpath='{.metadata.name}' <<'JSON'
{"apiVersion":"v1","kind":"Namespace","metadata":{"generateName":"satl-polaris-"}}
JSON
)
trap 'kubectl --context "$context" delete ns "$ns" --wait=false' EXIT
k=(kubectl --context "$context" -n "$ns")
if [[ "$mode" == istio ]]; then
  kubectl --context "$context" label namespace "$ns" istio-injection=enabled
fi
"${k[@]}" apply -f kubernetes.yaml
"${k[@]}" rollout status deployment/polaris --timeout=180s
"${k[@]}" wait --for=jsonpath='{.status.disruptionsAllowed}'=1 pdb/polaris --timeout=60s
if [[ "$mode" == istio ]]; then
  "${k[@]}" get pods -l app=polaris -o jsonpath='{.items[*].spec.containers[*].name}' | grep -qw istio-proxy
  "${k[@]}" apply -f - <<'YAML'
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: secure-workloads
spec:
  mtls:
    mode: STRICT
YAML
  "${k[@]}" run mesh-probe --image=busybox:1.37 --restart=Never --command -- sleep 300
  "${k[@]}" wait --for=condition=Ready pod/mesh-probe --timeout=120s
  "${k[@]}" exec mesh-probe -c mesh-probe -- wget -T 5 -qO- http://polaris
  "${k[@]}" run probe --image=busybox:1.37 --restart=Never --overrides='{"metadata":{"annotations":{"sidecar.istio.io/inject":"false"}}}' -- wget -T 5 -qO- http://polaris
  "${k[@]}" wait --for=jsonpath='{.status.phase}'=Failed pod/probe --timeout=90s
  "${k[@]}" get pod probe -o jsonpath='{.status.containerStatuses[0].state.terminated.exitCode}' | grep -qx 1
  istioctl --context "$context" proxy-status
else
  "${k[@]}" run probe --image=busybox:1.37 --restart=Never -- wget -T 5 -qO- http://polaris
  "${k[@]}" wait --for=jsonpath='{.status.phase}'=Succeeded pod/probe --timeout=90s
fi
"${k[@]}" get deployments,pdb,svc
