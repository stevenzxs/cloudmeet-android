const crypto = require('node:crypto');

function verifyChecksumManifest(contents, assetName, actualDigest) {
    const entries = contents.split(/\r?\n/).filter(Boolean).map(line => {
        const match = line.match(/^\s*([a-fA-F0-9]{64})\s+\*?(.+?)\s*$/);
        if (!match) {
            throw new Error('Invalid checksum manifest entry');
        }
        return { digest: match[1].toLowerCase(), name: match[2].trim() };
    });

    const entry = entries.find(item => item.name === assetName);
    if (!entry) {
        throw new Error(`Release checksum manifest has no checksum for ${assetName}`);
    }

    const expected = Buffer.from(entry.digest, 'hex');
    const actual = Buffer.from(String(actualDigest).toLowerCase(), 'hex');
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
        throw new Error(`SHA-256 checksum does not match for ${assetName}`);
    }

    return true;
}

module.exports = { verifyChecksumManifest };
