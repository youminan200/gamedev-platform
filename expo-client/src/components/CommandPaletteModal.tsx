import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, TextInput, ScrollView, Platform } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  onClose: () => void;
  logs: any[];
  onDevLogClick: (id: string) => void;
  onOpenProject: (title?: string | null) => void;
  onOpenAssetHub?: () => void;
  onOpenPosting: () => void;
  onOpenCrossPromo: () => void;
  onOpenWeeklyAwards: () => void;
  onOpenSfxForge: () => void;
  onOpenShaderLab?: () => void;
  onOpenTeamBoardV2?: () => void;
  onOpenCapsuleSim?: () => void;
  onOpenBalanceLab?: () => void;
  onOpenI18nBuilder?: () => void;
  onOpenDialogueStudio?: () => void;
  onOpenDevSprint?: () => void;
  onOpenHudStudio?: () => void;
  onOpenRevenueTax?: () => void;
  onOpenLevelEditor?: () => void;
  onOpenAchievements?: () => void;
  onOpenDiscovery?: () => void;
  onOpenQna?: () => void;
  onOpenSteamGrowth: () => void;
  onToggleTheme: () => void;
}

interface PaletteItem {
  id: string;
  kind: 'ACTION' | 'PROJECT' | 'DEVLOG' | 'ASSET';
  title: string;
  subtitle: string;
  onSelect: () => void;
}

