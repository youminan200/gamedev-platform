// Run the same copy function as EAS build:inspect --stage archive, without a login or an upload.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { makeShallowCopyAsync } = require(path.resolve(process.argv[2], 'node_modules/eas-cli/build/vcs/local.js'));

async function main() {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'devground-archive-'));
  const source = path.join(tmp, 'source');
  const dest = path.join(tmp, 'archive');
  await fs.mkdir(source);
  await fs.copyFile('.easignore', path.join(source, '.easignore'));
  await fs.cp('expo-client', path.join(source, 'expo-client'), { recursive: true });
  const excluded = ['server/database.sqlite', 'expo-client/.env.local', 'expo-client/credentials.json',
    'expo-client/android/example', 'expo-client/ios/example', 'expo-client/node_modules/test/file',
    'expo-client/dist/t.js', 'expo-client/release.jks'];
  for (const relative of excluded) {
    const file = path.join(source, relative);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, 'fixture');
  }
  const exists = file => fs.access(file).then(() => true, () => false);
  const config = await fs.readFile('.easignore', 'utf8');
  // Reproduce the original folder rule regardless of Windows CRLF checkout settings.
  const old = config.replace(/^!\/expo-client(?=\r?$)/m, '!/expo-client/');
  assert.notEqual(old, config, 'The comparison must use distinct upload rules');
  await fs.writeFile(path.join(source, '.easignore'), old);
  const before = path.join(tmp, 'before');
  await makeShallowCopyAsync(source, before);
  console.log('Before fix: expo-client/package.json included =', await exists(path.join(before, 'expo-client/package.json')));
  await fs.writeFile(path.join(source, '.easignore'), config);
  await makeShallowCopyAsync(source, dest);
  for (const file of ['package.json', 'package-lock.json', 'app.json', 'eas.json', 'index.ts',
    'App.tsx', 'scripts/store-icons.cjs', 'assets/icon.png', 'src/screens/MainFeedScreen.tsx']) {
    assert.ok(await exists(path.join(dest, 'expo-client', file)), 'Missing ' + file);
  }
  for (const file of excluded) assert.ok(!await exists(path.join(dest, file)), 'Unexpected ' + file);
  console.log('After fix: all required app files present and excluded fixtures absent.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
