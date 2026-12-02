import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet } from 'react-native';

import BaseTheme from '../base/ui/components/BaseTheme.native';
import Button from '../base/ui/components/native/Button';
import Input from '../base/ui/components/native/Input';
import { Text, View } from '../base/ui/components/native/ThemedPrimitives';
import { BUTTON_TYPES } from '../base/ui/constants.native';

import { ICloudMeetProfile, login, logout, restoreSession } from './mobileAuth';

const styles = StyleSheet.create({
    content: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
    title: { ...BaseTheme.typography.heading1, color: BaseTheme.palette.text01, textAlign: 'center' },
    profile: { ...BaseTheme.typography.bodyLongRegular, color: BaseTheme.palette.text01, textAlign: 'center' },
    error: { ...BaseTheme.typography.bodyShortRegular, color: BaseTheme.palette.danger01, textAlign: 'center' }
});

export default function CloudMeetAccountScreen() {
    const [ account, setAccount ] = useState('');
    const [ password, setPassword ] = useState('');
    const [ profile, setProfile ] = useState<ICloudMeetProfile>();
    const [ busy, setBusy ] = useState(true);
    const [ error, setError ] = useState('');

    useEffect(() => {
        let active = true;

        restoreSession().then(value => {
            if (active) {
                setProfile(value);
                setBusy(false);
            }
        }).catch(() => {
            if (active) {
                setError('暂时无法验证登录状态，请检查网络后重试');
                setBusy(false);
            }
        });

        return () => {
            active = false;
        };
    }, []);

    const onLogin = useCallback(async () => {
        if (!account.trim() || !password) {
            setError('请输入账号和密码');

            return;
        }
        setBusy(true);
        setError('');
        try {
            setProfile(await login(account, password));
            setPassword('');
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : '登录失败，请稍后重试');
        } finally {
            setBusy(false);
        }
    }, [ account, password ]);

    const onLoginPress = useCallback(() => {
        void onLogin();
    }, [ onLogin ]);

    const onLogout = useCallback(async () => {
        setBusy(true);
        try {
            await logout();
            setProfile(undefined);
        } catch (cause) {
            Alert.alert('退出登录失败', cause instanceof Error ? cause.message : '请检查网络后重试');
        } finally {
            setBusy(false);
        }
    }, []);

    const onLogoutPress = useCallback(() => {
        void onLogout();
    }, [ onLogout ]);

    return (
        <View style = { styles.content }>
            <Text style = { styles.title }>CloudMeet 账号</Text>
            {busy && <ActivityIndicator color = { BaseTheme.palette.icon01 } />}
            {!busy && profile && <>
                <Text style = { styles.profile }>{profile.chineseName || profile.englishName}（{profile.account}）</Text>
                <Text style = { styles.profile }>{profile.role}</Text>
                <Button
                    labelKey = '退出登录'
                    onClick = { onLogoutPress }
                    type = { BUTTON_TYPES.SECONDARY } />
            </>}
            {!busy && !profile && <>
                <Input
                    accessibilityLabel = 'CloudMeet 账号'
                    autoCapitalize = 'none'
                    label = '账号'
                    onChange = { setAccount }
                    placeholder = '请输入 CloudMeet 账号'
                    textContentType = 'username'
                    value = { account } />
                <Input
                    accessibilityLabel = 'CloudMeet 密码'
                    autoCapitalize = 'none'
                    label = '密码'
                    onChange = { setPassword }
                    placeholder = '请输入密码'
                    secureTextEntry = { true }
                    textContentType = 'password'
                    value = { password } />
                {Boolean(error) && <Text style = { styles.error }>{error}</Text>}
                <Button
                    labelKey = '登录'
                    onClick = { onLoginPress }
                    type = { BUTTON_TYPES.PRIMARY } />
            </>}
        </View>
    );
}
