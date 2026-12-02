const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'build-android.yml');
const gradlePath = path.join(__dirname, '..', 'android', 'app', 'build.gradle');

test('Android workflow accepts explicit version inputs and publishes only validated APK releases', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');

    assert.match(workflow, /workflow_dispatch:/);
    assert.match(workflow, /version_name:/);
    assert.match(workflow, /version_code:/);
    assert.match(workflow, /-PcloudmeetVersionCode=/);
    assert.match(workflow, /-PcloudmeetVersionName=/);
    assert.match(workflow, /ANDROID_RELEASE_KEYSTORE_BASE64/);
    assert.match(workflow, /ANDROID_RELEASE_STORE_PASSWORD/);
    assert.match(workflow, /ANDROID_RELEASE_KEY_ALIAS/);
    assert.match(workflow, /ANDROID_RELEASE_KEY_PASSWORD/);
    assert.match(workflow, /JITSI_MAVEN_REPO/);
    assert.match(workflow, /assembleRelease/);
    assert.match(workflow, /cloudmeet-android\.apk/);
    assert.match(workflow, /SHA256SUMS/);
    assert.match(workflow, /ANDROID_RELEASE_KEYSTORE_PATH/);
    assert.match(workflow, /JITSI_MAVEN_REPO/);
    assert.match(workflow, /softprops\/action-gh-release/);
    assert.doesNotMatch(workflow, /ssh-action|scp|deploy-android|download-android-release/);

    const sdkSetup = workflow.indexOf('uses: android-actions/setup-android@v3');
    const sdkManagerInstall = workflow.indexOf('run: sdkmanager');

    assert.notEqual(sdkSetup, -1, 'Android SDK setup action must be present');
    assert.notEqual(sdkManagerInstall, -1, 'sdkmanager installation step must be present');
    assert.ok(sdkSetup < sdkManagerInstall, 'Android SDK must be set up before invoking sdkmanager');
    assert.match(workflow, /uses: android-actions\/setup-android@v3\n        with:\n          packages: platform-tools/);
    assert.doesNotMatch(workflow, /packages:\s*tools(?:\s|$)/);
});

test('Gradle release signing can be required by CI without debug-signing fallback', () => {
    const gradle = fs.readFileSync(gradlePath, 'utf8');

    assert.match(gradle, /cloudmeetRequireReleaseSigning/);
    assert.match(gradle, /cloudmeetVersionName/);
    assert.match(gradle, /throw new GradleException/);
    assert.match(gradle, /ANDROID_RELEASE_KEYSTORE_PATH/);
});
