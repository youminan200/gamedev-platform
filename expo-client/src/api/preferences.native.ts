import { File, Paths } from 'expo-file-system';

// Store only small, non-sensitive device preferences. Never persist login tokens here.
const allowed = /^devground_(blocked_users|bookmarks_(game|asset|devlog))$/;
const cache = new Map<string, string | null>();

export function readPreference(key: string): string | null {
  if (!allowed.test(key)) return null;
  if (cache.has(key)) return cache.get(key) ?? null;
  try {
    const file = new File(Paths.document, key + '.json');
    const value = file.exists ? file.textSync() : null;
    if (value && !Array.isArray(JSON.parse(value))) return null;
    cache.set(key, value);
    return value;
  } catch {
    return null;
  }
}

export function writePreference(key: string, value: string | null): void {
  if (!allowed.test(key)) return;
  cache.set(key, value);
  try {
    const file = new File(Paths.document, key + '.json');
    if (value === null) {
      if (file.exists) file.delete();
    } else {
      if (!file.exists) file.create();
      file.write(value);
    }
  } catch {
    console.warn('Could not save device preference. Keeping it in memory.');
  }
}
