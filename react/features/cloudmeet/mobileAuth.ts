import Keychain from 'react-native-keychain';

import { CLOUDMEET_ORIGIN } from './meetingService';

const SERVICE = 'org.jitsi.meet.cloudmeet.mobile-session';

export interface ICloudMeetProfile {
    account: string;
    chineseName: string;
    createdAt: string;
    englishName: string;
    id: string;
    role: string;
    status: 'APPROVED' | 'DISABLED' | 'PENDING' | string;
}

interface ILoginResponse {
    accessToken: string;
    expiresIn: number;
    profile: ICloudMeetProfile;
    tokenType: 'Bearer';
}

interface IStoredSession {
    profile: ICloudMeetProfile;
    token: string;
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
    const url = new URL(CLOUDMEET_ORIGIN);

    if (url.protocol !== 'https:') {
        throw new Error('CloudMeet 登录要求安全的 HTTPS 连接');
    }

    return fetch(`${url.origin}/mapi/auth/mobile/${path}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init.headers }
    });
}

async function parseResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
        if (response.status === 401) {
            throw Object.assign(new Error('账号或密码错误，或登录状态已失效'), { status: response.status });
        }
        if (response.status === 403) {
            throw Object.assign(new Error('账号暂不可用，请联系管理员'), { status: response.status });
        }
        throw Object.assign(new Error('CloudMeet 请求失败，请稍后重试'), { status: response.status });
    }

    return response.json() as Promise<T>;
}

async function readStoredSession(): Promise<IStoredSession | undefined> {
    const credentials = await Keychain.getGenericPassword({ service: SERVICE });

    if (!credentials) {
        return undefined;
    }

    try {
        const parsed = JSON.parse(credentials.password) as IStoredSession;

        if (typeof parsed.token !== 'string' || !parsed.profile?.id) {
            throw new Error('Malformed session');
        }

        return parsed;
    } catch {
        await Keychain.resetGenericPassword({ service: SERVICE });

        return undefined;
    }
}

export async function hasMobileSession(): Promise<boolean> {
    return Boolean(await readStoredSession());
}

async function storeSession(session: IStoredSession): Promise<void> {
    const stored = await Keychain.setGenericPassword('cloudmeet-session', JSON.stringify(session), {
        accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        service: SERVICE
    });

    if (!stored) {
        throw new Error('无法安全保存登录状态，请重试');
    }
}

export async function login(account: string, password: string): Promise<ICloudMeetProfile> {
    const response = await request('login', {
        body: JSON.stringify({ account: account.trim(), password }),
        method: 'POST'
    });
    const result = await parseResponse<ILoginResponse>(response);

    if (result.tokenType !== 'Bearer' || !result.accessToken || !result.profile?.id) {
        throw new Error('服务器返回了无效的登录凭据');
    }

    await storeSession({ profile: result.profile, token: result.accessToken });

    return result.profile;
}

export async function restoreSession(): Promise<ICloudMeetProfile | undefined> {
    const stored = await readStoredSession();

    if (!stored) {
        return undefined;
    }

    try {
        const response = await request('me', { headers: { Authorization: `Bearer ${stored.token}` } });
        const profile = await parseResponse<ICloudMeetProfile>(response);

        await storeSession({ ...stored, profile });

        return profile;
    } catch (error) {
        const status = (error as { status?: number; }).status;

        if (status === 401) {
            await Keychain.resetGenericPassword({ service: SERVICE });

            return undefined;
        }
        if (status === 403) {
            throw new Error('CloudMeet 账号暂不可用，请联系管理员');
        }
        throw error;
    }
}

export async function logout(): Promise<void> {
    const stored = await readStoredSession();

    if (!stored) {
        return;
    }

    const response = await request('logout', {
        headers: { Authorization: `Bearer ${stored.token}` },
        method: 'POST'
    });

    if (!response.ok && response.status !== 401) {
        throw Object.assign(new Error('退出登录失败，请检查网络后重试'), { status: response.status });
    }

    if (response.ok || response.status === 401) {
        await Keychain.resetGenericPassword({ service: SERVICE });
    }
}

export async function clearSession(): Promise<void> {
    await Keychain.resetGenericPassword({ service: SERVICE });
}
