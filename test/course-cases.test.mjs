import test from 'node:test';
import assert from 'node:assert/strict';
import {workshops} from '../src/workshops.js';
import {lessons} from '../src/content.js';
import {practiceCount,verifyArtifact} from '../src/course-cases.js';

test('all published courses reach six lectures and ten independent practices',()=>{
  assert.equal(lessons.length,10);
  for(const module of workshops) {
    assert.ok(module.lessons.length>=6,module.id+' lecture count');
    assert.ok(practiceCount(module)>=10,module.id+' practice count');
    const ids=[...(module.drills || []),...(module.practices || [])].map(task=>task.id);
    assert.equal(new Set(ids).size,ids.length,module.id+' unique exercise routes');
  }
  assert.equal(workshops.flatMap(module=>module.practices || []).length,99);
});

for (const module of workshops.filter(item=>item.practices)) {
  test(module.id+' rejects wrong types and accepts JSON records independent of key order',()=>{
    for (const task of module.practices) {
      const expected=task.expected;
      const decoded=JSON.parse(JSON.stringify(expected));
      assert.equal(verifyArtifact(decoded,expected),null,task.id);
      if (expected && typeof expected==='object' && !Array.isArray(expected)) {
        const reordered=Object.fromEntries(Object.entries(expected).reverse());
        assert.equal(verifyArtifact(reordered,expected),null,task.id);
        assert.ok(verifyArtifact({...decoded,unexpected:1},expected),task.id);
      }
      assert.ok(verifyArtifact(typeof expected==='number'?'0':-1,expected),task.id);
    }
  });
}
