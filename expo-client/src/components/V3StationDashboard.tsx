import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, Linking } from 'react-native';

const MONO_FONT = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

export interface V3StationDashboardProps {
  showcases?: any[];
  windowWidth: number;
  onOpenPlayloopBaas: () => void;
  onOpenPixelStudio: () => void;
  onOpenShowcase: (game: any) => void;
  onOpenErrorWiki: () => void;
  onTagClick: (tag: string) => void;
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

const REFACTORED_CODE = `// ✨ 자동 리팩토링 추천 코드 (Awake 캐싱 + Time.deltaTime)
private Rigidbody2D rb;
private Transform player;
void Awake() {
    rb = GetComponent<Rigidbody2D>();
    player = GameObject.FindWithTag("Player").transform;
}
void Update() {
    transform.position += Vector3.right * (speed * Time.deltaTime);
}`;

export const V3StationDashboard: React.FC<V3StationDashboardProps> = ({
  showcases = [],
  windowWidth,
  onOpenPlayloopBaas,
  onOpenPixelStudio,
  onOpenShowcase,
  onOpenErrorWiki,
  onTagClick,
}) => {
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [auditScore, setAuditScore] = useState<number>(45);
  const [audited, setAudited] = useState<boolean>(false);

  const isWide = windowWidth >= 860;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const copyText = async (text: string, msg: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
    } catch {}
    showToast(msg);
  };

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
    { label: '🥇 TOP 1', bg: '#FFD166', color: '#090B10' },
    { label: '🥈 TOP 2', bg: '#00E5FF', color: '#090B10' },
    { label: '🥉 TOP 3', bg: '#F97316', color: '#FFFFFF' },
  ];

  return (
    <View style={styles.wrapper}>
      {toastMsg ? (
        <View style={styles.toastBanner}>
          <Text style={styles.toastText}>✅ {toastMsg}</Text>
        </View>
      ) : null}

      {/* 1. 주간 TOP 3 인디 쇼케이스 */}
      <View style={styles.sectionBlock}>
        <Text accessibilityRole="header" aria-level={2} style={[styles.sectionTitle, { color: '#FFD166' }]}>
          🏆 금주의 인기 쇼케이스 TOP 3 (Weekly Playtest Ranking)
        </Text>
        <View style={[styles.showcaseGrid, { flexDirection: isWide ? 'row' : 'column' }]}>
          {top3Games.map((game, idx) => {
            const badge = rankBadges[idx];
            return (
              <View key={String(game.id || idx)} style={styles.showcaseCard}>
                <View style={[styles.badgeRank, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.badgeRankText, { color: badge.color }]}>{badge.label}</Text>
                </View>
                <View style={styles.cardThumb}>
                  <Text style={styles.cardThumbEmoji}>{game.emoji || '🎮'}</Text>
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{game.title}</Text>
                  <Text style={styles.cardMeta} numberOfLines={1}>
                    by @{game.author} • {game.engine} • {game.plays}
                  </Text>
                  <Text style={styles.cardDesc} numberOfLines={2}>{game.description}</Text>
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={[styles.btn, styles.btnCyan, { flex: 1 }]}
                      onPress={() => {
                        onOpenShowcase(game);
                        showToast(`🕹️ [${game.title}] 실시간 QA 평가 패널이 열렸습니다!`);
                      }}
                    >
                      <Text style={styles.btnCyanText}>게임 열기 & QA</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={[styles.btn, styles.btnOutline]}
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
                      <Text style={styles.btnOutlineText}>홈 ↗</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* 2. Split: PlayLoop BaaS + AI Script Reviewer */}
      <View style={[styles.splitGrid, { flexDirection: isWide ? 'row' : 'column' }]}>
        {/* MOD_34: PlayLoop BaaS Console */}
        <View style={styles.panel}>
          <View style={styles.panelHeader}>
            <Text accessibilityRole="header" aria-level={2} style={[styles.panelHeaderTitle, { color: '#00E5FF' }]}>
              ☁️ MOD_34 // PLAYLOOP_MICRO_BAAS_CONSOLE
            </Text>
            <View style={styles.liveBadge}>
              <Text style={styles.liveBadgeText}>LIVE API</Text>
            </View>
          </View>
          <Text style={styles.panelSubtitle}>
            인디 게임을 위한 1분 연동 클라우드 리더보드 & 인게임 QA 버그 리포트 수집
          </Text>

          <View style={styles.apiKeyBox}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.apiKeyLabel}>X-API-Key (Shadow Dungeon)</Text>
              <Text style={styles.apiKeyText} numberOfLines={1}>
                pl_live_shadow_dungeon_demo_key_2026
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.btn, styles.btnCyan, { paddingHorizontal: 10, paddingVertical: 6 }]}
              onPress={() => copyText('pl_live_shadow_dungeon_demo_key_2026', 'API Key 복사 완료!')}
            >
              <Text style={styles.btnCyanText}>복사</Text>
            </TouchableOpacity>
          </View>

          <View style={{ gap: 8 }}>
            <Text style={styles.subLabel}>실시간 글로벌 리더보드 TOP 3</Text>
            {[
              { rank: '#1', rankColor: '#FFD166', name: 'IndieMaster_KR (Stage 5 Abyss)', pts: '24,500 PTS' },
              { rank: '#2', rankColor: '#CBD5E1', name: 'PixelRunner (Stage 4 Boss)', pts: '18,200 PTS' },
              { rank: '#3', rankColor: '#F97316', name: 'DevTester01 (Stage 3 Ruins)', pts: '12,900 PTS' },
            ].map((row) => (
              <View key={row.rank} style={styles.listItem}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Text style={[styles.listItemRank, { color: row.rankColor }]}>{row.rank}</Text>
                  <Text style={styles.listItemName} numberOfLines={1}>{row.name}</Text>
                </View>
                <Text style={styles.listItemPts}>{row.pts}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.btn, styles.btnPurple, { justifyContent: 'center' }]}
            onPress={onOpenPlayloopBaas}
          >
            <Text style={styles.btnPurpleText}>⚡ Unity C# / Godot 4 SDK 자동 생성 코드 받기</Text>
          </TouchableOpacity>
        </View>

        {/* MOD_03: AI Code Reviewer */}
        <View style={styles.panel}>
          <View style={styles.panelHeader}>
            <Text accessibilityRole="header" aria-level={2} style={[styles.panelHeaderTitle, { color: '#A855F7' }]}>
              ⚡ MOD_03 // AI SCRIPT CODE AUDITOR
            </Text>
            <View style={[styles.liveBadge, { backgroundColor: '#A855F7' }]}>
              <Text style={[styles.liveBadgeText, { color: '#FFFFFF' }]}>STATIC REVIEW</Text>
            </View>
          </View>
          <Text style={styles.panelSubtitle}>
            C# / GDScript의 Update() 내 무거운 호출 및 GC Alloc 렉을 1초 만에 감사합니다.
          </Text>

          <View style={styles.scoreBar}>
            <Text style={styles.scoreText}>
              📊 스크립트 최적화 점수: {auditScore} / 100점
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.btn, styles.btnOutline, { paddingHorizontal: 8, paddingVertical: 4 }]}
                onPress={() => {
                  const next = audited ? 45 : 96;
                  setAuditScore(next);
                  setAudited(!audited);
                  showToast(next >= 90 ? '리팩토링 적용 기준 96점 달성!' : '원본 스크립트 정적 검사 완료');
                }}
              >
                <Text style={[styles.btnOutlineText, { fontSize: 11 }]}>재검사</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.btn, styles.btnOutline, { paddingHorizontal: 8, paddingVertical: 4, borderColor: '#A855F7' }]}
                onPress={onOpenErrorWiki}
              >
                <Text style={[styles.btnOutlineText, { fontSize: 11, color: '#E9D5FF' }]}>에러 진단</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <View style={styles.critLine}>
              <Text style={styles.critText}>
                <Text style={{ fontWeight: '900' }}>[CRITICAL]</Text> Update() 내 GameObject.Find("Player") 호출 (매 프레임 씬 순회)
              </Text>
            </View>
            <View style={styles.critLine}>
              <Text style={styles.critText}>
                <Text style={{ fontWeight: '900' }}>[CRITICAL]</Text> Update() 내 GetComponent&lt;Rigidbody2D&gt;() 반복 호출
              </Text>
            </View>
            <View style={styles.warnLine}>
              <Text style={styles.warnText}>
                <Text style={{ fontWeight: '900' }}>[WARNING]</Text> 이동 수식에 Time.deltaTime 누락 (모니터 주사율 의존)
              </Text>
            </View>
          </View>

          <View style={styles.codePreview}>
            <Text style={styles.codePreviewText}>{REFACTORED_CODE}</Text>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.btn, styles.btnCyan, { justifyContent: 'center' }]}
            onPress={() => copyText(REFACTORED_CODE, '리팩토링 최적화 코드 복사 완료!')}
          >
            <Text style={styles.btnCyanText}>📋 60FPS 방어 리팩토링 코드 복사</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 3. DevLog Series & Milestone Progress */}
      <View style={styles.interactiveBox}>
        <View style={styles.seriesHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <View style={styles.seriesBadge}>
              <Text style={styles.seriesBadgeText}>📚 SERIES // 섀도우 던전 개발기</Text>
            </View>
            <Text style={styles.milestoneText}>마일스톤 달성률 80% (출시 임박 단계)</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.btn, styles.btnGold, { paddingHorizontal: 12, paddingVertical: 6 }]}
            onPress={onOpenPixelStudio}
          >
            <Text style={styles.btnGoldText}>🎨 도트 스튜디오에서 리믹스(포크)하기</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.progressBar}>
          <View style={styles.progressFill} />
        </View>

        <Text style={styles.seriesTitle}>
          [개발일지 #4] 핵심 보스전 페이즈 패턴 구현 및 8비트 칩튠 사운드 적용기
        </Text>
        <Text style={styles.seriesDesc}>
          오늘 업데이트로 보스 2페이즈 레이저 난사 패턴을 추가하고 코요테 타임(Coyote Time) 점프 보정을 적용했습니다.
          오브젝트 풀링을 적용해 가비지 컬렉터 렉 없이 저사양 기기에서도 안정적인 60FPS를 방어합니다!
        </Text>

        <View style={styles.tagRow}>
          {['Unity', 'C#', '데모버전', '쇼케이스'].map((tag) => (
            <TouchableOpacity
              key={tag}
              accessibilityRole="button"
              onPress={() => onTagClick(tag)}
              style={styles.tagChip}
            >
              <Text style={styles.tagChipText}>#{tag}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 20,
    marginBottom: 18,
  },
  toastBanner: {
    backgroundColor: '#10B981',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 6,
    alignSelf: 'flex-end',
  },
  toastText: {
    color: '#090B10',
    fontWeight: '800',
    fontSize: 12.5,
    fontFamily: MONO_FONT,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '900',
    fontFamily: MONO_FONT,
  },
  showcaseGrid: {
    gap: 14,
  },
  showcaseCard: {
    flex: 1,
    backgroundColor: '#111420',
    borderWidth: 1.5,
    borderColor: '#2A3047',
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  badgeRank: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    zIndex: 2,
  },
  badgeRankText: {
    fontSize: 11,
    fontWeight: '900',
    fontFamily: MONO_FONT,
  },
  cardThumb: {
    height: 126,
    backgroundColor: '#1A1F33',
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#2A3047',
  },
  cardThumbEmoji: {
    fontSize: 38,
  },
  cardBody: {
    padding: 14,
    gap: 8,
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  cardMeta: {
    fontSize: 12,
    color: '#94A3B8',
    fontFamily: MONO_FONT,
  },
  cardDesc: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 19,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  splitGrid: {
    gap: 18,
  },
  panel: {
    flex: 1,
    backgroundColor: '#111420',
    borderWidth: 1.5,
    borderColor: '#2A3047',
    borderRadius: 8,
    padding: 16,
    gap: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#2A3047',
    paddingBottom: 10,
    gap: 8,
  },
  panelHeaderTitle: {
    fontWeight: '900',
    fontSize: 13,
    fontFamily: MONO_FONT,
    flexShrink: 1,
  },
  liveBadge: {
    backgroundColor: '#00E5FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  liveBadgeText: {
    color: '#090B10',
    fontWeight: '900',
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  panelSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 19,
  },
  apiKeyBox: {
    backgroundColor: '#05070B',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#00E5FF',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  apiKeyLabel: {
    fontSize: 11,
    color: '#FFD166',
    fontFamily: MONO_FONT,
  },
  apiKeyText: {
    color: '#00E5FF',
    fontFamily: MONO_FONT,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 2,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#94A3B8',
    fontFamily: MONO_FONT,
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#161A29',
    borderRadius: 6,
    gap: 8,
  },
  listItemRank: {
    fontWeight: '900',
    fontFamily: MONO_FONT,
    width: 30,
    fontSize: 13,
  },
  listItemName: {
    color: '#F8FAFC',
    fontSize: 12.5,
    flexShrink: 1,
  },
  listItemPts: {
    color: '#00E5FF',
    fontWeight: '800',
    fontFamily: MONO_FONT,
    fontSize: 12.5,
  },
  scoreBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#05070B',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2A3047',
    gap: 8,
    flexWrap: 'wrap',
  },
  scoreText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFD166',
    fontFamily: MONO_FONT,
  },
  critLine: {
    paddingLeft: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#EF4444',
  },
  critText: {
    color: '#FCA5A5',
    fontSize: 12,
    lineHeight: 17,
  },
  warnLine: {
    paddingLeft: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
  },
  warnText: {
    color: '#FDE68A',
    fontSize: 12,
    lineHeight: 17,
  },
  codePreview: {
    backgroundColor: '#05070B',
    borderWidth: 1,
    borderColor: '#2A3047',
    borderRadius: 6,
    padding: 12,
  },
  codePreviewText: {
    fontFamily: MONO_FONT,
    fontSize: 11.5,
    lineHeight: 17,
    color: '#67E8F9',
  },
  interactiveBox: {
    backgroundColor: '#141826',
    borderWidth: 2,
    borderColor: '#00E5FF',
    borderRadius: 8,
    padding: 18,
    gap: 12,
  },
  seriesHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  seriesBadge: {
    backgroundColor: '#A855F7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  seriesBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    fontFamily: MONO_FONT,
  },
  milestoneText: {
    color: '#FFD166',
    fontSize: 11.5,
    fontWeight: '800',
    fontFamily: MONO_FONT,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#1E293B',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    width: '80%',
    height: '100%',
    backgroundColor: '#00E5FF',
  },
  seriesTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  seriesDesc: {
    fontSize: 13.5,
    color: '#94A3B8',
    lineHeight: 21,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    backgroundColor: '#111420',
    borderWidth: 1,
    borderColor: '#2A3047',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  tagChipText: {
    fontSize: 11,
    color: '#00E5FF',
    fontFamily: MONO_FONT,
    fontWeight: '700',
  },
  btn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCyan: {
    backgroundColor: '#00E5FF',
  },
  btnCyanText: {
    color: '#090B10',
    fontWeight: '800',
    fontSize: 12.5,
    fontFamily: MONO_FONT,
  },
  btnPurple: {
    backgroundColor: '#1E1B4B',
    borderWidth: 1,
    borderColor: '#A855F7',
  },
  btnPurpleText: {
    color: '#E9D5FF',
    fontWeight: '800',
    fontSize: 12.5,
    fontFamily: MONO_FONT,
  },
  btnGold: {
    backgroundColor: '#FFD166',
  },
  btnGoldText: {
    color: '#090B10',
    fontWeight: '800',
    fontSize: 12,
    fontFamily: MONO_FONT,
  },
  btnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#2A3047',
  },
  btnOutlineText: {
    color: '#94A3B8',
    fontWeight: '700',
    fontSize: 12.5,
    fontFamily: MONO_FONT,
  },
});

