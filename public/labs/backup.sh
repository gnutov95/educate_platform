#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
workspace=${2:-}
usage() { echo 'Использование: bash backup.sh setup|check ПАПКА' >&2; exit 2; }
[[ -n "$workspace" ]] || usage
case "$action" in
  setup)
    mkdir -- "$workspace"
    cat > "$workspace/snapshot.sql" <<'SQL'
BEGIN;
CREATE TABLE orders(id INTEGER PRIMARY KEY, amount INTEGER NOT NULL CHECK(amount>0));
INSERT INTO orders VALUES (101,1200),(102,4000),(105,2600);
CREATE INDEX orders_amount ON orders(amount);
COMMIT;
SQL
    ;;
  check)
    cd -- "$workspace"
    python3 - <<'PY'
from contextlib import closing
from pathlib import Path
import sqlite3

if not Path("restored.db").is_file():
    raise SystemExit("Создай отдельный файл restored.db.")
try:
    with closing(sqlite3.connect("file:restored.db?mode=ro", uri=True)) as db:
        if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise ValueError("База не прошла integrity_check.")
        if db.execute("SELECT id, amount FROM orders ORDER BY id").fetchall() != [(101,1200),(102,4000),(105,2600)]:
            raise ValueError("В восстановленной базе отсутствуют ожидаемые заказы.")
        indexes = db.execute("PRAGMA index_list('orders')").fetchall()
        if not any(row[1] == "orders_amount" for row in indexes):
            raise ValueError("Нет ожидаемого индекса orders_amount.")
except (sqlite3.Error, ValueError) as exc:
    raise SystemExit(str(exc)) from None
if not Path("snapshot.sql").is_file():
    raise SystemExit("Исходный снимок должен сохраниться.")
print("Зачёт: данные, индекс и целостность подтверждены.")
PY
    ;;
  *) usage ;;
esac
