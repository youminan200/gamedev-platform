import type Database from 'better-sqlite3';

export function ensureShowcaseOwners(db: Database.Database) {
  db.exec(`CREATE TABLE IF NOT EXISTS showcase_owners (
    showcase_id INTEGER PRIMARY KEY REFERENCES game_showcases(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE
  )`);
}

function webUrl(value: unknown) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value.trim())) return '';
  try {
    const u = new URL(value.trim());
    if (u.username || u.password || u.port || !u.hostname.includes('.')) return '';
    if (/\.(apk|aab|ipa|exe|dmg|msi|zip)$/i.test(u.pathname)) return '';
    return u.href;
  } catch { return ''; }
}

export function publishShowcase(db: Database.Database, userId: number, data: Record<string, unknown>) {
  const creator = db.prepare('SELECT username FROM users WHERE id = ?').get(userId) as { username: string } | undefined;
  const title = typeof data.title === 'string' ? data.title.trim() : '';
  const url = webUrl(data.homepage_url);
  const thumbnail = webUrl(data.thumbnail_url);
  if (!creator || !title || !url || (data.thumbnail_url && !thumbnail)) return false;
  return db.transaction(() => {
    const row = db.prepare(`INSERT INTO game_showcases
      (title, developer, engine, homepage_url, thumbnail_url, description) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(title, creator.username, String(data.engine || 'Unity').trim(), url, thumbnail,
        String(data.description || '').trim());
    db.prepare('INSERT INTO showcase_owners (showcase_id, user_id) VALUES (?, ?)').run(row.lastInsertRowid, userId);
    return true;
  })();
}

// Remove dependent rows first, including other users' replies to posts being removed.
// All writes are rolled back together if a constraint fails.
export function deleteAccount(db: Database.Database, userId: number) {
  return db.transaction(() => {
    const owner = db.prepare('SELECT username FROM users WHERE id = ?').get(userId) as { username: string } | undefined;
    if (!owner) return false;
    const statements = [
      'DELETE FROM oauth_accounts WHERE user_id = ?',
      'DELETE FROM notifications WHERE user_id = ?',
      'DELETE FROM user_checkins WHERE user_id = ?',
      'DELETE FROM comments WHERE user_id = @uid OR devlog_id IN (SELECT id FROM devlogs WHERE user_id = @uid)',
      'DELETE FROM devlog_likes WHERE user_id = @uid OR devlog_id IN (SELECT id FROM devlogs WHERE user_id = @uid)',
      'DELETE FROM asset_likes WHERE user_id = @uid OR asset_id IN (SELECT id FROM assets WHERE user_id = @uid)',
      'DELETE FROM asset_feedbacks WHERE user_id = @uid OR asset_id IN (SELECT id FROM assets WHERE user_id = @uid)',
      'DELETE FROM qa_issues WHERE devlog_id IN (SELECT id FROM devlogs WHERE user_id = ?)',
      'DELETE FROM devlogs WHERE user_id = ?',
      'DELETE FROM assets WHERE user_id = ?',
      'DELETE FROM showcase_qa_reviews WHERE showcase_id IN (SELECT showcase_id FROM showcase_owners WHERE user_id = ?)',
      'DELETE FROM game_showcases WHERE id IN (SELECT showcase_id FROM showcase_owners WHERE user_id = ?)',
      'DELETE FROM showcase_owners WHERE user_id = ?',
    ];
    for (const sql of statements) {
      if (sql.includes('@uid')) db.prepare(sql).run({ uid: userId });
      else db.prepare(sql).run(userId);
    }
    db.prepare('DELETE FROM user_follows WHERE follower_id = ? OR following_username = ?').run(userId, owner.username);
    db.prepare('DELETE FROM direct_messages WHERE sender = ? OR recipient = ?').run(owner.username, owner.username);
    return db.prepare('DELETE FROM users WHERE id = ?').run(userId).changes === 1;
  })();
}
