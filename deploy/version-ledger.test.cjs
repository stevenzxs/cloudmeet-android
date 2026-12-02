const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { allocateVersion, readLedger } = require('./version-ledger.cjs');

function temporaryLedger(initial = '') {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'android-version-ledger-'));
    const file = path.join(directory, 'versions.json');
    fs.writeFileSync(file, initial);

    return { directory, file };
}

test('allocates and records the first version from an empty ledger', async () => {
    const { directory, file } = temporaryLedger();

    try {
        const result = await allocateVersion(file, { versionName: '1.2.3', versionCode: 12003 });

        assert.deepEqual(result, { versionName: '1.2.3', versionCode: 12003 });
        assert.deepEqual(readLedger(file), [{ versionName: '1.2.3', versionCode: 12003 }]);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

test('rejects duplicate version name or code', async () => {
    const { directory, file } = temporaryLedger();

    try {
        await allocateVersion(file, { versionName: '1.2.3', versionCode: 12003 });
        await assert.rejects(
            allocateVersion(file, { versionName: '1.2.3', versionCode: 12004 }),
            /already allocated/
        );
        await assert.rejects(
            allocateVersion(file, { versionName: '1.2.4', versionCode: 12003 }),
            /already allocated/
        );
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

test('rejects malformed ledgers and invalid version inputs', async () => {
    const { directory, file } = temporaryLedger('{invalid');

    try {
        assert.throws(() => readLedger(file), /Invalid version ledger/);
        fs.writeFileSync(file, '[]');
        fs.writeFileSync(file, '[null]');
        assert.throws(() => readLedger(file), /Invalid version ledger/);
        fs.writeFileSync(file, '[]');
        await assert.rejects(allocateVersion(file, { versionName: 'invalid', versionCode: 100 }), /versionName/);
        await assert.rejects(allocateVersion(file, { versionName: '1.2.3', versionCode: 0 }), /versionCode/);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

test('serializes concurrent allocations and preserves both distinct versions', async () => {
    const { directory, file } = temporaryLedger();

    try {
        const results = await Promise.allSettled([
            allocateVersion(file, { versionName: '2.0.0', versionCode: 20000 }),
            allocateVersion(file, { versionName: '2.0.1', versionCode: 20001 })
        ]);

        assert.equal(results.filter(result => result.status === 'fulfilled').length, 2);
        assert.deepEqual(readLedger(file).map(entry => entry.versionCode).sort(), [20000, 20001]);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

test('fails safely when another process holds the ledger lock', async () => {
    const { directory, file } = temporaryLedger();
    const lock = `${file}.lock`;

    try {
        fs.writeFileSync(lock, 'held');
        await assert.rejects(
            allocateVersion(file, { versionName: '3.0.0', versionCode: 30000 }),
            /already being allocated/
        );
        assert.deepEqual(readLedger(file), []);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});
