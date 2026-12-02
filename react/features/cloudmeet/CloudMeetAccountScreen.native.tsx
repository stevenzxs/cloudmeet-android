import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import BaseTheme from '../base/ui/components/BaseTheme.native';
import Button from '../base/ui/components/native/Button';
import Input from '../base/ui/components/native/Input';
import { Text, View } from '../base/ui/components/native/ThemedPrimitives';
import { BUTTON_TYPES } from '../base/ui/constants.native';

import { ICloudMeetProfile, login } from './mobileAuth';

const styles = StyleSheet.create({
    content: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
    title: { ...BaseTheme.typography.heading1, color: BaseTheme.palette.text01, textAlign: 'center' },
    error: { ...BaseTheme.typography.bodyShortRegular, color: BaseTheme.palette.danger01, textAlign: 'center' }
});

interface IProps {
    authError: string;
    authLoading: boolean;
    onAuthenticated: (profile: ICloudMeetProfile) => void;
    onRetry: () => void;
}

export default function CloudMeetAccountScreen({ authError, authLoading, onAuthenticated, onRetry }: IProps) {
    const [ account, setAccount ] = useState('');
    const [ password, setPassword ] = useState('');
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState('');

    const onLogin = useCallback(async () => {
        if (!account.trim() || !password) {
            setError('请输入账号和密码');

            return;
        }
        setBusy(true);
        setError('');
        try {
            onAuthenticated(await login(account, password));
            setPassword('');
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : '登录失败，请稍后重试');
        } finally {
            setBusy(false);
        }
    }, [ account, password, onAuthenticated ]);

    const onLoginPress = useCallback(() => {
        void onLogin();
    }, [ onLogin ]);

    return (
        <View style = { styles.content }>
            <Text style = { styles.title }>CloudMeet 登录</Text>
            {(busy || authLoading) && <ActivityIndicator color = { BaseTheme.palette.icon01 } />}
            {!busy && !authLoading && <>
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
                {Boolean(error || authError) && <Text style = { styles.error }>{error || authError}</Text>}
                {Boolean(authError) && <Button
                    labelKey = '重试'
                    onClick = { onRetry }
                    type = { BUTTON_TYPES.SECONDARY } />}
                <Button
                    labelKey = '登录'
                    onClick = { onLoginPress }
                    type = { BUTTON_TYPES.PRIMARY } />
            </>}
        </View>
    );
}
