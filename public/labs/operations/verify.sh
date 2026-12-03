#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
profile=${1:-}
compose=(docker compose -p "${COMPOSE_PROJECT_NAME:-satl-operations}" -f compose.yaml)
expect() { [[ "$1" == *"$2"* ]] || { printf 'Ожидалось %s. Получено: %s\n' "$2" "$1" >&2; exit 1; }; }
probe() { "${compose[@]}" run --rm --no-deps probe "$@"; }
poll() {
  for ((attempt=0;attempt<60;attempt++)); do
    if "$@" >/dev/null 2>&1; then return; fi
    sleep 2
  done
  "$@"
}
case "$profile" in
  edge)
    "${compose[@]}" up -d edge
    probe wget -Y off -qO- http://edge/health >/dev/null
    token=$(date +%s%N)
    url="http://edge/news?run=$token"
    expect "$(probe wget -Y off -qSO- "$url" 2>&1)" 'X-Cache: MISS'
    expect "$(probe wget -Y off -qSO- "$url" 2>&1)" 'X-Cache: HIT'
    expect "$(probe wget -Y off -qSO- --header 'Authorization: learner-b' "$url" 2>&1)" 'X-Cache: BYPASS'
    expect "$(probe wget -Y off -qO- --header 'Authorization: learner-b' "$url")" 'learner-b'
    expect "$(probe wget -Y off -qO- "$url")" 'public'
    ;;
  dns)
    "${compose[@]}" up -d dns
    expect "$(probe nslookup -type=mx academy.test dns)" 'mx.academy.test'
    expect "$(probe nslookup -type=txt academy.test dns)" 'v=spf1 ip4:192.0.2.10 -all'
    expect "$(probe nslookup -type=txt _dmarc.academy.test dns)" 'v=DMARC1; p=none'
    expect "$(probe nslookup -type=txt rollout._domainkey.academy.test dns)" 'v=DKIM1'
    ;;
  databases)
    "${compose[@]}" up -d postgres mysql redis
    poll "${compose[@]}" exec -T postgres psql -U postgres -Atc 'SELECT 1'
    poll "${compose[@]}" exec -T mysql mysql -uroot -Nse 'SELECT 1'
    expect "$("${compose[@]}" exec -T postgres psql -U postgres -Atc 'SELECT count(*) FROM pg_stat_activity WHERE pid = pg_backend_pid()')" '1'
    expect "$("${compose[@]}" exec -T mysql mysql -uroot -Nse 'SELECT @@global.gtid_mode')" 'OFF'
    expect "$("${compose[@]}" exec -T redis redis-cli SET satl:sample polaris EX 20)" 'OK'
    expect "$("${compose[@]}" exec -T redis redis-cli GET satl:sample)" 'polaris'
    ;;
  lambda)
    "${compose[@]}" up -d lambda
    result=$(probe wget -Y off -qO- --post-data='{"Records":[{"messageId":"m1","body":"ok"},{"messageId":"m2","body":""}]}' http://lambda:8080/2015-03-31/functions/function/invocations)
    expect "$result" 'm2'
    if [[ "$result" == *m1* ]]; then exit 1; fi
    ;;
  clean)
    "${compose[@]}" --profile '*' down --volumes --remove-orphans
    ;;
  *) echo 'Использование: bash verify.sh edge|dns|databases|lambda|clean' >&2; exit 2 ;;
esac
printf 'Готово: %s\n' "$profile"
