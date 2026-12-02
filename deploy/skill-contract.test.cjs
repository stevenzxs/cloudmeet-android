const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const skillPath = path.join(__dirname, '..', 'skills', 'cloudmeet-android-help', 'SKILL.md');

test('Android release skill checks inputs, triggers once, and tracks terminal status', () => {
    const skill = fs.readFileSync(skillPath, 'utf8');

    assert.match(skill, /required GitHub Actions repository secrets/i);
    assert.match(skill, /build-android\.yml/);
    assert.match(skill, /repo: "jm"/);
    assert.match(skill, /trigger_workflow/);
    assert.match(skill, /exactly once/);
    assert.match(skill, /get_run/);
    assert.match(skill, /terminal state/);
    assert.match(skill, /download-android-release\.ps1/);
    assert.match(skill, /Never invoke SSH/);
    assert.match(skill, /Never report release success based only on dispatch acceptance/);
});
