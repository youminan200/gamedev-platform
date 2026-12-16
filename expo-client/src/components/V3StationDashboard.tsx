import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Platform,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Theme, SPACING, RADIUS, TYPOGRAPHY } from '../theme';
import { ApiClient } from '../api/ApiClient';
import { DevLog } from '../models/DevLog';
import {
  auditGameScript,
  SAMPLE_UNITY_CODE,
  SAMPLE_GODOT_CODE,
} from '../utils/codeAuditor';

const MONO_FONT = TYPOGRAPHY.mono;

export interface V3StationDashboardProps {
  showcases?: any[];
  logs?: DevLog[];
  windowWidth: number;
  onOpenPlayloopBaas: () => void;
  onOpenPixelStudio: () => void;
  onOpenShowcase: (game: any) => void;
  onOpenErrorWiki: () => void;
  onTagClick: (tag: string) => void;
  onDevLogClick?: (id: string) => void;
}

const DEFAULT_TOP3 = [
  {
    id: 'v3-top-1',
    title: 'Shadow Dungeon: Roguelike',
    author: 'PixelMaster',
    engine: 'Unity',
    plays: '1,420 Plays',
    emoji: '⚔️👾',
    description: '무기를 던져 순간이동하고 100종의 도트 유물을 조합하는 액션 로그라이크',
    demo_url: 'https://gamedev-platform-expo-client.vercel.app/arcade.html',
  },
  {
    id: 'v3-top-2',
    title: 'Neon Blade: Cyber Soul',
    author: 'CyberSmith',
    engine: 'Godot',
    plays: '980 Plays',
    emoji: '⚡🤖',
    description: '사이버펑크 네온 시티를 질주하며 패링 반격기로 보스를 공략하는 핵앤슬래시',
    demo_url: 'https://gamedev-platform-expo-client.vercel.app/demo-showcase.html',
  },
  {
    id: 'v3-top-3',
    title: 'Cozy Cat Bakery',
    author: 'NekoDev',
    engine: 'Unity',
    plays: '640 Plays',
    emoji: '🥐🐱',
    description: '고양이 요리사들과 함께 레시피를 개발하고 빵집을 확장하는 힐링 타이쿤',
    demo_url: 'https://gamedev-platform-expo-client.vercel.app/arcade.html',
  },
];

const FALLBACK_LEADERBOARD = [
  { id: 'f1', name: 'IndieMaster_KR · Stage 5 Abyss', score: 24500 },
  { id: 'f2', name: 'PixelRunner · Stage 4 Boss', score: 18200 },
  { id: 'f3', name: 'DevTester01 · Stage 3 Ruins', score: 12900 },
];

const webCardShadow = (isDark: boolean) =>
  Platform.OS === 'web'
    ? ({
        boxShadow: isDark
          ? '0 8px 24px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.04)'
          : '0 4px 16px rgba(15, 23, 42, 0.06)',
        transition: 'transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease',
      } as any)
    : {};

