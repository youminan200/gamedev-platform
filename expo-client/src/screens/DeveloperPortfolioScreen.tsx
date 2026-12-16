import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Linking,
  Platform,
} from 'react-native';
import { Theme, SPACING, RADIUS, TYPOGRAPHY } from '../theme';
import { ApiClient } from '../api/ApiClient';
import { DevLog } from '../models/DevLog';
import { DEFAULT_SITE_URL, updateWebSeo } from '../utils/seo';

interface Props {
  handle: string;
  onBack: () => void;
  onDevLogClick: (id: string) => void;
}

export const DeveloperPortfolioScreen: React.FC<Props> = ({
  handle,
  onBack,
  onDevLogClick,
}) => {
  const [profile, setProfile] = useState<any | null>(null);
  const [devLogs, setDevLogs] = useState<DevLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  const c = Theme.colors;
  const portfolioUrl = `${DEFAULT_SITE_URL}/?dev=${encodeURIComponent(handle)}`;

  useEffect(() => {
    updateWebSeo({
      title: `@${handle} · 개발자 포트폴리오 | DevGround // 도트·인디공방`,
      description: `@${handle} 개발자의 인디게임 개발일지(DevLog), 쇼케이스, 무료 에셋 포트폴리오를 확인하세요.`,
      path: `/?dev=${encodeURIComponent(handle)}`,
    });

    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [prof, allLogs] = await Promise.all([
          ApiClient.getUserProfile(handle).catch(() => null),
          ApiClient.getDevLogs().catch(() => []),
        ]);
        if (!active) return;
        setProfile(prof);
        const mine = Array.isArray(allLogs)
          ? allLogs.filter(
              (l) => String(l.author || '').toLowerCase() === handle.toLowerCase()
            )
          : [];
        setDevLogs(mine);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [handle]);

  const totalLikes = devLogs.reduce((sum, l) => sum + Number(l.likes || 0), 0);
  const rankLabel =
    totalLikes >= 30 ? '🏆 마스터 크리에이터' : totalLikes >= 10 ? '⚡ 인디 프로' : '🎮 인디 크리에이터';

  const handleCopyLink = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(portfolioUrl);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  const links = [
    { label: 'Steam', url: profile?.steam_url || profile?.steamUrl, icon: '🎮' },
    { label: 'GitHub', url: profile?.github_url || profile?.githubUrl, icon: '💻' },
    { label: 'Itch.io', url: profile?.itch_url || profile?.itchUrl, icon: '🕹️' },
  ].filter((item) => Boolean(item.url));

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: c.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onBack}
          style={[styles.topBtn, { backgroundColor: c.surface, borderColor: c.border }]}
        >
          <Text style={[styles.topBtnText, { color: c.text }]}>← 피드로 돌아가기</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={handleCopyLink}
          style={[styles.topBtn, { backgroundColor: c.accent, borderColor: c.accent }]}
        >
          <Text style={[styles.topBtnText, { color: '#090B10' }]}>
            {copied ? '✓ 포트폴리오 주소 복사됨' : '🔗 포트폴리오 링크 복사'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Hero Profile Card */}
      <View style={[styles.heroCard, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={[styles.avatar, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
          <Text style={[styles.avatarText, { color: c.accent }]}>
            {handle.slice(0, 2).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flexWrap: 'wrap' }}>
            <Text accessibilityRole="header" aria-level={1} style={[styles.handleTitle, { color: c.text }]}>
              @{handle}
            </Text>
            <View style={[styles.rankPill, { backgroundColor: c.violetSoft, borderColor: c.violet }]}>
              <Text style={[styles.rankPillText, { color: Theme.isDark ? '#E9D5FF' : c.violet }]}>
                {rankLabel}
              </Text>
            </View>
          </View>
          <Text style={[styles.bio, { color: c.textLight }]}>
            {profile?.bio || 'DevGround // 도트·인디공방에서 인디 게임을 만들고 개발일지를 기록하고 있습니다.'}
          </Text>
          {links.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: 4 }}>
              {links.map((lk) => (
                <TouchableOpacity
                  key={lk.label}
                  onPress={() => {
                    if (Platform.OS === 'web' && typeof window !== 'undefined') {
                      window.open(lk.url, '_blank', 'noopener,noreferrer');
                    } else {
                      Linking.openURL(lk.url).catch(() => {});
                    }
                  }}
                  style={[styles.linkPill, { backgroundColor: c.cardBg, borderColor: c.border }]}
                >
                  <Text style={[styles.linkPillText, { color: c.accent }]}>
                    {lk.icon} {lk.label} ↗
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        {[
          { label: '작성 개발일지', value: `${devLogs.length}개`, color: c.accent },
          { label: '누적 좋아요', value: `${totalLikes}`, color: c.gold },
          { label: '활동 플랫폼', value: 'DevGround v3', color: c.emerald },
        ].map((st) => (
          <View
            key={st.label}
            style={[styles.statBox, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <Text style={[styles.statValue, { color: st.color }]}>{st.value}</Text>
            <Text style={[styles.statLabel, { color: c.textLight }]}>{st.label}</Text>
          </View>
        ))}
      </View>

      {/* Published DevLogs Timeline */}
      <View style={{ gap: SPACING.md }}>
        <Text accessibilityRole="header" aria-level={2} style={[styles.sectionTitle, { color: c.text }]}>
          📚 @{handle} 개발일지 타임라인
        </Text>
        {loading ? (
          <ActivityIndicator size="large" color={c.accent} style={{ marginVertical: 24 }} />
        ) : devLogs.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={{ color: c.textLight, fontSize: 14 }}>
              아직 공개된 개발일지가 없습니다.
            </Text>
          </View>
        ) : (
          devLogs.map((log) => (
            <TouchableOpacity
              key={String(log.id)}
              accessibilityRole="button"
              activeOpacity={0.85}
              onPress={() => onDevLogClick(String(log.id))}
              style={[styles.logCard, { backgroundColor: c.surface, borderColor: c.border }]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Text style={[styles.logTitle, { color: c.text }]} numberOfLines={1}>
                  {log.title}
                </Text>
                <Text style={[styles.logMeta, { color: c.gold }]}>❤️ {log.likes || 0}</Text>
              </View>
              <Text style={[styles.logDesc, { color: c.textLight }]} numberOfLines={2}>
                {log.content}
              </Text>
              {Array.isArray(log.tags) && log.tags.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                  {log.tags.slice(0, 4).map((t) => (
                    <View key={t} style={[styles.tag, { backgroundColor: c.cardBg, borderColor: c.border }]}>
                      <Text style={[styles.tagText, { color: c.accent }]}>#{t}</Text>
                    </View>
                  ))}
                </View>
              )}
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    maxWidth: 920,
    width: '100%',
    alignSelf: 'center',
    padding: SPACING.lg,
    gap: SPACING.xl,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  topBtn: {
    minHeight: 42,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    justifyContent: 'center',
  },
  topBtnText: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: TYPOGRAPHY.mono,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    padding: SPACING.xl,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    flexWrap: 'wrap',
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '900',
    fontFamily: TYPOGRAPHY.mono,
  },
  handleTitle: {
    fontSize: 22,
    fontWeight: '900',
  },
  rankPill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  rankPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    fontFamily: TYPOGRAPHY.mono,
  },
  bio: {
    fontSize: 14,
    lineHeight: 22,
  },
  linkPill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
  },
  linkPillText: {
    fontSize: 12,
    fontWeight: '800',
    fontFamily: TYPOGRAPHY.mono,
  },
  statsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  statBox: {
    flex: 1,
    padding: SPACING.lg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
    fontFamily: TYPOGRAPHY.mono,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  emptyBox: {
    padding: SPACING.xxl,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  logCard: {
    padding: SPACING.lg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: 6,
  },
  logTitle: {
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  logMeta: {
    fontSize: 12.5,
    fontWeight: '800',
    fontFamily: TYPOGRAPHY.mono,
  },
  logDesc: {
    fontSize: 14,
    lineHeight: 21,
  },
  tag: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  tagText: {
    fontSize: 11,
    fontFamily: TYPOGRAPHY.mono,
    fontWeight: '700',
  },
});

