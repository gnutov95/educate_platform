import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {createHash, randomBytes} from 'node:crypto';
import {readFile, mkdir} from 'node:fs/promises';
import {dirname, extname, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';
import {lessons} from '../src/content.js';
import {attemptContext, consentVersion, emailContext, migrate, passwordHash, protector, verifyPassword} from './privacy.mjs';

const digest = token => createHash('sha256').update(token).digest('hex');
const sessionAge = 7 * 24 * 60 * 60;
const staticRoot = fileURLToPath(new URL('../dist/', import.meta.url));
const staticDir = resolve(staticRoot);
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.svg':'image/svg+xml'};
const fault = (status, message) => Object.assign(new Error(message), {status});

async function jsonBody(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw fault(415, 'Ожидается JSON.');
  let size = 0;
  const parts = [];
  for await (const part of req.iterator({destroyOnReturn:false})) {
    size += part.length;
    if (size > 64_000) { req.resume(); throw fault(413, 'Запрос слишком большой.'); }
    parts.push(part);
  }
  try {
    const data = JSON.parse(Buffer.concat(parts).toString());
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch { throw fault(400, 'Некорректный JSON.'); }
}

function grade(task, source) {
  const worker = new Worker(new URL('./check.mjs', import.meta.url), {workerData:{task, source}, resourceLimits:{maxOldGenerationSizeMb:64}});
  return new Promise((done, fail) => {
    const timer = setTimeout(() => {
      fail(fault(422, 'Превышено время выполнения.'));
      void worker.terminate();
    }, 2500);
    worker.once('message', ({result, error}) => {
      clearTimeout(timer);
      if (error) fail(fault(422, error)); else done(result);
    });
    worker.once('error', error => { clearTimeout(timer); fail(error); });
    worker.once('exit', () => { clearTimeout(timer); fail(fault(503, 'Выполнение прервано.')); });
  });
}

export async function createApp({
  database=process.env.DB_PATH || 'data/academy.sqlite',
  publicOrigin=process.env.PUBLIC_ORIGIN,
  dataKey=process.env.DATA_KEY_HEX,
  operatorName=process.env.PD_OPERATOR_NAME,
  operatorAddress=process.env.PD_OPERATOR_ADDRESS,
  operatorEmail=process.env.PD_OPERATOR_EMAIL,
  secure=process.env.SECURE_COOKIES === '1'
}={}) {
  if (publicOrigin && (new URL(publicOrigin).origin !== publicOrigin || !publicOrigin.startsWith('https://') ||
      !operatorName?.trim() || !operatorAddress?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(operatorEmail || ''))) {
    throw new Error('Публичный режим требует HTTPS origin и реквизиты оператора.');
  }
  if (database !== ':memory:') await mkdir(dirname(database), {recursive:true,mode:0o700});
  const crypto=await protector(database,dataKey,Boolean(publicOrigin));
  const db = new DatabaseSync(database);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA secure_delete = ON');
    migrate(db,crypto);
  } catch (error) {
    db.close();
    throw error;
  }
  const authWindows = new Map();
  const busy = new Set();
  let authInFlight=0;
  function limitAuth(ip, now) {
    for (const [key, value] of authWindows) if (value.until <= now) authWindows.delete(key);
    if (!authWindows.has(ip) && authWindows.size >= 5000) throw fault(429, 'Повтори попытку позже.');
    const limit = authWindows.get(ip) ?? {count:0, until:now+60};
    authWindows.set(ip, limit);
    if (++limit.count > 12) throw fault(429, 'Слишком много попыток. Повтори через минуту.');
  }
  secure ||= Boolean(publicOrigin);
  const cookieName=secure?'__Host-satl':'satl';
  const cookie = token => cookieName+'='+token+'; Path=/; HttpOnly; SameSite=Strict'+(secure?'; Secure':'');
  const accountData = user => ({email:crypto.decrypt(user.email,emailContext(user.email_lookup)),consentRequired:user.consent_version!==consentVersion});
  const recordConsent = id => db.prepare('UPDATE users SET consent_version=?,consent_at=? WHERE id=?')
    .run(consentVersion,new Date().toISOString(),id);
  const server = createServer(async (req, res) => {
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    if (publicOrigin) res.setHeader('Strict-Transport-Security','max-age=31536000');
    const json = (status, body) => {
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(JSON.stringify(body));
    };
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      const method = req.method;
      if (path === '/health/live' && method === 'GET') return json(200, {status:'ok'});
      if (path === '/health/ready' && method === 'GET') {
        db.prepare('SELECT 1').get();
        return json(200, {status:'ok'});
      }
      if (!path.startsWith('/api/')) {
        if (method !== 'GET' && method !== 'HEAD') return json(405, {error:'Метод не поддерживается.'});
        const file = resolve(staticDir, '.' + decodeURIComponent(path === '/' ? '/index.html' : path));
        if (!file.startsWith(staticDir + sep)) return json(404, {error:'Страница не найдена.'});
        let bytes;
        try { bytes = await readFile(file); } catch (error) {
          if (['ENOENT','EISDIR','ENOTDIR'].includes(error.code)) return json(404, {error:'Страница не найдена.'});
          throw error;
        }
        res.writeHead(200, {'Content-Type':mime[extname(file)] || 'application/octet-stream','X-Content-Type-Options':'nosniff'});
        return res.end(method === 'HEAD' ? undefined : bytes);
      }
      if (path === '/api/status' && method === 'GET') return json(200, {
        mode:'server',consentVersion,operator:publicOrigin?{name:operatorName,address:operatorAddress,email:operatorEmail}:null
      });
      if (method === 'POST' && (req.headers['sec-fetch-site'] === 'cross-site' ||
        (req.headers.origin && !(publicOrigin ? req.headers.origin === publicOrigin :
          ['http://','https://'].some(protocol=>req.headers.origin===protocol+req.headers.host))))) {
        throw fault(403, 'Запрос из другого источника.');
      }
      const token = req.headers.cookie?.split(';').map(value=>value.trim()).find(value=>value.startsWith(cookieName+'='))?.slice(cookieName.length+1);
      const tokenHash = /^[0-9a-f]{64}$/.test(token || '') ? digest(token) : null;
      const now = Math.floor(Date.now()/1000);
      const user = tokenHash && db.prepare('SELECT users.* FROM sessions JOIN users ON users.id=user_id WHERE token_hash=? AND expires_at>?').get(tokenHash, now);
      const sessionActive=()=>Boolean(db.prepare('SELECT 1 FROM sessions WHERE token_hash=? AND expires_at>?').get(tokenHash,Math.floor(Date.now()/1000)));
      if (method === 'POST' && ['/api/register','/api/login'].includes(path)) {
        limitAuth(req.socket.remoteAddress,now);
        const {email:rawEmail, password, consent} = await jsonBody(req);
        const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
        const registering=path==='/api/register';
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          typeof password !== 'string' || password.length < 10 || password.length > 128) throw fault(400, 'Укажи email и пароль от 10 до 128 символов.');
        if (registering && consent!==consentVersion) throw fault(400,'Подтверди отдельное согласие на обработку данных.');
        if (authInFlight>=3) throw fault(429,'Повтори попытку позже.');
        const lookup=crypto.index(email);
        let account=db.prepare('SELECT * FROM users WHERE email_lookup=?').get(lookup);
        authInFlight++;
        try {
          if (registering) {
            const hash=await passwordHash(password);
            const {changes}=db.prepare(`INSERT INTO users(email,email_lookup,password_hash,consent_version,consent_at)
              VALUES (?,?,?,?,?) ON CONFLICT(email_lookup) DO NOTHING`).run(
                crypto.encrypt(email,emailContext(lookup)),lookup,hash,consentVersion,new Date().toISOString()
              );
            if (!changes) throw fault(409,'Регистрация с этим адресом недоступна.');
            account=db.prepare('SELECT * FROM users WHERE email_lookup=?').get(lookup);
          } else {
            if (!await verifyPassword(password,account?.password_hash) || !account) throw fault(401,'Неверный email или пароль.');
            const upgraded=account.password_hash.startsWith('s2:')?null:await passwordHash(password);
            if (!db.prepare('SELECT 1 FROM users WHERE id=? AND email_lookup=? AND password_hash=?').get(account.id,lookup,account.password_hash)) {
              throw fault(401,'Неверный email или пароль.');
            }
            if (upgraded) db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(upgraded,account.id);
          }
        } finally { authInFlight--; }
        if (tokenHash) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(tokenHash);
        db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now);
        const issued = randomBytes(32).toString('hex');
        db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(issued),account.id,now+sessionAge);
        res.setHeader('Set-Cookie', cookie(issued) + '; Max-Age=' + sessionAge);
        return json(path === '/api/register' ? 201 : 200, {user:accountData(account)});
      }
      if (path === '/api/logout' && method === 'POST') {
        if (tokenHash) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(tokenHash);
        res.setHeader('Set-Cookie', cookie('')+'; Max-Age=0');
        return json(200, {});
      }
      if (path === '/api/me' && method === 'GET') return json(200, {user:user ? accountData(user) : null});
      if (path === '/api/consent' && method === 'POST') {
        if (!user) throw fault(401,'Войди в аккаунт.');
        if ((await jsonBody(req)).consent!==consentVersion) throw fault(400,'Подтверди действующую редакцию согласия.');
        if (!sessionActive()) throw fault(401,'Сеанс завершён.');
        recordConsent(user.id);
        return json(200,{user:accountData({...user,consent_version:consentVersion})});
      }
      if (path === '/api/delete-account' && method === 'POST') {
        if (!user) throw fault(401,'Войди в аккаунт.');
        limitAuth(req.socket.remoteAddress,now);
        const {password}=await jsonBody(req);
        if (typeof password!=='string' || password.length>128 || authInFlight>=3 || busy.has(user.id)) {
          throw fault(400,'Проверь пароль или повтори после завершения текущей операции.');
        }
        authInFlight++;
        try {
          if (!await verifyPassword(password,user.password_hash)) throw fault(401,'Неверный пароль.');
        } finally { authInFlight--; }
        if (busy.has(user.id) || !sessionActive()) {
          throw fault(409,'Повтори запрос с действующей сессией после завершения проверки.');
        }
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('DELETE FROM attempts WHERE user_id=?').run(user.id);
          db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);
          db.prepare('DELETE FROM users WHERE id=?').run(user.id);
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
        res.setHeader('Set-Cookie',cookie('')+'; Max-Age=0');
        return json(200,{});
      }
      if (path === '/api/progress' && method === 'GET') {
        if (!user) throw fault(401, 'Войди в аккаунт.');
        if (user.consent_version!==consentVersion) throw fault(403,'Подтверди действующую редакцию согласия.');
        const completed = db.prepare('SELECT DISTINCT task_id FROM attempts WHERE user_id=? AND passed=1').all(user.id).map(row=>row.task_id);
        const history = db.prepare('SELECT task_id AS task, created_at AS time, passed, source FROM attempts WHERE user_id=? ORDER BY id DESC LIMIT 30').all(user.id).map(entry=>({...entry,source:crypto.decrypt(entry.source,attemptContext(user.id,entry.task,entry.time))}));
        return json(200, {completed, history});
      }
      if (path === '/api/check' && method === 'POST') {
        if (!user) throw fault(401, 'Войди в аккаунт.');
        if (user.consent_version!==consentVersion) throw fault(403,'Подтверди действующую редакцию согласия.');
        if (busy.has(user.id) || busy.size >= 3) throw fault(429, 'Проверка занята. Повтори через несколько секунд.');
        const {task, source} = await jsonBody(req);
        if (!lessons.some(lesson=>lesson.id === task) || typeof source !== 'string' || source.length > 10000) throw fault(400, 'Неизвестное задание или недопустимый размер решения.');
        if (busy.has(user.id) || busy.size >= 3) throw fault(429, 'Проверка занята. Повтори через несколько секунд.');
        if (!sessionActive()) throw fault(401,'Сеанс завершён.');
        busy.add(user.id);
        try {
          const result = await grade(task, source);
          const time = new Date().toISOString();
          db.prepare('INSERT INTO attempts(user_id,task_id,created_at,passed,source) VALUES (?,?,?,?,?)').run(user.id,task,time,Number(result.passed),crypto.encrypt(source,attemptContext(user.id,task,time)));
          return json(200, {...result,time});
        } finally { busy.delete(user.id); }
      }
      return json(404, {error:'Маршрут не найден.'});
    } catch (error) {
      if (!error.status) console.error(JSON.stringify({level:'error', type:error.code || error.name}));
      return json(error.status || 500, {error:error.status ? error.message : 'Ошибка сервера.'});
    }
  });
  server.once('close', () => db.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077);
  const server = await createApp();
  server.listen(Number(process.env.PORT || 8787), process.env.BIND_HOST || '127.0.0.1');
  for (const signal of ['SIGTERM','SIGINT']) process.on(signal, () => server.close());
}
