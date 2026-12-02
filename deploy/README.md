# Android release helpers

## Allocate a version

`version-ledger-cli.cjs` stores a JSON array in `deploy/android-versions.json` by default. Each record contains `versionName` and `versionCode`. Choose a new semantic version and a positive Android version code, then run:

```powershell
node deploy/version-ledger-cli.cjs --version-name 1.2.3 --version-code 12003
```

The ledger is committed with the release change so the next allocation can see it. Do not reuse either field.

## Download a published APK

After a successful GitHub Release, download and verify the APK for manual distribution:

```powershell
./deploy/download-android-release.ps1 -Tag v1.2.3 -OutputDirectory .\dist\android
```

The helper fetches `cloudmeet-android.apk` and `SHA256SUMS` from the public GitHub Release, verifies SHA-256, and leaves only the verified APK. It does not install, upload, or deploy the APK.

The helper defaults to repository `stevenzxs/jm`, matching this checkout's configured `origin` remote. Override `-Repository owner/name` when using a fork.

## GitHub Actions signing configuration

The `build-android` workflow requires these Actions secrets:

- `ANDROID_RELEASE_KEYSTORE_BASE64`: base64-encoded release keystore bytes.
- `ANDROID_RELEASE_STORE_PASSWORD`: keystore password.
- `ANDROID_RELEASE_KEY_ALIAS`: signing key alias.
- `ANDROID_RELEASE_KEY_PASSWORD`: signing key password.
- `JITSI_MAVEN_REPO`: authenticated Maven repository URL needed by Android dependencies.
- `JITSI_MAVEN_USER`: Maven repository username.
- `JITSI_MAVEN_PASSWORD`: Maven repository password.

Before dispatch, add the version record to the default ledger and commit it, then configure the above repository secrets in GitHub Settings → Secrets and variables → Actions. GitHub does not expose secret-presence status to the skill; the workflow performs the definitive fail-closed check before decoding/building.

The workflow fails closed if signing secrets are missing and does not use the tracked local signing properties as a fallback. The repository contains a tracked plaintext signing properties file; maintainers should rotate those credentials separately and update local setup without committing secret values.
