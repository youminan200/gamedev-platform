import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, Image, TextInput, ActivityIndicator, Linking, Platform } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  initialProjectTitle?: string | null;
  username?: string | null;
  onClose: () => void;
  onDevLogClick: (id: string) => void;
  onAuthClick?: () => void;
}

export const ProjectHubModal: React.FC<Props> = ({
  visible,
  initialProjectTitle,
  username,
  onClose,
  onDevLogClick,
  onAuthClick,
}) => {
  const [projects, setProjects] = useState<any[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectedTitle, setSelectedTitle] = useState<string | null>(initialProjectTitle || null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [guestMsg, setGuestMsg] = useState('');
  const [submittingGuest, setSubmittingGuest] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSelectedTitle(initialProjectTitle || null);
    setLoadingList(true);
    ApiClient.getProjects()
      .then(setProjects)
      .catch(() => {})
      .finally(() => setLoadingList(false));
  }, [visible, initialProjectTitle]);

  useEffect(() => {
    if (!visible || !selectedTitle) {
      setDetailData(null);
      return;
    }
    setLoadingDetail(true);
    ApiClient.getProjectDetail(selectedTitle)
      .then(setDetailData)
      .catch(() => setDetailData(null))
      .finally(() => setLoadingDetail(false));
  }, [visible, selectedTitle]);

  const handleCopyShareLink = (title: string) => {
    const shareUrl = `https://gamedev-platform-expo-client.vercel.app/?project=${encodeURIComponent(title)}`;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleSubmitGuestbook = async () => {
    if (!selectedTitle || !guestMsg.trim() || submittingGuest) return;
    if (!username) {
      onAuthClick?.();
      return;
    }
    setSubmittingGuest(true);
    try {
      const updated = await ApiClient.postProjectGuestbook(selectedTitle, username, guestMsg.trim());
      setDetailData((prev: any) => (prev ? { ...prev, guestbook: updated } : prev));
      setGuestMsg('');
    } catch {} finally {
      setSubmittingGuest(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.86)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 940,
            maxHeight: '90%',
            backgroundColor: Theme.colors.surface,
            borderWidth: 1.5,
            borderColor: '#A855F7',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingHorizontal: 16,
              paddingVertical: 12,
              backgroundColor: Theme.colors.background,
              borderBottomWidth: 1,
              borderBottomColor: Theme.colors.border,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              {selectedTitle && (
                <TouchableOpacity
                  onPress={() => setSelectedTitle(null)}
                  style={{ backgroundColor: Theme.colors.pillBg, borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.text }}>← 전체 프로젝트</Text>
                </TouchableOpacity>
              )}
              <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '900', color: '#C084FC', fontFamily: 'monospace', flex: 1 }}>
                {selectedTitle ? `🎮 PROJECT_HUB // ${selectedTitle}` : '🎮 인디게임 프로젝트 전용 미니 홈페이지 (Project Hub)'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
            {!selectedTitle ? (
              loadingList ? (
                <ActivityIndicator size="large" color="#A855F7" />
              ) : projects.length === 0 ? (
                <Text style={{ color: Theme.colors.textLight, textAlign: 'center', padding: 30 }}>
                  시리즈(프로젝트명)가 지정된 개발일지가 아직 없습니다. 글쓰기에서 프로젝트명을 입력하면 전용 미니 홈페이지가 자동 생성됩니다!
                </Text>
              ) : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  {projects.map((p) => (
                    <TouchableOpacity
                      key={p.title}
                      onPress={() => setSelectedTitle(p.title)}
                      style={{
                        flexGrow: 1,
                        flexBasis: 250,
                        backgroundColor: Theme.colors.background,
                        borderWidth: 1,
                        borderColor: Theme.colors.border,
                        borderRadius: 10,
                        overflow: 'hidden',
                      }}
                    >
                      {p.cover_image ? (
                        <Image source={{ uri: p.cover_image }} style={{ width: '100%', height: 125 }} resizeMode="cover" />
                      ) : (
                        <View style={{ width: '100%', height: 125, backgroundColor: '#0B0F16', justifyContent: 'center', alignItems: 'center' }}>
                          <Text style={{ color: '#A855F7', fontWeight: '900', fontFamily: 'monospace' }}>INDIE PROJECT</Text>
                        </View>
                      )}
                      <View style={{ padding: 12, gap: 6 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '900', color: Theme.colors.text, flex: 1 }}>
                            {p.title}
                          </Text>
                          {p.latest_progress > 0 && (
                            <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#10B981', fontFamily: 'monospace' }}>
                              {p.latest_progress}%
                            </Text>
                          )}
                        </View>
                        <Text style={{ fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                          @{p.author} • 연재 {p.post_count}편 • ♥ {p.total_likes} • 방명록 {p.guestbook_count}
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                          {p.steam_app_id && (
                            <View style={{ backgroundColor: '#1B2838', borderWidth: 1, borderColor: '#00E5FF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                              <Text style={{ fontSize: 10, fontWeight: '800', color: '#00E5FF' }}>Steam 연결</Text>
                            </View>
                          )}
                          {p.demo_url && (
                            <View style={{ backgroundColor: 'rgba(34, 197, 94, 0.16)', borderWidth: 1, borderColor: '#22C55E', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                              <Text style={{ fontSize: 10, fontWeight: '800', color: '#22C55E' }}>웹 데모 플레이</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )
            ) : loadingDetail ? (
              <ActivityIndicator size="large" color="#A855F7" />
            ) : !detailData?.project ? (
              <Text style={{ color: Theme.colors.textLight, padding: 20 }}>프로젝트 정보를 불러올 수 없습니다.</Text>
            ) : (
              <>
                {/* Hero Banner */}
                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 12, overflow: 'hidden' }}>
                  {detailData.project.cover_image ? (
                    <Image source={{ uri: detailData.project.cover_image }} style={{ width: '100%', height: 210 }} resizeMode="cover" />
                  ) : null}
                  <View style={{ padding: 14, gap: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <View>
                        <Text style={{ fontSize: 19, fontWeight: '900', color: Theme.colors.text }}>{detailData.project.title}</Text>
                        <Text style={{ fontSize: 12, color: Theme.colors.primary, fontFamily: 'monospace', marginTop: 2 }}>
                          총괄 크리에이터 @{detailData.project.author} • 개발일지 {detailData.project.post_count}편 • 누적 응원 ♥ {detailData.project.total_likes}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleCopyShareLink(detailData.project.title)}
                        style={{ backgroundColor: copiedUrl ? '#22C55E' : '#A855F7', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>
                          {copiedUrl ? '✅ 공식 홍보 링크 복사됨!' : '🔗 프로젝트 공식 링크 복사'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {detailData.project.latest_progress > 0 && (
                      <View style={{ gap: 4 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#10B981', fontFamily: 'monospace' }}>
                            📈 현재 개발 진척도
                          </Text>
                          <Text style={{ fontSize: 11, fontWeight: '900', color: '#10B981', fontFamily: 'monospace' }}>
                            {detailData.project.latest_progress}%
                          </Text>
                        </View>
                        <View style={{ height: 8, backgroundColor: Theme.colors.pillBg, borderRadius: 4, overflow: 'hidden' }}>
                          <View style={{ width: `${Math.min(100, detailData.project.latest_progress)}%`, height: '100%', backgroundColor: '#10B981' }} />
                        </View>
                      </View>
                    )}

                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {detailData.project.steam_app_id ? (
                        <TouchableOpacity
                          onPress={() => Linking.openURL(`https://store.steampowered.com/app/${detailData.project.steam_app_id}/?utm_source=devground_project_hub`)}
                          style={{ backgroundColor: '#1B2838', borderWidth: 1, borderColor: '#00E5FF', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 6 }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#00E5FF' }}>🎮 Steam 위시리스트 찜하기 ↗</Text>
                        </TouchableOpacity>
                      ) : null}
                      {detailData.project.demo_url ? (
                        <TouchableOpacity
                          onPress={() => Linking.openURL(detailData.project.demo_url)}
                          style={{ backgroundColor: '#00E5FF', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 6 }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16' }}>▶ WebGL 데모 실행 ↗</Text>
                        </TouchableOpacity>
                      ) : null}
                      <View style={{ backgroundColor: 'rgba(34, 197, 94, 0.14)', borderWidth: 1, borderColor: '#22C55E', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 6 }}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#22C55E', fontFamily: 'monospace' }}>
                          🛠️ QA 해결 {detailData.issue_stats?.fixed || 0} / {detailData.issue_stats?.total || 0}건
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* DevLog Timeline */}
                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 12, padding: 14, gap: 8 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                    📜 개발일지 연재 타임라인 ({detailData.devlogs.length}편)
                  </Text>
                  {detailData.devlogs.map((d: any) => (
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
                        padding: 10,
                        borderRadius: 8,
                        backgroundColor: Theme.colors.surface,
                        borderWidth: 1,
                        borderColor: Theme.colors.border,
                        gap: 8,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', color: Theme.colors.text }}>
                          {d.title}
                        </Text>
                        <Text style={{ fontSize: 11, color: Theme.colors.textLight, marginTop: 2 }}>
                          {String(d.created_at || '').slice(0, 10)} • ♥ {d.likes} • 💬 {d.comment_count || 0}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#00E5FF', fontFamily: 'monospace' }}>열기 →</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* 응원 방명록 */}
                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 12, padding: 14, gap: 10 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#FFD166', fontFamily: 'monospace' }}>
                    💌 응원 방명록 ({detailData.guestbook?.length || 0})
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      style={{
                        flex: 1,
                        backgroundColor: Theme.colors.surface,
                        color: Theme.colors.text,
                        borderWidth: 1,
                        borderColor: Theme.colors.border,
                        borderRadius: 6,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        fontSize: 12.5,
                      }}
                      value={guestMsg}
                      onChangeText={setGuestMsg}
                      placeholder="출시 기대평이나 개발자 응원 한마디를 남겨주세요!"
                      placeholderTextColor={Theme.colors.textLight}
                    />
                    <TouchableOpacity
                      onPress={handleSubmitGuestbook}
                      disabled={submittingGuest}
                      style={{ backgroundColor: '#FFD166', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6, justifyContent: 'center' }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                        {submittingGuest ? '등록 중...' : '방명록 남기기'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {(detailData.guestbook || []).map((g: any) => (
                    <View key={g.id} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: Theme.colors.border }}>
                      <Text style={{ fontSize: 12, color: Theme.colors.text }}>{g.message}</Text>
                      <Text style={{ fontSize: 10.5, color: Theme.colors.textLight, marginTop: 2, fontFamily: 'monospace' }}>
                        @{g.author} • {String(g.created_at || '').slice(0, 10)}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
