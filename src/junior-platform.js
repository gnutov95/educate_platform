import {lesson as l, task as t} from './course-cases.js';
import {workflowCourse as course} from './workflow-course.js';

export const juniorPlatform=[
  course({
    id:'helm-kustomize',title:'Helm и Kustomize',topic:'Рендеринг и окружения',duration:130,
    source:'https://helm.sh/docs/chart_template_guide/',sourceName:'Helm · Chart Template Guide',
    summary:'Раздели шаблон, значения и итоговые ресурсы. Проверь, что overlay меняет только нужный Deployment.'
  },[
    l('Helm chart, release и values','Chart задаёт шаблоны, а release — конкретный установленный набор объектов. Один chart позволяет выпускать несколько экземпляров с разными параметрами.','Храни разумные defaults и разделяй значения окружений. При нескольких values-файлах проверяй порядок применения. Изменяемые настройки должны быть видимы в итоговых Kubernetes-объектах.','Сверь название release, namespace, число реплик и образ в выводе рендера.','helm template catalog ./chart -f values-prod.yaml'),
    l('Безопасные шаблоны и схема','Отсутствующее значение может превратиться в пустое поле или некорректный объект Kubernetes. Строка и число в YAML необязательно взаимозаменяемы.','Добавь схему или required для обязательных параметров, явно оформляй отступы вложенных фрагментов. Не коммить реальный Secret в values.','Проверь chart с минимально допустимым и неправильным набором значений; ошибка не должна скрываться.','helm lint ./chart'),
    l('Kustomize: base и overlay','Kustomize преобразует готовые ресурсы, а не требует шаблонизировать YAML. Overlay расширяет базу настройками одного окружения.','Выдели общие ресурсы в base и внеси минимальные патчи в overlay. Избегай копирования целого Deployment ради одного поля.','Сравни рендер двух окружений: целевое изменение присутствует, общие поля совпадают.','kubectl kustomize overlays/production'),
    l('Цель патча и порядок преобразований','Имя ресурса может совпадать у разных kinds или namespaces. Слишком широкая цель изменит лишний объект.','Указывай kind и name, при необходимости group, namespace и labelSelector. Учитывай изменение имени и ссылок трансформерами.','После рендера сравни затронутые ресурсы по полной идентичности и отдельно проверь связанные Service.','target: {kind: Deployment, name: api}'),
    l('Ревью изменений перед выкладкой','Lint подтверждает часть правил, успешный рендер — возможность построить YAML. Они не показывают, что изменение разрешено для окружения.','Опубликуй rendered diff в CI, проверь image digest, права, селекторы и ресурсы, требующие пересоздания. На доступном стенде проверь изменения через API сервера.','Сопоставь перечень create/update/delete с планом и одобрением.','helm template catalog ./chart > rendered.yaml'),
    l('Восстановление версии конфигурации','Откат release может восстановить шаблоны, но не саму схему данных или внешние действия hook. Ревизия и версия образа — разные сущности.','Сохрани Git-ревизию, chart version и образ в описании выпуска. Для отката оцени совместимость смежных систем и количество доступных реплик.','Проверь rollout, старую и текущую конфигурацию и пользовательский путь после переключения.','helm history catalog; helm rollback catalog 3')
  ],[
    t('values-priority','Разреши приоритет значений','Примени override поверх base по ключам. Верни итоговые значения.',{base:{replicas:1,image:'v1',port:8080},override:{replicas:3,image:'v2'}},{replicas:3,image:'v2',port:8080},'Ключи override заменяют значения base.'),
    t('resource-identity','Найди цель патча','Верни id ресурса kind=Deployment, name=api, namespace=prod.',{resources:[['a','Service','api','prod'],['b','Deployment','api','stage'],['c','Deployment','api','prod']]},'c','Одного имени недостаточно.'),
    t('required-values','Проверь обязательные значения','Верни в порядке required отсутствующие или null поля.',{required:['image','namespace','replicas'],values:{image:'v1',namespace:null}},['namespace','replicas'],'Отсутствие не следует заменять неявным значением.'),
    t('render-diff','Сверь изменившиеся объекты','Верни отсортированные ключи, у которых before и after различаются. Набор ключей одинаков.',{before:{api:1,worker:2,cache:1},after:{api:3,worker:2,cache:2}},['api','cache'],'Сравни итоговые значения.'),
    t('same-chart','Проверь общий артефакт окружений','Верни id, где chart_digest равен утверждённому. Сохрани порядок.',{approved:'a7',releases:[['dev','a7'],['test','b8'],['prod','a7']]},['dev','prod'],'Разные values не требуют разных chart.'),
    t('namespace-scope','Выдели только ресурсы целевого окружения','Верни в порядке входа id с namespace=prod и managed=true.',{resources:[['a','prod',true],['b','stage',true],['c','prod',false]]},['a'],'Управляемость важна так же, как namespace.'),
    t('rollback-revision','Выбери рабочую ревизию','Верни номер самой новой tested=true ревизии со schema=current_schema.',{current_schema:4,revisions:[[1,3,true],[2,4,true],[3,4,false],[4,5,true]]},2,'Учитывай совместимость данных.'),
    t('image-consistency','Сверь образ в двух рендерах','Верни true, если указанные значения совпадают как digest.',{stage:'sha256:be',prod:'sha256:be'},true,'Сравниваем неизменяемые ссылки.'),
    t('render-guard','Найди нарушенный контракт релиза','Верни отсортированные ключи, где actual не совпадает с required.',{required:{image:'v2',replicas:3,namespace:'prod'},actual:{image:'v2',replicas:1,namespace:'stage'}},['namespace','replicas'],'Ревью строится на итоговом рендере.')
  ],
  'Обработай stdin JSON с manifests, name, replicas. Измени spec.replicas только у Deployment с указанным именем. Верни полный JSON-массив, сохранив порядок и остальные ресурсы. Лаборатория проверяет результат локального преобразования манифеста.',
  ['Сравни kind и metadata.name.','Service с тем же именем не следует менять.'],
  `import json, sys

data = json.load(sys.stdin)
for resource in data["manifests"]:
    if resource["kind"] == "Deployment" and resource["metadata"]["name"] == data["name"]:
        resource["spec"]["replicas"] = data["replicas"]
print(json.dumps(data["manifests"]))`),
  course({
    id:'ansible',title:'Ansible',topic:'Декларативное состояние и идемпотентность',duration:125,
    source:'https://docs.ansible.com/ansible/latest/playbook_guide/playbooks_intro.html',sourceName:'Ansible · Introduction to playbooks',
    summary:'Определи целевое состояние, проверь порядок задач и докажи, что повторный запуск ничего не меняет.'
  },[
    l('Inventory и область применения','Inventory задаёт хосты, группы и часть переменных. Play выбирает целевые группы. Ошибка в шаблоне hosts может применить безопасную на стенде задачу в другом окружении.','Разделяй inventory окружений, проверяй фактический список хостов до выполнения. Используй limit для узкого пробного запуска.','Сверь область изменений и манифест хостов с заявкой на выпуск.','ansible-playbook -i inventory play.yml --list-hosts'),
    l('Идемпотентность и наблюдаемое изменение','Идемпотентная задача приводит объект к одному и тому же состоянию после повторов. Простой shell-скрипт может переписывать файл на каждом запуске и бессмысленно перезапускать службу.','Пользуйся модулями состояния и явно проверяй содержимое, владельца и права. changed должен отражать реальное изменение.','Запусти дважды и сравни recap, inode или mtime файла и изменения процесса службы.','ansible.builtin.copy: {content: "workers=4", dest: /etc/app.conf, mode: "0640"}'),
    l('Шаблон и переменные','Шаблон связывает содержимое конфигурации с данными хоста. Ошибочная переменная может дать корректный синтаксис файла, но неподходящее значение для production.','Документируй обязательные переменные, их источники и порядок применения. Проверяй содержимое конфигурации до применения или штатным валидатором.','Отличай синтаксическую валидность и пригодность для целевого хоста: порты, пути и владельцы должны соответствовать окружению.','ansible.builtin.template: {src: app.j2, dest: /etc/app.conf}'),
    l('Handlers и reload','Перезапуск службы — побочный эффект, который должен быть привязан к нужному изменению. Уведомления handler могут объединяться и обычно выполняются после группы задач.','Отправляй notify только от изменившихся задач. Перед reload проверь синтаксис. Если инструкция зависит от немедленного обновления, явно учитывай семантику flush_handlers.','В повторном прогоне с неизменившимся файлом reload не должен происходить.','notify: Reload api'),
    l('Dry-run и последовательная раскатка','Check mode зависит от поддержки модуля, а diff может выводить чувствительные данные. Он полезен для проверки плана, но не заменяет выполнение на тестовом хосте.','Определи первую небольшую партию и условия остановки. Для опасных задач используй ограничение масштаба, а для секретов не выводи diff.','Проверь одну партию и критический smoke до продолжения.','ansible-playbook play.yml --check --limit canary'),
    l('Отказ в середине и восстановление','Несколько хостов могут оказаться в разных состояниях после сбоя. Повтор безопасен только если роли корректно определяют состояние и устраняют частичные изменения.','Локализуй упавшую задачу и хост, проверь уже изменённые объекты. Если нужна компенсация, храни предыдущую конфигурацию и критерии её безопасного возврата.','Повтори на ограниченном наборе и сверяй состояние, а не только exit code.','ansible-playbook play.yml --limit failed_hosts')
  ],[
    t('inventory-selection','Выбери хосты пробной раскатки','Верни алфавитный список ready хостов в группе canary.',{hosts:[['api2','prod',true],['api1','canary',true],['api3','canary',false]]},['api1'],'Область и готовность проверяются отдельно.'),
    t('config-drift','Найди несовпадающие значения','Верни отсортированные ключи required, где actual отличается или отсутствует.',{required:{workers:4,port:8080,mode:'0640'},actual:{workers:2,port:8080}},['mode','workers'],'Проверяй не только содержимое, но и режим.'),
    t('notify-handlers','Устрани повторные reload','Верни отсортированные уникальные handler изменившихся задач. Null игнорируй.',{tasks:[['a',true,'reload'],['b',true,'reload'],['c',false,'restart'],['d',true,null]]},['reload'],'Handler нужен только при change.'),
    t('serial-batch','Оцени первую партию','Верни первые batch_size хостов из given order.',{hosts:['a','b','c','d'],batch_size:2},['a','b'],'Порядок берётся из плана.'),
    t('failed-hosts','Отбери хосты для проверки','Верни алфавитный список хостов, где failed>0 или unreachable>0.',{recap:[['a',0,1],['b',0,0],['c',1,0]]},['a','c'],'Unreachable тоже оставляет неизвестное состояние.'),
    t('verify-noop','Докажи повторяемость','Верни true, если каждый повтор имеет changed=0 и failures=0.',{second_runs:[{changed:0,failures:0},{changed:1,failures:0}]},false,'Один изменившийся хост нарушает контракт повтора.'),
    t('variable-merge','Собери вход для шаблона','Верни base с заменой ключей из override.',{base:{port:80,workers:2,debug:false},override:{workers:5,debug:true}},{port:80,workers:5,debug:true},'Локальный источник меняет указанные поля.'),
    t('protect-output','Отбери разрешённые переменные для отчёта','Верни только keys из allow, присутствующие во входе.',{allow:['port','replicas'],variables:{port:8080,token:'training',replicas:2}},{port:8080,replicas:2},'Скрытые переменные не нужны в отчёте.'),
    t('restart-preconditions','Проверь возможность reload','Верни id изменённых хостов, где проверка конфигурации прошла. Порядок входа.',{states:[['a',true,false],['b',true,true],['c',false,true]]},['b'],'Плановая перезагрузка требует валидной конфигурации.')
  ],
  'Прочитай stdin JSON с path и content. Установи точное содержимое и права 0640, верни {"changed":true} при изменении содержимого или прав. При полном совпадении не переписывай файл. Это локальная реализация контракта идемпотентности; установка Ansible не нужна.',
  ['Сначала сравни существующие данные.','Не меняй mtime, если состояние уже совпало.'],
  `import json, os, stat, sys
from pathlib import Path

data = json.load(sys.stdin)
path = Path(data["path"])
changed = False
if not path.exists() or path.read_text(encoding="utf-8") != data["content"]:
    path.write_text(data["content"], encoding="utf-8")
    changed = True
if stat.S_IMODE(path.stat().st_mode) != 0o640:
    os.chmod(path, 0o640)
    changed = True
print(json.dumps({"changed":changed}))`),
  course({
    id:'terraform',title:'Terraform и IaC',topic:'Plan, state и безопасные изменения',duration:140,
    source:'https://developer.hashicorp.com/terraform/internals/json-format',sourceName:'HashiCorp · JSON Output Format',
    summary:'Прочитай план, отдели создание от замены и подготовь отчёт, пригодный для решения о применении.'
  },[
    l('Конфигурация, state и реальность','Terraform связывает описанный ресурс и объект провайдера через state. План сравнивает желаемое состояние с наблюдаемым. State нельзя считать точным перечнем без проверки обновления.','Храни state в контролируемом backend и учитывай блокировку. Не редактируй его вручную без конкретного runbook и резервной копии.','Сверь workspace, учётную запись провайдера и адрес ресурса перед заказом изменений.','terraform state list'),
    l('Граф зависимостей ресурсов','Ссылки между ресурсами позволяют Terraform вывести порядок действий. Принудительный depends_on полезен для невидимой контрактной связи, но не следует заменять им все ссылки.','Описывай связи через атрибуты. При рассмотрении plan проверяй, что неизвестные до применения значения не скрывают критические последствия.','Сопоставь изменение зависимости и обновление её потребителей.','resource.vpc.id → resource.subnet.vpc_id'),
    l('Plan JSON и разрушительные операции','План различает create, update, delete и замену. Замена может иметь порядок delete/create либо create/delete. Оба варианта требуют оценки риска.','Читай resource_changes и change.actions из terraform show -json. Разделяй чистое удаление и замену. Проверяй schema version и не публикуй исходный JSON без контрмер: данные могут быть чувствительными.','Сверь отчёт относительно конкретного plan-файла, а не предыдущей ревизии.','terraform show -json release.tfplan'),
    l('Drift и перемещение адресов','Ручная операция или изменение модульной структуры может выглядеть для IaC как удаление и создание. Иногда реальный объект остаётся тем же.','Определи, изменилась ли реальность, конфигурация или адрес в state. Для поддерживаемого переезда используй moved или импорт по соответствующему плану.','Подтверди, что после исправления адреса план не пересоздаёт постоянные данные.','moved { from = aws_instance.old; to = aws_instance.new }'),
    l('Безопасность state и пределы плана','Sensitive скрывает значение в некоторых человекочитаемых выводах, но это не механизм удаления секрета из state. Вывод plan и доступ к backend требуют контроля.','Ограничь доступ и включи аудит. В CI передавай только краткий отчёт, сохраняй план по неизменяемому идентификатору и применяй именно согласованный артефакт.','Проверь, кто видел state и кто может изменить целевое окружение.','terraform plan -out=release.tfplan'),
    l('Проверка результата после apply','Успешное создание ресурса не доказывает полезное состояние приложения. DNS, политики доступа и размещение данных проверяются отдельно.','Определи после применения наблюдаемые критерии: достижимость сервиса, ожидаемые теги, ограничения и здоровье. Отдельно оцени план восстановления.','Сравни apply с планом, пройди smoke и зафиксируй изменения адресов и идентификаторов.','terraform apply release.tfplan')
  ],[
    t('plan-deletions','Найди чистые удаления','Верни отсортированные адреса с actions ровно ["delete"].',{changes:[['b',['create','delete']],['a',['delete']],['c',['no-op']],['d',['delete']]]},['a','d'],'Замена выделяется отдельно.'),
    t('plan-replace','Найди замены в обоих порядках','Верни отсортированные адреса, действия которых содержат и create, и delete.',{changes:[['b',['create','delete']],['a',['delete','create']],['c',['delete']]]},['a','b'],'Порядок операций зависит от lifecycle.'),
    t('protected-resources','Отметь рискованные действия','Верни адреса из protected, где actions содержат delete. Сортируй.',{protected:['db','bucket'],changes:[['db',['delete','create']],['cache',['delete']],['bucket',['update']]]},['db'],'Замена содержит разрушительное действие.'),
    t('state-addresses','Найди адреса вне конфигурации','Верни отсортированные адреса, присутствующие только в state.',{state:['api','logs','old-db'],configuration:['api','logs','new-db']},['old-db'],'При переименовании сначала исследуй соответствие объектов.'),
    t('workspace-check','Проверь принадлежность плана окружению','Верни true только при совпадении workspace и account у expected и plan.',{expected:{workspace:'prod',account:'100'},plan:{workspace:'prod',account:'200'}},false,'Имя workspace не заменяет идентификатор учётной записи.'),
    t('approved-plan','Не применяй другой plan','Верни id запросов с approved=true и совпадающими requested_digest и reviewed_digest.',{runs:[['a',true,'55','55'],['b',true,'77','99'],['c',false,'88','88']]},['a'],'Свяжи решение с проверенным артефактом.'),
    t('output-filter','Собери публичный отчёт','Верни карту name→value только для outputs с sensitive=false.',{outputs:{url:{value:'https://example.test',sensitive:false},token:{value:'training',sensitive:true},port:{value:443,sensitive:false}}},{url:'https://example.test',port:443},'Отчёт не включает чувствительные значения.'),
    t('after-apply','Найди отсутствующие smoke-проверки','Верни отсортированные имена required без результата true.',{required:['dns','http','iam'],result:{dns:true,http:false}},['http','iam'],'Apply не заменяет smoke.'),
    t('replace-budget','Посчитай размер изменения','Верни create_only, delete_only и replace как количества соответствующих ресурсов.',{actions:[['create'],['update'],['delete'],['delete','create'],['create','delete']]},{create_only:1,delete_only:1,replace:2},'Одну замену не считай двумя ресурсами.')
  ],
  'Прочитай план Terraform JSON из stdin. Верни объект delete и replace с отсортированными адресами чистых удалений и замен. Замена содержит create и delete в любом порядке. Проверка не применяет план и не подключается к облаку.',
  ['Ищи resource_changes и change.actions.','Не включай замену в список чистых удалений.'],
  `import json, sys

result = {"delete": [], "replace": []}
for item in json.load(sys.stdin)["resource_changes"]:
    actions = item["change"]["actions"]
    if actions == ["delete"]:
        result["delete"].append(item["address"])
    elif "create" in actions and "delete" in actions:
        result["replace"].append(item["address"])
for entries in result.values():
    entries.sort()
print(json.dumps(result))`)
];
