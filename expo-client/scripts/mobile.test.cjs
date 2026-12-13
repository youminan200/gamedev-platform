const test = require('node:test');
const assert = require('node:assert/strict');
const { gameLink, matchesGame } = require('../src/utils/gameLinks.js');

test('preserves the actual developer game URL including query and fragment', () => {
  const url = 'https://example.com/play?id=18#start';
  assert.equal(gameLink(' ' + url + ' '), url);
});

test('untrusted launch schemes, credentials and direct installers are rejected', () => {
  for (const value of [undefined, '', 'http://example.com', 'file:///a', 'devground://login',
    'https://user@example.com', 'https://example.com/game.apk?v=1', 'https://example.com/a.ZIP']) {
    assert.equal(gameLink(value), null);
  }
});

test('games are searchable by Korean title, creator and engine, respecting blocks', () => {
  const game = { title: '별빛 원정대', developer: 'Maker', engine: 'Godot' };
  for (const q of ['별빛', 'maker', 'GODOT']) assert.equal(matchesGame(game, q, []), true);
  assert.equal(matchesGame(game, 'Unity', []), false);
  assert.equal(matchesGame(game, '', ['Maker']), false);
});

test('bundled PNG and JPEG extensions match their signatures before Android resource compilation', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const assets = path.join(__dirname, '..', 'assets');
  for (const file of fs.readdirSync(assets, { recursive: true })) {
    if (!/\.(png|jpe?g)$/i.test(file)) continue;
    const header = fs.readFileSync(path.join(assets, file)).subarray(0, 8);
    const expected = /\.png$/i.test(file) ? '89504e470d0a1a0a' : 'ffd8ff';
    assert.ok(header.toString('hex').startsWith(expected), file + ' has the wrong image extension');
  }
});
