const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyChecksumManifest } = require('./download-android-release.cjs');

test('accepts an APK when the checksum manifest has its matching digest', () => {
    const digest = 'a'.repeat(64);

    assert.equal(verifyChecksumManifest(`  ${digest}  app-release.apk\n`, 'app-release.apk', digest), true);
});

test('rejects missing or mismatched APK checksums', () => {
    assert.throws(() => verifyChecksumManifest('b'.repeat(64) + '  other.apk\n', 'app-release.apk', 'b'.repeat(64)), /no checksum/);
    assert.throws(() => verifyChecksumManifest('a'.repeat(64) + '  app-release.apk\n', 'app-release.apk', 'b'.repeat(64)), /does not match/);
});

test('rejects malformed checksum manifest entries', () => {
    assert.throws(() => verifyChecksumManifest('not-a-digest app-release.apk\n', 'app-release.apk', 'a'.repeat(64)), /Invalid checksum/);
});
