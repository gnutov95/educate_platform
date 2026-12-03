export const gitLessons = [
  {
    title:'Отмена изменений: рабочее дерево, коммит и история',
    sections:[
      ['Сначала определи, где находится правка','git diff показывает изменения рабочей копии, git diff --staged — будущий коммит, git log — опубликованную цепочку. Перед отменой определи, на каком уровне возникла проблема. Одинаковый текст в файле может требовать разных действий, если он находится в незакоммиченной правке или уже развёрнут.'],
      ['Restore, amend и revert','git restore -- путь возвращает содержимое из индекса в рабочую копию. Amend заменяет последний коммит новым объектом и подходит для локальной ветки до общего использования. Revert добавляет обратный коммит. Когда коллеги уже опираются на историю, обратный коммит позволяет сохранить зафиксированный контекст и продолжить обычный push.'],
      ['Откат не отменяет последствия','Обратный коммит для конфигурации ещё нужно доставить в окружение и проверить. Вызванное релизом состояние внешних систем может сохраниться. Для аварийного исправления запиши прежнюю и целевую версии, неизменные соседние параметры и наблюдаемый критерий восстановления.']
    ],
    example:'git status --short\ngit diff --staged\ngit revert deployed'
  },
  {
    title:'Параллельная работа, конфликты и отметки релизов',
    sections:[
      ['Спрятать или разделить рабочую копию','Stash сохраняет локальные изменения как Git-объекты. Неотслеживаемые файлы по умолчанию не входят, для них добавь -u. Worktree создаёт отдельный каталог с собственной рабочей копией и индексом. Он удобен для срочного исправления, когда текущая папка должна остаться доступной с начатой работой.'],
      ['Решай конфликт по назначению конфигурации','У конфликтного файла есть общая база и версии обеих веток. Изучи три версии и сформулируй итог: например, одна ветка вводит регион, другая увеличивает число воркеров. После редактирования добавь файл в индекс, проверь отсутствие маркеров и протестируй комбинированные значения.'],
      ['Отметь то, что реально проверили','Аннотированный тег фиксирует объект, автора и сообщение. Привязывай тег к проверенному коммиту, чтобы ветка могла двигаться независимо. При записи релиза указывай коммит и контрольную сумму артефакта. Существующий опубликованный тег не должен переезжать на новый объект.']
    ],
    example:'git stash push -u -m "shift handoff"\ngit worktree add -b hotfix/timeout hotfix baseline\ngit tag -a v1.4.0 baseline -m "Verified release 1.4.0"'
  }
];

export const gitDrills = [
  {id:'stage-only',title:'В индекс попала только нужная правка',task:'Не создавай коммит. Добавь в индекс только service.env с workers=4. Параллельная правка runtime.env должна остаться локальной.',hints:['Перед выборочным git add проверь две изменённые строки через git diff.'],solution:'git add -- service.env\ngit diff --staged'},
  {id:'amend-local',title:'Исправь последний локальный коммит',task:'Замени текущий локальный WIP-коммит, добавив workers=6 и сообщение Tune worker capacity. В истории после baseline должен остаться ровно один коммит.',hints:['Изменение уже лежит в рабочей копии. Добавь его в индекс перед amend.'],solution:'git add -- service.env\ngit commit --amend -m "Tune worker capacity"'},
  {id:'revert-shared',title:'Откати сбой, сохрани соседний коммит',task:'В общей истории коммит deployed выставил workers=0. Добавь один обратный коммит. Рабочий лимит должен вернуться к 2, а новый timeout=9 сохраниться.',hints:['Revert принимает старый коммит, к которому ведёт тег deployed.'],solution:'git revert --no-edit deployed'},
  {id:'restore-path',title:'Отмени правку только одного файла',task:'Верни service.env к текущему коммиту. Оставь незакоммиченную правку timeout=8 в runtime.env, индекс должен быть чист.',hints:['Укажи путь после разделителя -- в git restore.'],solution:'git restore -- service.env'},
  {id:'stash-context',title:'Спрячь изменение и новые заметки',task:'Сохрани изменённый service.env и неотслеживаемый notes.txt в одном stash с сообщением shift handoff. Рабочая копия должна стать чистой, историю main не меняй.',hints:['Флаг -u включает новые файлы.'],solution:'git stash push -u -m "shift handoff"'},
  {id:'resolve-merge',title:'Объедини изменения конфигурации',task:'Слей incoming в main. Разреши конфликт так, чтобы service.env содержал workers=3 и region=eu на отдельных строках. Заверши merge-коммитом.',hints:['Отдельные ветки поменяли пересекающийся участок. Выбери нужные значения и добавь исправленный файл.'],solution:"git merge incoming || git status --short\nprintf 'workers=3\\nregion=eu\\n' > service.env\ngit add -- service.env\ngit commit -m 'Merge capacity and deployment region'"},
  {id:'find-regression',title:'Найди первый сбойный коммит',task:'Найди через git bisect и bash probe.sh первый коммит, на котором проверка перестала работать. Запиши его полный хэш одной строкой в results.txt и вернись на main.',hints:['baseline — хороший снимок, bad-release — плохой. git bisect run классифицирует снимки по коду выхода.'],solution:"git bisect start bad-release baseline\ngit bisect run bash probe.sh\ngit rev-parse HEAD > results.txt\ngit bisect reset"},
  {id:'worktree-hotfix',title:'Сделай hotfix в отдельной рабочей копии',task:'Создай связанный worktree hotfix с веткой hotfix/timeout от baseline. В нём зафиксируй timeout=7 одним коммитом. Основной каталог должен остаться на baseline и main.',hints:['git worktree add -b создаёт ветку и отдельный каталог за один шаг.'],solution:"git worktree add -b hotfix/timeout hotfix baseline\nprintf 'timeout=7\\n' > hotfix/runtime.env\ngit -C hotfix add -- runtime.env\ngit -C hotfix commit -m 'Raise request timeout'"},
  {id:'release-tag',title:'Отметь проверенный снимок релиза',task:'Поставь аннотированный тег v1.4.0 на baseline. Сообщение тега должно быть Verified release 1.4.0.',hints:['У лёгкого тега нет собственного объекта с сообщением. Используй -a.'],solution:'git tag -a v1.4.0 baseline -m "Verified release 1.4.0"'}
];
