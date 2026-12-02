import test from 'node:test';
import assert from 'node:assert/strict';
import initSqlJs from 'sql.js';
import {evaluate} from '../src/grade.js';
import {lessons} from '../src/content.js';

const SQL = await initSqlJs();
for (const lesson of lessons) {
  test(lesson.id + ' accepts the reference and rejects the starter', () => {
    assert.equal(evaluate(SQL,lesson.id,lesson.solution,true).passed,true);
    assert.equal(evaluate(SQL,lesson.id,lesson.starter,true).passed,false);
  });
}
test('equivalent CTE works and hard-coded sample results fail elsewhere', () => {
  const alternate='WITH errors AS (SELECT * FROM requests WHERE status >= 500 AND status < 600) SELECT id, service, status FROM errors ORDER BY id ASC';
  assert.equal(evaluate(SQL,'filter',alternate,true).passed,true);
  const sampleOnly="SELECT id, service, status FROM requests WHERE id IN (3,12,14,17,23,27) ORDER BY id";
  assert.deepEqual(evaluate(SQL,'filter',sampleOnly,true).tests.map(test=>test.passed),[true,false,false]);
});
test('inspector runs SQL and blocks multiple statements or changes', () => {
  assert.deepEqual(evaluate(SQL,'filter','SELECT COUNT(*) AS total FROM requests',false).output[0].values,[[9]]);
  assert.throws(()=>evaluate(SQL,'filter','SELECT 1; SELECT 2',false),/один SQL/);
  assert.throws(()=>evaluate(SQL,'filter','WITH c AS (SELECT 1) DELETE FROM requests',false),/readonly/i);
});
