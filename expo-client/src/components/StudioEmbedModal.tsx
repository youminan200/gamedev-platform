import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Linking,
  SafeAreaView,
} from 'react-native';
import { Theme, SPACING, RADIUS, TYPOGRAPHY } from '../theme';

export type StudioToolKey = 'pixel' | 'bgm' | 'sfx' | 'dungeon' | 'particle';

interface StudioToolDef {
  key: StudioToolKey;
  label: string;
  icon: string;
  path: string;
  desc: string;
}

const STUDIO_TOOLS: StudioToolDef[] = [
  { key: 'pixel', label: '도트 공방', icon: '🎨', path: '/pixel-studio.html', desc: '16x16·32x32 픽셀 스프라이트 & 애니메이션 시트 제작' },
  { key: 'bgm', label: 'BGM 작곡', icon: '🎵', path: '/bgm-studio.html', desc: '8비트 레트로 칩튠 배경음악 시퀀서' },
  { key: 'sfx', label: 'SFX 합성', icon: '🎹', path: '/sfx-studio.html', desc: '타격·점프·코인 8비트 효과음 생성기' },
  { key: 'dungeon', label: '던전 생성', icon: '🗺️', path: '/dungeon-gen.html', desc: '로그라이크 절차적 맵 & 타일맵 제너레이터' },
  { key: 'particle', label: '파티클 랩', icon: '✨', path: '/particle-lab.html', desc: '2D 게임 이펙트 & 파티클 시뮬레이터' },
];

const SITE_BASE = (
  process.env.EXPO_PUBLIC_SITE_URL || 'https://gamedev-platform-expo-client.vercel.app'
).replace(/\/$/, '');

interface Props {
  visible: boolean;
  initialTool?: StudioToolKey;
  onClose: () => void;
}

export const StudioEmbedModal: React.FC<Props> = ({
  visible,
  initialTool = 'pixel',
  onClose,
}) => {
  const [activeKey, setActiveKey] = useState<StudioToolKey>(initialTool);
  const c = Theme.colors;
  const activeTool = STUDIO_TOOLS.find((t) => t.key === activeKey) || STUDIO_TOOLS[0];
  const fullUrl = `${SITE_BASE}${activeTool.path}`;

  React.useEffect(() => {
    if (visible && initialTool) {
      setActiveKey(initialTool);
    }
  }, [visible, initialTool]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: c.background }]}>
        {/* Top Studio Switcher Header */}
        <View style={[styles.header, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 }}>
            <Text style={[styles.headerTitle, { color: c.text }]} numberOfLines={1}>
              {activeTool.icon} DevGround 인앱 공방 · {activeTool.label}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                if (Platform.OS === 'web' && typeof window !== 'undefined') {
                  window.open(fullUrl, '_blank', 'noopener,noreferrer');
                } else {
                  Linking.openURL(fullUrl).catch(() => {});
                }
              }}
              style={[styles.headerBtn, { backgroundColor: c.cardBg, borderColor: c.border }]}
            >
              <Text style={[styles.headerBtnText, { color: c.accent }]}>새 창 ↗</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={onClose}
              style={[styles.headerBtn, { backgroundColor: c.accent, borderColor: c.accent }]}
            >
              <Text style={[styles.headerBtnText, { color: '#090B10' }]}>닫기 ✕</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Tool Switcher Bar */}
        <View style={[styles.toolBar, { backgroundColor: c.surface, borderBottomColor: c.borderSubtle }]}>
          {STUDIO_TOOLS.map((tool) => {
            const active = tool.key === activeKey;
            return (
              <TouchableOpacity
                key={tool.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setActiveKey(tool.key)}
                style={[
                  styles.toolTab,
                  {
                    backgroundColor: active ? c.accentSoft : c.cardBg,
                    borderColor: active ? c.accent : c.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.toolTabText,
                    { color: active ? c.accent : c.textLight },
                  ]}
                >
                  {tool.icon} {tool.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Studio Content Area */}
        {Platform.OS === 'web' ? (
          <View style={styles.iframeWrap}>
            {React.createElement('iframe', {
              src: activeTool.path,
              title: activeTool.label,
              style: {
                width: '100%',
                height: '100%',
                border: 'none',
                backgroundColor: '#090B10',
              },
            })}
          </View>
        ) : (
          <View style={styles.nativeFallback}>
            <View style={[styles.nativeCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={{ fontSize: 44 }}>{activeTool.icon}</Text>
              <Text style={[styles.nativeTitle, { color: c.text }]}>{activeTool.label}</Text>
              <Text style={[styles.nativeDesc, { color: c.textLight }]}>{activeTool.desc}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={() => Linking.openURL(fullUrl).catch(() => {})}
                style={[styles.launchBtn, { backgroundColor: c.accent }]}
              >
                <Text style={styles.launchBtnText}>🚀 {activeTool.label} 바로 실행하기</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    gap: SPACING.sm,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '900',
    fontFamily: TYPOGRAPHY.mono,
  },
  headerBtn: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    fontFamily: TYPOGRAPHY.mono,
  },
  toolBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
    borderBottomWidth: 1,
  },
  toolTab: {
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTabText: {
    fontSize: 12,
    fontWeight: '800',
    fontFamily: TYPOGRAPHY.mono,
  },
  iframeWrap: {
    flex: 1,
  },
  nativeFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xxl,
  },
  nativeCard: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1.5,
    borderRadius: RADIUS.lg,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  nativeTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  nativeDesc: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  launchBtn: {
    minHeight: 48,
    width: '100%',
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  launchBtnText: {
    color: '#090B10',
    fontSize: 14,
    fontWeight: '900',
    fontFamily: TYPOGRAPHY.mono,
  },
});