export const CommandPaletteModal: React.FC<Props> = ({
  visible,
  onClose,
  logs,
  onDevLogClick,
  onOpenProject,
  onOpenAssetHub,
  onOpenPosting,
  onOpenCrossPromo,
  onOpenWeeklyAwards,
  onOpenSfxForge,
  onOpenShaderLab,
  onOpenTeamBoardV2,
  onOpenCapsuleSim,
  onOpenBalanceLab,
  onOpenI18nBuilder,
  onOpenDialogueStudio,
  onOpenDevSprint,
  onOpenHudStudio,
  onOpenRevenueTax,
  onOpenLevelEditor,
  onOpenAchievements,
  onOpenDiscovery,
  onOpenQna,
  onOpenSteamGrowth,
  onToggleTheme,
}) => {
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setQuery('');
    setActiveIdx(0);
    ApiClient.getProjects().then(setProjects).catch(() => {});
    ApiClient.getAssets().then(setAssets).catch(() => {});
  }, [visible]);

  const allItems: PaletteItem[] = [
    { id: 'act-post', kind: 'ACTION', title: '✏️ 새 개발일지 쓰기 (3줄 메모·GitHub 커밋 연동)', subtitle: 'PostingScreen 이동', onSelect: onOpenPosting },
    { id: 'act-proj', kind: 'ACTION', title: '🎮 프로젝트 허브 (게임별 미니 홈페이지 / 로드맵)', subtitle: 'ProjectHubModal 열기', onSelect: () => onOpenProject(null) },
    { id: 'act-weekly', kind: 'ACTION', title: '🏆 주간 급상승 랭킹 (TOP 개발일지·에셋·QA 헌터)', subtitle: 'WeeklyAwardsModal 열기', onSelect: onOpenWeeklyAwards },
    { id: 'act-sfx', kind: 'ACTION', title: '🎹 8비트 레트로 효과음(SFX) 합성기', subtitle: '.WAV 다운로드 및 Asset Forge 등록', onSelect: onOpenSfxForge },
    { id: 'act-shader', kind: 'ACTION', title: '✨ 2D 셰이더 · 타격감(Juice) 라이브 실험실', subtitle: 'Unity HLSL / Godot .gdshader 코드 생성 & 공유', onSelect: () => onOpenShaderLab?.() },
    { id: 'act-balance', kind: 'ACTION', title: '⚖️ 전투 DPS · EXP 곡선 · 천장 드랍률 10,000회 시뮬', subtitle: 'BalanceEconomyLabModal 열기', onSelect: () => onOpenBalanceLab?.() },
    { id: 'act-i18n', kind: 'ACTION', title: '🌐 다국어(KR·EN·JA·ZH) 로컬라이징 시트 빌더', subtitle: 'Unity/Godot CSV · JSON 내보내기', onSelect: () => onOpenI18nBuilder?.() },
    { id: 'act-dlg', kind: 'ACTION', title: '💬 분기 대화 · NPC 퀘스트 트리 편집기', subtitle: 'Yarn / JSON / Unity 내보내기 & 플레이테스트', onSelect: () => onOpenDialogueStudio?.() },
    { id: 'act-sprint', kind: 'ACTION', title: '⏱️ 개발 스프린트 칸반 & 25분 뽀모도로 타이머', subtitle: '완료 태스크 ➔ 개발일지 초안 전송', onSelect: () => onOpenDevSprint?.() },
    { id: 'act-hud', kind: 'ACTION', title: '🎛️ 게임 UI/HUD 9-Slice · 게임패드 프롬프트 키트', subtitle: '투명 PNG & Asset Forge CC0 등록', onSelect: () => onOpenHudStudio?.() },
    { id: 'act-rev', kind: 'ACTION', title: '💰 한국 인디개발자 실수령액 · W-8BEN · 계약서 체크', subtitle: '원화 정산액 & 독소조항 체크리스트', onSelect: () => onOpenRevenueTax?.() },
    { id: 'act-lvl', kind: 'ACTION', title: '🗺️ 2D 타일맵 & 로그라이크 던전 레벨 에디터', subtitle: 'Unity/Godot 배열 · PNG · 개발일지 내보내기', onSelect: () => onOpenLevelEditor?.() },
    { id: 'act-ach', kind: 'ACTION', title: '🏅 개발자 업적 도감(12종) & 일일 체크인', subtitle: '대표 뱃지 장착 및 1줄 출석 기록', onSelect: () => onOpenAchievements?.() },
    { id: 'act-disc', kind: 'ACTION', title: '🎬 인디게임 클립 빠른 탐색 (Discovery Reels)', subtitle: '개발일지·스팀 찜 원클릭 넘겨보기', onSelect: () => onOpenDiscovery?.() },
    { id: 'act-qna', kind: 'ACTION', title: '🧠 게임개발 코드·에러 Q&A 해결소', subtitle: '질문 등록 & ✅ 해결책 채택 보드', onSelect: () => onOpenQna?.() },
    { id: 'act-capsule', kind: 'ACTION', title: '🖼️ 스팀 캡슐 · 썸네일 가독성 시뮬레이터', subtitle: 'Steam 검색·스팀 덱·피처드 비교', onSelect: () => onOpenCapsuleSim?.() },
    { id: 'act-teamv2', kind: 'ACTION', title: '🤝 팀원 모집 2.0 (수익배분·포트폴리오 자동 첨부)', subtitle: 'TeamBoardV2Modal 열기', onSelect: () => onOpenTeamBoardV2?.() },
    { id: 'act-promo', kind: 'ACTION', title: '📣 스팀 품앗이 · 번들 합작 · 스트리머 키 배포 보드', subtitle: 'CrossPromoModal 열기', onSelect: onOpenCrossPromo },
    { id: 'act-asset', kind: 'ACTION', title: '🧊 Asset Forge (무료 에셋 · 잼 스타터 팩 ZIP)', subtitle: '에셋 허브 탭으로 이동', onSelect: () => onOpenAssetHub?.() },
    { id: 'act-steam', kind: 'ACTION', title: '📈 스팀 상점 진단 스튜디오', subtitle: 'SteamGrowthStudio 열기', onSelect: onOpenSteamGrowth },
    { id: 'act-theme', kind: 'ACTION', title: '🌓 다크 / 라이트 테마 전환', subtitle: '즉시 UI 테마 변경', onSelect: onToggleTheme },
    ...projects.map((p) => ({
      id: `proj-${p.title}`,
      kind: 'PROJECT' as const,
      title: `${p.is_private ? '🔒 ' : '🎮 '}${p.title}`,
      subtitle: `프로젝트 • @${p.author} • 연재 ${p.post_count}편${p.is_private ? ' • 비공개' : ''}`,
      onSelect: () => onOpenProject(p.title),
    })),
    ...logs.slice(0, 30).map((d) => ({
      id: `log-${d.id}`,
      kind: 'DEVLOG' as const,
      title: d.title,
      subtitle: `개발일지 • @${d.author} • ♥ ${d.likes || 0}`,
      onSelect: () => onDevLogClick(String(d.id)),
    })),
    ...assets.slice(0, 20).map((a) => ({
      id: `asset-${a.id}`,
      kind: 'ASSET' as const,
      title: `[${a.category}] ${a.title}`,
      subtitle: `무료 에셋 (${a.license || 'CC0'}) • @${a.author}`,
      onSelect: () => onOpenAssetHub?.(),
    })),
  ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? allItems.filter((it) => it.title.toLowerCase().includes(q) || it.subtitle.toLowerCase().includes(q)).slice(0, 14)
    : allItems.slice(0, 12);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        const chosen = filtered[activeIdx];
        onClose();
        chosen.onSelect();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, activeIdx, filtered, onClose]);

  const kindColor: Record<PaletteItem['kind'], string> = {
    ACTION: '#00E5FF',
    PROJECT: '#A855F7',
    DEVLOG: '#FF6B2C',
    ASSET: '#22C55E',
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.82)', justifyContent: 'flex-start', alignItems: 'center', paddingTop: 64, paddingHorizontal: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 660,
            maxHeight: '78%',
            backgroundColor: Theme.colors.surface,
            borderWidth: 1.5,
            borderColor: '#00E5FF',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: Theme.colors.background, borderBottomWidth: 1, borderBottomColor: Theme.colors.border, gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>⌘K</Text>
            <TextInput
              autoFocus
              style={{ flex: 1, color: Theme.colors.text, fontSize: 14, paddingVertical: 4 }}
              value={query}
              onChangeText={setQuery}
              placeholder="개발일지, 프로젝트 허브, 무료 에셋, SFX 합성기 바로 이동..."
              placeholderTextColor={Theme.colors.textLight}
            />
            <TouchableOpacity onPress={onClose} style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 5, backgroundColor: Theme.colors.pillBg }}>
              <Text style={{ fontSize: 10.5, fontWeight: '900', color: Theme.colors.textLight, fontFamily: 'monospace' }}>ESC</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 10, gap: 6 }}>
            {filtered.length === 0 ? (
              <Text style={{ padding: 24, textAlign: 'center', color: Theme.colors.textLight }}>
                일치하는 항목이 없습니다.
              </Text>
            ) : (
              filtered.map((item, idx) => {
                const selected = idx === activeIdx;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      onClose();
                      item.onSelect();
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: selected ? '#00E5FF' : Theme.colors.border,
                      backgroundColor: selected ? 'rgba(0, 229, 255, 0.12)' : Theme.colors.background,
                      gap: 10,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', color: Theme.colors.text }}>
                        {item.title}
                      </Text>
                      <Text numberOfLines={1} style={{ fontSize: 11, color: Theme.colors.textLight, marginTop: 2 }}>
                        {item.subtitle}
                      </Text>
                    </View>
                    <View style={{ borderWidth: 1, borderColor: kindColor[item.kind], paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                      <Text style={{ fontSize: 9.5, fontWeight: '900', color: kindColor[item.kind], fontFamily: 'monospace' }}>
                        {item.kind}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
