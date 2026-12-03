#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
task=${2:-}
workspace=${3:-}
usage() { echo 'Использование: bash backup-drills.sh setup|check ЗАДАНИЕ ПАПКА' >&2; exit 2; }
[[ -n "$workspace" ]] || usage
case "$task" in
  choose-snapshot|measure-rto|retention-dry-run|verify-backup-hash|scan-zip|copy-wal|verify-orders|transactional-repair|replay-until) ;;
  *) usage ;;
esac
case "$action" in
  setup)
    mkdir -- "$workspace"
    printf '# Реализуй инструмент по контракту задания.\n' > "$workspace/solution.py"
    ;;
  check)
    cd -- "$workspace"
    python3 - "$task" <<'PY'
from contextlib import closing, contextmanager
import hashlib
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import zipfile

solution = Path("solution.py").resolve()

def need(condition, message):
    if not condition:
        raise ValueError(message)

@contextmanager
def open_db(path):
    with closing(sqlite3.connect(path)) as db:
        yield db
        db.commit()

def run(work, *args, data=None, code=0):
    result = subprocess.run([sys.executable, str(solution), *map(str,args)], cwd=work,
                            input=json.dumps(data), capture_output=True, text=True, timeout=5)
    need(result.returncode == code, f"Код {result.returncode} вместо {code}: {result.stderr.strip()}")
    return result

def output(work, expected, *args, data=None):
    observed = json.loads(run(work, *args, data=data).stdout)
    need(json.dumps(observed,sort_keys=True) == json.dumps(expected,sort_keys=True),
         f"Получено {observed!r}, ожидается {expected!r}.")

def rows(path):
    with closing(sqlite3.connect("file:"+str(path)+"?mode=ro",uri=True)) as db:
        return db.execute("SELECT id,amount FROM orders ORDER BY id").fetchall()

def verify(task, work):
    if task == "choose-snapshot":
        data={"incident":"2026-12-03T10:00:00Z","snapshots":[
            {"id":"old","time":"2026-12-03T09:00:00Z","verified":True},
            {"id":"bad","time":"2026-12-03T09:55:00Z","verified":False},
            {"id":"recent","time":"2026-12-03T09:48:00Z","verified":True},
            {"id":"late","time":"2026-12-03T10:03:00Z","verified":True}]}
        output(work,{"id":"recent","lost_seconds":720},data=data)
        output(work,None,data={**data,"snapshots":[data["snapshots"][-1]]})
        incident="2026-12-03T12:00:00+02:00"
        output(work,{"id":"recent","lost_seconds":720},data={**data,"incident":incident})
    elif task == "measure-rto":
        output(work,{"seconds":420,"within_rto":True},data={"incident":"2026-12-03T08:58:00Z","recovered":"2026-12-03T10:05:00+01:00","budget_seconds":420})
        output(work,{"seconds":420,"within_rto":False},data={"incident":"2026-12-03T08:58:00Z","recovered":"2026-12-03T09:05:00Z","budget_seconds":419})
    elif task == "retention-dry-run":
        snapshots=[{"id":"night","time":"2026-12-03T01:00:00Z","pinned":False},
                   {"id":"legal","time":"2026-11-30T01:00:00Z","pinned":True},
                   {"id":"day","time":"2026-12-03T11:00:00Z","pinned":False},
                   {"id":"old","time":"2026-12-01T01:00:00Z","pinned":False}]
        output(work,["night","old"],data={"keep":1,"snapshots":snapshots})
        output(work,["day","night","old"],data={"keep":0,"snapshots":snapshots})
    elif task == "verify-backup-hash":
        artifact=work/"snapshot export"
        payload=(work.name+"\x00").encode()
        artifact.write_bytes(payload)
        digest=hashlib.sha256(payload).hexdigest()
        output(work,True,artifact,digest)
        artifact.write_bytes(payload+b"changed")
        output(work,False,artifact,digest)
    elif task == "scan-zip":
        archive=work/"files.zip"
        with zipfile.ZipFile(archive,"w") as handle:
            handle.writestr("release/","")
            handle.writestr("release/orders.csv","id\n1\n")
            handle.writestr("release/config.json","{}")
            handle.writestr("README","training")
        output(work,["README","release/config.json","release/orders.csv"],archive)
        need(sorted(path.name for path in work.iterdir())==["files.zip"],"Инвентаризация не должна распаковывать архив.")
    elif task == "copy-wal":
        live, backup = work/"live.db", work/"copy.db"
        with closing(sqlite3.connect(live)) as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("PRAGMA wal_autocheckpoint=0")
            db.execute("CREATE TABLE orders(id INTEGER PRIMARY KEY, amount INT)")
            db.commit()
            db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            db.execute("INSERT INTO orders VALUES (44,770),(52,901)")
            db.commit()
            need(Path(str(live)+"-wal").stat().st_size>0,"Фикстура должна удерживать WAL.")
            run(work,live,backup)
            need(backup.is_file() and rows(backup)==[(44,770),(52,901)],"Копия не содержит подтверждённых записей WAL.")
            db.execute("INSERT INTO orders VALUES (60,20)")
            db.commit()
            need(rows(backup)==[(44,770),(52,901)],"Снимок изменился после новой записи в источник.")
    elif task == "verify-orders":
        db_path=work/"recovered.db"
        with open_db(db_path) as db:
            db.execute("CREATE TABLE orders(id INTEGER PRIMARY KEY, amount INT)")
            db.executemany("INSERT INTO orders VALUES (?,?)",[(4,100),(7,310),(9,27)])
        output(work,{"count":3,"total":437},db_path)
        with open_db(db_path) as db:
            db.execute("DELETE FROM orders")
        output(work,{"count":0,"total":0},db_path)
        invalid=work/"bad.db"
        invalid.write_bytes(b"broken data")
        run(work,invalid,code=2)
    elif task == "transactional-repair":
        db_path=work/"target.db"
        with open_db(db_path) as db:
            db.execute("CREATE TABLE orders(id INTEGER PRIMARY KEY, amount INT CHECK(amount>0) NOT NULL)")
            db.execute("INSERT INTO orders VALUES (1,500)")
        run(work,db_path,data=[{"id":2,"amount":600},{"id":3,"amount":-1}],code=2)
        need(rows(db_path)==[(1,500)],"После ошибки осталась частичная транзакция.")
        run(work,db_path,data=[{"id":2,"amount":600},{"id":3,"amount":800}])
        need(rows(db_path)==[(1,500),(2,600),(3,800)],"Не все строки восстановлены.")
    elif task == "replay-until":
        data={"snapshot":{"api":"v1","worker":"v1"},"until":30,"events":[
            {"at":11,"key":"api","value":"v2"},{"at":28,"key":"proxy","value":"v1"},
            {"at":30,"key":"worker","value":None},{"at":31,"key":"api","value":"bad"}]}
        output(work,{"api":"v2","proxy":"v1"},data=data)
        output(work,{"api":"v1","worker":"v1"},data={**data,"until":10})

try:
    with tempfile.TemporaryDirectory(prefix="satl-recovery-") as folder:
        verify(sys.argv[1], Path(folder))
except (ValueError, OSError, sqlite3.Error, subprocess.TimeoutExpired) as exc:
    raise SystemExit(str(exc)) from None
print("Зачёт: проверены данные и наблюдаемое состояние.")
PY
    ;;
  *) usage ;;
esac
