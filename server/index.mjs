import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {createHash, randomBytes, scryptSync, timingSafeEqual} from 'node:crypto';
import {readFile, mkdir} from 'node:fs/promises';
import {dirname, extname, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';
import {lessons} from '../src/content.js';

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

export async function createApp({database=process.env.DB_PATH || 'data/academy.sqlite', secure=process.env.SECURE_COOKIES === '1'}={}) {
  if (database !== ':memory:') await mkdir(dirname(database), {recursive:true});
  const db = new DatabaseSync(database);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), task_id TEXT NOT NULL, created_at TEXT NOT NULL, passed INTEGER NOT NULL, source TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS attempts_user_task ON attempts(user_id, task_id, id);
  `);
  const authWindows = new Map();
  const busy = new Set();
  const dummy = '0'.repeat(32) + ':' + '0'.repeat(128);
  const cookie = token => 'satl=' + token + '; Path=/; HttpOnly; SameSite=Strict' + (secure ? '; Secure' : '');
  const server = createServer(async (req, res) => {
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
      if (path === '/api/status' && method === 'GET') return json(200, {mode:'server'});
      if (method === 'POST' && (req.headers['sec-fetch-site'] === 'cross-site' ||
        (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host))) {
        throw fault(403, 'Запрос из другого источника.');
      }
      const token = req.headers.cookie?.match(/(?:^|;\s*)satl=([0-9a-f]{64})(?:;|$)/)?.[1];
      const now = Math.floor(Date.now()/1000);
      const user = token && db.prepare('SELECT users.id, email FROM sessions JOIN users ON users.id=user_id WHERE token_hash=? AND expires_at>?').get(digest(token), now);
      if (method === 'POST' && ['/api/register','/api/login'].includes(path)) {
        for (const [key, value] of authWindows) if (value.until <= now) authWindows.delete(key);
        const ip = req.socket.remoteAddress;
        if (!authWindows.has(ip) && authWindows.size >= 5000) throw fault(429, 'Повтори попытку позже.');
        const limit = authWindows.get(ip) ?? {count:0, until:now+60};
        authWindows.set(ip, limit);
        if (++limit.count > 12) throw fault(429, 'Слишком много попыток. Повтори через минуту.');
        const {email:rawEmail, password} = await jsonBody(req);
        const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          typeof password !== 'string' || password.length < 10 || password.length > 128) throw fault(400, 'Укажи email и пароль от 10 до 128 символов.');
        let account = db.prepare('SELECT id, email, password_hash FROM users WHERE email=?').get(email);
        if (path === '/api/register') {
          if (account) throw fault(409, 'Аккаунт уже зарегистрирован.');
          const salt = randomBytes(16).toString('hex');
          const hash = scryptSync(password, salt, 64).toString('hex');
          const {lastInsertRowid:id} = db.prepare('INSERT INTO users(email,password_hash) VALUES (?,?)').run(email, salt+':'+hash);
          account = {id,email};
        } else {
          const [salt, hash] = (account?.password_hash ?? dummy).split(':');
          if (!timingSafeEqual(scryptSync(password,salt,64), Buffer.from(hash,'hex')) || !account) throw fault(401,'Неверный email или пароль.');
        }
        if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token));
        db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now);
        const issued = randomBytes(32).toString('hex');
        db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(issued),account.id,now+sessionAge);
        res.setHeader('Set-Cookie', cookie(issued) + '; Max-Age=' + sessionAge);
        return json(path === '/api/register' ? 201 : 200, {user:{email:account.email}});
      }
      if (path === '/api/logout' && method === 'POST') {
        if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token));
        res.setHeader('Set-Cookie', cookie('')+'; Max-Age=0');
        return json(200, {});
      }
      if (path === '/api/me' && method === 'GET') return json(200, {user:user ? {email:user.email} : null});
      if (path === '/api/progress' && method === 'GET') {
        if (!user) throw fault(401, 'Войди в аккаунт.');
        const completed = db.prepare('SELECT DISTINCT task_id FROM attempts WHERE user_id=? AND passed=1').all(user.id).map(row=>row.task_id);
        const history = db.prepare('SELECT task_id AS task, created_at AS time, passed, source FROM attempts WHERE user_id=? ORDER BY id DESC LIMIT 30').all(user.id);
        return json(200, {completed, history});
      }
      if (path === '/api/check' && method === 'POST') {
        if (!user) throw fault(401, 'Войди в аккаунт.');
        if (busy.has(user.id) || busy.size >= 3) throw fault(429, 'Проверка занята. Повтори через несколько секунд.');
        const {task, source} = await jsonBody(req);
        if (!lessons.some(lesson=>lesson.id === task) || typeof source !== 'string' || source.length > 10000) throw fault(400, 'Неизвестное задание или недопустимый размер решения.');
        if (busy.has(user.id) || busy.size >= 3) throw fault(429, 'Проверка занята. Повтори через несколько секунд.');
        busy.add(user.id);
        try {
          const result = await grade(task, source);
          const time = new Date().toISOString();
          db.prepare('INSERT INTO attempts(user_id,task_id,created_at,passed,source) VALUES (?,?,?,?,?)').run(user.id,task,time,Number(result.passed),source);
          return json(200, {...result,time});
        } finally { busy.delete(user.id); }
      }
      return json(404, {error:'Маршрут не найден.'});
    } catch (error) {
      if (!error.status) console.error(JSON.stringify({level:'error', message:error.message}));
      return json(error.status || 500, {error:error.status ? error.message : 'Ошибка сервера.'});
    }
  });
  server.once('close', () => db.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await createApp();
  server.listen(Number(process.env.PORT || 8787), '0.0.0.0');
  for (const signal of ['SIGTERM','SIGINT']) process.on(signal, () => server.close());
}
