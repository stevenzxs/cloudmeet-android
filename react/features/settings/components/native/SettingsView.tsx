import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, TextStyle, ViewStyle } from 'react-native';
import { Divider } from 'react-native-paper';
import { Edge } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import { IReduxState } from '../../../app/types';
import Avatar from '../../../base/avatar/components/Avatar';
import Icon from '../../../base/icons/components/Icon';
import { IconArrowRight } from '../../../base/icons/svg';
import JitsiScreen from '../../../base/modal/components/JitsiScreen';
import { getLocalParticipant } from '../../../base/participants/functions';
import { updateSettings } from '../../../base/settings/actions';
import { useNativeTheme } from '../../../base/ui/NativeThemeContext';
import { ScrollView, Text, TouchableHighlight, View } from '../../../base/ui/components/native/ThemedPrimitives';
import { isCloudMeetConfiguredServer } from '../../../cloudmeet/meetingService';
import { clearSession, logout } from '../../../cloudmeet/mobileAuth';
import { navigate } from '../../../mobile/navigation/components/settings/SettingsNavigationContainerRef';
import { resetRoot } from '../../../mobile/navigation/rootNavigationContainerRef';
import { screen } from '../../../mobile/navigation/routes';
import { shouldShowModeratorSettings } from '../../functions.native';

import AdvancedSection from './AdvancedSection';
import ConferenceSection from './ConferenceSection';
import GeneralSection from './GeneralSection';
import ModeratorSection from './ModeratorSection';
import NotificationsSection from './NotificationsSection';
import { AVATAR_SIZE } from './constants';
import styles from './styles';


interface IProps {

    isInWelcomePage?: boolean | undefined;
}

const SettingsView = ({ isInWelcomePage }: IProps) => {
    const { t } = useTranslation();
    const theme = useNativeTheme();
    const dispatch = useDispatch();
    const [ loggingOut, setLoggingOut ] = useState(false);
    const { displayName, serverURL } = useSelector((state: IReduxState) => state['features/base/settings']);
    const localParticipant = useSelector((state: IReduxState) => getLocalParticipant(state));
    const showModeratorSettings = useSelector((state: IReduxState) => shouldShowModeratorSettings(state));
    const { visible } = useSelector((state: IReduxState) => state['features/settings']);
    const cloudMeetEnabled = isCloudMeetConfiguredServer(serverURL || '');
    const onLogout = useCallback(async () => {
        setLoggingOut(true);
        try {
            await logout();
            await clearSession();
            dispatch(updateSettings({ displayName: '' }));
            resetRoot(screen.cloudMeetLogin);
        } catch (error) {
            Alert.alert('退出登录失败', error instanceof Error ? error.message : '请检查网络后重试');
        } finally {
            setLoggingOut(false);
        }
    }, [ dispatch ]);
    const onLogoutPress = useCallback(() => {
        void onLogout();
    }, [ onLogout ]);

    const addBottomInset = !isInWelcomePage;
    const localParticipantId = localParticipant?.id;
    const scrollBounces = Boolean(isInWelcomePage);

    const profileAccessibilityLabel = displayName
        ? `${displayName}, ${t('toolbar.profile')}`
        : t('toolbar.profile');

    if (visible !== undefined && !visible) {
        return null;
    }

    return (
        <JitsiScreen
            disableForcedKeyboardDismiss = { true }
            safeAreaInsets = { [ addBottomInset && 'bottom', 'left', 'right' ].filter(Boolean) as Edge[] }
            style = { styles.settingsViewContainer }>
            <ScrollView bounces = { scrollBounces }>
                <View style = { styles.profileContainerWrapper as ViewStyle }>
                    <TouchableHighlight

                        /* eslint-disable react/jsx-no-bind */
                        accessibilityLabel = { profileAccessibilityLabel }
                        accessibilityRole = 'button'
                        onPress = { () => navigate(screen.settings.profile) }
                        underlayColor = { theme.palette.ui03 }>
                        <View
                            style = { styles.profileContainer as ViewStyle }>
                            <Avatar
                                participantId = { localParticipantId }
                                size = { AVATAR_SIZE } />
                            <Text style = { styles.displayName as TextStyle }>
                                { displayName }
                            </Text>
                            <Icon
                                size = { 24 }
                                src = { IconArrowRight }
                                style = { styles.profileViewArrow } />
                        </View>
                    </TouchableHighlight>
                </View>
                <GeneralSection />
                { isInWelcomePage && <>
                    <Divider style = { styles.fieldSeparator as ViewStyle } />
                    <ConferenceSection />
                </> }
                <Divider style = { styles.fieldSeparator as ViewStyle } />
                <NotificationsSection />

                { showModeratorSettings
                    && <>
                        <Divider style = { styles.fieldSeparator as ViewStyle } />
                        <ModeratorSection />
                    </> }
                <Divider style = { styles.fieldSeparator as ViewStyle } />
                <AdvancedSection />
                {cloudMeetEnabled && <>
                    <Divider style = { styles.fieldSeparator as ViewStyle } />
                    <TouchableHighlight
                        accessibilityRole = 'button'
                        disabled = { loggingOut }
                        onPress = { onLogoutPress }
                        underlayColor = { theme.palette.ui03 }>
                        <View style = { styles.fieldContainer as ViewStyle }>
                            <Text>{loggingOut ? '正在退出…' : '退出登录'}</Text>
                        </View>
                    </TouchableHighlight>
                </>}
            </ScrollView>
        </JitsiScreen>
    );
};

export default SettingsView;
