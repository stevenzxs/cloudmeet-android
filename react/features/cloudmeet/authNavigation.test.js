import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const {
    getAuthGateState,
    getInitialRoute,
    getSyncedProfileName,
    shouldSyncDisplayName
} = await import('./authNavigation.ts');

const testDirectory = path.dirname(fileURLToPath(import.meta.url));

describe('CloudMeet root authentication route', () => {
    it('uses login for unauthenticated CloudMeet startup', () => {
        assert.equal(getInitialRoute({
            cloudMeetEnabled: true,
            hasRoomOnLaunch: false,
            isWelcomePageAvailable: true
        }), 'CloudMeet Login');
    });

    it('uses the existing welcome route after CloudMeet authentication', () => {
        assert.equal(getInitialRoute({
            cloudMeetEnabled: true,
            hasRoomOnLaunch: false,
            isWelcomePageAvailable: true,
            authenticated: true
        }), 'Welcome');
    });

    it('preserves non-CloudMeet startup routing', () => {
        assert.equal(getInitialRoute({
            cloudMeetEnabled: false,
            hasRoomOnLaunch: true,
            isWelcomePageAvailable: false
        }), 'Conference root');
    });
});

describe('CloudMeet auth gate transition', () => {
    it('changes its navigation key when authentication changes', () => {
        assert.notEqual(
            getAuthGateState({
                authenticated: false,
                cloudMeetEnabled: true,
                loading: false
            }),
            getAuthGateState({
                authenticated: true,
                cloudMeetEnabled: true,
                loading: false
            })
        );
    });
});

describe('CloudMeet authentication gate state', () => {
    it('holds the app at the login route during session restoration', () => {
        assert.equal(getAuthGateState({
            authenticated: false,
            cloudMeetEnabled: true,
            loading: true
        }), 'loading');
    });

    it('does not gate other deployments', () => {
        assert.equal(getAuthGateState({
            authenticated: false,
            cloudMeetEnabled: false,
            loading: true
        }), 'disabled');
    });
});

describe('CloudMeet profile display name', () => {
    it('uses a non-empty Chinese name and ignores empty values', () => {
        assert.equal(getSyncedProfileName('王小明'), '王小明');
        assert.equal(getSyncedProfileName('  '), undefined);
        assert.equal(getSyncedProfileName(undefined), undefined);
        assert.equal(shouldSyncDisplayName('张三', 'Personal', undefined), true);
        assert.equal(shouldSyncDisplayName('李四', 'Personal', '张三'), false);
        assert.equal(shouldSyncDisplayName('李四', '张三', '张三'), true);
    });
});

describe('CloudMeet meeting shortcuts', () => {
    it('does not render an account/login shortcut beside meeting actions', () => {
        const source = fs.readFileSync(path.join(testDirectory, 'MeetingShortcuts.native.tsx'), 'utf8');

        assert.doesNotMatch(source, /cloudmeet\.account|onAccount/);
    });
});

describe('CloudMeet logout placement', () => {
    it('shows logout only for CloudMeet and after the existing Settings sections', () => {
        const settingsPath = path.resolve(testDirectory, '../settings/components/native/SettingsView.tsx');
        const source = fs.readFileSync(settingsPath, 'utf8');

        assert.ok(source.indexOf('<AdvancedSection />') < source.indexOf('{cloudMeetEnabled && <>'));
        assert.match(source, /resetRoot\(screen\.cloudMeetLogin\)/);
    });
});
