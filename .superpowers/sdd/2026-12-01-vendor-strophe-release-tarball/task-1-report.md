# Task 1 report — BLOCKED / NEEDS_CONTEXT

## Outcome

Task 1 cannot be completed safely with npm 11.19.0's lockfile behavior as observed. The required outcome is that both the root dependency and `lib-jitsi-meet`'s transitive dependency resolve to `file:vendor/strophe.js-1.5.0.tgz`, while preserving version `1.5.0` and the exact pre-existing SHA-512 integrity. npm routes the root dependency when directly declared as a local file, but the nested dependency remains the GitHub Release URL after applying a scoped override. As instructed, work stopped without weakening integrity, broadening dependency updates, or attempting `npm ci`.

## TDD evidence

- RED: Added `scripts/tests/test_strophe_vendor.py` first and ran `python -m unittest scripts.tests.test_strophe_vendor -v` against the original manifests. It failed as expected: the archive was absent (one error), the root lock entry still used the GitHub URL (one failure), and the manifests retained the release URL (one failure).
- GREEN: Not reached. The contract test remains failing because the required nested lock routing could not be made to satisfy the contract with npm's override behavior.

## npm routing experiment

- Runtime: Node `v24.21.0`, npm `11.19.0`.
- The verified release asset was fetched read-only from the specified release URL: 198657 bytes, SHA-512 base64 `LNtsu2qioXofCESHqEmLF12DuIK7itMMjxe9aSeQOENz8rCXBY/khV8OKO2xaWBy0QxpQs7nyb7RHefVu9ZlfA==`.
- With top-level and scoped overrides, `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` changed the lib-jitsi-meet lock dependency to the local tarball, but left `node_modules/strophe.js` resolved to GitHub. The contract test failed.
- Directly declaring the root dependency as `file:vendor/strophe.js-1.5.0.tgz` made npm update the root lock entry with version `1.5.0` and the exact existing integrity. However, the nested `lib-jitsi-meet` dependency stayed at the GitHub Release URL. Thus the required dual routing was not achieved.
- No clean `npm ci` was run because the lock could not meet the contract, as specified by the task's stop condition.

## Files changed / retained

- `scripts/tests/test_strophe_vendor.py` — contract test retained.
- `.superpowers/sdd/2026-12-01-vendor-strophe-release-tarball/task-1-report.md` — this report.
- No package manifest, lockfile, or vendor archive changes are retained. Experimental edits were reverted; the archive was not left in the repository.

## Self-review and concerns

- `git diff --check` reported no whitespace errors during the experiment.
- No dependency version or integrity was committed or weakened.
- The contract test assumes the transitive lock dependency field equals the local archive string; npm 11.19.0 did not produce that state under the scoped override attempted.
- `npm ci` evidence is intentionally unavailable because continuing would violate the explicit blocker rule; npm install attempts were lockfile-only and used `--ignore-scripts`.
- Existing untracked `docs/superpowers/` was present before this task and is untouched.

## Commit

See the task commit on branch `fix/vendor-strophe-release-tarball`; it contains only the contract test and this blocker report.
