import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Theme } from '../theme';

export type TabType = 'DevLogs' | 'AssetHub' | 'Profile';

interface Props {
  currentTab: TabType;
  onTabChange: (tab: TabType) => void;
  onPostClick: () => void;
}

export const BottomTabBar: React.FC<Props> = ({ currentTab, onTabChange, onPostClick }) => {
  const activeTabBg = Theme.isDark ? 'rgba(255, 107, 44, 0.14)' : '#FFF7ED';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: Theme.colors.surface,
          borderTopColor: Theme.colors.border,
        },
        Platform.OS === 'web' && ({
          boxShadow: Theme.isDark ? '0 -8px 24px rgba(0, 0, 0, 0.5)' : '0 -4px 14px rgba(15, 23, 42, 0.06)',
        } as any),
      ]}
    >
      <TouchableOpacity
        style={[
          styles.tabItem,
          currentTab === 'DevLogs' && { backgroundColor: activeTabBg, borderColor: Theme.colors.primary, borderWidth: 1.5 }
        ]}
        onPress={() => onTabChange('DevLogs')}
      >
        <Text style={[styles.tabCode, { color: currentTab === 'DevLogs' ? Theme.colors.primary : Theme.colors.textLight }]}>
          {Platform.OS === 'web' ? '🔥 피드' : '🎮 홈'}
        </Text>
        <Text style={[styles.tabLabel, { color: Theme.colors.text }, currentTab === 'DevLogs' && { color: Theme.colors.primary }]}>
          {Platform.OS === 'web' ? '개발일지 & 펄스' : '게임 · 개발일지'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.postButton,
          { backgroundColor: Theme.colors.primary },
          Platform.OS === 'web' && ({ boxShadow: '0 4px 14px rgba(255, 107, 44, 0.42)' } as any),
        ]}
        onPress={onPostClick}
        activeOpacity={0.85}
      >
        <Text style={styles.postButtonIcon}>+ 글쓰기</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.tabItem,
          currentTab === 'AssetHub' && { backgroundColor: activeTabBg, borderColor: Theme.colors.primary, borderWidth: 1.5 }
        ]}
        onPress={() => onTabChange('AssetHub')}
      >
        <Text style={[styles.tabCode, { color: currentTab === 'AssetHub' ? Theme.colors.primary : Theme.colors.textLight }]}>
          🧊 에셋 포지
        </Text>
        <Text style={[styles.tabLabel, { color: Theme.colors.text }, currentTab === 'AssetHub' && { color: Theme.colors.primary }]}>
          무료 에셋 창고
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.tabItem,
          currentTab === 'Profile' && { backgroundColor: activeTabBg, borderColor: Theme.colors.primary, borderWidth: 1.5 }
        ]}
        onPress={() => onTabChange('Profile')}
      >
        <Text style={[styles.tabCode, { color: currentTab === 'Profile' ? Theme.colors.primary : Theme.colors.textLight }]}>
          👤 스튜디오
        </Text>
        <Text style={[styles.tabLabel, { color: Theme.colors.text }, currentTab === 'Profile' && { color: Theme.colors.primary }]}>
          내 프로필
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    height: 64,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    gap: 8,
  },
  tabItem: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabCode: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: 'monospace',
    letterSpacing: 0.4,
  },
  tabLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 1,
  },
  postButton: {
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
  },
  postButtonIcon: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    fontFamily: 'monospace',
    letterSpacing: 0.4,
  },
});
