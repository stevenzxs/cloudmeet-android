# Android First-install Permissions Implementation Plan

**Goal:** Prevent the ongoing-conference notification request from consuming WebRTC's first-install camera/microphone result.

**Architecture:** Serialize native permission requests on the Activity UI thread. Keep each request's Activity, original request code and listener together; use a bridge-owned Android request code and restore the caller's code on delivery. Complete exactly the active request, regardless of the listener's RN-specific boolean return. Drain on denial/empty results and request exceptions, protect reentrant callbacks, and discard destroyed-Activity requests without retaining Activities. The notification listener also rejects foreign request codes. Do not change prejoin, media defaults or add delays/timeouts.

**Tech Stack:** Java Android SDK / React Native PermissionListener; Node test runner compiling the real Java delegate against isolated platform stubs (not a product build).

## Approval and boundaries

- Latest steering: user approved repairing the existing lint/TypeScript chain, then said "先不构建发布". Stop at verified source commit/push and approved branch rename; do not dispatch Actions, allocate a revision, publish, deploy or update delivery pins for a new build.
- User requested repair, commit, push and one GitHub Actions build/publication, no deployment. Endpoint remains https://118.193.36.35:8443; Android signing/CA/version/ABI gates unchanged.
- User separately confirmed direct modification on master, followed by renaming master to main because origin/main does not exist. Preserve history, update remote default, no force-push. Configuration/knowledgebase use normal task branches from main.
- Regression tests prove callback ownership, not Android 16 device acceptance. Device first-install / denied permission / repeat join / process restart checks remain unverified until actually exercised.

## Execution checklist

1. Add `tests/android-permissions.test.cjs`: compile the actual delegate with platform stubs and reproduce overlapping camera/service requests, reverse/unknown results, colliding caller codes, RN false return, reentrant requests, denial, empty result, UI dispatch, request exception and Activity destruction. Extract the actual service listener for a foreign-code rejection test. Run `node --test tests/android-permissions.test.cjs`; record pre-fix failures.
2. Modify `android/sdk/src/main/java/org/jitsi/meet/sdk/JitsiMeetActivityDelegate.java` and `JitsiMeetOngoingConferenceService.java`. Run the same test plus `node --test tests/*.test.cjs`, `npm run lint:ci`, `npm run tsc:ci`, and `git diff --check`. Do not silently bypass a failed repository quality gate.
3. Commit with `fix(android): serialize first-install permission requests`; push master, rename remote master via GitHub API, rename local branch to main, fetch and verify upstream/default branch/full SHA. No history rewrite.
4. Record source identity, verification and remaining device gap in the unique knowledgebase register. Complete its normal task-branch merge/cleanup. No target/controller server operations.
5. Deferred by latest user steering: configuration delivery pin changes, Actions dispatch, revision allocation, build, publication and artifact delivery. Resume only on a new explicit request. Never install, deploy or change target servers in this task.

## Execution evidence / current blocker

- Red: after fixing a missing brace in the test extractor, the unchanged production code failed 8/9 permission tests; the request-exception control passed.
- Initial green: permission scenarios 9/9; all `tests/*.test.cjs` 10/10; `git diff --check` passed.
- Initial quality blocker: `npm run lint:ci` failed (1911 errors, including missing `tsconfig.web.json`); `npm run tsc:ci` failed TS5058 before native checks. The web config was absent in the starting revision. User approved repairing the existing check chain (not waiving it).
- Restored the Web config using the existing workspace Jitsi config as reference. This revealed 67 real lint violations across seven files, three missing Web asset declarations and ten native Window-property type errors. Fixed import/format/JSDoc/interface declarations without changing runtime business behavior; added raw SVG/CSS declarations and merged the existing native application Window properties when dependency declarations load DOM types. No dependency/lockfile or rule/ignore-list changes.
- Final checks: `npm run lint:ci` exit 0 (zero warnings); `npm run tsc:ci` exit 0 (Web and Native); `node --test tests/*.test.cjs scripts/*.test.cjs` 22/22, including 11 permission scenarios and existing origin/ICE recovery regressions; `git diff --check` passed. Additional permission scenarios cover stale destroyed-Activity callbacks and listener exceptions. Native Java tests compile production code against stubs, not an APK or device test.
- No Actions dispatch, revision allocation, build, publication, installation or deployment. Android 16 first-install camera and actual meeting acceptance remain unverified on a device.
