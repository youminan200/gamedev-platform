import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  onClose: () => void;
  onDevLogClick: (id: string) => void;
  onOpenAssetHub?: () => void;
  onAuthorClick?: (author: string) => void;
}

export const WeeklyAwardsModal: React.FC<Props> = ({
  visible,
  onClose,
  onDevLogClick,
  onOpenAssetHub,
  onAuthorClick,
}) => {
  const [tab, setTab] = useState<'devlogs' | 'assets' | 'qa'>('devlogs');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{
    topDevLogs: any[];
    topAssets: any[];
    topQaHunters: any[];
  }>({ topDevLogs: [], topAssets: [], topQaHunters: [] });

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    ApiClient.getWeeklyTrending()
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [visible]);

  const medalFor = (idx: number) => (idx === 0 ? '🥇 #1' : idx === 1 ? '🥈 #2' : idx === 2 ? '🥉 #3' : `#${idx + 1}`);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.86)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 780,
            maxHeight: '88%',
            backgroundColor: Theme.colors.surface,
            borderWidth: 1.5,
            borderColor: '#F59E0B',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Theme.colors.background, borderBottomWidth: 1, borderBottomColor: Theme.colors.border }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>
                🏆 DEVGROUND_WEEKLY_AWARDS // 주간 급상승 TOP 랭킹
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                좋아요 · 댓글 · 데모 플레이 · 다운로드 · QA 패치 점수를 합산한 실시간 주간 명예의 전당
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {([
                { k: 'devlogs', l: '🔥 TOP 개발일지' },
                { k: 'assets', l: '🧊 TOP 무료 에셋' },
                { k: 'qa', l: '🎖️ TOP QA 헌터' },
              ] as const).map((t) => {
                const active = tab === t.k;
                return (
                  <TouchableOpacity
                    key={t.k}
                    onPress={() => setTab(t.k)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 6,
                      borderRadius: 7,
                      borderWidth: 1,
                      borderColor: active ? '#F59E0B' : Theme.colors.border,
                      backgroundColor: active ? 'rgba(245, 158, 11, 0.18)' : Theme.colors.background,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#FBBF24' : Theme.colors.textLight }}>
                      {t.l}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {loading ? (
              <ActivityIndicator size="large" color="#F59E0B" />
            ) : tab === 'devlogs' ? (
              data.topDevLogs.map((d, idx) => (
                <TouchableOpacity
                  key={d.id}
                  onPress={() => {
                    onClose();
                    onDevLogClick(d.id);
                  }}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: Theme.colors.background,
                    borderWidth: 1,
                    borderColor: idx === 0 ? '#F59E0B' : Theme.colors.border,
                    borderRadius: 10,
                    padding: 12,
                    gap: 10,
                  }}
                >
                  <View style={{ width: 54, alignItems: 'center' }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: idx === 0 ? '#FBBF24' : idx === 1 ? '#CBD5E1' : '#FB923C', fontFamily: 'monospace' }}>
                      {medalFor(idx)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '800', color: Theme.colors.text }}>
                      {d.title}
                    </Text>
                    <Text style={{ fontSize: 11, color: Theme.colors.textLight, marginTop: 2 }}>
                      @{d.author} • ♥ {d.likes || 0} • 💬 {d.comment_count || 0} • ▶ 데모 {d.demo_plays || 0}
                    </Text>
                  </View>
                  <View style={{ backgroundColor: 'rgba(245, 158, 11, 0.16)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 5 }}>
                    <Text style={{ fontSize: 11, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>
                      {d.score} PTS
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : tab === 'assets' ? (
              data.topAssets.map((a, idx) => (
                <TouchableOpacity
                  key={a.id}
                  onPress={() => {
                    onClose();
                    onOpenAssetHub?.();
                  }}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: Theme.colors.background,
                    borderWidth: 1,
                    borderColor: idx === 0 ? '#22C55E' : Theme.colors.border,
                    borderRadius: 10,
                    padding: 12,
                    gap: 10,
                  }}
                >
                  <View style={{ width: 54, alignItems: 'center' }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#4ADE80', fontFamily: 'monospace' }}>
                      {medalFor(idx)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '800', color: Theme.colors.text }}>
                      [{a.category}] {a.title}
                    </Text>
                    <Text style={{ fontSize: 11, color: Theme.colors.textLight, marginTop: 2 }}>
                      @{a.author} • {a.license || 'CC0'} • DL {a.downloads || 0} • ♥ {a.likes || 0}
                    </Text>
                  </View>
                  <View style={{ backgroundColor: 'rgba(34, 197, 94, 0.16)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 5 }}>
                    <Text style={{ fontSize: 11, fontWeight: '900', color: '#4ADE80', fontFamily: 'monospace' }}>
                      {a.score} PTS
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : data.topQaHunters.length === 0 ? (
              <Text style={{ color: Theme.colors.textLight, padding: 20, textAlign: 'center' }}>
                아직 QA 헌터 랭킹 기록이 없습니다.
              </Text>
            ) : (
              data.topQaHunters.map((h, idx) => (
                <TouchableOpacity
                  key={h.reporter}
                  onPress={() => {
                    onClose();
                    onAuthorClick?.(h.reporter);
                  }}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: Theme.colors.background,
                    borderWidth: 1,
                    borderColor: idx === 0 ? '#00E5FF' : Theme.colors.border,
                    borderRadius: 10,
                    padding: 12,
                    gap: 10,
                  }}
                >
                  <View style={{ width: 54, alignItems: 'center' }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                      {medalFor(idx)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: Theme.colors.text }}>
                      @{h.reporter}
                    </Text>
                    <Text style={{ fontSize: 11, color: Theme.colors.textLight, marginTop: 2 }}>
                      패치완료 {h.fixed}건 • 진행중 {h.active}건 • 총 제보 {h.total}건
                    </Text>
                  </View>
                  <View style={{ backgroundColor: 'rgba(0, 229, 255, 0.16)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 5 }}>
                    <Text style={{ fontSize: 11, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                      {h.score} PTS
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
