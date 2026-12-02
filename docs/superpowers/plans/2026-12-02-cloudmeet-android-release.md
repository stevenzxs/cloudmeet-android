# CloudMeet Android Build and Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and publish a signed Android APK through GitHub Actions, with separate reusable version/deployment scripts and a release-handoff skill.

**Architecture:** A workflow accepts allocated version metadata, injects signing material from GitHub Secrets, builds the existing Android release variant, and publishes the APK as a GitHub Release. Scripts in `deploy/` independently allocate/record versions and download+verify the published APK for manual distribution; `skills/cloudmeet-android-help` only validates configuration, dispatches/tracks the workflow, and provides handoff guidance.

**Tech Stack:** GitHub Actions, Gradle/Android Gradle Plugin, PowerShell or repository-compatible scripting for deployment helpers, Markdown skill instructions, Node.js tests where practical.

**Spec:** `docs/superpowers/specs/2026-12-02-cloudmeet-android-help-design.md`

## Global Constraints

- Actions build and publish APK only; never deploy.
- Version allocation/recording and deployment scripts are separate; allocation never invokes deployment.
- Skill path is `skills/cloudmeet-android-help/SKILL.md`.
- Signing material/passwords come from GitHub Secrets and are never printed or committed.
- Do not alter or rotate existing tracked signing configuration; the workflow must use dedicated GitHub Secrets and must not silently fall back to debug signing.
- Pass the allocated version to the existing Gradle `cloudmeetVersionCode` property.
- Skill does not connect to servers, upload files, execute deployment, or retry by triggering a duplicate run.

## Review Focus

- Missing signing secret or invalid encoded keystore: workflow fails before release and does not publish an unsigned fallback APK.
- Android build dependencies requiring Jitsi Maven credentials: workflow fails early with a clear configuration error if unavailable.
- Duplicate/concurrent version allocation: ledger does not assign a version already allocated.
- Failed or unobservable Actions run: skill reports failure/unknown and does not claim release success.
- Secret-like configuration values: skill output masks them and workflow logs do not reveal them.
- APK path or naming changes in Gradle: workflow fails clearly rather than publishing an empty or wrong artifact.

---

### Task 1: Add version allocation and recording helper

**Files:**
- Create: `deploy/version-ledger.cjs`
- Create: `deploy/version-ledger.test.cjs`

**Interfaces:**
- Export functions to parse/read the ledger and allocate the next version code and release label; ledger format must be documented in code comments and deterministic.
- Allocation must reject duplicates and persist atomically; no deployment side effects.

- [x] Add tests for empty ledger, next allocation, malformed ledger, and duplicate/concurrent allocation behavior.
- [x] Run `node --test deploy/version-ledger.test.cjs` and confirm expected failures.
- [x] Implement ledger helpers with atomic write/locking appropriate to this repository's supported host environment.
- [x] Run `node --test deploy/version-ledger.test.cjs` and confirm all tests pass.

### Task 2: Add independent release-download helper

**Files:**
- Create: `deploy/download-android-release.ps1`
- Create or modify: deployment usage documentation under `deploy/README.md`

**Interfaces:**
- Consume a published release tag and explicit output directory.
- Download the APK asset `cloudmeet-android.apk` and verify it against `SHA256SUMS`.
- Never allocate a version, trigger a release, upload/install the APK, or run automatically from GitHub Actions/skill.

- [x] Add validation/checklist tests or a safe dry-run for required arguments and missing configuration.
- [x] Implement a download-only helper with safe output path handling and GitHub public-release download; do not embed credentials.
- [x] Verify PowerShell syntax and local fixture checksum behavior. Do not connect to a server or install the APK during verification.

### Task 3: Add signed APK release workflow

**Files:**
- Create: `.github/workflows/build-android.yml`
- Modify if needed: Android Gradle signing configuration only where necessary to support environment-provided secrets safely.

**Interfaces:**
- `workflow_dispatch` inputs: version code and release tag/name or equivalent, aligned with Task 1 output.
- Required signing secrets documented by exact name in workflow comments/docs; missing secrets fail closed.
- Output artifact is the verified release APK; release publication occurs only after build and artifact validation pass.

- [x] Add a static workflow contract test for dispatch inputs, secret references, release task, artifact path, and prohibition on deployment commands.
- [x] Run the contract test and confirm it fails before the workflow exists.
- [x] Implement checkout/toolchain/Gradle setup, secure keystore decoding to a temporary path, release build with `-PcloudmeetVersionCode`, APK validation, and GitHub Release upload.
- [x] Ensure cleanup removes temporary signing material even on failure and logs never print secret values.
- [x] Run contract tests and the Gradle release-signing fail-closed check locally; a full local build requires a CI keystore in environment variables.

### Task 4: Add `cloudmeet-android-help` skill

**Files:**
- Create: `skills/cloudmeet-android-help/SKILL.md`

**Interfaces:**
- Trigger workflow using GitHub Actions tools for the current repository and chosen workflow filename.
- Validate required non-secret release inputs before dispatch; mask secret-like values.
- Track the single returned run to terminal status; report run link/status.
- On successful release, provide deployment handoff instructions only; never call SSH or deployment tools.

- [x] Review the Electron `cloudmeet-msi-help` skill/design and adapt its check/dispatch/monitor/report structure without copying MSI-specific paths or deployment commands.
- [x] Add checklist cases for missing config, successful release, failed/cancelled run, monitoring unavailable, and no duplicate dispatch/no SSH.
- [x] Verify the skill text against each case and exact available GitHub Actions MCP tool names.

### Task 5: End-to-end consistency and documentation

**Files:**
- Modify: `deploy/README.md`
- Modify: repository release documentation (choose the existing relevant Android build/release document, or add `docs/android-release.md` if none exists).

- [x] Document version allocation → workflow dispatch → GitHub Release → separate manual download/distribution, including required secrets by name but never by value.
- [x] Run `node --test deploy/*.test.cjs` and the workflow/skill contract checks.
- [x] Review `git diff --check` and inspect the final diff for accidental keystore, credential, or unrelated changes.
- [x] Run `npm run tsc:ci` and a local Gradle release-signing check; full release build requires the CI keystore inputs unavailable locally.
