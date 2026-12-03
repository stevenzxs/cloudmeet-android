const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname,
    '../android/sdk/src/main/java/org/jitsi/meet/sdk/ReactHostHolder.java'), 'utf8');
const packageList = source.slice(source.indexOf('static List<ReactPackage> getReactNativePackages()'), source.indexOf('// AmplitudeReactNativePackage'));

test('ReactHostHolder registers the Keychain package for RNKeychainManager', () => {
    assert.match(packageList, /new com\.oblador\.keychain\.KeychainPackage\(\)/);
});
