interface IInitialRouteOptions {
    authenticated?: boolean;
    cloudMeetEnabled: boolean;
    hasRoomOnLaunch: boolean;
    isWelcomePageAvailable: boolean;
}

interface IAuthGateState {
    authenticated: boolean;
    cloudMeetEnabled: boolean;
    loading: boolean;
}

export function getAuthGateState(state: IAuthGateState) {
    if (!state.cloudMeetEnabled) {
        return 'disabled';
    }
    if (state.loading) {
        return 'loading';
    }

    return state.authenticated ? 'authenticated' : 'unauthenticated';
}

export function getSyncedProfileName(chineseName?: string) {
    return chineseName?.trim() || undefined;
}

export function shouldSyncDisplayName(chineseName?: string, currentDisplayName?: string, previousCloudMeetName?: string) {
    const nextName = getSyncedProfileName(chineseName);

    return Boolean(nextName && (currentDisplayName === previousCloudMeetName || !previousCloudMeetName));
}

export function getInitialRoute({ authenticated, cloudMeetEnabled, hasRoomOnLaunch, isWelcomePageAvailable }: IInitialRouteOptions) {
    if (cloudMeetEnabled && !authenticated) {
        return 'CloudMeet Login';
    }

    if (isWelcomePageAvailable) {
        return 'Welcome';
    }

    return hasRoomOnLaunch ? 'Conference root' : 'Connecting';
}
