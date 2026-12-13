const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Database = require('better-sqlite3');
const { ensureShowcaseOwners, publishShowcase, deleteAccount } = require('../src/account.ts');

function fixture() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  // Use actual table definitions, without booting the HTTP server or opening its data files.
  const source = fs.readFileSync('src/index.ts', 'utf8');
  const statements = source.match(/CREATE TABLE IF NOT EXISTS \w+ \([\s\S]*?\);/g);
  for (const sql of statements) db.exec(sql);
  ensureShowcaseOwners(db);
  ensureShowcaseOwners(db);
  db.exec(`
    INSERT INTO users (username) VALUES ('creator'), ('visitor');
    INSERT INTO devlogs (user_id,title,content) VALUES (1,'game','demo'), (2,'keep','keep');
    INSERT INTO comments (user_id,devlog_id,content) VALUES (2,1,'feedback');
    INSERT INTO game_showcases (title,developer,homepage_url) VALUES ('legacy','creator','https://example.com/');
  `);
  return db;
}

test('registration uses the account, never the submitted name, and deletion preserves unrelated games', () => {
  const db = fixture();
  const game = { title: 'new game', developer: 'visitor', homepage_url: 'https://example.com/play' };
  assert.equal(publishShowcase(db, 1, { ...game, homepage_url: 'file:///a' }), false);
  assert.equal(publishShowcase(db, 99, game), false);
  assert.equal(publishShowcase(db, 1, game), true);
  assert.equal(db.prepare('SELECT developer FROM game_showcases WHERE id=2').get().developer, 'creator');
  assert.equal(deleteAccount(db, 1), true);
  assert.deepEqual(db.prepare('SELECT title FROM game_showcases').all(), [{title:'legacy'}]);
  assert.deepEqual(db.prepare('SELECT username FROM users').all(), [{username:'visitor'}]);
  assert.deepEqual(db.prepare('SELECT title FROM devlogs').all(), [{title:'keep'}]);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  db.close();
});

test('failure rolls back dependent deletes', () => {
  const db = fixture();
  db.exec("CREATE TRIGGER stop_delete BEFORE DELETE ON users BEGIN SELECT RAISE(ABORT,'stop'); END;");
  assert.throws(() => deleteAccount(db, 1), /stop/);
  assert.equal(db.prepare('SELECT count(*) AS n FROM comments').get().n, 1);
  db.close();
});
