import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Theme, SPACING, RADIUS, TYPOGRAPHY } from '../theme';

export type TabType = 'DevLogs' | 'AssetHub' | 'Profile';

interface Props {
  currentTab: TabType;
  onTabChange: (tab: TabType) => void;
  onPostClick: () => void;
}

export const BottomTabBar: React.FC<Props> = ({ currentTab, onTabChange, onPostClick }) => {
  const c = Theme.colors;
  const activeTabBg = Theme.isDark ? 'rgba(34, 211, 238, 0.12)' : '#ECFEFF';

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.container,
        {
          backgroundColor: c.surface,
          borderTopColor: c.border,
        },
        Platform.OS === 'web' && ({
          boxShadow: Theme.isDark
            ? '0 -10px 28px rgba(0, 0, 0, 0.55)'
            : '0 -4px 16px rgba(15, 23, 42, 0.07)',
          backdropFilter: 'blur(12px)',
        } as any),
      ]}
    >
      <TouchableOpacity
        accessibilityRole="tab"
        accessibilityState={{ selected: currentTab === 'DevLogs' }}
        accessibilityLabel="개발일지 피드"
        activeOpacity={0.85}
        style={[
          styles.tabItem,
          currentTab === 'DevLogs' && {
            backgroundColor: activeTabBg,
            borderColor: c.accent,
            borderWidth: 1.5,
          },
        ]}
        onPress={() => onTabChange('DevLogs')}
      >
        <Text
          style={[
            styles.tabCode,
            { color: currentTab === 'DevLogs' ? c.accent : c.textLight },
          ]}
        >
          🔥 피드
        </Text>
        <Text
          style={[
            styles.tabLabel,
            { color: currentTab === 'DevLogs' ? c.accent : c.text },
          ]}
        >
          개발일지
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="새 개발일지 작성"
        style={[
          styles.postButton,
          { backgroundColor: c.accent },
          Platform.OS === 'web' && ({
            boxShadow: '0 4px 16px rgba(34, 211, 238, 0.35)',
          } as any),
        ]}
        onPress={onPostClick}
        activeOpacity={0.85}
      >
        <Text style={styles.postButtonText}>+ 글쓰기</Text>
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="tab"
        accessibilityState={{ selected: currentTab === 'AssetHub' }}
        accessibilityLabel="무료 게임 에셋 창고"
        activeOpacity={0.85}
        style={[
          styles.tabItem,
          currentTab === 'AssetHub' && {
            backgroundColor: activeTabBg,
            borderColor: c.accent,
            borderWidth: 1.5,
          },
        ]}
        onPress={() => onTabChange('AssetHub')}
      >
        <Text
          style={[
            styles.tabCode,
            { color: currentTab === 'AssetHub' ? c.accent : c.textLight },
          ]}
        >
          🧊 에셋
        </Text>
        <Text
          style={[
            styles.tabLabel,
            { color: currentTab === 'AssetHub' ? c.accent : c.text },
          ]}
        >
          무료 창고
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="tab"
        accessibilityState={{ selected: currentTab === 'Profile' }}
        accessibilityLabel="내 스튜디오 프로필"
        activeOpacity={0.85}
        style={[
          styles.tabItem,
          currentTab === 'Profile' && {
            backgroundColor: activeTabBg,
            borderColor: c.accent,
            borderWidth: 1.5,
          },
        ]}
        onPress={() => onTabChange('Profile')}
      >
        <Text
          style={[
            styles.tabCode,
            { color: currentTab === 'Profile' ? c.accent : c.textLight },
          ]}
        >
          👤 스튜디오
        </Text>
        <Text
          style={[
            styles.tabLabel,
            { color: currentTab === 'Profile' ? c.accent : c.text },
          ]}
        >
          내 프로필
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    height: 68,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs,
  },
  tabCode: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: TYPOGRAPHY.mono,
    letterSpacing: 0.3,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  postButton: {
    paddingHorizontal: SPACING.lg,
    minHeight: 46,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postButtonText: {
    color: '#090B10',
    fontSize: 13,
    fontWeight: '900',
    fontFamily: TYPOGRAPHY.mono,
  },
});
