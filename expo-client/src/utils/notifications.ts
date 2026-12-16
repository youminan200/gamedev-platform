import { Platform } from 'react-native';

const PUSH_PREF_KEY = 'devground_web_push_enabled_v1';

export type PushPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export const getBrowserPushPermission = (): PushPermissionState => {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as PushPermissionState;
};

export const isWebPushEnabled = (): boolean => {
  if (getBrowserPushPermission() !== 'granted') return false;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(PUSH_PREF_KEY) !== '0';
    }
  } catch {}
  return true;
};

export const setWebPushEnabled = (enabled: boolean) => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PUSH_PREF_KEY, enabled ? '1' : '0');
    }
  } catch {}
};

export const requestBrowserPushPermission = async (): Promise<PushPermissionState> => {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setWebPushEnabled(true);
      sendBrowserNotification(
        'DevGround // 도트·인디공방 알림 활성화',
        '이제 내 개발일지 댓글, 스쿼드 지원, 48H 게임잼 알림을 실시간으로 받아볼 수 있습니다!'
      );
    }
    return perm as PushPermissionState;
  } catch {
    return 'denied';
  }
};

export const sendBrowserNotification = (title: string, body: string, targetUrl?: string) => {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) return;
  if (!isWebPushEnabled()) return;
  try {
    const notif = new Notification(title, {
      body,
      icon: '/favicon.png',
      badge: '/favicon.png',
    });
    if (targetUrl) {
      notif.onclick = () => {
        window.focus();
        window.location.href = targetUrl;
        notif.close();
      };
    }
  } catch {}
};

