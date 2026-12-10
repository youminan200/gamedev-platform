import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Linking, Modal, Platform } from 'react-native';
import { DevLog } from '../models/DevLog';
import { Theme } from '../theme';
import { NeumorphView } from './NeumorphView';
import { QaIssueBoard } from './QaIssueBoard';
import { ApiClient } from '../api/ApiClient';
import { formatRelativeTime } from '../utils/time';

interface DevLogCardProps {
  devLog: DevLog;
  onClick: () => void;
  isBookmarked?: boolean;
  onToggleBookmark?: (id: string) => void;
  onTagClick?: (tag: string) => void;
  selectedTag?: string | null;
  onAuthorClick?: (author: string) => void;
  compactSquare?: boolean;
  isFollowingAuthor?: boolean;
  onToggleFollowAuthor?: (author: string) => void;
  onSeriesClick?: (seriesTitle: string) => void;
  weeklyRank?: number;
}

const isLikelyRenderableImageUrl = (raw?: string | null): boolean => {
  const url = String(raw || '').trim();
  if (!url) return false;
  if (url.startsWith('data:image/')) return true;
  if (url.startsWith('/uploads/')) return true;
  if (!/^https?:\/\//i.test(url)) return false;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\b/i.test(url)) return false;
  if (/\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i.test(url)) return true;
  return /(steamstatic\.com|githubusercontent\.com|imgur\.com|cloudinary\.com|images\.unsplash\.com|gamedev-platform\.onrender\.com\/uploads)/i.test(url);
};

const getCreatorRank = (likes?: number): string => {
  const n = likes || 0;
  if (n >= 20) return '마스터';
  if (n >= 10) return '인디프로';
  return '크리에이터';
};

export const DevLogCard: React.FC<DevLogCardProps> = ({
  devLog,
  onClick,
  isBookmarked,
  onToggleBookmark,
  onTagClick,
  selectedTag,
  onAuthorClick,
  compactSquare = false,
  isFollowingAuthor = false,
  onToggleFollowAuthor,
  onSeriesClick,
  weeklyRank,
}) => {
  const [votesA, setVotesA] = useState<number>(Number(devLog.poll_votes_a || 0));
  const [votesB, setVotesB] = useState<number>(Number(devLog.poll_votes_b || 0));
  const [votedChoice, setVotedChoice] = useState<'A' | 'B' | null>(null);
  const [imgError, setImgError] = useState<boolean>(false);
  const [coffeeCount, setCoffeeCount] = useState<number>(() => Math.max(1, ((Number(devLog.likes) || 2) % 5) + 1));
  const [coffeeGifted, setCoffeeGifted] = useState<boolean>(false);
  const [wishlistClicks, setWishlistClicks] = useState<number>(Number(devLog.wishlist_clicks || 0));
  const [demoModalOpen, setDemoModalOpen] = useState<boolean>(false);
  const [demoElapsedSec, setDemoElapsedSec] = useState<number>(0);
  const [demoQaOpen, setDemoQaOpen] = useState<boolean>(false);
  const [beforePeek, setBeforePeek] = useState<boolean>(false);
  const [demoPlays, setDemoPlays] = useState<number>(Number(devLog.demo_plays || 0));
  const [demoPlaySeconds, setDemoPlaySeconds] = useState<number>(Number(devLog.demo_play_seconds || 0));

  useEffect(() => {
    if (!demoModalOpen) return;
    const timer = setInterval(() => {
      setDemoElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [demoModalOpen]);

  const handleOpenWebDemo = (e?: any) => {
    e?.stopPropagation?.();
    if (!devLog.demo_url) return;
    setDemoPlays((p) => p + 1);
    ApiClient.trackDevLogDemoPlay(devLog.id, 0, true).then((r) => {
      if (typeof r?.demo_plays === 'number') setDemoPlays(r.demo_plays);
      if (typeof r?.demo_play_seconds === 'number') setDemoPlaySeconds(r.demo_play_seconds);
    }).catch(() => {});
    if (Platform.OS === 'web') {
      setDemoElapsedSec(0);
      setDemoModalOpen(true);
    } else {
      Linking.openURL(devLog.demo_url).catch(() => {});
    }
  };

  const handleCloseWebDemo = () => {
    const played = demoElapsedSec;
    setDemoModalOpen(false);
    if (played > 0) {
      setDemoPlaySeconds((prev) => prev + played);
      ApiClient.trackDevLogDemoPlay(devLog.id, played, false).then((r) => {
        if (typeof r?.demo_plays === 'number') setDemoPlays(r.demo_plays);
        if (typeof r?.demo_play_seconds === 'number') setDemoPlaySeconds(r.demo_play_seconds);
      }).catch(() => {});
    }
    setDemoElapsedSec(0);
  };

  const handleQuickVote = async (e: any, option: 'A' | 'B') => {
    e?.stopPropagation?.();
    if (votedChoice) return;
    setVotedChoice(option);
    if (option === 'A') setVotesA(v => v + 1);
    else setVotesB(v => v + 1);
    try {
      const res = await ApiClient.voteDevLogPoll(devLog.id, option);
      if (res) {
        setVotesA(Number(res.poll_votes_a || 0));
        setVotesB(Number(res.poll_votes_b || 0));
      }
    } catch {}
  };

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onClick}
      style={[styles.cardContainer, compactSquare && styles.cardContainerSquare]}
    >
      <NeumorphView radius={compactSquare ? 6 : 12} style={[styles.card, compactSquare && { flex: 1 }]}>
        {/* Top Cartridge Strip */}
        <View style={[styles.cartridgeHeader, compactSquare && { paddingHorizontal: 9, paddingVertical: 6 }, { backgroundColor: Theme.colors.insetBg, borderBottomColor: Theme.colors.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <View style={{ backgroundColor: Theme.colors.primary, paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 6 }}>
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#FFF' }}>
                {devLog.post_category || '개발일지'} #{devLog.id}
              </Text>
            </View>
            {Boolean(weeklyRank && weeklyRank >= 1 && weeklyRank <= 3) && (
              <View style={{ backgroundColor: '#F59E0B', paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 6 }}>
                <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#11131C', fontFamily: 'monospace' }}>
                  🏆 WEEKLY #{weeklyRank}
                </Text>
              </View>
            )}
            {Boolean(devLog.is_pinned) && (
              <View style={{ backgroundColor: '#F59E0B', paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 6 }}>
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#11131C' }}>
                  ★ 추천
                </Text>
              </View>
            )}
            {devLog.tags?.includes('쇼케이스') && (
              <View style={{ backgroundColor: '#00E5FF', paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 6 }}>
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#0B0F16' }}>
                  쇼케이스
                </Text>
              </View>
            )}
            {devLog.series_title ? (
              <TouchableOpacity
                onPress={(e: any) => {
                  if (onSeriesClick && devLog.series_title) {
                    e?.stopPropagation?.();
                    onSeriesClick(devLog.series_title);
                  }
                }}
                style={{ backgroundColor: 'rgba(168, 85, 247, 0.18)', borderWidth: 1, borderColor: '#A855F7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}
              >
                <Text numberOfLines={1} style={{ fontSize: 10.5, fontWeight: '800', color: Theme.isDark ? '#E9D5FF' : '#7E22CE' }}>
                  📚 {devLog.series_title} ↗
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {onToggleBookmark && (
            <TouchableOpacity
              onPress={(e: any) => {
                e?.stopPropagation?.();
                onToggleBookmark(devLog.id);
              }}
              style={[
                styles.bookmarkBtn,
                { borderColor: isBookmarked ? '#F59E0B' : Theme.colors.border, backgroundColor: isBookmarked ? '#F59E0B' : Theme.colors.surface }
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: isBookmarked ? '#11131C' : Theme.colors.textLight }}>
                {isBookmarked ? '★ 저장됨' : '☆ 저장'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Thumbnail or Dynamic Engine Forge Banner */}
        {isLikelyRenderableImageUrl(devLog.image_url) && !imgError ? (
          <View style={[compactSquare && styles.squareMediaBox, { backgroundColor: Theme.colors.insetBg, borderBottomWidth: 1, borderBottomColor: Theme.colors.border, position: 'relative' }]}>
            <Image
              source={{ uri: (beforePeek && devLog.before_image_url) ? devLog.before_image_url : devLog.image_url! }}
              style={compactSquare ? styles.thumbnailImageSquare : styles.thumbnailImage}
              resizeMode={devLog.image_url?.startsWith('data:image/') ? 'contain' : 'cover'}
              onError={() => setImgError(true)}
            />
            {devLog.before_image_url ? (
              <TouchableOpacity
                onPress={(e: any) => {
                  e?.stopPropagation?.();
                  setBeforePeek((v) => !v);
                }}
                style={{
                  position: 'absolute',
                  bottom: 8,
                  right: 8,
                  backgroundColor: beforePeek ? '#F59E0B' : 'rgba(11, 15, 22, 0.88)',
                  borderWidth: 1,
                  borderColor: beforePeek ? '#F59E0B' : '#00E5FF',
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 6,
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '900', color: beforePeek ? '#0B0F16' : '#00E5FF', fontFamily: 'monospace' }}>
                  {beforePeek ? '🪞 BEFORE (클릭 시 AFTER)' : '🪞 BEFORE/AFTER 전환'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (() => {
          const isUnreal = devLog.tags?.some(t => t.toLowerCase().includes('unreal'));
          const isGodot = devLog.tags?.some(t => t.toLowerCase().includes('godot'));
          const isShowcase = devLog.tags?.includes('쇼케이스') || Boolean(devLog.demo_url);
          const bannerBg = '#0B0F16';
          const accentColor = isUnreal ? '#A855F7' : isGodot ? '#00E5FF' : isShowcase ? '#FF6B2C' : '#94A3B8';
          const engineLabel = isUnreal ? 'UNREAL 5' : isGodot ? 'GODOT 4' : isShowcase ? 'WEB PLAYABLE' : 'UNITY 6';
          const previewText = devLog.code_snippet
            ? devLog.code_snippet.split('\n').slice(0, 2).join('\n')
            : (devLog.content ? devLog.content.replace(/```[\s\S]*?```/g, '').trim().slice(0, 100) : devLog.title);
          return (
            <View
              style={[
                styles.thumbnail,
                compactSquare && styles.squareMediaBox,
                {
                  backgroundColor: bannerBg,
                  borderBottomColor: Theme.colors.border,
                  paddingHorizontal: compactSquare ? 12 : 16,
                  paddingVertical: compactSquare ? 11 : 14,
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                },
              ]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                <View style={{ backgroundColor: 'rgba(255,255,255,0.06)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: accentColor }}>
                    {engineLabel}
                  </Text>
                </View>
                {devLog.code_snippet ? (
                  <Text style={{ fontSize: 10.5, color: '#64748B', fontFamily: 'monospace' }}>Code Snippet</Text>
                ) : null}
              </View>
              <Text
                numberOfLines={2}
                style={{
                  fontSize: devLog.code_snippet ? 12 : 13.5,
                  fontWeight: devLog.code_snippet ? '500' : '600',
                  color: devLog.code_snippet ? '#CBD5E1' : '#E2E8F0',
                  fontFamily: devLog.code_snippet ? 'monospace' : undefined,
                  lineHeight: 19,
                }}
              >
                {previewText}
              </Text>
            </View>
          );
        })()}

        {/* Content */}
        <View style={[styles.content, compactSquare && { padding: 10, flex: 1 }]}>
          {(devLog.series_title || (devLog.progress_pct && devLog.progress_pct > 0)) ? (
            <View style={{ marginBottom: 8, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 4, padding: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: devLog.progress_pct && devLog.progress_pct > 0 ? 5 : 0 }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#A855F7', fontFamily: 'monospace' }}>
                  {devLog.series_title ? `📚 SERIES // ${devLog.series_title}` : '📈 MILESTONE_PROGRESS'}
                </Text>
                {devLog.progress_pct && devLog.progress_pct > 0 ? (
                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#10B981', fontFamily: 'monospace' }}>
                    진척도 {devLog.progress_pct}%
                  </Text>
                ) : null}
              </View>
              {devLog.progress_pct && devLog.progress_pct > 0 ? (
                <View style={{ height: 6, backgroundColor: Theme.colors.pillBg, borderRadius: 3, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.min(100, Math.max(0, devLog.progress_pct))}%`, height: '100%', backgroundColor: '#10B981' }} />
                </View>
              ) : null}
            </View>
          ) : null}
          <Text numberOfLines={compactSquare ? 2 : undefined} style={[styles.title, compactSquare && { fontSize: 14, lineHeight: 19, marginBottom: 5 }, { color: Theme.colors.text }]}>{devLog.title}</Text>
          {devLog.content ? (
            <Text numberOfLines={2} style={{ fontSize: compactSquare ? 11.5 : 12.5, color: Theme.colors.textLight, marginBottom: compactSquare ? 7 : 10, lineHeight: compactSquare ? 16 : 18 }}>
              {devLog.content.replace(/```[\s\S]*?```/g, '[💻 코드 블록 포함] ')}
            </Text>
          ) : null}

          <View style={[styles.metaRow, compactSquare && { marginBottom: 7 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap', flex: 1 }}>
              <TouchableOpacity
                onPress={(e: any) => {
                  if (onAuthorClick) {
                    e?.stopPropagation?.();
                    onAuthorClick(devLog.author);
                  }
                }}
              >
                <Text style={[styles.metaText, compactSquare && { fontSize: 10.5 }, { color: Theme.colors.primary, fontFamily: 'monospace' }]}>
                  @{devLog.author} [{getCreatorRank(devLog.likes)}] • {formatRelativeTime(devLog.created_at)}
                </Text>
              </TouchableOpacity>
              {onToggleFollowAuthor && (
                <TouchableOpacity
                  onPress={(e: any) => {
                    e?.stopPropagation?.();
                    onToggleFollowAuthor(devLog.author);
                  }}
                  style={{
                    backgroundColor: isFollowingAuthor ? 'rgba(34, 197, 94, 0.16)' : Theme.colors.pillBg,
                    borderWidth: 1,
                    borderColor: isFollowingAuthor ? '#22C55E' : Theme.colors.border,
                    paddingHorizontal: 6,
                    paddingVertical: 1.5,
                    borderRadius: 4,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: isFollowingAuthor ? '#22C55E' : Theme.colors.textLight, fontFamily: 'monospace' }}>
                    {isFollowingAuthor ? '✓ 팔로잉' : '+ 팔로우'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.statsBadgesRow}>
              <View style={[styles.statChip, { backgroundColor: Theme.colors.pillBg, borderColor: Theme.colors.border }]}>
                <Text style={[styles.statChipText, { color: Theme.colors.text }]}>💬 {devLog.comment_count ?? 0}</Text>
              </View>
              <View style={[styles.statChip, { backgroundColor: Theme.colors.pillBg, borderColor: Theme.colors.border }]}>
                <Text style={[styles.statChipText, { color: Theme.colors.primary }]}>♥ {devLog.likes}</Text>
              </View>
            </View>
          </View>

          {devLog.demo_url ? (() => {
            const avgSec = demoPlays > 0 ? Math.round(demoPlaySeconds / demoPlays) : 0;
            return (
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                <TouchableOpacity
                  onPress={handleOpenWebDemo}
                  style={{
                    backgroundColor: '#00E5FF',
                    paddingHorizontal: 12,
                    paddingVertical: 6.5,
                    borderRadius: 8,
                  }}
                >
                  <Text style={{ color: '#0B0F16', fontSize: 11.5, fontWeight: '900' }}>
                    ▶ 웹 데모 바로 플레이
                  </Text>
                </TouchableOpacity>
                <View style={{ backgroundColor: Theme.colors.insetBg, borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 }}>
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: Theme.colors.accent, fontFamily: 'monospace' }}>
                    ▶ {demoPlays}회 플레이{avgSec > 0 ? ` · 평균 ${avgSec}초` : ''}
                  </Text>
                </View>
              </View>
            );
          })() : null}

          {devLog.poll_question ? (() => {
            const total = votesA + votesB;
            const pctA = total > 0 ? Math.round((votesA / total) * 100) : 50;
            const pctB = total > 0 ? 100 - pctA : 50;
            return (
              <View
                style={{
                  backgroundColor: Theme.colors.background,
                  borderWidth: 1.5,
                  borderColor: Theme.colors.border,
                  borderRadius: 4,
                  padding: 10,
                  marginBottom: 10,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#FFD166', fontFamily: 'monospace' }}>
                    [A vs B // 플레이테스트 투표함]
                  </Text>
                  <Text style={{ fontSize: 10, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                    TOTAL: {total} VOTES
                  </Text>
                </View>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: Theme.colors.text, marginBottom: 8 }}>
                  Q. {devLog.poll_question}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
                  <TouchableOpacity
                    onPress={(e) => handleQuickVote(e, 'A')}
                    style={{
                      flex: 1,
                      backgroundColor: votedChoice === 'A' ? Theme.colors.primary : Theme.colors.pillBg,
                      borderWidth: 1.5,
                      borderColor: votedChoice === 'A' ? Theme.colors.primary : Theme.colors.border,
                      paddingVertical: 6,
                      paddingHorizontal: 8,
                      borderRadius: 4,
                    }}
                  >
                    <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '900', color: votedChoice === 'A' ? '#FFF' : Theme.colors.text, fontFamily: 'monospace' }}>
                      [A] {devLog.poll_option_a || 'A안'} ({pctA}%)
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={(e) => handleQuickVote(e, 'B')}
                    style={{
                      flex: 1,
                      backgroundColor: votedChoice === 'B' ? '#00E5FF' : Theme.colors.pillBg,
                      borderWidth: 1.5,
                      borderColor: votedChoice === 'B' ? '#00E5FF' : Theme.colors.border,
                      paddingVertical: 6,
                      paddingHorizontal: 8,
                      borderRadius: 4,
                    }}
                  >
                    <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '900', color: votedChoice === 'B' ? '#11131C' : Theme.colors.text, fontFamily: 'monospace' }}>
                      [B] {devLog.poll_option_b || 'B안'} ({pctB}%)
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={{ height: 6, backgroundColor: '#00E5FF', borderRadius: 2, overflow: 'hidden', flexDirection: 'row' }}>
                  <View style={{ width: `${pctA}%`, backgroundColor: Theme.colors.primary }} />
                </View>
              </View>
            );
          })() : null}

          <View style={styles.tagsContainer}>
            {(compactSquare ? devLog.tags.slice(0, 3) : devLog.tags).map((tag, index) => {
              const isTagSelected = selectedTag === tag;
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.tag,
                    {
                      backgroundColor: isTagSelected ? Theme.colors.primary : Theme.colors.pillBg,
                      borderColor: isTagSelected ? Theme.colors.primary : Theme.colors.border,
                    },
                  ]}
                  onPress={(e: any) => {
                    if (onTagClick) {
                      e?.stopPropagation?.();
                      onTagClick(tag);
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.tagText,
                      { color: isTagSelected ? '#FFFFFF' : Theme.colors.textLight },
                    ]}
                  >
                    #{tag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 🎮 Wave 3: Steam Wishlist Embed & Click Conversion Tracker */}
          {devLog.steam_app_id ? (
            <TouchableOpacity
              onPress={(e: any) => {
                e?.stopPropagation?.();
                setWishlistClicks((c) => c + 1);
                ApiClient.trackDevLogWishlistClick(devLog.id).then((r) => {
                  if (typeof r?.wishlist_clicks === 'number') setWishlistClicks(r.wishlist_clicks);
                }).catch(() => {});
                const steamUrl = `https://store.steampowered.com/app/${devLog.steam_app_id}/?utm_source=devground&utm_medium=devlog_widget&utm_campaign=devlog_${devLog.id}`;
                Linking.openURL(steamUrl).catch(() => {});
              }}
              style={{
                marginTop: 10,
                backgroundColor: Theme.isDark ? '#0B1624' : '#1B2838',
                borderWidth: 1.5,
                borderColor: '#00E5FF',
                borderRadius: 8,
                paddingHorizontal: 11,
                paddingVertical: 8,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#00E5FF' }}>
                  🎮 Steam 위시리스트 바로가기 (App #{devLog.steam_app_id})
                </Text>
                <Text style={{ fontSize: 10.5, color: '#C7D5E0', marginTop: 1 }}>
                  DevGround 전환 클릭 {wishlistClicks}회 · UTM 추적 연결됨
                </Text>
              </View>
              <View style={{ backgroundColor: '#00E5FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16' }}>+ 찜하기 ↗</Text>
              </View>
            </TouchableOpacity>
          ) : null}

          {/* ☕ Wave 2 Feature 4: Creator Micro-Patronage (Coffee / Monster Energy Tribute) & QA Supporter Badge */}
          <View
            style={{
              marginTop: compactSquare ? 'auto' : 10,
              paddingTop: 8,
              borderTopWidth: 1,
              borderTopColor: Theme.colors.border,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ backgroundColor: 'rgba(245, 158, 11, 0.14)', borderWidth: 1, borderColor: '#F59E0B', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                <Text style={{ fontSize: 10, fontWeight: '900', color: Theme.isDark ? '#FBBF24' : '#D97706' }}>
                  🏆 후원 {coffeeCount}명
                </Text>
              </View>
              {!compactSquare && (
                <Text style={{ fontSize: 10.5, color: Theme.colors.textLight }}>
                  {coffeeGifted ? '🎖️ 엔딩 크레딧 후원자 등재 완료!' : '개발자에게 응원 에너지를 충전해 주세요'}
                </Text>
              )}
            </View>
            <TouchableOpacity
              onPress={(e: any) => {
                e?.stopPropagation?.();
                if (!coffeeGifted) {
                  setCoffeeGifted(true);
                  setCoffeeCount((c) => c + 1);
                }
              }}
              style={{
                backgroundColor: coffeeGifted ? '#22C55E' : (Theme.isDark ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7'),
                borderWidth: 1,
                borderColor: coffeeGifted ? '#16A34A' : '#F59E0B',
                paddingHorizontal: compactSquare ? 8 : 10,
                paddingVertical: compactSquare ? 4 : 5,
                borderRadius: 6,
              }}
            >
              <Text style={{ fontSize: compactSquare ? 10 : 11, fontWeight: '800', color: coffeeGifted ? '#FFF' : (Theme.isDark ? '#FCD34D' : '#92400E') }}>
                {coffeeGifted ? '☕ 조공 완료' : (compactSquare ? '☕ 조공 1,000P' : '☕ 커피·몬스터 조공 (1,000P)')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </NeumorphView>

      {Platform.OS === 'web' && devLog.demo_url ? (
        <Modal visible={demoModalOpen} animationType="fade" transparent onRequestClose={handleCloseWebDemo}>
          <View style={{ flex: 1, backgroundColor: 'rgba(5, 7, 11, 0.88)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
            <View style={{ width: '100%', maxWidth: 940, height: '86%', backgroundColor: '#161C26', borderWidth: 1.5, borderColor: '#00E5FF', borderRadius: 12, overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#0B0F16', borderBottomWidth: 1, borderBottomColor: '#273244', gap: 10, flexWrap: 'wrap' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 180 }}>
                  <View style={{ backgroundColor: 'rgba(0, 229, 255, 0.16)', borderWidth: 1, borderColor: '#00E5FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                    <Text style={{ color: '#00E5FF', fontSize: 10.5, fontWeight: '900', fontFamily: 'monospace' }}>WEBGL_DEMO</Text>
                  </View>
                  <Text numberOfLines={1} style={{ color: '#F1F5F9', fontSize: 13, fontWeight: '800', flex: 1 }}>
                    {devLog.title}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ backgroundColor: '#161C26', borderWidth: 1, borderColor: '#273244', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 }}>
                    <Text style={{ color: '#22C55E', fontSize: 11, fontWeight: '900', fontFamily: 'monospace' }}>
                      ⏱️ {demoElapsedSec}s
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setDemoQaOpen((v) => !v)}
                    style={{
                      backgroundColor: demoQaOpen ? '#00E5FF' : '#1E2634',
                      borderWidth: 1,
                      borderColor: '#00E5FF',
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 6,
                    }}
                  >
                    <Text style={{ color: demoQaOpen ? '#0B0F16' : '#00E5FF', fontSize: 11, fontWeight: '900', fontFamily: 'monospace' }}>
                      {demoQaOpen ? '🎮 데모로 돌아가기' : '🐛 버그/피드백 제보'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => Linking.openURL(devLog.demo_url!).catch(() => {})}
                    style={{ backgroundColor: '#1E2634', borderWidth: 1, borderColor: '#273244', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
                  >
                    <Text style={{ color: '#00E5FF', fontSize: 11, fontWeight: '800', fontFamily: 'monospace' }}>↗ 새 창</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleCloseWebDemo}
                    style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900', fontFamily: 'monospace' }}>[X 종료]</Text>
                  </TouchableOpacity>
                </View>
              </View>
              {demoQaOpen ? (
                <View style={{ flex: 1, padding: 14, backgroundColor: Theme.colors.background }}>
                  <QaIssueBoard
                    devlogId={devLog.id}
                    devlogAuthor={devLog.author}
                    currentUsername={ApiClient.getUsername()}
                    compact
                  />
                </View>
              ) : React.createElement('iframe', {
                src: devLog.demo_url,
                allow: 'autoplay; fullscreen; gamepad',
                style: { width: '100%', height: '100%', border: 'none', backgroundColor: '#0B0F16' },
              })}
            </View>
          </View>
        </Modal>
      ) : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    marginBottom: 18,
    marginHorizontal: 4,
  },
  cardContainerSquare: {
    flex: 1,
    marginBottom: 12,
    marginHorizontal: 0,
  },
  card: {
    width: '100%',
  },
  cartridgeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  thumbnail: {
    height: 110,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  squareMediaBox: {
    width: '100%',
    height: undefined,
    aspectRatio: 1,
    maxHeight: 195,
    overflow: 'hidden',
  },
  thumbnailImage: {
    width: '100%',
    height: 165,
    borderBottomWidth: 1,
  },
  thumbnailImageSquare: {
    width: '100%',
    height: '100%',
  },
  thumbnailText: {
    fontWeight: '800',
    fontSize: 12,
    fontFamily: 'monospace',
    letterSpacing: 1.5,
  },
  content: {
    padding: 14,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    lineHeight: 23,
    marginBottom: 8,
  },
  bookmarkBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  statsBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  statChipText: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  metaText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
});
