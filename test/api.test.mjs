import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../server/index.mjs';
import {lessons} from '../src/content.js';

test('register, grade, worker timeout, account isolation, persistence and logout', async t => {
  const folder=await mkdtemp(join(tmpdir(),'satl-test-'));
  let app;
  let base;
  async function start() {
    app=await createApp({database:join(folder,'test.sqlite')});
    app.listen(0,'127.0.0.1');
    await once(app,'listening');
    base='http://127.0.0.1:'+app.address().port;
  }
  async function stop() { if (app?.listening) await new Promise(done=>app.close(done)); }
  t.after(async()=>{await stop();await rm(folder,{recursive:true,force:true});});
  await start();
  const request=(path, body, sid, extra={})=>fetch(base+path,{
    method:body===undefined?'GET':'POST',
    headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(sid?{Cookie:sid}:{}),...extra},
    body:body===undefined?undefined:JSON.stringify(body)
  });
  const account={email:'one@example.test',password:'sample-password'};
  assert.equal((await request('/health/ready')).status,200);
  assert.equal((await request('/api/progress')).status,401);
  assert.equal((await request('/api/register',account,null,{Origin:'https://example.org'})).status,403);
  const registered=await request('/api/register',account);
  assert.equal(registered.status,201);
  const cookie=registered.headers.get('set-cookie');
  assert.match(cookie,/HttpOnly; SameSite=Strict/);
  const sid=cookie.split(';')[0];
  const other=(await request('/api/register',{...account,email:'two@example.test'})).headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/api/login',{...account,password:'invalid-password'})).status,401);
  const check=await request('/api/check',{task:'filter',source:lessons[0].solution},sid);
  assert.equal(check.status,200);
  assert.equal((await check.json()).passed,true);
  const hang='WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n) SELECT MAX(x) FROM n';
  assert.equal((await request('/api/check',{task:'filter',source:hang},sid)).status,422);
  assert.deepEqual((await (await request('/api/progress',undefined,other)).json()).completed,[]);
  await stop();
  await start();
  assert.deepEqual((await (await request('/api/progress',undefined,sid)).json()).completed,['filter']);
  assert.equal((await request('/api/logout',{},sid)).status,200);
  assert.equal((await request('/api/progress',undefined,sid)).status,401);
});
