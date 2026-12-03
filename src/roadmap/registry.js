import {course,l,t} from './course.js';

export const registry=course({
  id:'container-registry', title:'Container Registry и OCI', topic:'От образа до проверенной поставки', duration:135,
  source:'https://specs.opencontainers.org/image-spec/', sourceName:'OCI Image Specification',
  summary:'Проверь OCI-артефакт по байтам, отличи индекс от манифеста и сохрани рабочий откат.'
},[
  l('Почему тег может обмануть', 'После повторной публикации тег stable может указывать на другие байты, а разные узлы продолжат использовать старые локальные копии. Digest идентифицирует конкретный объект по содержимому.', 'Для релиза запиши digest, который вернул registry, и продвигай тот же артефакт между окружениями. Теги удобно оставить для поиска, а ссылки развертывания фиксировать по digest.', 'Сравни фактический digest на узлах с карточкой релиза. Отдельно проверь, что прошлый digest доступен для отката.', 'registry.example/app@sha256:<digest>'),
  l('Индекс, манифест и слои', 'Multi-platform image index перечисляет платформенные манифесты. Манифест указывает на один config и упорядоченные слои. Descriptor сообщает mediaType, размер и digest объекта.', 'Выбирай запись по OS, architecture и variant, когда он важен. Проверяй digest и размер каждого объекта по исходным байтам. Пересериализация JSON меняет байты и может изменить digest.', 'Проверь, что arm64 и amd64 выбирают свои манифесты, а отсутствующая платформа возвращает понятный отказ.', 'index → platform manifest → config + layers'),
  l('Публикация и продвижение', 'Клиент загружает слои и config, затем публикует манифест со ссылками на них. Реестр может уже содержать часть blobs. Это экономит трафик при смене одного слоя.', 'Используй отдельные права для сборки и продакшена. На продвижении проверь, что в целевом репозитории доступны все зависимости выбранного манифеста и digest совпадает.', 'На целевом реестре выполни контрольный pull с пустым кешем. Сверь платформы и содержимое выпуска.', 'build → push → inspect → promote by digest'),
  l('Pull и диагностика отказов', '401 часто означает запрос аутентификации, 403 — отказ в разрешении, 404 — отсутствие объекта либо намеренно скрытый репозиторий. Одинаковый симптом ImagePullBackOff требует изучить исходное событие.', 'Сверь имя registry, repository, способ аутентификации, namespace секретов и права только на чтение. Затем проверь наличие digest и платформенного манифеста.', 'Зафиксируй результат разрешённого pull и отказ identity с недостаточными правами. Проверь, что причина видна без вывода credentials.', 'kubectl describe pod <pod>'),
  l('Retention и сборка мусора', 'Удаление тега само по себе не гарантирует освобождение места. Несколько манифестов могут ссылаться на одни blobs. Активный узел может продолжать работать и упасть при следующем pull удалённого digest.', 'Собери ссылки из рабочих окружений, закрепи last-good и активные версии. Сначала запусти dry-run. Сборку мусора выполняй по правилам конкретного registry с учётом активных публикаций.', 'После очистки проверь pull текущей и резервной версий на узле с пустым кешем.', 'protected = live digests ∪ rollback digests'),
  l('Проверка комплекта перед импортом', 'Несовпадение digest указывает на другой объект или повреждение. Совпадение подтверждает целостность относительно доверенного описания. Само доверие к выпуску обеспечивается отдельной проверкой происхождения.', 'Проверь доверенный манифест выпуска до чтения его OCI descriptors. Пройди граф от index до слоёв, отдельно назови отсутствующие и повреждённые объекты. Запрети импорт при любой проблеме.', 'Подмени один blob в копии учебного комплекта и проверь, что проверка локализует ошибку до публикации.', 'verify provenance → traverse descriptors → verify bytes')
],[
  t('resolve','Зафиксируй релиз','Верни digest тега prod.',{tags:{prod:'sha256:a1',latest:'sha256:b2'}},'sha256:a1','Сверь конкретный тег.'),
  t('platform','Выбери манифест arm64','Верни digest Linux arm64.',{entries:[{os:'linux',arch:'amd64',digest:'a'},{os:'linux',arch:'arm64',digest:'b'}]},'b','Сравни OS и архитектуру.'),
  t('blobs','Найди недостающий слой','Верни отсутствующие digests в порядке required.',{required:['a','b','c'],present:['c','a']},['b'],'Сравни граф и инвентарь.'),
  t('scope','Выдай минимальные права','Верни операцию для узла, который только скачивает образ.',{operations:['pull','push','delete']},'pull','Узлу не нужно публиковать образ.'),
  t('cold-pull','Воспроизведи чистый pull','Верни имя проверки с пустым кешем и успешной загрузкой.',[{name:'warm',cache:'warm',ok:true},{name:'clean',cache:'empty',ok:true}],'clean','Нужны оба признака.'),
  t('pin','Обнаружь изменение тега','Верни true, если digest сменился.',{before:'sha256:a1',after:'sha256:b2'},true,'Сравни две ссылки.'),
  t('retention','Подготовь dry-run','Верни digest, который не нужен работе и откату.',{present:['a','b','c'],live:['a'],rollback:['c']},['b'],'Защити оба набора.'),
  t('size','Обнаружь обрезку объекта','Верни digest объектов, размер которых не совпал с descriptor.',[{digest:'a',declared:40,actual:39},{digest:'b',declared:20,actual:20}],['a'],'Сравни число байтов.'),
  t('provenance','Прими решение об импорте','Верни reject при неверной подписи или повреждении, иначе import.',{signatureOK:false,blobsOK:true},'reject','Целостность и происхождение проверяются отдельно.')
],[
  ['Что менять при продвижении одного выпуска?',['Байты образа','Целевое окружение при сохранении digest','Digest при сохранении тега'],1,'Успешно проверенный объект должен остаться тем же.'],
  ['Что содержит image index?',['Список платформенных ссылок','Распакованный rootfs','Роли пользователей'],0,'Индекс ведёт к платформенным манифестам.']
],{
  task:'Напиши audit.py с аргументом пути к OCI layout. Прочитай index.json, рекурсивно проверь SHA-256 и размер объектов, перечисленных в manifests, config и layers. Выведи JSON-массив проблемных digest в алфавитном порядке. Если объект повреждён или отсутствует, отметь его и не читай вложенные ссылки из него.',
  hints:['Хеш считай по исходным байтам.','Blob находится в blobs/sha256 по значению после двоеточия.','Читай JSON только для индекса и манифеста, по mediaType.'],
  solution:`cat > audit.py <<'PY'
import hashlib
import json
from pathlib import Path
import sys

root = Path(sys.argv[1])
bad = set()
def visit(desc):
    digest = desc["digest"]
    blob = root / "blobs" / "sha256" / digest.split(":")[1]
    if not blob.exists():
        bad.add(digest)
        return
    payload = blob.read_bytes()
    if len(payload) != desc["size"] or "sha256:" + hashlib.sha256(payload).hexdigest() != digest:
        bad.add(digest)
        return
    kind = desc["mediaType"]
    if kind == "application/vnd.oci.image.index.v1+json":
        for item in json.loads(payload)["manifests"]:
            visit(item)
    elif kind == "application/vnd.oci.image.manifest.v1+json":
        manifest = json.loads(payload)
        for item in [manifest["config"], *manifest["layers"]]:
            visit(item)

for item in json.loads((root / "index.json").read_bytes())["manifests"]:
    visit(item)
print(json.dumps(sorted(bad)))
PY`
});
