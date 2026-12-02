import {lessons, orders} from './content.js';

const fixtures = [
  ['Журнал из условия', orders],
  ['Границы 5xx и порядок', [[9,'app',599,36],[7,'app',500,30],[2,'app',499,20],[8,'proxy',600,5],[1,'db',503,500],[3,'db',504,501],[6,'app',502,11],[4,'db',502,14],[5,'cache',500,12]]],
  ['Пропуски и успешные запросы', [[3,'api',null,0],[1,'api',200,1],[2,'web',204,3],[4,'web',200,3]]]
];

function openFixture(SQL, rows) {
  const db = new SQL.Database();
  db.run('CREATE TABLE requests (id INTEGER PRIMARY KEY, service TEXT NOT NULL, status INTEGER, duration_ms INTEGER)');
  for (const row of rows) db.run('INSERT INTO requests VALUES (?, ?, ?, ?)', row);
  return db;
}

function readRows(statement) {
  const columns = statement.getColumnNames();
  const values = [];
  let total = 0;
  while (statement.step()) {
    if (values.length >= 100) throw new Error('Вывод ограничен 100 строками.');
    const row = statement.get();
    for (const cell of row) total += typeof cell === 'string' ? cell.length : (cell?.byteLength ?? 8);
    if (total > 64_000) throw new Error('Результат слишком большой.');
    values.push(row);
  }
  return {columns, values};
}

export function evaluate(SQL, taskId, source, check) {
  if (typeof source !== 'string' || source.trim().length === 0 || source.length > 10000) {
    throw new Error('Введи SQL-запрос длиной до 10 000 символов.');
  }
  if (!/^\s*(?:(?:--[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)*(SELECT|WITH)\b/i.test(source)) {
    throw new Error('Используй запрос SELECT или WITH.');
  }
  const lesson = lessons.find(item => item.id === taskId);
  if (!lesson) throw new Error('Задание не найдено.');
  const started = performance.now();
  const tests = [];
  let output = [];
  for (const [name, rows] of check ? fixtures : fixtures.slice(0, 1)) {
    const db = openFixture(SQL, rows);
    try {
      db.run('PRAGMA hard_heap_limit = 16777216');
      db.run('PRAGMA query_only = ON');
      const iterator = db.iterateStatements(source);
      const first = iterator.next();
      if (first.done) throw new Error('Запрос пуст.');
      const actual = readRows(first.value);
      if (!iterator.next().done) throw new Error('Введи один SQL-запрос.');
      if (tests.length === 0) output = [actual];
      const reference = db.prepare(lesson.solution);
      const expected = readRows(reference);
      reference.free();
      const passed = JSON.stringify(expected) === JSON.stringify(actual);
      const detail = passed ? 'Результат совпал.' : expected.columns.join() !== actual.columns.join() ? 'Проверь имена и порядок столбцов.' : 'Проверь отбор строк, значения и сортировку.';
      tests.push({name, passed, detail});
    } finally {
      db.close();
    }
  }
  return {output, tests:check ? tests : [], passed:check && tests.every(test=>test.passed), ms:Math.round(performance.now()-started)};
}
