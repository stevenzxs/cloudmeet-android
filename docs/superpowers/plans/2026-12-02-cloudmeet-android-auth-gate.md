# CloudMeet Android Auth Gate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Require a CloudMeet mobile session before showing the existing Android meeting home, sync the account Chinese name into Android display-name settings, and provide logout at the bottom of Settings.

**Architecture:** Keep the gate in the root native navigation, conditional on the configured CloudMeet origin. Reuse the existing Keychain-backed mobile auth service and store auth phase outside Redux settings; use the existing `base/settings.displayName` only for the profile name. After logout, replace the navigation stack with the auth route. Preserve an incoming meeting URL until authentication succeeds, then resume its existing navigation path.

**Tech Stack:** React Native, TypeScript, React Navigation, Redux settings, `react-native-keychain`, existing Node/npm validation scripts.

**Spec:** `docs/superpowers/specs/2026-12-02-cloudmeet-android-auth-gate-design.md`

## Global Constraints

- Only the configured CloudMeet origin uses this auth gate; other Jitsi deployments keep current navigation.
- Do not place login beside quick meeting, join meeting, or schedule meeting shortcuts.
- Network/server errors during restore are not logout; keep credentials and expose retry.
- Logout revokes only the current mobile Bearer session and does not affect Web/Electron sessions.
- Do not change host authorization, meeting password/lobby, anonymous flows, or meeting API contracts.
- Preserve unauthenticated external meeting intent and resume it after successful login.
- Sync the profile's Chinese name into `features/base/settings.displayName`.

## Review Focus

- Startup URL targets a meeting while no mobile session exists; authentication must not lose it.
- Restore request fails due to offline/network/server error; user must remain unauthenticated without silently deleting the stored session.
- Account is disabled/forbidden; do not treat this as a successful authenticated state.
- Logout request fails; do not falsely navigate to logged-out state while server session may remain valid.
- Host URL differs from configured CloudMeet origin; auth gating must not change generic Jitsi navigation.

---

### Task 1: Separate login screen from the meeting home and gate CloudMeet root navigation

**Files:**
- Modify: `react/features/mobile/navigation/components/RootNavigationContainer.tsx`
- Modify: `react/features/mobile/navigation/routes.ts`
- Modify: `react/features/cloudmeet/CloudMeetAccountScreen.native.tsx`
- Modify: `react/features/welcome/components/WelcomePage.native.tsx`
- Modify: `react/features/cloudmeet/MeetingShortcuts.native.tsx`
- Test: existing native test infrastructure if available; otherwise add focused pure-function tests under the project's established test pattern.

**Interfaces:**
- Consumes: `restoreSession(): Promise<ICloudMeetProfile | undefined>`, `login(account, password): Promise<ICloudMeetProfile>`, `logout(): Promise<void>`.
- Produces: a dedicated CloudMeet auth route used as the initial route when the current server matches `CLOUDMEET_ORIGIN` and no valid session is established; existing welcome route remains unchanged for non-CloudMeet and authenticated CloudMeet sessions.

- [ ] **Step 1: Add/adjust tests for route selection** asserting CloudMeet unauthenticated startup selects auth, CloudMeet authenticated startup selects welcome, and non-CloudMeet startup preserves the current route behavior.
- [ ] **Step 2: Run the focused tests and verify they fail** for the current navigation behavior.
- [ ] **Step 3: Implement root auth-phase gating** without exposing the welcome screen before restore completes; preserve the original non-CloudMeet initial-route logic.
- [ ] **Step 4: Convert `CloudMeetAccountScreen.native.tsx` into the dedicated login screen** and remove the account shortcut from `MeetingShortcuts.native.tsx` and its welcome navigation callback.
- [ ] **Step 5: Run focused tests, `npm run tsc:native`, and `npm run lint:ci`**; confirm CloudMeet auth starts at login while non-CloudMeet navigation is unchanged.

### Task 2: Sync authenticated profile name into Android settings

**Files:**
- Modify: `react/features/cloudmeet/CloudMeetAccountScreen.native.tsx`
- Modify: `react/features/mobile/navigation/components/RootNavigationContainer.tsx` or a small CloudMeet auth state module if needed to hand the verified profile across routes.
- Test: focused auth/profile flow tests using existing project conventions.

