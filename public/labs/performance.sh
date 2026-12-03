#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
[[ -n "$workspace" ]] || { echo 'Использование: bash performance.sh setup|check ПАПКА' >&2; exit 2; }
case "$action" in
  setup) mkdir -- "$workspace"; printf '# Реализуй def decorate(events, lookup).\n' > "$workspace/solution.py" ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
try:
    from solution import decorate
except ImportError:
    raise SystemExit("Нужна функция decorate(events, lookup).") from None

for events in ([], ["api","db","api","web","db"], ["web"]*80 + ["edge"]*5 + ["web"]*12):
    calls=[]
    def lookup(key):
        calls.append(key)
        return key.upper()
    if list(decorate(iter(events),lookup)) != [key.upper() for key in events]:
        raise SystemExit("Результат и порядок событий должны сохраниться.")
    if calls != list(dict.fromkeys(events)):
        raise SystemExit("В каждой серии lookup должен вызываться ровно один раз для каждого ключа.")
print("Зачёт: результат совпадает, стоимость lookup уменьшена без тайминговых флуктуаций.")
PY
    ;;
  *) exit 2 ;;
esac
