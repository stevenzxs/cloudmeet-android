const fs = require('node:fs');
const path = require('node:path');

const locks = new Map();

/**
 * Ledger format: a JSON array of { versionName, versionCode } records.
 * Allocation uses an exclusive filesystem lock to serialize independent processes.
 */
function readLedger(filePath) {
    if (!fs.existsSync(filePath)) {
        return [];
    }

    try {
        const contents = fs.readFileSync(filePath, 'utf8');
        if (!contents.trim()) {
            return [];
        }
        const value = JSON.parse(contents);

        if (!Array.isArray(value) || value.some(entry =>
            !entry || typeof entry.versionName !== 'string'
            || !/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(entry.versionName)
            || !Number.isSafeInteger(entry.versionCode) || entry.versionCode <= 0)) {
            throw new Error('expected an array of versionName/versionCode entries');
        }

        return value;
    } catch (error) {
        throw new Error(`Invalid version ledger: ${error.message}`, { cause: error });
    }
}

function validateVersion(version) {
    if (!version || typeof version.versionName !== 'string'
        || !/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(version.versionName)) {
        throw new Error('versionName must use numeric major.minor.patch format');
    }

    if (!Number.isSafeInteger(version.versionCode) || version.versionCode <= 0) {
        throw new Error('versionCode must be a positive safe integer');
    }
}

async function allocateVersion(filePath, version) {
    validateVersion(version);

    const lockKey = path.resolve(filePath);
    const previous = locks.get(lockKey) || Promise.resolve();
    let release;
    const current = new Promise(resolve => { release = resolve; });
    locks.set(lockKey, current);
    await previous;

    const lockPath = `${lockKey}.lock`;
    let lockDescriptor;
    try {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        try {
            lockDescriptor = fs.openSync(lockPath, 'wx');
        } catch (error) {
            if (error.code === 'EEXIST') {
                throw new Error(`Version ledger is already being allocated: ${filePath}`);
            }
            throw error;
        }

        const ledger = readLedger(filePath);

        if (ledger.some(entry => entry.versionName === version.versionName || entry.versionCode === version.versionCode)) {
            throw new Error(`Version ${version.versionName}/${version.versionCode} is already allocated`);
        }

        const updated = [...ledger, version];
        const directory = path.dirname(filePath);
        const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
        try {
            fs.writeFileSync(temporary, `${JSON.stringify(updated, null, 2)}\n`, { flag: 'wx' });
            fs.renameSync(temporary, filePath);
        } catch (error) {
            fs.rmSync(temporary, { force: true });
            throw error;
        }

        return version;
    } finally {
        if (lockDescriptor !== undefined) {
            fs.closeSync(lockDescriptor);
            fs.rmSync(lockPath, { force: true });
        }
        release();

        if (locks.get(lockKey) === current) {
            locks.delete(lockKey);
        }
    }
}

module.exports = { allocateVersion, readLedger };
