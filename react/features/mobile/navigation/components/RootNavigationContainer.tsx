import { NavigationIndependentTree } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import React, { useCallback, useEffect, useState } from 'react';
import { Animated } from 'react-native';
import { connect } from 'react-redux';

import { appNavigate } from '../../../app/actions.native';
import { IReduxState, IStore } from '../../../app/types';
import { getConferenceState } from '../../../base/conference/functions';
import { updateSettings } from '../../../base/settings/actions';
import { getServerURL } from '../../../base/settings/functions.native';
import { NavigationContainer, useNativeScreenOptions } from '../../../base/ui/components/native/ThemedNavigation';
import CloudMeetAccountScreen from '../../../cloudmeet/CloudMeetAccountScreen.native';
import JoinMeetingPage from '../../../cloudmeet/JoinMeetingPage.native';
import QuickMeetingPage from '../../../cloudmeet/QuickMeetingPage.native';
import ScheduleMeetingPage from '../../../cloudmeet/ScheduleMeetingPage.native';
import { getAuthGateState, getInitialRoute } from '../../../cloudmeet/authNavigation';
import { isCloudMeetConfiguredServer } from '../../../cloudmeet/meetingService';
import { ICloudMeetProfile, restoreSession } from '../../../cloudmeet/mobileAuth';
import DialInSummary from '../../../invite/components/dial-in-summary/native/DialInSummary';
import Prejoin from '../../../prejoin/components/native/Prejoin';
import UnsafeRoomWarning from '../../../prejoin/components/native/UnsafeRoomWarning';
import VisitorsQueue from '../../../visitors/components/native/VisitorsQueue';
// eslint-disable-next-line
// @ts-ignore
import WelcomePage from '../../../welcome/components/WelcomePage';
import { isWelcomePageEnabled } from '../../../welcome/functions';
import { _ROOT_NAVIGATION_READY } from '../actionTypes';
import { rootNavigationRef } from '../rootNavigationContainerRef';
import { screen } from '../routes';
import { settingsScreenOptions, conferenceNavigationContainerScreenOptions as static_conferenceNavigationContainerScreenOptions, connectingScreenOptions as static_connectingScreenOptions, dialInSummaryScreenOptions as static_dialInSummaryScreenOptions, navigationContainerTheme as static_navigationContainerTheme, preJoinScreenOptions as static_preJoinScreenOptions, unsafeMeetingScreenOptions as static_unsafeMeetingScreenOptions, visitorsScreenOptions as static_visitorsScreenOptions, welcomeScreenOptions as static_welcomeScreenOptions } from '../screenOptions';

import ConnectingPage from './ConnectingPage';
import ConferenceNavigationContainer
    from './conference/components/ConferenceNavigationContainer';

const RootStack = createStackNavigator();


interface IProps {

    cloudMeetEnabled: boolean;

    /**
     * Redux dispatch function.
     */
    dispatch: IStore['dispatch'];

    /**
     * True if a room is already set at launch time (background SDK launch).
     */
    hasRoomOnLaunch: boolean;

    /**
    * Is welcome page available?
    */
    isWelcomePageAvailable: boolean;

    pendingCloudMeetUrl?: string;

}


