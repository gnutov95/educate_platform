export const backupWorkshop={
  id:'backup',title:'Резервное копирование и восстановление',tools:'Python 3.8+',topic:'RPO, RTO и проверка восстановления',duration:85,
  source:'https://www.sqlite.org/backup.html',sourceName:'SQLite · Online Backup API',
  summary:'Спланируй восстановление, проверь снимок и верни данные в отдельную рабочую базу.',
  lessons:[
    {title:'RPO и RTO задают разные условия',sections:[
      ['Сколько данных можно потерять','Recovery Point Objective (RPO) — допустимое отставание точки восстановления от момента сбоя. Если последний пригодный снимок сделан в 09:48, а сбой произошёл в 10:00, потенциально потеряно до 12 минут изменений. Снимок после инцидента и снимок без пройденной проверки не годятся для этого расчёта.'],
      ['Как долго система может не работать','Recovery Time Objective (RTO) — бюджет от инцидента до восстановления функции, которую используют клиенты. Скачивание файла — лишь один этап. Добавь подготовку окружения, восстановление базы, проверку приложения и момент переключения. Зафиксируй, какой сигнал означает восстановление.'],
      ['Сравни с целью, а не с последней задачей','Каждое учение должно вернуть два числа: отставание данных и фактический простой. Отметки с разными часовыми поясами сначала приводят к сравнимым моментам. Ровно на границе бюджет выполнен, если договорённость не задаёт иной смысл.']
    ],example:'RPO: 10:00 UTC − 09:48 UTC = 720 с\nRTO: 10:07 UTC − 10:00 UTC = 420 с'},
    {title:'Хранение копий и проверяемый манифест',sections:[
      ['Независимость копии','Копия в том же административном домене может стать недоступной при отказе, ошибочном удалении или потере доступа. Раздели место хранения, учётные данные и политику удаления. План ротации должен отдельно учитывать копии, которые нельзя удалить по политике хранения.'],
      ['Политика хранения как dry-run','Сначала сформируй план удаления без изменения файлов. Отсортируй копии по времени, сохрани нужное количество последних и отдельно закреплённые. Проверь граничные случаи: ноль сохраняемых копий, одинаковые даты, снимок на удержании.'],
      ['Хэш, перечень и происхождение','SHA-256 сравнивают с известным значением из доверенного манифеста. Он не заменяет подпись и не доказывает, что нужные файлы вообще присутствуют. Просмотри состав архива до извлечения, проверь ожидаемые имена и распаковывай только в выделенный каталог.']
    ],example:'sha256sum -- snapshot.db\npython3 -m zipfile -l export.zip'},
    {title:'Снимок базы под записью: пример SQLite WAL',sections:[
      ['Основной файл может отставать','В режиме WAL подтверждённые страницы сначала записываются в отдельный журнал. Читатели видят согласованное состояние, даже если checkpoint ещё не перенёс страницы в основной файл. Простая копия .db работающего процесса может потерять часть подтверждённых транзакций.'],
      ['Используй механизм конкретной СУБД','SQLite Online Backup API создаёт согласованную копию через активное соединение. В Python он доступен как Connection.backup. Другие системы используют свои команды, ограничения совместимости и журнал транзакций. Название «снимок диска» не гарантирует, что несколько томов сняты в одну точку.'],
      ['Проверь, что снимок отделён от источника','Открой результат независимо, прочитай строки, которые были подтверждены до копирования, затем внеси запись в источник и убедись, что снимок не изменился. Такой сценарий отличает пригодный артефакт от ссылки на живую базу.']
    ],example:'from contextlib import closing\nimport sqlite3\nwith closing(sqlite3.connect("live.db")) as source, closing(sqlite3.connect("copy.db")) as target:\n    source.backup(target)'},
    {title:'Восстановление в отдельной среде',sections:[
      ['Начни с новой цели','В тренировке не восстанавливай поверх рабочей базы. Подготовь отдельный путь, нужную версию СУБД и минимальные права. Проверь выбранный снимок, сохрани его исходный вид и запиши команду восстановления, чтобы её можно было повторить.'],
      ['Логический и физический формат','Логический экспорт содержит схему и команды для вставки данных. Он удобен для инспекции и отдельных объектов, но может восстанавливаться дольше. Физический формат ближе к устройству базы и чаще сильнее зависит от версии, формата файлов и журнала.'],
      ['Проверь больше, чем открытие файла','В SQLite PRAGMA integrity_check проверяет внутреннюю структуру. Затем проверь бизнес-инварианты: количество заказов, итоговую сумму, обязательные таблицы и индексы. В приложении выполни типичный запрос и сценарий записи до переключения трафика.']
    ],example:'PRAGMA integrity_check;\nSELECT COUNT(*), COALESCE(SUM(amount), 0) FROM orders;'},
    {title:'Транзакционное исправление и точка во времени',sections:[
      ['Отдельный ремонт вместо полного отката','Если повреждён небольшой набор строк, восстанови копию в стороне и подготовь точечное исправление. Проверь назначение и условие каждой записи. Параметризуй SQL. Все связанные записи должны применяться в одной транзакции, чтобы ошибка ограничения не оставила частичный ремонт.'],
      ['Границы replay','Point-in-time recovery (PITR) сочетает базовый снимок и непрерывную историю до целевой точки. Пропуск в журнале нельзя закрыть догадкой. Уточни, включительна ли граница и как задаётся порядок событий. Упражнение по replay использует упорядоченный журнал изменений словаря, чтобы разобрать принцип без имитации конкретного СУБД-инструмента.'],
      ['Проверка до перехода','Восстанови обе стороны пограничного события и найди последнюю корректную версию. Проверь наличие и отсутствие нужных записей, особенно если сбой вызван удалением. После выбора точки запиши время и наблюдаемые отличия, чтобы команда понимала, какие данные придётся восполнять.']
    ],example:'BEGIN;\nINSERT INTO orders(id, amount) VALUES (201, 450);\nCOMMIT;'},
    {title:'Учения, runbook и критерии завершения',sections:[
      ['Воспроизведение без боевых данных','Для регулярной проверки используй выделенное окружение и тестовые данные с той же структурой. Уточни, можно ли законно открывать боевые снимки и кому. Запланируй проверку прав к хранилищу и доступности секретов вне основной площадки.'],
      ['Проверка в три слоя','Проверь доступность артефакта и его манифест, корректность восстановления и поведение приложения на восстановленной базе. Эти три проверки отвечают на разные вопросы. Одна зелёная задача копирования сама по себе не закрывает ни проверку восстановления, ни цели RPO/RTO.'],
      ['Заверши с понятными доказательствами','Сохрани выбранную точку, длительность каждого этапа, результат проверок и список отклонений. Верни окружение в исходное состояние. Если тест не уложился в цель, назначь конкретное изменение: чаще делать копию, уменьшить время доставки или убрать ручной шаг. Повтори учение после изменения.']
    ],example:'Снимок: 09:48 UTC, integrity_check: ok\nЗаказы: 3, сумма: 7800\nПотенциальное отставание: 12 мин; восстановление: 7 мин'}
  ],
  quiz:[
    {prompt:'Что измеряет RPO?',choices:['Максимальную допустимую потерю свежих данных','Время запуска команды копирования','Размер хранилища'],answer:0,explanation:'RPO описывает отставание пригодной точки восстановления.'},
    {prompt:'Почему копия только файла .db может пропустить свежие подтверждённые записи?',choices:['В копии меняются имена таблиц','Страницы могут ещё находиться в WAL','SQLite всегда шифрует новые строки'],answer:1,explanation:'До checkpoint подтверждённые изменения могут лежать в WAL.'},
    {prompt:'Что подтверждает пригодность восстановления?',choices:['Только наличие архива','Только завершение команды','Независимое открытие базы и проверка ожидаемых данных'],answer:2,explanation:'Рабочий результат подтверждают проверкой структуры и бизнес-инвариантов.'}
  ],
  lab:{
    task:'Восстанови snapshot.sql в отдельный файл restored.db. Сохрани SQL-снимок. Проверка откроет новую базу, запустит integrity_check и сверит три заказа и индекс orders_amount.',
    hints:['Достаточно Python sqlite3, отдельный бинарник sqlite3 не требуется.','Подключись к новому файлу.','executescript принимает весь SQL-снимок.','После импорта проверь SELECT id, amount FROM orders ORDER BY id.'],
    solution:`python3 - <<'PY'
from contextlib import closing
from pathlib import Path
import sqlite3

with closing(sqlite3.connect("restored.db")) as db:
    db.executescript(Path("snapshot.sql").read_text(encoding="utf-8"))
    print(db.execute("PRAGMA integrity_check").fetchone()[0])
PY`
  },
  drillFile:'solution.py',
  drills:[
    {id:'choose-snapshot',title:'Выбери пригодную точку восстановления',task:'Прочитай JSON с incident и snapshots, у каждой записи id, time, verified. Выбери последний проверенный снимок не позднее инцидента. Выведи {id,lost_seconds} или null. Сравни часовые пояса как моменты времени.',hints:['Преобразуй Z в +00:00 перед datetime.fromisoformat.'],solution:`import json, sys
from datetime import datetime

def instant(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))

data = json.load(sys.stdin)
incident = instant(data["incident"])
valid = [(instant(row["time"]), row["id"]) for row in data["snapshots"]
         if row["verified"] and instant(row["time"]) <= incident]
latest = max(valid, default=None)
print(json.dumps({"id":latest[1],"lost_seconds":int((incident-latest[0]).total_seconds())} if latest else None))`},
    {id:'measure-rto',title:'Измерь простой по отметкам времени',task:'На входе incident, recovered и budget_seconds. Выведи seconds и within_rto. На границе бюджет считается выполненным. Метки ISO могут использовать разные часовые пояса.',hints:['Вычитание datetime с часовыми поясами сравнивает фактические моменты.'],solution:`import json, sys
from datetime import datetime

data = json.load(sys.stdin)
start, end = (datetime.fromisoformat(data[key].replace("Z", "+00:00")) for key in ("incident","recovered"))
seconds = int((end - start).total_seconds())
print(json.dumps({"seconds":seconds,"within_rto":seconds <= data["budget_seconds"]}))`},
    {id:'retention-dry-run',title:'Спланируй ротацию копий',task:'В JSON есть keep и snapshots (id, time, pinned). Сохрани все закреплённые и keep самых новых незакреплённых. Выведи отсортированный массив id остальных снимков. Ничего не удаляй.',hints:['Сортируй только незакреплённые по времени по убыванию.'],solution:`import json, sys
from datetime import datetime

data = json.load(sys.stdin)
candidates = [item for item in data["snapshots"] if not item["pinned"]]
ordered = sorted(candidates, key=lambda x: datetime.fromisoformat(x["time"].replace("Z","+00:00")), reverse=True)
print(json.dumps(sorted(item["id"] for item in ordered[data["keep"]:])))`},
    {id:'verify-backup-hash',title:'Проверь целостность скачанного снимка',task:'Прими путь и ожидаемый SHA-256. Выведи JSON true при совпадении и false при расхождении. Читай в бинарном режиме порциями.',hints:['Сравни digest.hexdigest() с аргументом после обработки всех блоков.'],solution:`import hashlib, json, sys

digest = hashlib.sha256()
with open(sys.argv[1], "rb") as source:
    for block in iter(lambda: source.read(65536), b""):
        digest.update(block)
print(json.dumps(digest.hexdigest() == sys.argv[2]))`},
    {id:'scan-zip',title:'Инвентаризируй ZIP до извлечения',task:'Прими путь к ZIP. Напечатай отсортированный JSON-массив имён файлов без каталогов. Ничего не извлекай.',hints:['ZipFile.infolist возвращает записи, у которых есть is_dir().'],solution:`import json, sys
from zipfile import ZipFile

with ZipFile(sys.argv[1]) as archive:
    print(json.dumps(sorted(entry.filename for entry in archive.infolist() if not entry.is_dir())))`},
    {id:'copy-wal',title:'Сними копию базы с активным WAL',task:'Прими путь живой базы и путь снимка. Создай самостоятельную копию через SQLite Backup API. Она должна содержать подтверждённые записи WAL и оставаться неизменной после новых записей в источник.',hints:['sqlite3.Connection.backup переносит логическое состояние через соединение.'],solution:`import sys, sqlite3
from contextlib import closing
from pathlib import Path

source, target = map(Path, sys.argv[1:])
with closing(sqlite3.connect(source.resolve().as_uri()+"?mode=ro", uri=True)) as live:
    with closing(sqlite3.connect(target)) as backup:
        live.backup(backup)`},
    {id:'verify-orders',title:'Проверь бизнес-инварианты копии',task:'Открой указанный SQLite-файл только для чтения. Выведи JSON с count и total для таблицы orders; в пустой таблице оба числа равны нулю. При повреждённом файле верни 2.',hints:['Используй integrity_check и COALESCE(SUM(amount), 0).'],solution:`import json, sqlite3, sys
from contextlib import closing
from pathlib import Path

try:
    with closing(sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+"?mode=ro", uri=True)) as db:
        if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise sqlite3.DatabaseError("integrity check failed")
        count, total = db.execute("SELECT COUNT(*), COALESCE(SUM(amount),0) FROM orders").fetchone()
except sqlite3.Error as exc:
    print(str(exc), file=sys.stderr)
    sys.exit(2)
print(json.dumps({"count":count,"total":total}))`},
    {id:'transactional-repair',title:'Отмени частичное восстановление при ошибке',task:'Первый аргумент — SQLite-файл, stdin содержит список заказов {id,amount}. Добавь все записи в orders одной транзакцией. Ошибка ограничения должна вернуть 2 и оставить базу без изменений.',hints:['Контекст соединения вызывает rollback при исключении; перехвати ошибку снаружи.'],solution:`import json, sqlite3, sys
from contextlib import closing

orders = json.load(sys.stdin)
try:
    with closing(sqlite3.connect(sys.argv[1])) as db, db:
        db.executemany("INSERT INTO orders(id,amount) VALUES (?,?)", [(row["id"],row["amount"]) for row in orders])
except sqlite3.Error as exc:
    print(str(exc), file=sys.stderr)
    sys.exit(2)`},
    {id:'replay-until',title:'Восстанови состояние перед плохим событием',task:'В JSON передаются snapshot, until и упорядоченные events с at, key, value. Примени события до until включительно. Значение null удаляет ключ. Выведи получившийся JSON-объект.',hints:['Следующие после точки события не должны менять снимок.'],solution:`import json, sys

data = json.load(sys.stdin)
state = dict(data["snapshot"])
for event in data["events"]:
    if event["at"] > data["until"]:
        break
    if event["value"] is None:
        state.pop(event["key"], None)
    else:
        state[event["key"]] = event["value"]
print(json.dumps(state))`}
  ]
};
