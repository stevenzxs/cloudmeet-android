# Task 1 report — COMPLETE

## Outcome

The exact 198657-byte Strophe 1.5.0 release archive is vendored at `vendor/strophe.js-1.5.0.tgz`, retaining SHA-512 base64 `LNtsu2qioXofCESHqEmLF12DuIK7itMMjxe9aSeQOENz8rCXBY/khV8OKO2xaWBy0QxpQs7nyb7RHefVu9ZlfA==`. Root npm resolution uses this archive and the supported `"strophe.js": "$strophe.js"` override shorthand. The upstream `lib-jitsi-meet` declaration and its v3 lock dependency spec remain unchanged. The approved contract is verified: a clean npm install contains exactly one physical Strophe package, version 1.5.0, resolved from the vendor archive, with the original lock integrity.

## Initial blocker context

Commit `9bdd082` introduced only an overstrict contract test and blocker report. It required the transitive lock dependency declaration itself to become local. A read-only fixture experiment established npm 11.19.0 supports root local dependency plus `$strophe.js` shorthand override, deduplicates the transitive edge, and can install despite the retained upstream dependency spec. The user then explicitly approved the installed-tree contract and instructed not to require rewriting that transitive declaration. This implementation follows that ruling.

## TDD evidence

- Initial RED: `python -m unittest scripts.tests.test_strophe_vendor -v` failed against the original manifests because the archive was absent and the root package/lock did not select it. The prior test also failed on the now-retired requirement to rewrite the nested lock spec.
- Revised RED: amended tests to assert the approved contract: exact archive hash; local root manifest/lock dependency; shorthand override; unchanged `lib-jitsi-meet` URL and upstream v3 transitive spec; one physical installed package and npm deduplication evidence. The revised tests failed before the implementation because the archive/package edits were missing.
- GREEN: `python -m unittest scripts.tests.test_strophe_vendor -v` — all 5 tests passed after implementation.

## Exact commands and install topology evidence

- Archive acquired from `https://github.com/jitsi/strophejs/releases/download/v1.5-jitsi-3/strophe.js-1.5.0.tgz`, saved temporarily, then copied to `vendor/strophe.js-1.5.0.tgz`.
- `Get-FileHash vendor/strophe.js-1.5.0.tgz -Algorithm SHA512` (same hash confirmed before copy); archive size observed as `198657` bytes. Test recomputes and checks the exact base64 SHA-512.
- `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` generated the lock update. It changed only the Strophe root dependency, root package entry and v2 compatibility dependency version field. In the v3 `packages` map, `node_modules/lib-jitsi-meet.dependencies.strophe.js` remains the original GitHub URL. The package version and integrity remain `1.5.0` and the required original integrity.
- `npm ci --ignore-scripts --no-audit --no-fund` — succeeded in the task checkout; 1754 packages added in about 2 minutes.
- `npm ls strophe.js --all --parseable` — one path: `D:\code\jitsi\jm\node_modules\strophe.js`.
- `npm explain strophe.js` — root package comes from `file:vendor/strophe.js-1.5.0.tgz`; it explicitly reports the transitive edge as `overridden ... (was "https://github.com/jitsi/strophejs/releases/download/v1.5-jitsi-3/strophe.js-1.5.0.tgz") from lib-jitsi-meet`.
- Filesystem search `Get-ChildItem node_modules -Directory -Filter 'strophe.js' -Recurse` returned only `D:\code\jitsi\jm\node_modules\strophe.js`; specifically no `node_modules/lib-jitsi-meet/node_modules/strophe.js` exists.
- `npm ci --ignore-scripts --no-audit --no-fund --offline` — succeeded with 1754 packages added, further demonstrating the install did not need to fetch another Strophe artifact. npm's cache was populated by the preceding clean install.
- `python -m unittest scripts.tests.test_strophe_vendor -v` — 5 passed. `git diff --check` — clean.

## Concerns and self-review

- `npm ls --json` repeats the deduplicated package in its dependency-tree representation under both root and `lib-jitsi-meet`. This is not a second physical package: `npm ls --parseable`, `npm explain`, and filesystem search confirm one actual install path. The contract test accounts for npm's JSON representation and verifies the filesystem topology.
- npm 11.19.0's lock v3 keeps the upstream transitive declaration. Resolution at install uses the direct dependency override, as verified by `npm explain`; the successful offline clean install and single physical package rule out a second downloaded Strophe artifact.
- Clean npm install emitted existing git-dependency integrity and dependency deprecation warnings unrelated to Strophe. No broad dependency refresh was run.
- Existing untracked `docs/superpowers/` was present initially and untouched. No deploy repo, workflow, release, deployment, server, or knowledgebase operation was performed.

## Commit

`c86b6b7 fix(deps): vendor strophe release tarball`
