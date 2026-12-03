import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {workshops} from '../src/workshops.js';

const labRoot=fileURLToPath(new URL('../public/labs/',import.meta.url));
for (const {id, lab, labScript} of workshops) {
  test(id + ' lab rejects initial state and accepts documented solution', async t=>{
    const temporary=await mkdtemp(join(tmpdir(),'satl-lab-'));
    t.after(()=>rm(temporary,{recursive:true,force:true}));
    const workspace=join(temporary, 'practice room');
    const invoke=(...args)=>spawnSync('bash',args,{cwd:temporary,encoding:'utf8',timeout:['docker','compose','go-probe','nginx'].includes(id)?120000:10000});
    function verify(action) { return invoke(join(labRoot,labScript || id+'.sh'),action,...(labScript?[id]:[]),workspace); }
    const setup=verify('setup');
    assert.equal(setup.status,0,setup.stderr);
    assert.equal(verify('check').status,1);
    const fixed=invoke('-c', 'set -e\ncd -- "$1"\n'+lab.solution, 'reference',workspace);
    assert.equal(fixed.status,0,fixed.stderr);
    const check=verify('check');
    assert.equal(check.status,0,check.stdout+check.stderr);
  });
}

test('curriculum exposes all available workshops and keeps unique topics', async ()=>{
  const {curriculum}=await import('../src/curriculum.js');
  const topics=curriculum.flatMap(level=>level.modules);
  assert.equal(topics.length,47);
  assert.equal(new Set(topics.map(([title])=>title)).size,topics.length);
  assert.deepEqual(topics.flatMap(([,id])=>id?[id]:[]).sort(),workshops.map(module=>module.id).sort());
});

for (const module of workshops.filter(item=>item.drills)) {
  test(module.id+' reaches six lectures and ten independently checked practices', async t=>{
    assert.equal(module.lessons.length,6);
    assert.equal(module.drills.length+1,10);
    for (const drill of module.drills) {
      await t.test(drill.id,async sub=>{
        const temporary=await mkdtemp(join(tmpdir(),'satl-drill-'));
        sub.after(()=>rm(temporary,{recursive:true,force:true}));
        const workspace=join(temporary,'exercise room');
        const invoke=(...args)=>spawnSync('bash',args,{encoding:'utf8',timeout:10000});
        const run=action=>invoke(join(labRoot,module.id+'-drills.sh'),action,drill.id,workspace);
        const setup=run('setup');
        assert.equal(setup.status,0,setup.stderr);
        assert.equal(run('check').status,1);
        if (module.drillFile) {
          await writeFile(join(workspace,module.drillFile), drill.solution+'\n');
        } else {
          const solved=invoke('-c','set -e\ncd -- "$1"\n'+drill.solution,'reference',workspace);
          assert.equal(solved.status,0,solved.stderr);
        }
        const checked=run('check');
        assert.equal(checked.status,0,checked.stdout+checked.stderr);
      });
    }
  });
}
