import {createCipheriv, createDecipheriv, createHmac, randomBytes, scrypt, timingSafeEqual} from 'node:crypto';
import {open, readFile, stat} from 'node:fs/promises';
import {promisify} from 'node:util';

export const consentVersion = '2026-12-03';
const derive = promisify(scrypt);
const newCost = {N:32768,r:8,p:3,maxmem:64*1024*1024};
const dummy = 's2:'+ '0'.repeat(32)+':'+ '0'.repeat(128);

export async function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  return 's2:'+salt+':'+(await derive(password,salt,64,newCost)).toString('hex');
}

export async function verifyPassword(password, encoded=dummy) {
  const [salt,hash] = encoded.replace(/^s2:/,'').split(':');
  const value = await derive(password,salt,64,encoded.startsWith('s2:')?newCost:{});
  return timingSafeEqual(value,Buffer.from(hash,'hex'));
}

async function localKey(database) {
  if (database === ':memory:') return randomBytes(32);
  const path = database+'.key';
  try {
    const file=await open(path,'wx',0o600);
    try { await file.writeFile(randomBytes(32).toString('hex')); }
    finally { await file.close(); }
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  if ((await stat(path)).mode & 0o077) throw new Error('Файл ключа должен иметь права 0600.');
  const value=(await readFile(path,'utf8')).trim();
  if (!/^[a-f0-9]{64}$/i.test(value)) throw new Error('Некорректный локальный ключ.');
  return Buffer.from(value,'hex');
}

export async function protector(database, supplied, publicMode) {
  if ((supplied || publicMode) && !/^[a-f0-9]{64}$/i.test(supplied || '')) {
    throw new Error('Для публичного режима требуется DATA_KEY_HEX: 32 случайных байта в hex.');
  }
  const key = supplied ? Buffer.from(supplied,'hex') : await localKey(database);
  const lookupKey = createHmac('sha256',key).update('satl email lookup v1').digest();
  const dataKey = createHmac('sha256',key).update('satl field encryption v1').digest();
  const index = value => createHmac('sha256',lookupKey).update(value).digest('hex');
  return {
    index,
    encrypt(value, context) {
      const iv=randomBytes(12);
      const cipher=createCipheriv('aes-256-gcm',dataKey,iv);
      cipher.setAAD(Buffer.from(context));
      const payload=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
      return Buffer.concat([iv,cipher.getAuthTag(),payload]).toString('base64url');
    },
    decrypt(value, context) {
      const bytes=Buffer.from(value,'base64url');
      const cipher=createDecipheriv('aes-256-gcm',dataKey,bytes.subarray(0,12));
      cipher.setAAD(Buffer.from(context));
      cipher.setAuthTag(bytes.subarray(12,28));
      return Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString('utf8');
    }
  };
}

export const emailContext = index => 'email:'+index;
export const attemptContext = (id,task,time) => JSON.stringify(['attempt',Number(id),task,time]);

export function migrate(db, crypto) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), task_id TEXT NOT NULL, created_at TEXT NOT NULL, passed INTEGER NOT NULL, source TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS attempts_user_task ON attempts(user_id, task_id, id);
    CREATE TABLE IF NOT EXISTS privacy_meta(name TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  const verifier = crypto.index('satl database key verification v1');
  const initialized=db.prepare("SELECT value FROM privacy_meta WHERE name='key'").get();
  if (initialized) {
    if (initialized.value !== verifier) throw new Error('Ключ не соответствует базе.');
    if (db.prepare("SELECT 1 FROM privacy_meta WHERE name='cleanup'").get()) compactLegacy(db);
    return;
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`
      ALTER TABLE users ADD COLUMN email_lookup TEXT;
      ALTER TABLE users ADD COLUMN consent_version TEXT;
      ALTER TABLE users ADD COLUMN consent_at TEXT;
      CREATE UNIQUE INDEX users_email_lookup ON users(email_lookup);
    `);
    const userUpdate=db.prepare('UPDATE users SET email=?,email_lookup=? WHERE id=?');
    for (const {id,email} of db.prepare('SELECT id,email FROM users').all()) {
      const lookup=crypto.index(email);
      userUpdate.run(crypto.encrypt(email,emailContext(lookup)),lookup,id);
    }
    const sourceUpdate=db.prepare('UPDATE attempts SET source=? WHERE id=?');
    for (const entry of db.prepare('SELECT id,user_id,task_id,created_at,source FROM attempts').all()) {
      sourceUpdate.run(crypto.encrypt(entry.source,attemptContext(entry.user_id,entry.task_id,entry.created_at)),entry.id);
    }
    db.prepare("INSERT INTO privacy_meta VALUES ('key',?), ('cleanup','pending')").run(verifier);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  compactLegacy(db);
}

function compactLegacy(db) {
  db.exec("VACUUM; PRAGMA wal_checkpoint(TRUNCATE); DELETE FROM privacy_meta WHERE name='cleanup'");
}
