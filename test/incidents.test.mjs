import assert from 'node:assert/strict';
import test from 'node:test';
import {incidentLevels, incidents} from '../src/incidents.js';
import {lessons} from '../src/content.js';
import {workshops} from '../src/workshops.js';

test('all incident decisions, evidence and course links resolve',()=>{
  const routes=new Set([
    ...lessons.map(item=>'#lesson/'+item.id),
    ...workshops.map(item=>'#workshop/'+item.id)
  ]);
  assert.equal(incidents.length,18);
  assert.equal(new Set(incidents.map(item=>item.id)).size,18);
  const original=new Set(['queue','gateway','disk']);
  for (const [id] of incidentLevels) {
    assert.equal(incidents.filter(item=>item.level===id && !original.has(item.id)).length,5);
  }
  for (const item of incidents) {
    assert.ok(routes.has(item.next),item.id);
    assert.equal(new Set(item.signals).size,item.signals.length,item.id);
    assert.ok(item.signals.length>=2,item.id);
    assert.ok(item.signals.every(index=>item.evidence[index]),item.id);
    assert.equal(item.answer.length,3,item.id);
    for (const [index,field] of ['diagnosis','fix','verify'].entries()) {
      assert.equal(item[field].length,3,item.id);
      assert.ok(item[field][item.answer[index]],item.id);
      assert.equal(new Set(item[field].map(([label])=>label)).size,3,item.id);
    }
  }
});
