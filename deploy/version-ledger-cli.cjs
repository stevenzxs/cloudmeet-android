#!/usr/bin/env node

const path = require('node:path');
const { allocateVersion } = require('./version-ledger.cjs');

function argument(name) {
    const index = process.argv.indexOf(name);
    return index < 0 ? undefined : process.argv[index + 1];
}

function help() {
    process.stdout.write('Usage: node deploy/version-ledger-cli.cjs --version-name X.Y.Z --version-code N [--ledger PATH]\n');
}

async function main() {
    if (process.argv.includes('--help') || process.argv.includes('-h')) {
        help();
        return;
    }

    const versionName = argument('--version-name');
    const rawCode = argument('--version-code');
    if (!versionName || !rawCode || !/^\d+$/.test(rawCode)) {
        throw new Error('Usage: node deploy/version-ledger-cli.cjs --version-name X.Y.Z --version-code N');
    }

    const ledgerPath = path.resolve(argument('--ledger') || path.join(__dirname, 'android-versions.json'));
    const result = await allocateVersion(ledgerPath, { versionName, versionCode: Number(rawCode) });
    process.stdout.write(`${JSON.stringify({ ...result, ledger: ledgerPath })}\n`);
}

main().catch(error => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
});