const RootNavigationContainer = ({ dispatch, hasRoomOnLaunch, isWelcomePageAvailable, cloudMeetEnabled, pendingCloudMeetUrl }: IProps) => {
    const [ authLoading, setAuthLoading ] = useState(cloudMeetEnabled);
    const [ authenticated, setAuthenticated ] = useState(false);
    const [ authError, setAuthError ] = useState('');
    const conferenceNavigationContainerScreenOptions = useNativeScreenOptions(static_conferenceNavigationContainerScreenOptions);
    const connectingScreenOptions = useNativeScreenOptions(static_connectingScreenOptions);
    const dialInSummaryScreenOptions = useNativeScreenOptions(static_dialInSummaryScreenOptions);
    const navigationContainerTheme = useNativeScreenOptions(static_navigationContainerTheme);
    const preJoinScreenOptions = useNativeScreenOptions(static_preJoinScreenOptions);
    const unsafeMeetingScreenOptions = useNativeScreenOptions(static_unsafeMeetingScreenOptions);
    const visitorsScreenOptions = useNativeScreenOptions(static_visitorsScreenOptions);
    const welcomeScreenOptions = useNativeScreenOptions(static_welcomeScreenOptions);
    const quickMeetingScreenOptions = useNativeScreenOptions({
        ...settingsScreenOptions,
        gestureEnabled: false,
        transitionSpec: {
            open: { animation: 'timing' as const, config: { duration: 200 } },
            close: { animation: 'timing' as const, config: { duration: 200 } }
        },
        cardStyleInterpolator: ({ current }: { current: { progress: Animated.AnimatedInterpolation<number>; }; }) => ({
            cardStyle: { opacity: current.progress }
        }),
        headerStyleInterpolator: ({ current }: { current: { progress: Animated.AnimatedInterpolation<number>; }; }) => ({
            leftButtonStyle: { opacity: current.progress },
            rightButtonStyle: { opacity: current.progress },
            titleStyle: { opacity: current.progress },
            backgroundStyle: { opacity: current.progress }
        })
    });
    // Background SDK launch goes straight to conference; normal launch shows the connecting spinner.
    const initialRouteName = getInitialRoute({
        authenticated: cloudMeetEnabled ? authenticated : true,
        cloudMeetEnabled,
        hasRoomOnLaunch,
        isWelcomePageAvailable
    });
    const onAuthenticated = useCallback((profile: ICloudMeetProfile) => {
        _syncProfile(profile, dispatch);
        setAuthenticated(true);
        setAuthError('');
        if (pendingCloudMeetUrl) {
            dispatch({ type: 'CLOUDMEET_PENDING_URL_SET', url: undefined });
            void dispatch(appNavigate(pendingCloudMeetUrl));
        }
    }, [ dispatch, pendingCloudMeetUrl ]);
    const onRetry = useCallback(() => {
        setAuthLoading(true);
        setAuthError('');
        void restoreSession().then(profile => {
            _syncProfile(profile, dispatch);
            setAuthenticated(Boolean(profile));
            setAuthLoading(false);
        }).catch(error => {
            setAuthError(error instanceof Error ? error.message : '暂时无法验证登录状态，请检查网络后重试');
            setAuthLoading(false);
        });
    }, [ dispatch ]);

    useEffect(() => {
        if (!cloudMeetEnabled) {
            setAuthLoading(false);

            return;
        }

        let active = true;

        void restoreSession().then(profile => {
            if (active) {
                _syncProfile(profile, dispatch);
                setAuthenticated(Boolean(profile));
                setAuthLoading(false);
            }
        }).catch(error => {
            if (active) {
                setAuthError(error instanceof Error ? error.message : '暂时无法验证登录状态，请检查网络后重试');
                setAuthLoading(false);
            }
        });

        return () => {
            active = false;
        };
    }, [ cloudMeetEnabled, dispatch ]);
    const onReady = useCallback(() => {
        dispatch({
            type: _ROOT_NAVIGATION_READY,
            ready: true
        });
    }, [ dispatch ]);

    return (
        <NavigationIndependentTree>
            <NavigationContainer
                onReady = { onReady }
                ref = { rootNavigationRef }
                theme = { navigationContainerTheme }>
                <RootStack.Navigator
                    initialRouteName = { initialRouteName }
                    key = { getAuthGateState({
                        authenticated,
                        cloudMeetEnabled,
                        loading: authLoading
                    }) }>
                    <RootStack.Screen // @ts-ignore
                        component = { WelcomePage }
                        name = { screen.welcome.main }
                        options = { welcomeScreenOptions } />
                    <RootStack.Screen
                        name = { screen.cloudMeetLogin }
                        options = {{ headerShown: false }}>
                        {props => (
                            <CloudMeetAccountScreen
                                authError = { authError }
                                authLoading = { authLoading }
                                onAuthenticated = { onAuthenticated }
                                onRetry = { onRetry }
                                { ...props } />
                        )}
                    </RootStack.Screen>
                    <RootStack.Screen // @ts-ignore
                        component = { DialInSummary }
                        name = { screen.dialInSummary }
                        options = { dialInSummaryScreenOptions } />
                    <RootStack.Screen
                        component = { ConnectingPage }
                        name = { screen.connecting }
                        options = { connectingScreenOptions } />
                    <RootStack.Screen
                        component = { QuickMeetingPage }
                        name = { screen.quickMeeting }
                        options = { quickMeetingScreenOptions } />
                    <RootStack.Screen
                        component = { JoinMeetingPage }
                        name = { screen.joinMeeting }
                        options = { quickMeetingScreenOptions } />
                    <RootStack.Screen
                        component = { ScheduleMeetingPage }
                        name = { screen.scheduleMeeting }
                        options = { quickMeetingScreenOptions } />
                    <RootStack.Screen
                        component = { Prejoin }
                        name = { screen.preJoin }
                        options = { preJoinScreenOptions } />
                    <RootStack.Screen
                        component = { UnsafeRoomWarning }
                        name = { screen.unsafeRoomWarning }
                        options = { unsafeMeetingScreenOptions } />
                    <RootStack.Screen
                        component = { VisitorsQueue }
                        name = { screen.visitorsQueue }
                        options = { visitorsScreenOptions } />
                    <RootStack.Screen
                        component = { ConferenceNavigationContainer }
                        name = { screen.conference.root }
                        options = { conferenceNavigationContainerScreenOptions } />
                </RootStack.Navigator>
            </NavigationContainer>
        </NavigationIndependentTree>
    );
};

/**
 * Maps part of the Redux store to the props of this component.
 *
 * @param {Object} state - The Redux state.
 * @returns {IProps}
 */
function mapStateToProps(state: IReduxState) {
    const { room } = getConferenceState(state);

    return {
        hasRoomOnLaunch: Boolean(room),
        isWelcomePageAvailable: isWelcomePageEnabled(state),
        cloudMeetEnabled: isCloudMeetConfiguredServer(getServerURL(state)),
        pendingCloudMeetUrl: state['features/app'].pendingCloudMeetUrl
    };
}

function _syncProfile(profile: ICloudMeetProfile | undefined, dispatch: IStore['dispatch']) {
    const displayName = profile?.chineseName?.trim();

    if (displayName) {
        dispatch(updateSettings({ displayName }));
    }
}

export default connect(mapStateToProps)(RootNavigationContainer);
