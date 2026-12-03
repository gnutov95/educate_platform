#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 3 || ( "$1" != setup && "$1" != check ) || -z "$3" ]]; then
  echo 'Использование: bash advanced.sh setup|check КУРС ПАПКА' >&2
  exit 2
fi

case "$2" in
  hardening|offline-build|isolated-networks|linux-fleet|devops-interview) ;;
  *) echo "Неизвестный курс: $2" >&2; exit 2 ;;
esac

python3 - "$@" <<'PY'
import configparser
import io
import json
import os
from pathlib import Path
import shlex
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile

action, course, directory = sys.argv[1:]
root = Path(directory).resolve()

brief = {
    "revision": "polaris-1.4.0-rc3",
    "gates": ["capacity", "latency", "provenance"],
    "oncall": "release-oncall",
    "outageZone": "east",
    "requiredRps": 540,
    "nodes": [
        {"zone": "east", "capacityRps": 400, "ready": True},
        {"zone": "west", "capacityRps": 330, "ready": True},
        {"zone": "central", "capacityRps": 190, "ready": True},
        {"zone": "central", "capacityRps": 80, "ready": False},
    ],
    "p95Ms": 180,
    "maxP95Ms": 200,
    "observedDigest": "sha256:candidate",
    "approvedDigest": "sha256:last-reviewed",
}

def need(condition, message):
    if not condition:
        raise ValueError(message)

def write(name, content):
    path = root / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")

def read_json(name):
    return json.loads((root / name).read_text(encoding="utf-8"))

def run(*args, cwd=None):
    result = subprocess.run(args, cwd=cwd, capture_output=True, text=True, timeout=8)
    need(result.returncode == 0, result.stderr.strip() or f"Ошибка выполнения ({result.returncode}): {args[0]}")
    return result.stdout.strip()

def setup():
    root.mkdir()
    if course == "hardening":
        write("polaris.service", "[Unit]\nDescription=Polaris agent\n\n[Service]\nUser=polaris\nExecStart=/usr/bin/polaris\n")
    elif course == "offline-build":
        write("build.py", "# Реализуй контракт SOURCE OUTPUT EPOCH.\n")
    elif course == "isolated-networks":
        write("policy.json", "[]\n")
    elif course == "linux-fleet":
        write("package/DEBIAN/control", "Package: polaris-agent\n")
        (root / "package/DEBIAN").chmod(0o755)
        write("package/usr/bin/polaris", "#!/bin/sh\nexit 2\n")
    elif course == "devops-interview":
        write("brief.json", json.dumps(brief, ensure_ascii=False, indent=2) + "\n")
        write("decision.json", "{}\n")

def hardening():
    config = configparser.ConfigParser(interpolation=None)
    with (root / "polaris.service").open(encoding="utf-8") as unit:
        config.read_file(unit)
    need(config.has_section("Service"), "Нет секции [Service].")
    service = config["Service"]
    expected = {
        "User": "polaris", "NoNewPrivileges": "yes", "CapabilityBoundingSet": "",
        "ProtectSystem": "strict", "ProtectHome": "yes", "PrivateTmp": "yes",
        "StateDirectory": "polaris",
    }
    for key, value in expected.items():
        need(service.get(key) == value, f"Проверь значение {key}.")
    command = shlex.split(service.get("ExecStart", ""))
    need(command == ["/usr/bin/polaris"], "ExecStart должен запускать исходный агент.")
    need(not config.defaults(), "Директивы должны быть заданы в [Service].")
    need(set(service) == {key.lower() for key in expected} | {"execstart"},
         "Для ревью оставь только ожидаемые директивы [Service].")

def offline(work):
    epoch = 1700000000
    inputs = {"bin/agent": b"polaris\n", "lib/agent config": b"v1\x00\x01", "README": b"release\n"}

    def build(label, files, source_time):
        source = work / label
        for name, content in files.items():
            path = source / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
            os.utime(path, (source_time, source_time))
        output = work / (label + ".tar")
        run(sys.executable, str(root / "build.py"), str(source), str(output), str(epoch), cwd=work)
        raw = output.read_bytes()
        with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as archive:
            members = archive.getmembers()
            need([entry.name for entry in members] == sorted(files), "Состав или порядок файлов архива неверен.")
            for entry in members:
                need(entry.isfile(), f"{entry.name}: ожидается обычный файл.")
                need((entry.uid, entry.gid, entry.uname, entry.gname) == (0, 0, "", ""),
                     f"{entry.name}: неверные метаданные владельца.")
                need((entry.mode, entry.mtime) == (0o644, epoch), f"{entry.name}: неверный режим или mtime.")
                need(archive.extractfile(entry).read() == files[entry.name], f"{entry.name}: содержимое изменилось.")
        return raw

    first = build("first", inputs, epoch - 60)
    second = build("second", dict(reversed(list(inputs.items()))), epoch + 60)
    changed = build("changed", {**inputs, "README": b"hotfix\n"}, epoch + 60)
    need(first == second, "Одинаковые входы дали разные байты.")
    need(first != changed, "Замена входного файла должна менять архив.")

