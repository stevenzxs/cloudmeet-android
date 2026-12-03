# CloudMeet Android Keychain TurboModule Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Register `RNKeychainManager` in the Android React Native runtime so the CloudMeet login gate can restore sessions and render the login screen.

**Architecture:** Keep the SDK's existing explicit `ReactPackage` list and add `KeychainPackage` to it. Add a focused regression check that asserts the package remains in the runtime package list; validate with native type/lint checks, a Release APK build, and installation/runtime verification on the connected device.

**Tech Stack:** React Native 0.85, Android/Kotlin/Java package autolinking, Gradle, repository JavaScript tests.

**Spec:** `docs/superpowers/specs/2026-12-03-cloudmeet-keychain-turbomodule-design.md`

## Global Constraints

- Do not replace `react-native-keychain` 11.0.0 or refactor the full Android package-registration mechanism.
- Do not change the login screen/theme or publish a GitHub Release as part of this fix.
- Verify the installed APK renders the login screen and no longer reports `RNKeychainManager` missing.

## Review Focus

- The Keychain package can be present in the APK but absent from the runtime `ReactPackage` list; the regression check must verify the actual list source.
- Other package registrations must remain unchanged; review the diff and build output for unintended dependency or package changes.
- Runtime verification must use an APK built from the changed source, not the previously installed/released 1.0.3 APK.
- Session restore on a device without saved credentials must settle at the unauthenticated login route rather than remain on the splash screen.
- The fix must not require Metro or a debug build; verify the Release variant using its bundled JS asset.

---

### Task 1: Register Keychain in the Android React Host

**Files:**
- Modify: `android/sdk/src/main/java/org/jitsi/meet/sdk/ReactHostHolder.java`
- Test: `android/sdk/src/test` (add a focused package-registration regression test using the existing Android SDK test setup; if source inspection confirms the list cannot be instantiated in JVM tests, use a small Node test that asserts the exact package registration line in this source file)

**Interfaces:**
- Consumes: `com.oblador.keychain.KeychainPackage` from `react-native-keychain` 11.0.0.
- Produces: `ReactHostHolder.getReactNativePackages()` includes one `KeychainPackage` instance alongside the existing package registrations.

- [x] **Step 1: Add a failing regression check** asserting the runtime package list registers `new com.oblador.keychain.KeychainPackage()`.
- [x] **Step 2: Run the focused check** and verify it fails because the registration is absent.
- [x] **Step 3: Register Keychain** in the explicit package list without changing unrelated entries.
- [x] **Step 4: Run the focused check** and verify it passes.
- [ ] **Step 5: Run Android validation**: `npm run tsc:native`, `npm run lint:ci`, and `cd android; .\gradlew.bat :app:assembleRelease -PcloudmeetVersionName=1.0.3-local -PcloudmeetVersionCode=1004` (use a local test version only; do not publish). TypeScript and ESLint passed. Release build is blocked on Windows by Ninja's >260-character C++ object path, including when `reactNativeArchitectures=arm64-v8a`; a shortened mapped path build was launched and its result is pending.
- [ ] **Step 6: Install the locally built Release APK on the connected device**, launch the app, confirm the CloudMeet login page appears, and inspect logcat to confirm there is no `RNKeychainManager` missing error. Blocked until Step 5 produces an APK.
- [ ] **Step 7: Review the final diff and `git diff --check`; report exact test/build/device evidence. Do not commit or publish unless separately requested.** Targeted `git diff --check` passes. Running the existing ICE script tests alongside the new test yields 4 unrelated pre-existing failures in ICE recovery assertions.
