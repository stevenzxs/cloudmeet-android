# Vendor pinned Strophe Release tarball Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make clean `npm ci` independent of the expiring GitHub Release asset redirect for the pinned Jitsi Strophe package.

**Architecture:** Vendor the exact verified tarball in the pinned `jitsi-meet` source tree, route npm's transitive resolution to that local file, and retain the existing SHA-512. After source validation and commit, advance CloudMeet's `sources.json` pin to that exact commit.

**Tech Stack:** Node.js/npm lockfile v3, SHA-512, Git.

**Spec:** `docs/superpowers/specs/2026-12-01-vendor-strophe-release-tarball-design.md`

## Global Constraints

- Keep `strophe.js` version `1.5.0` and its existing SHA-512: `LNtsu2qioXofCESHqEmLF12DuIK7itMMjxe9aSeQOENz8rCXBY/khV8OKO2xaWBy0QxpQs7nyb7RHefVu9ZlfA==`.
- Vendor exact GitHub asset 238236454 bytes (198,657 bytes), already verified against that SHA-512.
- Do not upgrade dependencies, weaken integrity, change unrelated lockfile entries, or modify server build behavior.
- Update deploy source pin only after the source fix is committed and verified.
- Do not dispatch build/publish, deploy, or operate servers. Revision r79 remains consumed.

## Review Focus

- `npm ci` must not request the retired GitHub Release URL for `strophe.js`; prove with local-reference/URL test and clean install.
- The transitive dependency under `lib-jitsi-meet` must resolve to the same local package; test both root and nested lock entries.
- The archive must remain byte-for-byte verified; test SHA-512 before install.
- Source pin must match the exact committed source HEAD; assert `sources.json` equals that commit.
- Unrelated dependency resolutions must remain unchanged; inspect lockfile diff and run `git diff --check`.

---

### Task 1: Vendor exact archive and update npm resolution

**Files:**
- Create: `vendor/strophe.js-1.5.0.tgz`
- Modify: `package.json`
- Modify: `package-lock.json`
- Test: `scripts/tests/test_strophe_vendor.py` (or an existing focused dependency-contract test if one exists)

**Interfaces:**
- Produces: local archive path `vendor/strophe.js-1.5.0.tgz`; npm package version remains `1.5.0`.

- [ ] **Step 1: Write failing contract tests**

Test exact SHA-512, the root lock entry points to the vendor archive, npm's supported direct dependency override is present, and the `lib-jitsi-meet` dependency declaration remains the known upstream URL. Add a clean-install assertion that the installed npm tree contains one deduplicated local `strophe.js` package at version 1.5.0 with the expected integrity.

- [ ] **Step 2: Run tests and verify failure against current lock**

Run: `python -m unittest scripts.tests.test_strophe_vendor -v`
Expected: FAIL because the vendor archive is absent and the root package/lock do not select it.

- [ ] **Step 3: Add archive and use npm's narrow override**

Copy only the previously verified asset bytes to `vendor/strophe.js-1.5.0.tgz`. Declare root `strophe.js` as that local file and use npm's supported direct-dependency override shorthand (`"strophe.js": "$strophe.js"`) to deduplicate the transitive edge at install time. Keep valid npm lock metadata, including the upstream transitive declaration if npm retains it. Do not run a broad package refresh.

- [ ] **Step 4: Verify contract tests and clean install**

Run the focused test. Then run `npm ci` in a clean checkout and verify success, that the installed tree has one `strophe.js` at version 1.5.0 deduplicated to the local file, and that the vendored archive SHA-512 matches the exact original. The lock may retain the upstream transitive declaration; it must not fetch a second Strophe artifact when npm deduplicates.

- [ ] **Step 5: Review source diff**

Run `git diff --check`; inspect `git diff -- package.json package-lock.json` and verify no unrelated dependency version or integrity changed.

### Task 2: Advance CloudMeet source pin

**Files:**
- Modify: `D:\code\jitsi\deploy\skills\server-build-deploy\sources.json`
- Test: `D:\code\jitsi\deploy\skills\server-build-deploy\tests\test_server_workflow.py`

**Interfaces:**
- Consumes: the exact committed `jitsi-meet` source SHA from Task 1.
- Produces: `sources.json.services.web.commit` equal to that 40-character SHA.

- [ ] **Step 1: Update only the web source commit pin**

Change `services.web.commit` to the verified commit from Task 1; leave every other repository and source pin untouched.

- [ ] **Step 2: Verify source lock contract**

Run: `python -m unittest discover -s tests -v` from `D:\code\jitsi\deploy\skills\server-build-deploy`.
Expected: all server build workflow tests pass; JSON parsing succeeds; web pin matches the source HEAD.

### Task 3: Final verification and handoff

**Files:** No additional changes expected.

- [ ] **Step 1: Verify `npm ci` from the deploy-pinned source commit**

Use a clean checkout of the exact pinned commit and run `npm ci`; verify installed `strophe.js` is 1.5.0 and the vendored archive SHA-512 matches the original value.

- [ ] **Step 2: Verify both repository diffs and tests**

Run focused source tests, deploy workflow tests, JSON validation, and `git diff --check` in both repositories. Report commits/pins and the exact results.

- [ ] **Step 3: Stop before release workflow**

Do not run `gh workflow run`, build/publish, or server operations. Ask for separate authorization to start a new release run; it will allocate a new revision because r79 is consumed.
