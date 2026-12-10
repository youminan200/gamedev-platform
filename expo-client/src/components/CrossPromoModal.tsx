import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Linking } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  username?: string | null;
  onClose: () => void;
  onAuthClick?: () => void;
}

const PROMO_TABS = [
  { key: 'all', label: '전체 보기' },
  { key: 'bundle', label: '🎁 스팀 번들 합작' },
  { key: 'swap', label: '🤝 데모 맞플레이' },
  { key: 'keydrop', label: '🔑 스트리머 키 배포' },
] as const;

export const CrossPromoModal: React.FC<Props> = ({ visible, username, onClose, onAuthClick }) => {
  const [activeTab, setActiveTab] = useState<'all' | 'bundle' | 'swap' | 'keydrop'>('all');
  const [promos, setPromos] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newType, setNewType] = useState<'bundle' | 'swap' | 'keydrop'>('bundle');
  const [newGameName, setNewGameName] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newSteamId, setNewSteamId] = useState('');
  const [newKeysTotal, setNewKeysTotal] = useState('15');
  const [newDesc, setNewDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [applyTargetId, setApplyTargetId] = useState<string | null>(null);
  const [channelUrl, setChannelUrl] = useState('');
  const [applyNote, setApplyNote] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const loadPromos = async () => {
    setLoading(true);
    try {
      const list = await ApiClient.getPromos();
      setPromos(list);
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) loadPromos();
  }, [visible]);

  const handleCreatePromo = async () => {
    if (!username) {
      onAuthClick?.();
      return;
    }
    if (!newTitle.trim() || !newGameName.trim() || submitting) return;
    setFeedbackMsg(null);
    setSubmitting(true);
    try {
      const updated = await ApiClient.createPromo({
        type: newType,
        title: newTitle.trim(),
        game_name: newGameName.trim(),
        steam_app_id: newSteamId.trim() || undefined,
        author: username,
        description: newDesc.trim() || '함께 위시리스트 & 리뷰 시너지를 만들어가요!',
        keys_total: newType === 'keydrop' ? Math.max(1, parseInt(newKeysTotal, 10) || 15) : 0,
      });
      setPromos(updated);
      setCreateOpen(false);
      setNewTitle('');
      setNewGameName('');
      setNewSteamId('');
      setNewDesc('');
    } catch (e: any) {
      setFeedbackMsg(e?.message || '등록 실패');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApply = async (promoId: string) => {
    if (!username) {
      onAuthClick?.();
      return;
    }
    setFeedbackMsg(null);
    setApplyingId(promoId);
    try {
      const res = await ApiClient.applyPromo(promoId, {
        applicant: username,
        channelUrl: channelUrl.trim() || undefined,
        note: applyNote.trim() || '참여 희망합니다!',
      });
      if (res?.promo) {
        setPromos((prev) => prev.map((p) => (p.id === promoId ? res.promo : p)));
      }
      setApplyTargetId(null);
      setChannelUrl('');
      setApplyNote('');
      setFeedbackMsg('✅ 신청/키 요청이 전달되었습니다!');
    } catch (e: any) {
      setFeedbackMsg(e?.message || '신청 실패');
    } finally {
      setApplyingId(null);
    }
  };

  const filtered = activeTab === 'all' ? promos : promos.filter((p) => p.type === activeTab);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.86)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 920,
            maxHeight: '90%',
            backgroundColor: Theme.colors.surface,
            borderWidth: 1.5,
            borderColor: '#FF6B2C',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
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
              gap: 8,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#FF6B2C', fontFamily: 'monospace' }}>
                📣 스팀 품앗이 · 번들 합작 & 스트리머 키 드랍 보드
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                스팀 번들 파트너, 넥스트 페스트 데모 맞플레이, 유튜버/리뷰어 베타 키 배포를 한곳에서 연결합니다.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {/* Tabs + Create Button */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {PROMO_TABS.map((t) => {
                  const active = activeTab === t.key;
                  return (
                    <TouchableOpacity
                      key={t.key}
                      onPress={() => setActiveTab(t.key)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 7,
                        borderWidth: 1,
                        borderColor: active ? '#FF6B2C' : Theme.colors.border,
                        backgroundColor: active ? 'rgba(255, 107, 44, 0.16)' : Theme.colors.background,
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#FF6B2C' : Theme.colors.textLight }}>
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TouchableOpacity
                onPress={() => setCreateOpen((v) => !v)}
                style={{ backgroundColor: '#00E5FF', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 7 }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                  {createOpen ? '닫기 ▲' : '+ 번들/키배포 글 올리기'}
                </Text>
              </TouchableOpacity>
            </View>

            {feedbackMsg ? (
              <Text style={{ fontSize: 12, fontWeight: '800', color: feedbackMsg.startsWith('✅') ? '#22C55E' : '#F43F5E' }}>
                {feedbackMsg}
              </Text>
            ) : null}

            {/* Create Form */}
            {createOpen && (
              <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: '#00E5FF', borderRadius: 10, padding: 12, gap: 8 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {([
                    { k: 'bundle', l: '🎁 스팀 번들 합작' },
                    { k: 'swap', l: '🤝 데모 맞플레이' },
                    { k: 'keydrop', l: '🔑 스트리머 키 드랍' },
                  ] as const).map((opt) => (
                    <TouchableOpacity
                      key={opt.k}
                      onPress={() => setNewType(opt.k)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 6,
                        borderWidth: 1,
                        borderColor: newType === opt.k ? '#00E5FF' : Theme.colors.border,
                        backgroundColor: newType === opt.k ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.surface,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: newType === opt.k ? '#00E5FF' : Theme.colors.textLight }}>
                        {opt.l}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <TextInput
                    style={{ flex: 1, minWidth: 180, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 }}
                    value={newGameName}
                    onChangeText={setNewGameName}
                    placeholder="게임 타이틀 (예: Chrono Parry EX)"
                    placeholderTextColor={Theme.colors.textLight}
                  />
                  <TextInput
                    style={{ width: 150, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 }}
                    value={newSteamId}
                    onChangeText={setNewSteamId}
                    placeholder="Steam App ID (선택)"
                    placeholderTextColor={Theme.colors.textLight}
                  />
                  {newType === 'keydrop' && (
                    <TextInput
                      style={{ width: 110, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 }}
                      value={newKeysTotal}
                      onChangeText={setNewKeysTotal}
                      keyboardType="numeric"
                      placeholder="키 수량"
                      placeholderTextColor={Theme.colors.textLight}
                    />
                  )}
                </View>

                <TextInput
                  style={{ backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 }}
                  value={newTitle}
                  onChangeText={setNewTitle}
                  placeholder="모집/배포 공고 제목..."
                  placeholderTextColor={Theme.colors.textLight}
                />
                <TextInput
                  style={{ backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5, minHeight: 54 }}
                  multiline
                  value={newDesc}
                  onChangeText={setNewDesc}
                  placeholder="상세 조건, 번들 장르, 방송 허용 안내 등..."
                  placeholderTextColor={Theme.colors.textLight}
                />
                <TouchableOpacity
                  onPress={handleCreatePromo}
                  disabled={submitting}
                  style={{ backgroundColor: '#00E5FF', paddingVertical: 9, borderRadius: 7, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                    {submitting ? '등록 중...' : '✅ 품앗이·키배포 공고 등록'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Cards */}
            {loading ? (
              <ActivityIndicator size="large" color="#FF6B2C" />
            ) : (
              filtered.map((item) => {
                const badgeColor =
                  item.type === 'keydrop' ? '#22C55E' : item.type === 'bundle' ? '#A855F7' : '#00E5FF';
                const badgeText =
                  item.type === 'keydrop' ? '🔑 KEY DROP' : item.type === 'bundle' ? '🎁 BUNDLE' : '🤝 DEMO SWAP';
                const remainKeys = Math.max(0, Number(item.keys_total || 0) - Number(item.keys_claimed || 0));

                return (
                  <View
                    key={item.id}
                    style={{
                      backgroundColor: Theme.colors.background,
                      borderWidth: 1,
                      borderColor: Theme.colors.border,
                      borderRadius: 10,
                      padding: 13,
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
                        <View style={{ borderWidth: 1, borderColor: badgeColor, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: 10, fontWeight: '900', color: badgeColor, fontFamily: 'monospace' }}>{badgeText}</Text>
                        </View>
                        <Text style={{ fontSize: 14, fontWeight: '900', color: Theme.colors.text, flex: 1 }}>
                          {item.title}
                        </Text>
                      </View>
                      {item.steam_app_id ? (
                        <TouchableOpacity
                          onPress={() => Linking.openURL(`https://store.steampowered.com/app/${item.steam_app_id}/`)}
                          style={{ backgroundColor: '#1B2838', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 5 }}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#66C0F4' }}>Steam #{item.steam_app_id} ↗</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    <Text style={{ fontSize: 11.5, color: Theme.colors.primary, fontFamily: 'monospace' }}>
                      🎮 {item.game_name} • @{item.author} • 참여/신청 {item.requests?.length || 0}건
                    </Text>

                    <Text style={{ fontSize: 12.5, color: Theme.colors.textLight, lineHeight: 18 }}>
                      {item.description}
                    </Text>

                    {item.type === 'keydrop' && (
                      <View style={{ gap: 4 }}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: remainKeys > 0 ? '#22C55E' : '#F43F5E', fontFamily: 'monospace' }}>
                          잔여 베타/리뷰 키: {remainKeys} / {item.keys_total}개
                        </Text>
                        <View style={{ height: 6, backgroundColor: Theme.colors.pillBg, borderRadius: 3, overflow: 'hidden' }}>
                          <View
                            style={{
                              width: `${item.keys_total > 0 ? Math.min(100, Math.round((item.keys_claimed / item.keys_total) * 100)) : 0}%`,
                              height: '100%',
                              backgroundColor: '#22C55E',
                            }}
                          />
                        </View>
                      </View>
                    )}

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {(item.requests || []).slice(0, 3).map((r: any, idx: number) => (
                          <View key={idx} style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 4 }}>
                            <Text style={{ fontSize: 10.5, color: Theme.colors.textLight }}>
                              @{r.applicant} {r.note ? `· ${String(r.note).slice(0, 22)}` : ''}
                            </Text>
                          </View>
                        ))}
                      </View>
                      <TouchableOpacity
                        disabled={item.type === 'keydrop' && remainKeys === 0}
                        onPress={() => setApplyTargetId((prev) => (prev === item.id ? null : item.id))}
                        style={{
                          backgroundColor: item.type === 'keydrop' && remainKeys === 0 ? '#475569' : '#FF6B2C',
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: 6,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>
                          {item.type === 'keydrop'
                            ? remainKeys === 0
                              ? '키 마감됨'
                              : '🔑 리뷰/베타 키 신청'
                            : '🤝 합작/교환 신청'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {applyTargetId === item.id && (
                      <View style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: '#FF6B2C', borderRadius: 8, padding: 10, gap: 6 }}>
                        <TextInput
                          style={{ backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                          value={channelUrl}
                          onChangeText={setChannelUrl}
                          placeholder="스팀 상점 또는 유튜브/치지직 채널 URL (선택)"
                          placeholderTextColor={Theme.colors.textLight}
                        />
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <TextInput
                            style={{ flex: 1, backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                            value={applyNote}
                            onChangeText={setApplyNote}
                            placeholder="한 줄 소개 / 연락 메시지"
                            placeholderTextColor={Theme.colors.textLight}
                          />
                          <TouchableOpacity
                            onPress={() => handleApply(item.id)}
                            disabled={applyingId === item.id}
                            style={{ backgroundColor: '#22C55E', paddingHorizontal: 14, borderRadius: 6, justifyContent: 'center' }}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                              {applyingId === item.id ? '전송 중...' : '신청 확정'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
