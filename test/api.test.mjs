import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {scryptSync} from 'node:crypto';
import {consentVersion} from '../server/privacy.mjs';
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
  const account={email:'one@example.test',password:'sample-password',consent:consentVersion};
  assert.equal((await request('/health/ready')).status,200);
  assert.equal((await request('/api/progress')).status,401);
  assert.equal((await request('/api/register',account,null,{Origin:'https://example.org'})).status,403);
  assert.equal((await request('/api/register',{...account,consent:'old'})).status,400);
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
  assert.equal((await request('/api/delete-account',{password:'wrong'},sid)).status,401);
  const signedIn=await request('/api/login',account);
  const secondSid=signedIn.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/api/delete-account',{password:account.password},secondSid)).status,200);
  assert.equal((await request('/api/progress',undefined,secondSid)).status,401);
  assert.equal((await request('/api/logout',{},sid)).status,200);
  assert.equal((await request('/api/progress',undefined,sid)).status,401);
});


test('legacy accounts migrate in place, request consent and reject a mismatched key', async t=>{
  const folder=await mkdtemp(join(tmpdir(),'satl-privacy-'));
  const database=join(folder,'legacy.sqlite');
  t.after(()=>rm(folder,{recursive:true,force:true}));
  const old=new DatabaseSync(database);
  const salt='0'.repeat(32);
  const email='legacy@example.test';
  const password='legacy-passphrase';
  const source='SELECT 42 /* legacy private code */';
  old.exec(`
    CREATE TABLE users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE attempts(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), task_id TEXT NOT NULL, created_at TEXT NOT NULL, passed INTEGER NOT NULL, source TEXT NOT NULL);
  `);
  old.prepare('INSERT INTO users VALUES (1,?,?)').run(email,salt+':'+scryptSync(password,salt,64).toString('hex'));
  old.prepare('INSERT INTO attempts VALUES (1,1,?,?,1,?)').run('filter','2026-01-01T12:00:00Z',source);
  old.close();
  const dataKey='a1'.repeat(32);
  const server=await createApp({database,dataKey,publicOrigin:'https://academy.example',
    operatorName:'Test',operatorAddress:'Address',operatorEmail:'privacy@example.test'});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  let cookie;
  const request=(action,body,origin='https://academy.example')=>fetch(base+'/api/'+action,{
    ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
    headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{})}
  });
  const login=await request('login',{email,password});
  assert.equal(login.status,200);
  const header=login.headers.get('set-cookie');
  assert.match(header,/^__Host-satl=/);
  assert.match(header,/; Secure;/);
  assert.deepEqual(await login.json(),{user:{email,consentRequired:true}});
  cookie=header.split(';')[0];
  assert.equal((await request('progress')).status,403);
  assert.equal((await request('consent',{consent:consentVersion},'http://academy.example')).status,403);
  assert.equal((await request('consent',{consent:consentVersion})).status,200);
  const progress=await (await request('progress')).json();
  assert.equal(progress.history[0].source,source);
  const encrypted=new DatabaseSync(database);
  const user=encrypted.prepare('SELECT * FROM users').get();
  assert.notEqual(user.email,email);
  assert.match(user.email_lookup,/^[0-9a-f]{64}$/);
  assert.match(user.password_hash,/^s2:/);
  assert.equal(user.consent_version,consentVersion);
  assert.notEqual(encrypted.prepare('SELECT source FROM attempts').get().source,source);
  encrypted.close();
  for (const file of [database,database+'-wal']) {
    const bytes=await readFile(file);
    assert.equal(bytes.includes(email),false);
    assert.equal(bytes.includes(source),false);
  }
  await assert.rejects(createApp({database,dataKey:'b2'.repeat(32)}),/Ключ не соответствует базе/);
});
