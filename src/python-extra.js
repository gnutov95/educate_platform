export const pythonLessons = [
  {title:'Границы входа: CSV, схемы и типы настроек',sections:[
    ['У CSV есть синтаксис','Поле CSV может содержать запятую, двойные кавычки и перенос строки. Ручной split(",") ломает такие записи. csv.DictReader использует заголовок и правила экранирования. Открывай файл с newline="" и явной кодировкой. Проверяй содержимое каждого нужного поля, потому что CSV возвращает строки.'],
    ['Синтаксис JSON и схема — разные проверки','json.load может успешно прочитать true там, где нужен номер порта. В Python bool — подкласс int, поэтому isinstance(True, int) даст true. Для строгого числового поля используй type(value) is int и диапазон. Сначала проверь, что корневой объект имеет ожидаемую структуру.'],
    ['Ошибки, пригодные для автоматизации','Сообщай на stderr, какой вход не прошёл проверку, и возвращай код, который может различить следующий шаг. Не копируй весь вход в диагностику, если в нём есть данные доступа. После проверки передавай дальше нормализованный объект с теми полями, которые действительно нужны.']
  ],example:'import csv\nwith open("events.csv", encoding="utf-8", newline="") as stream:\n    for row in csv.DictReader(stream):\n        print(row["service"])'},
  {title:'Надёжные операции с файлами и процессами',sections:[
    ['Публикуй только проверенный результат','Загрузи вход и проверь его до изменения существующего файла. Запиши вывод во временный файл рядом с назначением, чтобы os.replace мог переключить имя на той же файловой системе. Это защищает читателя от частично записанного JSON. Для сохранности после потери питания нужен отдельный контракт с fsync и проверкой системы хранения.'],
    ['Передавай аргументы без оболочки','subprocess.run принимает список аргументов. Путь с пробелом остаётся одним элементом. Не объединяй пользовательский ввод в строку shell-команды. Код завершения и сообщения stdout/stderr — разные сигналы. Для команды, которая может зависнуть, задай timeout и выбери наблюдаемый код таймаута.'],
    ['Очистка и диагностика','Временный путь следует удалять при исключении, а после успешного rename он уже не существует. Стандартные контекстные менеджеры уменьшают объём ручной очистки. Реальный тест должен затронуть и ошибку, и успех, проверяя, что предыдущий результат сохраняется, а пользователь получает понятную диагностику.']
  ],example:'import subprocess\nresult = subprocess.run(["python3", "probe.py", "edge zone"], timeout=2, capture_output=True)\nprint(result.returncode)'},
  {title:'Проверяемые отчёты и эксплуатационные метрики',sections:[
    ['Воспроизводимая инвентаризация','Хэш вычисляют по байтам, а не по декодированному тексту. Для большой коллекции файлов сортируй относительные имена и считай хэш порциями. Набор путей — часть спецификации: если отчёт ограничен обычными файлами в текущем каталоге, ссылки и подкаталоги следует явно исключать.'],
    ['Сначала план, затем изменение','Dry-run отвечает, какие объекты изменятся при заданных параметрах, и не меняет источник. Для политики retention сформулируй точную включённость порога. Для сравнения релизов вычисляй добавленные, удалённые и изменённые ключи независимо. Стабильная сортировка позволяет проверять отчёт в CI и сравнивать результаты.'],
    ['Определи модель метрики','Средняя и перцентили отвечают на разные вопросы. Nearest rank для p-го перцентиля выбирает позицию ceil(pN/100) в отсортированном списке, считая от единицы. Другие инструменты могут интерполировать. Зафиксируй формулу и поведение для пустого набора, иначе одинаковое имя метрики скроет различия.']
  ],example:'from math import ceil\nvalues = sorted([1, 10, 20, 40, 900])\nprint(values[ceil(80 * len(values) / 100) - 1])'}
];

