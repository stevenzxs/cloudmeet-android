---
name: cloudmeet-android-help
description: Use when the user asks to build or release the CloudMeet Android APK through GitHub Actions, or asks for the Android release workflow. Checks release inputs, dispatches and monitors the Android workflow, then hands off manual APK distribution.
---

# CloudMeet Android APK Build and Release

Follow these steps in order. This skill may initiate and monitor an APK build and GitHub Release, but it does not distribute the APK to a server/device or deploy it.

## 1. Check release configuration

1. Read and parse `react/features/cloudmeet/deployment.json` before asking for release inputs. If the file contains a valid, populated configuration, display its parsed values to the user, then inspect `origin`: confirm it is a valid HTTPS origin (scheme `https`, with a hostname and no unexpected path/query/fragment). After validation, explicitly print the complete configured value on its own line as `origin: <exact origin value>` (for example, `origin: https://cloudmeet.stevenzxs.cn`); do not replace this with only “HTTPS is valid” or a hostname-only report. If the file is missing, empty, invalid JSON, or contains no usable configuration values, explain which condition applies and stop; ask the user to provide or correct the configuration. If `origin` is missing, invalid, or non-HTTPS, stop and ask for it to be corrected. Do not silently substitute another host or edit the file.
2. Read the committed `deploy/android-versions.json` ledger. Before running the allocator, require that this tracked file exists, is non-empty valid JSON containing a non-empty array of unique `{ "versionName", "versionCode" }` records, and that every entry has a stable numeric `major.minor.patch` name and positive integer code. If absent, empty, malformed, duplicated, or containing non-stable/prerelease versions or invalid fields, explain and stop without modifying it; never let the CLI's empty-ledger behavior create an implicit baseline.
3. Determine the next stable release from the ledger: take the greatest numeric `major.minor.patch` version and increment only its patch by 1; independently take the greatest recorded `versionCode` and increment it by 1. Never derive either value from the other. Example: `1.0.4 / 1004` → `1.0.5 / 1005` → `1.0.6 / 1006`; `1.0.110 / 1110` → `1.0.111 / 1111`. Ensure the proposed name and code are each unused; otherwise stop.
4. Before any ledger write, commit, push, or workflow dispatch, show the proposed `version_name`, `version_code`, and exact ledger entry to be appended, then ask for explicit approval. If the user does not approve, stop without changing anything.
5. After approval, run `node deploy/version-ledger-cli.cjs --version-name <version_name> --version-code <version_code>`. Read the ledger again and verify exactly the proposed entry was appended and no existing entry changed. If allocation or verification fails, stop; do not commit, push, or dispatch.
6. Confirm with the user that the required GitHub Actions repository secrets have been configured, unless the current workflow run history already provides evidence of configuration. GitHub Actions tools do not reveal whether each secret is set. Do not request or print secret values. Required names are documented in `deploy/README.md`.
7. If configuration has not been confirmed and no prior successful run is evidence, tell the user the required secret *names* and ask them to confirm setup before proceeding. Never dispatch a workflow that will fall back to debug signing.
8. Use the GitHub repository corresponding to this checkout's `origin` remote as the release repository; for this project the default is `https://github.com/stevenzxs/cloudmeet-android`. The release branch and workflow dispatch ref are `main`. These defaults are authoritative: do not ask the user to confirm the repository or branch. Before committing, verify the current branch is `main` and `origin` resolves to the configured release repository. If either differs, stop and report the mismatch; do not change branches, remotes, or rewrite history.
9. Stage only `deploy/android-versions.json` and verify the staged diff contains only the proposed entry. Preserve all unrelated user changes. Commit the ledger with a scoped conventional message, then push only the current release branch to its configured upstream. If the staged diff contains unrelated changes, or commit/push fails, stop and do not dispatch.

Only after the ledger commit has been pushed successfully and all release prerequisites are satisfied, proceed to workflow dispatch using the generated `version_name` and `version_code`. Never dispatch if the push failed or its result is unknown.

## 2. Trigger and monitor the workflow

Use GitHub Actions MCP tools only for workflow operations:

1. Derive `owner` and `repo` from this checkout's `origin` remote; for the default `https://github.com/stevenzxs/cloudmeet-android`, use `{ owner: "stevenzxs", repo: "cloudmeet-android" }`. Call `tools["github-actions"].list_workflows({ owner, repo })` and verify `build-android.yml` is available.
2. Call `tools["github-actions"].trigger_workflow({ owner, repo, workflow_id: "build-android.yml", ref: "main", inputs: { version_name, version_code } })` exactly once for this request.
3. Record the returned run ID and URL. Dispatch acceptance is not release success.
4. Track the same run with `tools["github-actions"].get_run({ owner, repo, run_id })` until it reaches a terminal state. Continue checking while queued or in progress. Do not dispatch a second run as an automatic retry. If monitoring is unavailable, report that and stop.

## 3. Report result and handoff

- **Success:** State that the signed APK was published as a GitHub Release; include the run URL and release URL when available. Tell the user they can download it with `deploy/download-android-release.ps1 -Tag android-v<version_name> -OutputDirectory <directory>` for manual distribution. Stop; do not run the helper automatically.
- **Failure/cancellation:** Report the real conclusion and run URL. Do not imply an APK was published.
- **Unknown/unavailable:** State that completion could not be verified. Do not claim success.

## Hard boundaries

- Never allocate, write, commit, or push a version before showing the proposed pair and receiving explicit user approval. After approval, only append and push the single verified ledger entry.
- Never derive versionCode from versionName or vice versa; increment each independently from its own ledger maximum.
- Never let the allocator create a baseline from a missing or empty version ledger; validate the committed ledger before invoking it.
- Never read, print, or copy signing secret values. Do not change tracked signing properties.
- Never invoke SSH, upload files, install an APK, run deployment commands, or trigger a duplicate workflow.
- Never report release success based only on dispatch acceptance; wait for a completed successful run.