def networks():
    expected = {
        ("runtime", "mirror", "tcp", 443),
        ("runtime", "resolver", "udp", 53),
        ("runtime", "resolver", "tcp", 53),
        ("intake", "review", "tcp", 443),
    }
    rules = read_json("policy.json")
    need(isinstance(rules, list), "Ожидается массив правил.")
    observed = set()
    for rule in rules:
        need(isinstance(rule, dict) and set(rule) == {"src", "dst", "proto", "port"},
             "Каждое правило должно объявлять src, dst, proto и port.")
        need(all(isinstance(rule[key], str) for key in ("src", "dst", "proto"))
             and type(rule["port"]) is int, "Зоны и протокол должны быть строками, порт — целым числом.")
        flow = (rule["src"], rule["dst"], rule["proto"], rule["port"])
        need(flow not in observed, f"Повтор правила: {flow}.")
        observed.add(flow)
    need(not observed - expected, f"Лишние разрешения: {sorted(observed - expected)}.")
    need(not expected - observed, f"Не хватает разрешений: {sorted(expected - observed)}.")

def fleet(work):
    need(shutil.which("dpkg-deb"), "Для этого стенда установи dpkg-deb.")
    package = root / "polaris-agent.deb"
    for field, value in {"Package": "polaris-agent", "Version": "1.4.0", "Architecture": "all"}.items():
        need(run("dpkg-deb", "-f", str(package), field) == value, f"Проверь поле {field}.")
    extracted = work / "extracted"
    run("dpkg-deb", "-x", str(package), str(extracted))
    command = extracted / "usr/bin/polaris"
    need(command.is_file() and not command.is_symlink(), "В пакете не найден обычный файл usr/bin/polaris.")
    need(stat.S_IMODE(command.stat().st_mode) == 0o755, "Команде требуется режим 0755.")
    need(run(str(command), "--version", cwd=work) == "polaris 1.4.0", "Не совпадает результат команды --version.")
    invalid = subprocess.run([str(command), "--academy-unknown"], cwd=work,
                             capture_output=True, text=True, timeout=8)
    need(invalid.returncode != 0, "CLI должен отклонять неизвестный параметр.")

def interview():
    remaining = sum(node["capacityRps"] for node in brief["nodes"]
                    if node["ready"] and node["zone"] != brief["outageZone"])
    tests = {
        "capacity": remaining >= brief["requiredRps"],
        "latency": brief["p95Ms"] <= brief["maxP95Ms"],
        "provenance": brief["observedDigest"] == brief["approvedDigest"],
    }
    failed = sorted(gate for gate, passed in tests.items() if not passed)
    expected = {"decision": "hold" if failed else "promote", "failedGates": failed,
                "remainingRps": remaining, "rollbackOwner": brief["oncall"], "revision": brief["revision"]}
    observed = read_json("decision.json")
    need(isinstance(observed, dict) and set(observed) == set(expected), "Проверь перечень полей decision.json.")
    for key, value in expected.items():
        need(type(observed[key]) is type(value) and observed[key] == value, f"Перепроверь {key} по brief.json.")

try:
    if action == "setup":
        setup()
        print(f"Готово: {root}")
    else:
        with tempfile.TemporaryDirectory(prefix="satl-advanced-") as workdir:
            work = Path(workdir)
            checks = {
                "hardening": hardening,
                "offline-build": lambda: offline(work),
                "isolated-networks": networks,
                "linux-fleet": lambda: fleet(work),
                "devops-interview": interview,
            }
            checks[course]()
        print("Зачёт: артефакт соответствует контракту лаборатории.")
except (ValueError, OSError, configparser.Error, tarfile.TarError, subprocess.TimeoutExpired) as exc:
    raise SystemExit(str(exc)) from None
PY
