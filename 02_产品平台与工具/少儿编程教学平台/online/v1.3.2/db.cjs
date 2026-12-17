const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const random = () => crypto.randomBytes(32).toString('hex');
const digest = (text) => crypto.createHash('sha256').update(text).digest('hex');
const derive = (password, salt) => crypto.scryptSync(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 });
function location() {
  if (!process.env.PA_DATA) throw Error('请指定独立数据目录 PA_DATA');
  return path.resolve(process.env.PA_DATA, 'learning.sqlite');
}
function open(init = false, migrate = false) {
  const file = location();
  if (init) fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  else if (!fs.existsSync(file)) throw Error('未找到数据库，请核对 PA_DATA 或执行 init');
  const db = new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout=4000; PRAGMA foreign_keys=ON');
  const version = () => db.prepare('PRAGMA user_version').get().user_version;
  const fresh = init && version() === 0;
  if (fresh)
    db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt TEXT, hash BLOB, vault TEXT,
      active INTEGER DEFAULT 1, rev INTEGER DEFAULT 0, recent TEXT);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, uid INTEGER REFERENCES users, tag TEXT, expiry INTEGER);
    CREATE TABLE IF NOT EXISTS wins (
      uid INTEGER REFERENCES users, course TEXT, level TEXT, stars INTEGER, updated INTEGER,
      PRIMARY KEY(uid, course, level));
    CREATE TABLE IF NOT EXISTS positions (
      uid INTEGER REFERENCES users, course TEXT, level TEXT, rev INTEGER NOT NULL, PRIMARY KEY(uid, course));
    PRAGMA user_version=1;`);
  if ((migrate || fresh) && version() === 1)
    transaction(db, () =>
      db.exec(`
    ALTER TABLE users ADD COLUMN mustSetup INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE users ADD COLUMN nickname TEXT;
    ALTER TABLE users ADD COLUMN gender TEXT;
    ALTER TABLE users ADD COLUMN avatar INTEGER;
    ALTER TABLE users ADD COLUMN profileRev INTEGER NOT NULL DEFAULT 0;
    DELETE FROM sessions;
    PRAGMA user_version=2;`),
    );
  if ((migrate || fresh) && version() === 2)
    transaction(db, () =>
      db.exec(`
    ALTER TABLE users ADD COLUMN admin INTEGER NOT NULL DEFAULT 0;
    CREATE TABLE drafts(uid INTEGER REFERENCES users, course TEXT, level TEXT, format INTEGER, rev INTEGER, payload TEXT NOT NULL, PRIMARY KEY(uid,course,level,format));
    CREATE TABLE offerings(course TEXT PRIMARY KEY, version TEXT, scope TEXT, audience TEXT, rev INTEGER);
    CREATE TABLE audit(id INTEGER PRIMARY KEY, at INTEGER, actor INTEGER REFERENCES users, action TEXT, target TEXT);
    DELETE FROM sessions;
    PRAGMA user_version=3;`),
    );
  if ((migrate || fresh) && version() === 3)
    transaction(db, () =>
      db.exec(`
    ALTER TABLE users ADD COLUMN sharing INTEGER NOT NULL DEFAULT 1 CHECK(sharing IN (0,1));
    DELETE FROM sessions;
    PRAGMA user_version=4;`),
    );
  if ((migrate || fresh) && version() === 4)
    transaction(db, () =>
      db.exec(`
    ALTER TABLE offerings ADD COLUMN stage TEXT NOT NULL DEFAULT 'formal';
    UPDATE offerings SET stage=CASE scope WHEN 'selected' THEN 'trial' WHEN 'off' THEN 'off' ELSE 'formal' END;
    CREATE TABLE legacy(uid INTEGER,course TEXT,level TEXT,phase TEXT,PRIMARY KEY(uid,course,level,phase));
    CREATE TABLE trial_wins(uid INTEGER REFERENCES users,course TEXT,level TEXT,stars INTEGER,updated INTEGER,PRIMARY KEY(uid,course,level));
    INSERT INTO trial_wins SELECT * FROM wins WHERE course IN (SELECT course FROM offerings WHERE stage='trial');
    DELETE FROM wins WHERE course IN (SELECT course FROM offerings WHERE stage='trial');
    INSERT INTO legacy SELECT uid,course,level,'formal' FROM wins;
    INSERT INTO legacy SELECT uid,course,level,'trial' FROM trial_wins;
    CREATE TABLE study(
      id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users,event TEXT NOT NULL,course TEXT,level TEXT,
      phase TEXT,kind TEXT,at INTEGER,received INTEGER,ok INTEGER,reason TEXT,seconds INTEGER,program TEXT,
      UNIQUE(uid,event));
    CREATE INDEX study_history ON study(uid,course,level,phase,at);
    CREATE TABLE notes(course TEXT,level TEXT,problem TEXT,suggestion TEXT,status TEXT,updated INTEGER,PRIMARY KEY(course,level));
    DELETE FROM sessions;
    PRAGMA user_version=5;`),
    );
  if ((fresh || migrate) && version() === 5)
    transaction(db, () => db.exec(`
      ALTER TABLE users ADD COLUMN parent INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE sessions ADD COLUMN limited INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE guardians(adult INTEGER REFERENCES users,child INTEGER REFERENCES users,
        PRIMARY KEY(adult,child), CHECK(adult<>child));
      CREATE TABLE passes(child INTEGER PRIMARY KEY,adult INTEGER NOT NULL,signature TEXT UNIQUE NOT NULL,
        expires INTEGER NOT NULL,issued INTEGER NOT NULL,attempts INTEGER DEFAULT 0,tag TEXT UNIQUE,
        FOREIGN KEY(adult,child) REFERENCES guardians(adult,child) ON DELETE CASCADE);
      CREATE TABLE limits(bucket TEXT PRIMARY KEY,until INTEGER NOT NULL,hits INTEGER NOT NULL);
      CREATE TRIGGER passEnd AFTER DELETE ON passes BEGIN
        DELETE FROM sessions WHERE uid=OLD.child AND tag=OLD.tag AND limited=1;
      END;
      CREATE TRIGGER signOut AFTER DELETE ON sessions WHEN OLD.limited=1 BEGIN
        DELETE FROM passes WHERE child=OLD.uid AND tag=OLD.tag;
      END;
      CREATE TRIGGER cancelPass AFTER UPDATE OF active,hash ON users BEGIN
        DELETE FROM passes WHERE child=NEW.id OR adult=NEW.id;
      END;
      PRAGMA user_version=6;`));
  if ((fresh || migrate) && version()===6) transaction(db,()=>db.exec(`
    CREATE UNIQUE INDEX single_parent ON guardians(child);
    ALTER TABLE guardians ADD COLUMN relation TEXT NOT NULL DEFAULT '';
    ALTER TABLE sessions ADD COLUMN portal TEXT NOT NULL DEFAULT 'learn';
    CREATE TABLE permissions(uid INTEGER REFERENCES users,role TEXT CHECK(role IN ('system','operator')),PRIMARY KEY(uid,role));
    INSERT INTO permissions SELECT id,'system' FROM users WHERE admin=1;
    INSERT INTO permissions SELECT id,'operator' FROM users WHERE admin=1;
    CREATE TRIGGER staff_defaults AFTER INSERT ON users WHEN NEW.admin=1 BEGIN
      INSERT INTO permissions VALUES(NEW.id,'system'),(NEW.id,'operator');
    END;
    CREATE TABLE invites(signature TEXT PRIMARY KEY,issuer INTEGER REFERENCES users,child INTEGER REFERENCES users,expires INTEGER);
    CREATE TABLE reviews(id INTEGER PRIMARY KEY, attempt INTEGER UNIQUE REFERENCES study,actor INTEGER REFERENCES users,
      submitted INTEGER NOT NULL, stars INTEGER NOT NULL, reply TEXT, resolved INTEGER, reviewer INTEGER REFERENCES users);
    DELETE FROM passes;
    DELETE FROM sessions;
    PRAGMA user_version=7;`));
  if ((fresh || migrate) && version()===7) transaction(db,()=>db.exec(`
    DELETE FROM sessions;
    DELETE FROM passes;
    DELETE FROM invites;
    CREATE TABLE reserved_names(
      child INTEGER PRIMARY KEY REFERENCES users, name TEXT UNIQUE NOT NULL,
      old_salt TEXT,old_hash BLOB,claimed INTEGER
    );
    INSERT INTO reserved_names(child,name,old_salt,old_hash)
      SELECT id,name,salt,hash FROM users WHERE parent=0 AND admin=0
      AND NOT EXISTS(SELECT 1 FROM guardians WHERE child=users.id);
    UPDATE users SET name='#'||id,salt=NULL,hash=NULL,mustSetup=0 WHERE admin=0 AND parent=0;
    CREATE TRIGGER no_child_login BEFORE INSERT ON users WHEN NEW.parent=0 AND NEW.admin=0
      AND (NEW.hash IS NOT NULL OR NEW.salt IS NOT NULL OR NEW.mustSetup<>0 OR NEW.name NOT GLOB '#*')
      BEGIN SELECT RAISE(ABORT,'profile only'); END;
    CREATE TRIGGER no_child_password BEFORE UPDATE ON users WHEN NEW.parent=0 AND NEW.admin=0
      AND (NEW.hash IS NOT NULL OR NEW.salt IS NOT NULL OR NEW.mustSetup<>0 OR NEW.name NOT GLOB '#*')
      BEGIN SELECT RAISE(ABORT,'profile only'); END;
    PRAGMA user_version=8;`));
  if (version() !== 8) throw Error('数据版本不匹配');
  return db;
}
function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const v = fn();
    db.exec('COMMIT');
    return v;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
module.exports = { open, random, digest, derive, location, transaction };
