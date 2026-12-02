---
name: cloudmeet-android-help
description: Use when the user asks to build or release the CloudMeet Android APK through GitHub Actions, or asks for the Android release workflow. Checks release inputs, dispatches and monitors the Android workflow, then hands off manual APK distribution.
---

# CloudMeet Android APK Build and Release

Follow these steps in order. This skill may initiate and monitor an APK build and GitHub Release, but it does not distribute the APK to a server/device or deploy it.

## 1. Check release configuration

1. Read `react/features/cloudmeet/deployment.json` and inspect its `origin` before asking for release inputs. Confirm it is a valid HTTPS origin (scheme `https`, with a hostname and no unexpected path/query/fragment). Report the configured host to the user so they can catch a wrong deployment target. If the file is absent, invalid, or non-HTTPS, stop and ask for the deployment configuration to be corrected; do not silently substitute another host or edit the file.
2. Read `deploy/android-versions.json` if present; do not edit the ledger from this skill.
3. Ask the user for `version_name` and `version_code` if they were not supplied. Explain that the version code must first be allocated and recorded using `node deploy/version-ledger-cli.cjs --version-name X.Y.Z --version-code N` and committed before dispatch.
4. Validate version name as numeric `major.minor.patch` (optional prerelease/build suffix accepted by the workflow), and version code as a positive integer. If invalid, report the issue and stop.
5. Check that this exact version name/code pair already exists in the committed version ledger. If the ledger is absent or the pair is not recorded, tell the user to allocate and commit it, then stop.
6. Confirm with the user that the required GitHub Actions repository secrets have been configured, unless the current workflow run history already provides evidence of configuration. GitHub Actions tools do not reveal whether each secret is set. Do not request or print secret values. Required names are documented in `deploy/README.md`.
7. If configuration has not been confirmed and no prior successful run is evidence, tell the user the required secret *names* and ask them to confirm setup before dispatch. Never dispatch a workflow that will fall back to debug signing.

## 2. Trigger and monitor the workflow

Use GitHub Actions MCP tools only for workflow operations:

1. Call `tools["github-actions"].list_workflows({ owner: "stevenzxs", repo: "jm" })` and verify `build-android.yml` is available.
2. Call `tools["github-actions"].trigger_workflow({ owner: "stevenzxs", repo: "jm", workflow_id: "build-android.yml", ref: "main", inputs: { version_name, version_code } })` exactly once for this request.
3. Record the returned run ID and URL. Dispatch acceptance is not release success.
4. Track the same run with `tools["github-actions"].get_run({ owner: "stevenzxs", repo: "jm", run_id })` until it reaches a terminal state. Continue checking while queued or in progress. Do not dispatch a second run as an automatic retry. If monitoring is unavailable, report that and stop.

## 3. Report result and handoff

- **Success:** State that the signed APK was published as a GitHub Release; include the run URL and release URL when available. Tell the user they can download it with `deploy/download-android-release.ps1 -Tag android-v<version_name> -OutputDirectory <directory>` for manual distribution. Stop; do not run the helper automatically.
- **Failure/cancellation:** Report the real conclusion and run URL. Do not imply an APK was published.
- **Unknown/unavailable:** State that completion could not be verified. Do not claim success.

## Hard boundaries

- Never modify the version ledger or allocate a version implicitly; version must already be recorded and provided.
- Never read, print, or copy signing secret values. Do not change tracked signing properties.
- Never invoke SSH, upload files, install an APK, run deployment commands, or trigger a duplicate workflow.
- Never report release success based only on dispatch acceptance; wait for a completed successful run.