export const pythonDrills = [
  {id:'csv-errors',title:'Отчёт по CSV с кавычками',task:'solution.py принимает CSV с колонками service,status. Напечатай один JSON-объект «сервис → число ответов 500–599». Для журнала без ошибок выведи {}. Имя сервиса может содержать запятую.',hints:['Используй csv.DictReader и Counter.'],solution:`import csv
import json
import sys
from collections import Counter

with open(sys.argv[1], encoding="utf-8", newline="") as stream:
    counts = Counter(row["service"] for row in csv.DictReader(stream) if 500 <= int(row["status"]) <= 599)
print(json.dumps(counts))`},
  {id:'validate-config',title:'Не пропусти неверную конфигурацию',task:'Прочитай JSON из первого аргумента. Проверь, что port — целое 1–65535, workers — целое 1–64; логические значения недопустимы. Напечатай JSON только с этими полями. При ошибке верни 2 и напиши config в stderr.',hints:['Проверь тип через type(value) is int.'],solution:`import json
import sys
from pathlib import Path

try:
    data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    limits = {"port": 65535, "workers": 64}
    result = {}
    for key, maximum in limits.items():
        value = data[key]
        if type(value) is not int or not 1 <= value <= maximum:
            raise ValueError(key)
        result[key] = value
except (OSError, ValueError, TypeError, KeyError):
    print("invalid config", file=sys.stderr)
    sys.exit(2)
print(json.dumps(result))`},
  {id:'hash-manifest',title:'Собери SHA-256 манифест',task:'Для каждого обычного файла непосредственно в указанной папке выведи SHA-256, два пробела и имя. Сортируй по имени. Пропускай ссылки и папки.',hints:['Для точного хэша читай rb. Проверку is_symlink сделай отдельно.'],solution:`import hashlib
import sys
from pathlib import Path

for path in sorted(Path(sys.argv[1]).iterdir()):
    if path.is_symlink() or not path.is_file():
        continue
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(65536), b""):
            digest.update(chunk)
    print(f"{digest.hexdigest()}  {path.name}")`},
  {id:'redact-event',title:'Подготовь событие для общего журнала',task:'Прочитай JSON. Замени значения полей token и password на [REDACTED] без учёта регистра. Обработай вложенные объекты и массивы. Ключи и остальные значения сохрани, напечатай JSON.',hints:['Рекурсивно обработай dict и list; сравни casefold ключа.'],solution:`import json
import sys
from pathlib import Path

def redact(value):
    if isinstance(value, dict):
        return {key: "[REDACTED]" if key.casefold() in {"token", "password"} else redact(item)
                for key, item in value.items()}
    if isinstance(value, list):
        return [redact(item) for item in value]
    return value

print(json.dumps(redact(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")))))`},
  {id:'atomic-report',title:'Обнови отчёт без потери предыдущего',task:'Прочитай первый путь как JSON и запиши его по второму пути. Повреждённый вход оставляет предыдущий отчёт нетронутым; верни 2 и напиши json в stderr. При успехе используй временный файл рядом с целью и os.replace, временный файл не оставляй.',hints:['Проверяй вход до создания временного файла.'],solution:`import json
import os
import sys
import tempfile
from pathlib import Path

source, target = map(Path, sys.argv[1:])
try:
    data = json.loads(source.read_text(encoding="utf-8"))
except (OSError, ValueError):
    print("invalid json", file=sys.stderr)
    sys.exit(2)

temporary = None
try:
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=target.parent, delete=False) as stream:
        temporary = Path(stream.name)
        json.dump(data, stream)
    os.replace(temporary, target)
finally:
    if temporary is not None:
        temporary.unlink(missing_ok=True)`},
  {id:'run-probe',title:'Запусти внешнюю проверку с таймаутом',task:'Выполни команду из всех переданных аргументов, сохрани их границы. При успехе передай stdout; при ошибке передай stderr и код процесса, без stdout. При ожидании дольше двух секунд верни 124 и напиши timeout в stderr.',hints:['Передай sys.argv[1:] в subprocess.run, обрабатывай TimeoutExpired.'],solution:`import subprocess
import sys

try:
    result = subprocess.run(sys.argv[1:], capture_output=True, timeout=2)
except subprocess.TimeoutExpired:
    print("timeout", file=sys.stderr)
    sys.exit(124)
if result.returncode:
    sys.stderr.buffer.write(result.stderr)
else:
    sys.stdout.buffer.write(result.stdout)
sys.exit(result.returncode)`},
  {id:'compare-release',title:'Объясни разницу двух релизов',task:'На входе два JSON-объекта «сервис → версия»: старый и новый. Верни JSON с сортированными массивами added, removed, changed. Не включай неизменившиеся сервисы.',hints:['Операции new.keys() - old.keys() и пересечение дадут категории.'],solution:`import json
import sys
from pathlib import Path

old, new = (json.loads(Path(path).read_text(encoding="utf-8")) for path in sys.argv[1:])
print(json.dumps({
    "added": sorted(new.keys() - old.keys()),
    "removed": sorted(old.keys() - new.keys()),
    "changed": sorted(name for name in old.keys() & new.keys() if old[name] != new[name]),
}))`},
  {id:'retention-plan',title:'План очистки без удаления',task:'Вход — JSON-массив объектов name, age_days и порог вторым аргументом. Выведи отсортированный JSON-массив имён старше порога. Ровно на границе объект остаётся. Исходный файл не меняй.',hints:['Используй строгое сравнение >, затем sorted.'],solution:`import json
import sys
from pathlib import Path

items = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
limit = int(sys.argv[2])
print(json.dumps(sorted(item["name"] for item in items if item["age_days"] > limit)))`},
  {id:'nearest-rank',title:'Посчитай задержку по nearest rank',task:'На входе JSON-массив целых задержек и перцентиль от 1 до 100 вторым аргументом. Верни число по формуле nearest rank, для пустого массива верни JSON null.',hints:['Найди ceil(p * N / 100) и переведи позицию из единичной индексации в индекс Python.'],solution:`import json
import sys
from math import ceil
from pathlib import Path

values = sorted(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")))
rank = ceil(int(sys.argv[2]) * len(values) / 100)
print(json.dumps(values[rank - 1] if values else None))`}
];
