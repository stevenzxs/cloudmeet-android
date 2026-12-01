# Design: Make the pinned Strophe tarball independent of expiring release redirects

## Intent

Prevent the pinned `strophe.js` 1.5.0 Jitsi fork from making clean `npm ci` depend on a GitHub Release asset redirect that can fail with `E618 jwt:expired`.

## Evidence and constraints

- `package-lock.json` resolves `node_modules/strophe.js` to the Jitsi GitHub Release URL and records SHA-512 `LNtsu2qioXofCESHqEmLF12DuIK7itMMjxe9aSeQOENz8rCXBY/khV8OKO2xaWBy0QxpQs7nyb7RHefVu9ZlfA==`.
- The same URL occurs as a transitive dependency of `lib-jitsi-meet` in `package.json` and `package-lock.json`.
- GitHub Release API asset 238236454 was fetched read-only; its 198,657 bytes match the existing SHA-512 exactly.
- `npm ci` runs from the pinned `jitsi-meet` source checkout in the deploy workflow. The deploy source lock pins an exact source commit.
- Preserve the package bytes and integrity digest. Do not upgrade Strophe, weaken integrity, edit unrelated dependencies, or trigger a build/publication in this change.

## Approaches

1. Retry npm or refresh download redirects in the deploy build script. Small deploy-only change, but it retains the unreliable external asset dependency and does not guarantee resolution.
2. Vendor the exact verified tarball in the `jitsi-meet` source repository and configure npm's lock/override resolution to install that local artifact. Recommended: immutable with the pinned source commit, no Release redirect at build time, and the existing SHA-512 remains verifiable.
3. Mirror/publish the bytes to a mutable third-party package host. Rejected: introduces a new trust/availability boundary and ownership or mutability concerns.

## Proposed design

- Store the exact archive in a clearly named repository vendor directory.
- Declare the exact local tarball as the root `strophe.js` dependency and use npm's supported direct-dependency override shorthand so npm deduplicates the transitive dependency to that same local package during installation. Keep valid npm lockfile metadata and preserve the existing package version and SHA-512 integrity.
- The `lib-jitsi-meet` package metadata may retain its upstream GitHub URL declaration; acceptance is based on the actual clean npm install tree, not rewriting this transitive declaration in the lockfile. This scope adjustment follows the npm 11.19.0 experiment: fixture `npm ci` installed one deduplicated local package while the lock's nested dependency spec remained external.
- Add focused validation for the vendored file digest, root lock reference, expected transitive declaration, and installed npm tree proving the installed `strophe.js` package is local/version 1.5.0 with expected integrity.
- Update CloudMeet's `sources.json` pin to the reviewed `jitsi-meet` commit only after source changes are committed and verified.

## Scope boundaries

- No version upgrades, full dependency refresh, broad retry logic, GHCR publication, Release creation, deployment, or server operation.
- Verification should include lockfile consistency (`npm ci` in a clean checkout) and focused digest/install-tree tests. Full web compile is a separate higher-cost gate, not assumed part of this fix.
- Repair work consumes no CloudMeet server revision until a new build workflow is explicitly dispatched; the failed r79 remains consumed.

## Approval

The user approved vendoring the exact tarball and explicitly selected the smaller npm-deduplication acceptance after the transitive lock-edge limitation was demonstrated. Implementation must preserve integrity, prove clean install topology, update CloudMeet's `sources.json` pin only after the source fix is committed and verified, and stop before any build/publish workflow.
