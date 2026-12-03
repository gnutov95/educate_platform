#!/usr/bin/env bash
set -euo pipefail
action=${1:-}
exercise=${2:-}
workspace=${3:-}
usage() { echo 'Использование: bash python-drills.sh setup|check ИДЕНТИФИКАТОР ПУТЬ' >&2; exit 2; }
[[ -n "$workspace" ]] || usage
case "$exercise" in
  csv-errors|validate-config|hash-manifest|redact-event|atomic-report|run-probe|compare-release|retention-plan|nearest-rank) ;;
  *) usage ;;
esac

case "$action" in
  setup)
    mkdir -- "$workspace"
    printf '# Напиши решение здесь. Используй стандартную библиотеку Python.\n' > "$workspace/solution.py"
    ;;
  check)
    cd -- "$workspace"
    python3 - "$exercise" <<'PY'
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

exercise = sys.argv[1]
solution = Path.cwd() / "solution.py"

def need(condition, message):
    if not condition:
        raise ValueError(message)

try:
    with tempfile.TemporaryDirectory(prefix="satl-python-") as scratch:
        work = Path(scratch)

        def file(name, data):
            path = work / name
            path.write_text(data, encoding="utf-8")
            return path

        def run(*args, code=0, error=None):
            result = subprocess.run(
                [sys.executable, str(solution), *map(str, args)],
                cwd=work,
                capture_output=True,
                timeout=5,
                text=True,
            )
            need(result.returncode == code, f"Ожидался код {code}, получен {result.returncode}: {result.stderr.strip()}")
            if error is not None:
                need(result.stdout == "" and result.stderr.strip(), "Ожидалась диагностика только в stderr.")
                need(error in result.stderr, f"В stderr отсутствует маркер: {error!r}.")
            return result.stdout

        def as_json(output, expected):
            try:
                actual = json.loads(output)
            except ValueError:
                raise ValueError("stdout должен содержать ровно один JSON-результат.") from None
            need(json.dumps(actual, sort_keys=True) == json.dumps(expected, sort_keys=True),
                 f"Получено {actual!r}, ожидалось {expected!r}.")

        if exercise == "csv-errors":
            fixture = file("edge events.csv", 'service,status\n"edge,EU",503\napi,200\n"edge,EU",599\nworker,500\nworker,600\n')
            as_json(run(fixture), {"edge,EU": 2, "worker": 1})
            as_json(run(file("quiet.csv", "service,status\napi,204\n")), {})
        elif exercise == "validate-config":
            as_json(run(file("valid.json", '{"port":8443,"workers":4,"debug":true}')), {"port":8443,"workers":4})
            for payload in ['{"port":true,"workers":4}', '{"port":65536,"workers":1}', '{"port":443,"workers":0}', '{broken']:
                run(file("bad.json", payload), code=2, error="config")
        elif exercise == "hash-manifest":
            folder = work / "assets"
            folder.mkdir()
            files = {"z.txt": b"tail\x00", "a report.txt": work.name.encode()}
            for name, data in files.items():
                (folder / name).write_bytes(data)
            (folder / "cache").mkdir()
            (folder / "cache" / "ignored").touch()
            (folder / "linked").symlink_to("z.txt")
            expected = "".join(hashlib.sha256(files[name]).hexdigest() + "  " + name + "\n" for name in sorted(files))
            need(run(folder) == expected, "Проверь порядок имён и SHA-256 исходных байтов.")
            empty = work / "empty"
            empty.mkdir()
            need(run(empty) == "", "Пустая папка должна дать пустой stdout.")
        elif exercise == "redact-event":
            payload = {"message":"timeout","token":"sample","nested":[{"Password":"test","status":503}],"token_count":2}
            expected = {"message":"timeout","token":"[REDACTED]","nested":[{"Password":"[REDACTED]","status":503}],"token_count":2}
            as_json(run(file("event.json", json.dumps(payload))), expected)
            as_json(run(file("clean.json", '[{"service":"api"},42]')), [{"service":"api"},42])
        elif exercise == "atomic-report":
            source = file("source.json", '{"state":"ready"}')
            target = file("report.json", '{"state":"previous"}')
            run(file("broken.json", '{'), target, code=2, error="json")
            need(target.read_text() == '{"state":"previous"}', "Повреждённый вход изменил предыдущий отчёт.")
            run(source, target)
            as_json(target.read_text(), {"state":"ready"})
            need(sorted(p.name for p in work.iterdir()) == ["broken.json","report.json","source.json"], "В папке остались временные файлы.")
        elif exercise == "run-probe":
            ok = file("check ok.py", 'import sys\nassert sys.argv[1] == "edge zone"\nprint("ready")\n')
            bad = file("check failure.py", 'import sys\nprint("reason", file=sys.stderr)\nsys.exit(7)\n')
            slow = file("check slow.py", 'import time\ntime.sleep(4)\n')
            need(run(sys.executable, ok, "edge zone") == "ready\n", "Сохрани аргументы и stdout успешной команды.")
            run(sys.executable, bad, code=7, error="reason")
            run(sys.executable, slow, code=124, error="timeout")
        elif exercise == "compare-release":
            old = file("old.json", '{"api":"1.2","worker":"1.3","cache":"2","billing":"1"}')
            new = file("new.json", '{"api":"1.4","cache":"2","frontend":"3"}')
            as_json(run(old, new), {"added":["frontend"],"removed":["billing","worker"],"changed":["api"]})
            as_json(run(old, old), {"added":[],"removed":[],"changed":[]})
        elif exercise == "retention-plan":
            data = [{"name":"twelve","age_days":12},{"name":"edge","age_days":7},{"name":"new","age_days":1},{"name":"archive","age_days":20}]
            source = file("inventory.json", json.dumps(data))
            as_json(run(source, 7), ["archive","twelve"])
            as_json(run(source, 30), [])
            need(json.loads(source.read_text()) == data, "Планирование не должно менять входной список.")
        elif exercise == "nearest-rank":
            as_json(run(file("busy.json", "[900,1,12,11,30,90,10,15,200,120]"), 90), 200)
            as_json(run(file("small.json", "[100,2,17]"), 50), 17)
            as_json(run(file("empty.json", "[]"), 95), None)
except (ValueError, OSError, subprocess.TimeoutExpired) as exc:
    raise SystemExit(str(exc)) from None
print("Зачёт: программа проверена на реальных входных данных.")
PY
    ;;
  *) usage ;;
esac