**Interfaces:**
- Consumes: `ICloudMeetProfile.chineseName`, `restoreSession`, `login`.
- Produces: upon successful login or valid session restoration, dispatch `updateSettings({ displayName: profile.chineseName })` before navigating to the existing welcome screen.

- [ ] **Step 1: Add a focused test** asserting successful login and session restoration both persist `chineseName` to `displayName`; empty Chinese name must not overwrite an existing display name with an empty string.
- [ ] **Step 2: Run the focused test and verify it fails** before implementation.
- [ ] **Step 3: Dispatch the existing `updateSettings` action** with a non-empty `profile.chineseName` after login/restore and before the home transition.
- [ ] **Step 4: Run focused tests, `npm run tsc:native`, and `npm run lint:ci`.**

### Task 3: Add Settings-bottom logout and return to auth gate

**Files:**
- Modify: `react/features/mobile/navigation/components/settings/components/SettingsNavigationContainer.tsx` and/or the existing bottom-most Settings screen identified during implementation.
- Modify: `react/features/cloudmeet/mobileAuth.ts` only if a small API is needed to distinguish auth state cleanup.
- Modify: `react/features/mobile/navigation/components/RootNavigationContainer.tsx` for stack replacement after confirmed logout.
- Test: focused logout/navigation test using existing project conventions.

**Interfaces:**
- Consumes: `logout(): Promise<void>`; current root navigation ref/actions.
- Produces: CloudMeet-only bottom-of-Settings logout action that waits for server success (or confirmed expired token), clears the stored mobile session and CloudMeet-sourced display name, then resets navigation to the auth screen.

- [ ] **Step 1: Add a focused test** asserting successful logout clears local auth/profile state and returns to auth; failed network/logout keeps the authenticated state and displays an error.
- [ ] **Step 2: Run the focused test and verify it fails** before implementation.
- [ ] **Step 3: Add the logout action at the bottom of Settings** only for CloudMeet mode, and reset the root stack after successful logout.
- [ ] **Step 4: Ensure only the locally synchronized CloudMeet name is cleared**; do not clear a user-provided display name if it was not populated by the CloudMeet profile flow.
- [ ] **Step 5: Run focused tests, `npm run tsc:native`, and `npm run lint:ci`.**

### Task 4: Preserve and resume meeting deep links across login

**Files:**
- Modify: `react/features/mobile/navigation/components/RootNavigationContainer.tsx`
- Modify: relevant native URL/deep-link routing file found during implementation (likely app/navigation linking setup).
- Test: focused deep-link/auth routing tests using existing test conventions.

**Interfaces:**
- Consumes: original initial URL / pending conference target from current navigation bootstrap.
- Produces: authenticated continuation of the exact original conference target after login; absent a pending meeting target, navigate to the normal welcome page.

- [ ] **Step 1: Add a focused test** asserting an unauthenticated meeting deep link survives the auth gate and is resumed after login; ordinary startup goes to welcome.
- [ ] **Step 2: Run the focused test and verify it fails** before implementation.
- [ ] **Step 3: Capture the pending conference target before gating** using the project's existing URL parsing/navigation mechanism; do not log or mutate token-bearing URLs.
- [ ] **Step 4: Resume the pending target after successful login** through the existing navigation path, preserving current meeting security and prejoin semantics.
- [ ] **Step 5: Run focused tests, `npm run tsc:native`, and `npm run lint:ci`.**

### Task 5: Final verification and diff review

**Files:**
- Review all files changed in Tasks 1–4; do not modify unrelated workspace changes.

- [ ] Run `npm run tsc:native` and `npm run lint:ci` from repository root; require exit code 0.
- [ ] Run feasible focused tests; document if no native test harness exists rather than claiming unrun tests pass.
- [ ] Run `git diff --check`; inspect tracked and untracked changes, preserving pre-existing `.gitignore` changes and `react/features/cloudmeet/deployment.json.bak`.
- [ ] Attempt an Android build only with an environment-compatible target; report Windows packager/path limitations accurately and do not claim a new APK unless its output timestamp and build exit code confirm it.
- [ ] Do not commit, push, dispatch a release, or deploy without a separate explicit request.
