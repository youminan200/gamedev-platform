// Public showcase entries are user supplied. Only send HTTPS links to the browser.
function gameLink(value) {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!/^https:\/\//i.test(input) || /[\s\\]/.test(input)) return null;
  try {
    const url = new URL(input);
    if (!url.hostname.includes('.') || url.username || url.password || url.port) return null;
    if (/\.(apk|aab|ipa|exe|dmg|msi|zip)$/i.test(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function matchesGame(game, query, blocked) {
  if (blocked.includes(game.developer)) return false;
  const text = [game.title, game.developer, game.engine].join(' ').toLowerCase();
  return text.includes(query.trim().toLowerCase());
}

module.exports = { gameLink, matchesGame };
