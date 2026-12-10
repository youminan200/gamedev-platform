import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import { Theme } from '../theme';

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [dismissed, setDismissed] = useState<boolean>(false);
  const [installed, setInstalled] = useState<boolean>(false);
  const [isIosSafari, setIsIosSafari] = useState<boolean>(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      if (window.localStorage?.getItem('devground_pwa_banner_dismissed') === '1') {
        setDismissed(true);
        return;
      }
      if (window.matchMedia?.('(display-mode: standalone)').matches || (window.navigator as any)?.standalone) {
        setInstalled(true);
        return;
      }
      const ua = window.navigator.userAgent || '';
      if (/iPhone|iPad|iPod/i.test(ua) && !/CriOS|FxiOS/i.test(ua)) {
        setIsIosSafari(true);
      }
    } catch {}

    const existing = (window as any).__deferredInstallPrompt;
    if (existing) setDeferredPrompt(existing);

    const onBeforeInstall = (e: any) => {
      e.preventDefault();
      (window as any).__deferredInstallPrompt = e;
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (Platform.OS !== 'web' || dismissed || installed || (!deferredPrompt && !isIosSafari)) {
    return null;
  }

  const handleInstall = async () => {
    if (!deferredPrompt?.prompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') setInstalled(true);
      setDeferredPrompt(null);
      (window as any).__deferredInstallPrompt = null;
    } catch {}
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage?.setItem('devground_pwa_banner_dismissed', '1');
    } catch {}
  };

  return (
    <View
      style={{
        backgroundColor: Theme.isDark ? 'rgba(0, 229, 255, 0.1)' : '#ECFEFF',
        borderWidth: 1,
        borderColor: '#00E5FF',
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
      }}
    >
      <Text style={{ fontSize: 11.5, fontWeight: '800', color: Theme.isDark ? '#E0F2FE' : '#0E7490', flex: 1 }}>
        {isIosSafari && !deferredPrompt
          ? '📲 아이폰 사파리 하단 [공유 ⬆️] → [홈 화면에 추가]로 DevGround를 앱처럼 바로 실행할 수 있습니다!'
          : '📲 DevGround를 PC/모바일 바탕화면에 앱(PWA)으로 설치하고 원클릭으로 실행해 보세요!'}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {deferredPrompt ? (
          <TouchableOpacity
            onPress={handleInstall}
            style={{ backgroundColor: '#00E5FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
          >
            <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>+ 앱 설치하기</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity onPress={handleDismiss} style={{ paddingHorizontal: 6, paddingVertical: 4 }}>
          <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.textLight }}>닫기</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
