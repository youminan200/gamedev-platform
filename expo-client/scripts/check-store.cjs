const assert = require('node:assert/strict');
const fs = require('node:fs');
const { expo } = require('../app.json');
const eas = require('../eas.json');
const { PNG } = require('pngjs');

for (const id of [expo.android.package, expo.ios.bundleIdentifier]) {
  assert.match(id, /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/);
}
assert.ok(expo.extra.eas.projectId);
assert.equal(eas.build.production.distribution, 'store');
assert.equal(eas.build.production.android.buildType, 'app-bundle');
assert.equal(eas.build.production.ios.simulator, false);
assert.equal(eas.submit.production.android.track, 'internal');
assert.equal(eas.submit.production.android.releaseStatus, 'draft');
for (const path of [expo.ios.icon, expo.android.adaptiveIcon.foregroundImage]) {
  const bytes = fs.readFileSync(path);
  const image = PNG.sync.read(bytes);
  assert.deepEqual([image.width, image.height], [1024, 1024]);
  if (path === expo.ios.icon) assert.equal(bytes[25], 2, 'iOS icon must be RGB without alpha');
}
console.log('Store configuration and icon checks passed.');