export const V3StationDashboard: React.FC<V3StationDashboardProps> = ({
  showcases = [],
  logs = [],
  windowWidth,
  onOpenPlayloopBaas,
  onOpenPixelStudio,
  onOpenShowcase,
  onOpenErrorWiki,
  onTagClick,
  onDevLogClick,
}) => {
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // #5 Live PlayLoop BaaS State
  const [baasGame, setBaasGame] = useState<any | null>(null);
  const [baasLeaderboard, setBaasLeaderboard] = useState<any[]>([]);
  const [baasLoading, setBaasLoading] = useState<boolean>(false);
  const [baasLiveConnected, setBaasLiveConnected] = useState<boolean>(false);

  // #4 Real Interactive AI Script Code Auditor State
  const [scriptInput, setScriptInput] = useState<string>(SAMPLE_UNITY_CODE);
  const [editorExpanded, setEditorExpanded] = useState<boolean>(false);

  const isWide = windowWidth >= 860;
  const isDark = Theme.isDark;
  const c = Theme.colors;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const copyText = async (text: string, msg: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
    } catch {}
    showToast(msg);
  };

  const loadLiveBaas = async () => {
    setBaasLoading(true);
    try {
      const games = await ApiClient.getBaasGames();
      if (Array.isArray(games) && games.length > 0) {
        const target = games[0];
        setBaasGame(target);
        const lb = await ApiClient.getBaasGameLeaderboard(target.id);
        if (Array.isArray(lb) && lb.length > 0) {
          setBaasLeaderboard(lb.slice(0, 3));
        } else {
          setBaasLeaderboard([]);
        }
        setBaasLiveConnected(true);
      }
    } catch {
      setBaasLiveConnected(false);
    } finally {
      setBaasLoading(false);
    }
  };

  useEffect(() => {
    loadLiveBaas();
  }, []);

  const auditResult = useMemo(() => auditGameScript(scriptInput), [scriptInput]);

  const top3Games = [0, 1, 2].map((idx) => {
    const live = showcases[idx];
    const fallback = DEFAULT_TOP3[idx];
    if (live && live.title) {
      return {
        ...fallback,
        ...live,
        author: live.author || fallback.author,
        engine: live.engine || fallback.engine,
        plays: live.plays ? `${live.plays} Plays` : fallback.plays,
        description: live.description || fallback.description,
        demo_url: live.demo_url || live.url || fallback.demo_url,
      };
    }
    return fallback;
  });

  const rankBadges = [
    { label: '🥇 TOP 1', bg: '#FFD166', color: '#090B10', accentBar: '#FFD166' },
    { label: '🥈 TOP 2', bg: '#22D3EE', color: '#090B10', accentBar: '#22D3EE' },
    { label: '🥉 TOP 3', bg: '#FB923C', color: '#090B10', accentBar: '#FB923C' },
  ];

  // Live PlayLoop display values
  const liveGameName = baasGame?.title || 'Shadow Dungeon';
  const liveApiKey = baasGame?.api_key || baasGame?.apiKey || 'pl_live_shadow_dungeon_demo_key_2026';
  const displayLeaderboard =
    baasLeaderboard.length > 0
      ? baasLeaderboard.map((row: any, idx: number) => ({
          id: String(row.id || idx),
          name: `${row.player_name || row.playerName || 'Player'}${row.stage ? ` · ${row.stage}` : ''}`,
          score: Number(row.score || 0),
        }))
      : FALLBACK_LEADERBOARD;

  // Live Featured DevLog / Series Card (#5)
  const featuredLog: DevLog | null = logs && logs.length > 0 ? logs[0] : null;
  const featuredTitle =
    featuredLog?.title || '[개발일지 #4] 핵심 보스전 페이즈 패턴 구현 및 8비트 칩튠 사운드 적용기';
  const featuredDesc =
    featuredLog?.content
      ? featuredLog.content.replace(/\s+/g, ' ').trim().slice(0, 160) +
        (featuredLog.content.length > 160 ? '...' : '')
      : '오늘 업데이트로 보스 2페이즈 레이저 난사 패턴을 추가하고 코요테 타임(Coyote Time) 점프 보정을 적용했습니다. 오브젝트 풀링을 적용해 가비지 컬렉터 렉 없이 저사양 기기에서도 안정적인 60FPS를 방어합니다.';
  const featuredSeriesLabel = featuredLog
    ? `📚 LIVE DEVLOG · @${featuredLog.author}`
    : '📚 SERIES · 섀도우 던전 개발기';
  const featuredTags: string[] =
    featuredLog && Array.isArray(featuredLog.tags) && featuredLog.tags.length > 0
      ? featuredLog.tags.slice(0, 4)
      : ['Unity', 'C#', '데모버전', '쇼케이스'];
  const milestonePct = featuredLog
    ? Math.min(95, Math.max(35, 50 + (Number(featuredLog.likes || 0) * 5)))
    : 80;

  return (
    <View style={styles.wrapper}>
      {toastMsg ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.toastBanner,
            { backgroundColor: c.emerald },
            Platform.OS === 'web' && ({ boxShadow: '0 8px 24px rgba(16, 185, 129, 0.35)' } as any),
          ]}
        >
          <Text style={styles.toastText}>✓ {toastMsg}</Text>
        </View>
      ) : null}

      {/* 1. 주간 TOP 3 인디 쇼케이스 */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text
            accessibilityRole="header"
            aria-level={2}
            style={[styles.sectionTitle, { color: c.text }]}
          >
            🏆 금주의 인기 쇼케이스 TOP 3
          </Text>
          <View style={[styles.sectionPill, { backgroundColor: c.pillBg, borderColor: c.border }]}>
            <Text style={[styles.sectionPillText, { color: c.gold }]}>
              {showcases.length > 0 ? `LIVE ${showcases.length} GAMES` : 'WEEKLY PLAYTEST'}
            </Text>
          </View>
        </View>

        <View style={[styles.showcaseGrid, { flexDirection: isWide ? 'row' : 'column' }]}>
          {top3Games.map((game, idx) => {
            const badge = rankBadges[idx];
            return (
              <View
                key={String(game.id || idx)}
                style={[
                  styles.showcaseCard,
                  { backgroundColor: c.surface, borderColor: c.border },
                  webCardShadow(isDark),
                ]}
              >
                <View style={[styles.topAccentBar, { backgroundColor: badge.accentBar }]} />
                <View style={[styles.badgeRank, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.badgeRankText, { color: badge.color }]}>{badge.label}</Text>
                </View>
                <View
                  style={[
                    styles.cardThumb,
                    { backgroundColor: isDark ? '#161C2E' : '#E2E8F0', borderBottomColor: c.borderSubtle },
                  ]}
                >
                  <Text style={styles.cardThumbEmoji}>{game.emoji || '🎮'}</Text>
                </View>
                <View style={styles.cardBody}>
                  <Text style={[styles.cardTitle, { color: c.text }]} numberOfLines={1}>
                    {game.title}
                  </Text>
                  <Text style={[styles.cardMeta, { color: c.textLight }]} numberOfLines={1}>
                    @{game.author} · {game.engine} · {game.plays}
                  </Text>
                  <Text style={[styles.cardDesc, { color: c.textLight }]} numberOfLines={2}>
                    {game.description}
                  </Text>
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`${game.title} 게임 열기 및 QA`}
                      activeOpacity={0.85}
                      style={[styles.btn, { backgroundColor: c.accent, flex: 1 }]}
                      onPress={() => {
                        onOpenShowcase(game);
                        showToast(`🕹️ [${game.title}] 실시간 QA 평가 패널이 열렸습니다`);
                      }}
                    >
                      <Text style={styles.btnPrimaryText}>게임 열기 & QA</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`${game.title} 외부 홈페이지 열기`}
                      activeOpacity={0.85}
                      style={[styles.btn, styles.btnOutline, { borderColor: c.border, backgroundColor: c.cardBg }]}
                      onPress={() => {
                        const target = game.demo_url || 'https://gamedev-platform-expo-client.vercel.app/';
                        if (Platform.OS === 'web' && typeof window !== 'undefined') {
                          window.open(target, '_blank', 'noopener,noreferrer');
                        } else {
                          Linking.openURL(target).catch(() => {});
                        }
                        showToast('🔗 게임 페이지 새 창 열림');
                      }}
                    >
                      <Text style={[styles.btnOutlineText, { color: c.text }]}>홈 ↗</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* 2. Split: PlayLoop BaaS (LIVE DB) + AI Script Code Auditor (Interactive) */}
      <View style={[styles.splitGrid, { flexDirection: isWide ? 'row' : 'column' }]}>
        {/* MOD_34: PlayLoop BaaS Console */}
        <View
          style={[
            styles.panel,
            { backgroundColor: c.surface, borderColor: c.border },
            webCardShadow(isDark),
          ]}
        >
          <View style={[styles.panelHeader, { borderBottomColor: c.borderSubtle }]}>
            <Text
              accessibilityRole="header"
              aria-level={2}
              style={[styles.panelHeaderTitle, { color: c.accent }]}
            >
              ☁️ PLAYLOOP MICRO BAAS
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="PlayLoop 리더보드 새로고침"
                onPress={loadLiveBaas}
                style={[styles.btnXs, { borderColor: c.border, backgroundColor: c.cardBg }]}
              >
                {baasLoading ? (
                  <ActivityIndicator size="small" color={c.accent} />
                ) : (
                  <Text style={[styles.btnXsText, { color: c.text }]}>↻</Text>
                )}
              </TouchableOpacity>
              <View style={[styles.statusBadge, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
                <Text style={[styles.statusBadgeText, { color: c.accent }]}>
                  {baasLiveConnected ? '● LIVE DB' : '● DEMO API'}
                </Text>
              </View>
            </View>
          </View>
          <Text style={[styles.panelSubtitle, { color: c.textLight }]}>
            인디 게임을 위한 1분 연동 클라우드 리더보드 및 인게임 QA 버그 리포트 수집 콘솔
          </Text>

          <View style={[styles.apiKeyBox, { backgroundColor: c.insetBg, borderColor: c.accent }]}>
            <View style={{ flex: 1, marginRight: SPACING.sm }}>
              <Text style={[styles.apiKeyLabel, { color: c.gold }]}>X-API-Key · {liveGameName}</Text>
              <Text style={[styles.apiKeyText, { color: c.accent }]} numberOfLines={1}>
                {liveApiKey}
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="API Key 복사"
              activeOpacity={0.85}
              style={[styles.btnSm, { backgroundColor: c.accent }]}
              onPress={() => copyText(liveApiKey, 'API Key 복사 완료!')}
            >
              <Text style={styles.btnPrimaryText}>복사</Text>
            </TouchableOpacity>
          </View>

          <View style={{ gap: SPACING.sm }}>
            <Text style={[styles.subLabel, { color: c.textLight }]}>
              실시간 글로벌 리더보드 TOP 3 {baasLiveConnected && baasLeaderboard.length > 0 ? '(실서버 DB)' : ''}
            </Text>
            {displayLeaderboard.map((row, idx) => {
              const rankColors = ['#FFD166', '#CBD5E1', '#FB923C'];
              return (
                <View
                  key={row.id}
                  style={[styles.listItem, { backgroundColor: c.cardBg, borderColor: c.borderSubtle }]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                    <Text style={[styles.listItemRank, { color: rankColors[idx] || c.textLight }]}>
                      #{idx + 1}
                    </Text>
                    <Text style={[styles.listItemName, { color: c.text }]} numberOfLines={1}>
                      {row.name}
                    </Text>
                  </View>
                  <Text style={[styles.listItemPts, { color: c.accent }]}>
                    {row.score.toLocaleString()} PTS
                  </Text>
                </View>
              );
            })}
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.85}
            style={[styles.btn, { backgroundColor: c.violetSoft, borderWidth: 1, borderColor: c.violet }]}
            onPress={onOpenPlayloopBaas}
          >
            <Text style={[styles.btnVioletText, { color: isDark ? '#E9D5FF' : c.violet }]}>
              ⚡ Unity C# / Godot 4 SDK 자동 생성 코드 받기
            </Text>
          </TouchableOpacity>
        </View>

        {/* MOD_03: Real Interactive AI Script Code Auditor (#4) */}
        <View
          style={[
            styles.panel,
            { backgroundColor: c.surface, borderColor: c.border },
            webCardShadow(isDark),
          ]}
        >
          <View style={[styles.panelHeader, { borderBottomColor: c.borderSubtle }]}>
            <Text
              accessibilityRole="header"
              aria-level={2}
              style={[styles.panelHeaderTitle, { color: c.violet }]}
            >
              ⚡ AI SCRIPT CODE AUDITOR
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: c.violetSoft, borderColor: c.violet }]}>
              <Text style={[styles.statusBadgeText, { color: isDark ? '#E9D5FF' : c.violet }]}>
                {auditResult.engine}
              </Text>
            </View>
          </View>
          <Text style={[styles.panelSubtitle, { color: c.textLight }]}>
            Unity C# / Godot GDScript 코드를 붙여넣으면 Update() 병목·GC Alloc·Unity 6 API를 실시간 채점합니다
          </Text>

          {/* Preset & Editor Toggle Bar */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm }}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                setScriptInput(SAMPLE_UNITY_CODE);
                showToast('Unity C# 샘플 로드 완료');
              }}
              style={[styles.btnXs, { borderColor: c.border, backgroundColor: c.cardBg }]}
            >
              <Text style={[styles.btnXsText, { color: c.text }]}>Unity C# 샘플</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                setScriptInput(SAMPLE_GODOT_CODE);
                showToast('Godot 4 샘플 로드 완료');
              }}
              style={[styles.btnXs, { borderColor: c.border, backgroundColor: c.cardBg }]}
            >
              <Text style={[styles.btnXsText, { color: c.text }]}>Godot 4 샘플</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setEditorExpanded((v) => !v)}
              style={[styles.btnXs, { borderColor: c.accent, backgroundColor: c.accentSoft }]}
            >
              <Text style={[styles.btnXsText, { color: c.accent }]}>
                {editorExpanded ? '▲ 입력창 접기' : '✏️ 내 코드 직접 검사'}
              </Text>
            </TouchableOpacity>
          </View>

          {editorExpanded && (
            <TextInput
              multiline
              value={scriptInput}
              onChangeText={setScriptInput}
              placeholder="여기에 Unity C# 또는 Godot GDScript 코드를 붙여넣으세요..."
              placeholderTextColor={c.textLight}
              style={[
                styles.codeInput,
                { backgroundColor: c.insetBg, borderColor: c.accent, color: c.text },
              ]}
            />
          )}

          {/* Live Score & Grade Bar */}
          <View style={[styles.scoreBar, { backgroundColor: c.insetBg, borderColor: c.border }]}>
            <Text
              style={[
                styles.scoreText,
                {
                  color:
                    auditResult.score >= 85
                      ? c.emerald
                      : auditResult.score >= 60
                        ? c.gold
                        : c.error,
                },
              ]}
            >
              {auditResult.score >= 85 ? '✅' : '📊'} 최적화 점수: {auditResult.score} / 100점 ({auditResult.grade}등급)
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              activeOpacity={0.85}
              style={[styles.btnXs, { borderColor: c.violet, backgroundColor: c.violetSoft }]}
              onPress={onOpenErrorWiki}
            >
              <Text style={[styles.btnXsText, { color: isDark ? '#E9D5FF' : c.violet }]}>에러 위키</Text>
            </TouchableOpacity>
          </View>

          {/* Dynamic Findings */}
          <View style={{ gap: SPACING.sm }}>
            {auditResult.findings.slice(0, 3).map((item) => {
              const isCrit = item.severity === 'CRITICAL';
              const isWarn = item.severity === 'WARNING';
              return (
                <View
                  key={item.id}
                  style={[
                    styles.findingLine,
                    {
                      borderLeftColor: isCrit ? '#EF4444' : isWarn ? '#F59E0B' : '#10B981',
                      backgroundColor: isCrit
                        ? isDark
                          ? 'rgba(239, 68, 68, 0.08)'
                          : '#FEF2F2'
                        : isWarn
                          ? isDark
                            ? 'rgba(245, 158, 11, 0.08)'
                            : '#FFFBEB'
                          : isDark
                            ? 'rgba(16, 185, 129, 0.08)'
                            : '#ECFDF5',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.findingText,
                      {
                        color: isCrit
                          ? isDark
                            ? '#FCA5A5'
                            : '#B91C1C'
                          : isWarn
                            ? isDark
                              ? '#FDE68A'
                              : '#B45309'
                            : isDark
                              ? '#6EE7B7'
                              : '#047857',
                      },
                    ]}
                  >
                    <Text style={{ fontWeight: '900' }}>[{item.severity}]</Text> {item.title}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={[styles.codePreview, { backgroundColor: c.insetBg, borderColor: c.border }]}>
            <Text style={[styles.codePreviewText, { color: isDark ? '#67E8F9' : '#0369A1' }]}>
              {auditResult.refactoredCode}
            </Text>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.85}
            style={[styles.btn, { backgroundColor: c.accent }]}
            onPress={() => copyText(auditResult.refactoredCode, '리팩토링 최적화 코드 복사 완료!')}
          >
            <Text style={styles.btnPrimaryText}>📋 60FPS 방어 리팩토링 코드 복사</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 3. Live DevLog Series & Milestone Progress (#5) */}
      <View
        style={[
          styles.interactiveBox,
          { backgroundColor: c.surface, borderColor: c.accent },
          webCardShadow(isDark),
        ]}
      >
        <View style={styles.seriesHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flexWrap: 'wrap' }}>
            <View style={[styles.seriesBadge, { backgroundColor: c.violet }]}>
              <Text style={styles.seriesBadgeText}>{featuredSeriesLabel}</Text>
            </View>
            <Text style={[styles.milestoneText, { color: c.gold }]}>
              마일스톤 달성률 {milestonePct}% {featuredLog ? `· ❤️ ${featuredLog.likes || 0}` : '(출시 임박)'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: SPACING.sm, flexWrap: 'wrap' }}>
            {featuredLog && onDevLogClick ? (
              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.85}
                style={[styles.btnSm, { backgroundColor: c.accent, paddingHorizontal: SPACING.md }]}
                onPress={() => onDevLogClick(String(featuredLog.id))}
              >
                <Text style={styles.btnPrimaryText}>개발일지 보기 →</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              accessibilityRole="button"
              activeOpacity={0.85}
              style={[styles.btnSm, { backgroundColor: '#FFD166', paddingHorizontal: SPACING.md }]}
              onPress={onOpenPixelStudio}
            >
              <Text style={styles.btnPrimaryText}>🎨 도트 스튜디오에서 리믹스</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.progressBar, { backgroundColor: c.pillBg }]}>
          <View style={[styles.progressFill, { width: `${milestonePct}%`, backgroundColor: c.accent }]} />
        </View>

        <Text style={[styles.seriesTitle, { color: c.text }]} numberOfLines={2}>
          {featuredTitle}
        </Text>
        <Text style={[styles.seriesDesc, { color: c.textLight }]} numberOfLines={3}>
          {featuredDesc}
        </Text>

        <View style={styles.tagRow}>
          {featuredTags.map((tag) => (
            <TouchableOpacity
              key={tag}
              accessibilityRole="button"
              activeOpacity={0.8}
              onPress={() => onTagClick(tag)}
              style={[styles.tagChip, { backgroundColor: c.cardBg, borderColor: c.border }]}
            >
              <Text style={[styles.tagChipText, { color: c.accent }]}>#{tag}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: SPACING.xxl,
    marginBottom: SPACING.xl,
  },
  toastBanner: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    alignSelf: 'flex-end',
  },
  toastText: {
    color: '#090B10',
    fontWeight: '800',
    fontSize: 13,
    fontFamily: MONO_FONT,
  },
  sectionBlock: {
    gap: SPACING.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  sectionPill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  sectionPillText: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    letterSpacing: 0.6,
  },
  showcaseGrid: {
    gap: SPACING.lg,
  },
  showcaseCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  topAccentBar: {
    height: 3,
    width: '100%',
  },
  badgeRank: {
    position: 'absolute',
    top: 14,
    left: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    zIndex: 2,
  },
  badgeRankText: {
    fontSize: 11.5,
    fontWeight: '900',
    fontFamily: MONO_FONT,
  },
  cardThumb: {
    height: 124,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  cardThumbEmoji: {
    fontSize: 40,
  },
  cardBody: {
    padding: SPACING.lg,
    gap: SPACING.sm,
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cardMeta: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: MONO_FONT,
  },
  cardDesc: {
    fontSize: 14,
    lineHeight: 22,
  },
  cardActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  splitGrid: {
    gap: SPACING.xl,
  },
  panel: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: SPACING.md,
    gap: SPACING.sm,
  },
  panelHeaderTitle: {
    fontWeight: '900',
    fontSize: 14,
    lineHeight: 20,
    fontFamily: MONO_FONT,
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  statusBadge: {
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  statusBadgeText: {
    fontWeight: '800',
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  panelSubtitle: {
    fontSize: 14,
    lineHeight: 22,
  },
  apiKeyBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  apiKeyLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: MONO_FONT,
  },
  apiKeyText: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    letterSpacing: 0.3,
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  listItemRank: {
    fontWeight: '900',
    fontFamily: MONO_FONT,
    width: 30,
    fontSize: 13,
  },
  listItemName: {
    fontSize: 13.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  listItemPts: {
    fontWeight: '800',
    fontFamily: MONO_FONT,
    fontSize: 13,
  },
  codeInput: {
    borderWidth: 1.5,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    fontFamily: MONO_FONT,
    fontSize: 12.5,
    lineHeight: 19,
    minHeight: 110,
    textAlignVertical: 'top',
  },
  scoreBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: SPACING.sm,
    flexWrap: 'wrap',
  },
  scoreText: {
    fontSize: 13.5,
    fontWeight: '800',
    fontFamily: MONO_FONT,
  },
  findingLine: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sm,
  },
  findingText: {
    fontSize: 13,
    lineHeight: 19,
  },
  codePreview: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  codePreviewText: {
    fontFamily: MONO_FONT,
    fontSize: 12.5,
    lineHeight: 19,
  },
  interactiveBox: {
    borderWidth: 1.5,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  seriesHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  seriesBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  seriesBadgeText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '900',
    fontFamily: MONO_FONT,
  },
  milestoneText: {
    fontSize: 12.5,
    fontWeight: '800',
    fontFamily: MONO_FONT,
  },
  progressBar: {
    height: 8,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
  seriesTitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  seriesDesc: {
    fontSize: 14,
    lineHeight: 23,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  tagChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    minHeight: 32,
    justifyContent: 'center',
  },
  tagChipText: {
    fontSize: 12,
    fontFamily: MONO_FONT,
    fontWeight: '700',
  },
  btn: {
    minHeight: 44,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSm: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnXs: {
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnXsText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: MONO_FONT,
  },
  btnPrimaryText: {
    color: '#090B10',
    fontWeight: '800',
    fontSize: 13.5,
    fontFamily: MONO_FONT,
  },
  btnVioletText: {
    fontWeight: '800',
    fontSize: 13,
    fontFamily: MONO_FONT,
  },
  btnOutline: {
    borderWidth: 1,
  },
  btnOutlineText: {
    fontWeight: '700',
    fontSize: 13.5,
    fontFamily: MONO_FONT,
  },
});
