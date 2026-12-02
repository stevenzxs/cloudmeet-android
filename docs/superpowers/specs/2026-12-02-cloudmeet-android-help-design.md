# CloudMeet Android Build and Release Design

## Intent

Add an Android APK GitHub Actions build-and-release workflow, reusable version allocation/deployment scripts, and a `cloudmeet-android-help` skill modeled on the release handoff boundary in the Electron repository.

## Goals

- Build a signed Android release APK and publish it as a GitHub Release.
- Keep generic version allocation/recording and deployment scripts under `deploy/`.
- Make the skill validate release configuration, trigger and track the workflow, and explain the next deployment step.

## Non-goals and anti-goals

- Do not automatically deploy from GitHub Actions or from the skill.
- Do not have the version allocation script invoke deployment.
- Do not change application behavior.
- Do not expose signing credentials in workflow logs, artifacts, or committed configuration.

## Constraints

- Workflow builds and publishes APK only; deployment remains a separately initiated operation.
- `deploy/` contains separate version allocation/recording and a release-APK download/checksum helper for manual distribution; no server target is assumed.
- Skill location: `skills/cloudmeet-android-help/SKILL.md`.
- Signing material and passwords must be provided through GitHub Secrets, not the existing plaintext signing properties file.
- The existing Android Gradle build supports the `cloudmeetVersionCode` project property.

## Approaches

1. **Phased release and deployment (selected):** Actions builds/signs and releases the APK; separate scripts allocate/record versions and deploy; the skill tracks release and then hands off deployment guidance. This preserves explicit user control over server changes.
2. **Automatic post-release deployment:** The workflow deploys after publishing. This couples release and server changes and conflicts with the requested skill boundary, so it is not selected.

## Workflow contract

- Determine the exact Gradle task, APK artifact path, and release metadata from the repository's Android build configuration.
- Pass the allocated version to Gradle using `cloudmeetVersionCode` and use GitHub Secrets for release signing.
- The skill validates required release configuration without printing secret values, triggers the Android workflow, tracks the same run to a terminal state, and reports the result.
- On success, the skill tells the user how to run the separate deployment process. It does not connect to a server or execute deployment.
- On failure or unavailable status, report the outcome without implying successful publication or triggering a duplicate run.

## Open for implementation

- Choose a stable version ledger format and make the allocation script safe against duplicate allocation.
- Define exact workflow dispatch inputs and required GitHub Secret names based on the signing approach selected during implementation.
- Document the release download helper without running it from the workflow or skill.
