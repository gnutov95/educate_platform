#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 3 ]]; then
  echo 'Использование: bash roadmap.sh setup|check КУРС ПАПКА' >&2
  exit 2
fi

python3 - "$@" <<'PY'
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

action, course, workspace = sys.argv[1:]
root = Path(workspace).resolve()
scripts = {
    "container-registry": "audit.py",
    "data-operations": "diagnose.py",
    "service-mesh": "decide.py",
    "serverless": "batch.py",
    "rhel-rpm": "release.json",
    "dns-mail": "mail.py",
    "http-edge": "cache.py",
    "managed-k8s": "upgrade.py",
}

def verify(data, expected, *args):
    process = subprocess.run([sys.executable, str(root / scripts[course]), *map(str, args)],
                             input=json.dumps(data), text=True, capture_output=True, cwd=root, timeout=5)
    if process.returncode:
        raise ValueError(process.stderr.strip() or "Программа завершилась с ошибкой.")
    actual = json.loads(process.stdout)
    if json.dumps(actual, sort_keys=True) != json.dumps(expected, sort_keys=True):
        raise ValueError(f"Ожидалось {expected!r}, получено {actual!r}.")

def registry():
    with tempfile.TemporaryDirectory() as path:
        layout = Path(path)
        blobs = layout / "blobs" / "sha256"
        blobs.mkdir(parents=True)
        (layout / "oci-layout").write_text('{"imageLayoutVersion":"1.0.0"}')
        def add(kind, raw):
            sha = hashlib.sha256(raw).hexdigest()
            (blobs / sha).write_bytes(raw)
            return {"mediaType": "application/vnd.oci." + kind, "size": len(raw), "digest": "sha256:" + sha}
        archive = io.BytesIO()
        content = b"training bytes"
        with tarfile.open(fileobj=archive, mode="w") as tar:
            entry = tarfile.TarInfo("example.txt")
            entry.size = len(content)
            tar.addfile(entry, io.BytesIO(content))
        layer = add("image.layer.v1.tar", archive.getvalue())
        config = add("image.config.v1+json", json.dumps({
            "architecture": "amd64", "os": "linux",
            "rootfs": {"type": "layers", "diff_ids": [layer["digest"]]},
        }).encode())
        manifest = add("image.manifest.v1+json", json.dumps({"schemaVersion": 2, "config": config, "layers": [layer]}).encode())
        index = add("image.index.v1+json", json.dumps({"schemaVersion": 2, "manifests": [manifest]}).encode())
        (layout / "index.json").write_text(json.dumps({"schemaVersion": 2, "manifests": [index]}))
        verify(None, [], layout)
        (blobs / layer["digest"].split(":")[1]).write_bytes(b"x" + archive.getvalue()[1:])
        (blobs / config["digest"].split(":")[1]).unlink()
        verify(None, sorted([layer["digest"], config["digest"]]), layout)
        (blobs / manifest["digest"].split(":")[1]).unlink()
        verify(None, [manifest["digest"]], layout)

def databases():
    for locks, running, lag, delta, expected in [
        (0, True, 5, 20, []),
        (1, True, 6, 21, ["mysql-replication", "postgres-lock", "redis-eviction"]),
        (0, False, 1, 0, ["mysql-replication"]),
        (0, True, None, 0, ["mysql-replication"]),
    ]:
        verify({"postgresLocks": locks, "mysql": {"running": running, "lagSeconds": lag},
                "redis": {"evictedBefore": 80, "evictedAfter": 80 + delta}}, expected)

def mesh():
    limits = {"minRequests": 100, "maxErrorPercent": 2, "maxP95Ms": 200}
    for count, errors, latency, expected in [
        (0, 0, 0, "hold"), (50, 5, 350, "hold"), (100, 2, 200, "promote"),
        (100, 3, 190, "rollback"), (200, 1, 201, "rollback"),
    ]:
        verify({**limits, "requests": count, "errors": errors, "p95Ms": latency}, expected)

def serverless():
    events = [
        {"messageId": "m1", "orderId": "o1", "storeOk": False},
        {"messageId": "m2", "orderId": "o1", "storeOk": True},
        {"messageId": "m3", "orderId": "o1", "storeOk": False},
        {"messageId": "m4", "orderId": "o2", "storeOk": True},
        {"messageId": "m5", "orderId": "o3", "storeOk": False},
    ]
    verify(events, {"batchItemFailures": [{"itemIdentifier": "m1"}, {"itemIdentifier": "m5"}], "written": ["o1", "o2"]})
    verify([], {"batchItemFailures": [], "written": []})

def rpm_release():
    actual = json.loads((root / "release.json").read_text())
    expected = {"name": "polaris-agent", "version": "1.4.0", "release": 2, "arch": "noarch",
                "files": {"/usr/bin/polaris": "0755", "/etc/polaris.conf": "0644"}}
    if actual != expected or type(actual["release"]) is not int:
        raise ValueError("Проверь NEVRA и режимы двух файлов.")

def mail():
    pairs = [(True, False, True, True), (True, True, False, False),
             (True, False, False, True), (False, True, False, True)]
    fields = ("spfPass", "spfAligned", "dkimPass", "dkimAligned")
    verify([{"id": str(i), **dict(zip(fields, pair))} for i, pair in enumerate(pairs)], ["0", "1"])
    verify([], [])

def http():
    verify([
        {"path":path, "authorized":auth, "age":age, "maxAge":maximum, "sMaxAge":shared}
        for path, auth, age, maximum, shared in [
            ("/account", False, 0, 60, None), ("/account/orders", False, 0, 60, None),
            ("/accounting", False, 3, 60, None), ("/news", True, 0, 60, None),
            ("/news", False, 5, 60, 5), ("/news", False, 60, 60, None),
            ("/news", False, 61, 60, 120),
        ]
    ], ["bypass", "bypass", "hit", "bypass", "revalidate", "revalidate", "hit"])

def upgrade():
    state = {"ready": 3, "minAvailable": 2, "evict": 1, "freeIp": 10,
             "surgeIp": 10, "snapshotVerified": True}
    verify(state, [])
    verify({**state, "evict": 2, "freeIp": 9, "snapshotVerified": False}, ["backup", "ip", "pdb"])
    verify({**state, "freeIp": 8}, ["ip"])

checks = {"container-registry": registry, "data-operations": databases,
          "service-mesh": mesh, "serverless": serverless, "rhel-rpm": rpm_release,
          "dns-mail": mail, "http-edge": http, "managed-k8s": upgrade}
if course not in scripts or action not in ("setup", "check"):
    sys.exit("Неизвестный курс или действие.")
try:
    if action == "setup":
        root.mkdir()
        (root / scripts[course]).write_text("{}\n" if course == "rhel-rpm" else "# Реализуй контракт лаборатории.\n")
    else:
        checks[course]()
        print("Зачёт: решение прошло локальные проверки.")
except (ValueError, OSError, subprocess.TimeoutExpired) as error:
    sys.exit(str(error))
PY
