import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, ActivityIndicator } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  username?: string | null;
  onClose: () => void;
  onAuthClick?: () => void;
  onBadgeUpdated?: (badge: string) => void;
}

export const AchievementsModal: React.FC<Props> = ({
  visible,
  username,
  onClose,
  onAuthClick,
  onBadgeUpdated,
}) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any | null>(null);
  const [checkinNote, setCheckinNote] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [equippingId, setEquippingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = () => {
    if (!username) return;
    setLoading(true);
    ApiClient.getUserAchievements(username)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (visible && username) {
      setStatusMsg(null);
      loadData();
    }
  }, [visible, username]);

  const handleCheckin = async () => {
    if (!username || !ApiClient.getToken()) {
      onClose();
      onAuthClick?.();
      return;
    }
    setCheckingIn(true);
    setStatusMsg(null);
    try {
      await ApiClient.postDailyCheckin(checkinNote.trim() || '오늘도 1커밋·개발일지 전진!');
      setCheckinNote('');
      setStatusMsg('✅ 오늘의 개발 출석 체크인이 완료되었습니다!');
      loadData();
    } catch (e: any) {
      setStatusMsg(`⚠️ ${e?.message || '출석 체크 실패'}`);
    } finally {
      setCheckingIn(false);
    }
  };

  const handleEquip = async (badgeText: string) => {
    if (!ApiClient.getToken()) {
      onClose();
      onAuthClick?.();
      return;
    }
    setEquippingId(badgeText);
    try {
      const res = await ApiClient.equipBadge(badgeText);
      setData((prev: any) => (prev ? { ...prev, equippedBadge: res.equippedBadge } : prev));
      setStatusMsg(`✨ [${res.equippedBadge}] 대표 뱃지를 장착했습니다!`);
      onBadgeUpdated?.(res.equippedBadge);
    } catch {} finally {
      setEquippingId(null);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.88)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 820,
            maxHeight: '90%',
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
                🏅 DEV_ACHIEVEMENTS // 개발자 업적 도감(12종) & 일일 체크인
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                활동으로 해금한 업적 중 마음에 드는 대표 뱃지를 프로필에 장착하고 오늘의 1줄 체크인을 남기세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {!username ? (
              <View style={{ padding: 24, alignItems: 'center', gap: 12 }}>
                <Text style={{ color: Theme.colors.textLight, fontSize: 13 }}>업적 도감 및 일일 개발 체크인은 로그인 후 이용할 수 있습니다.</Text>
                <TouchableOpacity onPress={() => { onClose(); onAuthClick?.(); }} style={{ backgroundColor: '#00E5FF', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8 }}>
                  <Text style={{ fontWeight: '900', color: '#0B0F16' }}>로그인하기</Text>
                </TouchableOpacity>
              </View>
            ) : loading || !data ? (
              <ActivityIndicator size="large" color="#F59E0B" />
            ) : (
              <>
                {/* Daily Check-in */}
                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: data.checkedInToday ? '#22C55E' : '#00E5FF', borderRadius: 10, padding: 12, gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: data.checkedInToday ? '#4ADE80' : '#00E5FF', fontFamily: 'monospace' }}>
                      {data.checkedInToday ? '✅ 오늘의 개발 출석 완료!' : '⚡ 오늘의 개발 1줄 출석 체크인'}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#FBBF24', fontFamily: 'monospace' }}>
                      해금: {data.unlockedCount} / {data.totalCount} • 장착: {data.equippedBadge || '없음'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      style={{ flex: 1, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 }}
                      value={checkinNote}
                      onChangeText={setCheckinNote}
                      placeholder="오늘 작업 한 줄 기록 (예: 보스 2페이즈 패턴 완성!)"
                      placeholderTextColor={Theme.colors.textLight}
                    />
                    <TouchableOpacity
                      onPress={handleCheckin}
                      disabled={checkingIn}
                      style={{ backgroundColor: '#22C55E', paddingHorizontal: 14, borderRadius: 6, justifyContent: 'center' }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                        {checkingIn ? '저장 중...' : '⚡ 체크인'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {statusMsg ? (
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: statusMsg.startsWith('⚠️') ? '#F43F5E' : '#4ADE80' }}>{statusMsg}</Text>
                  ) : null}
                </View>

                {/* 12 Badges Grid */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {(data.badges || []).map((b: any) => {
                    const badgeStr = `${b.icon} ${b.label}`;
                    const equipped = data.equippedBadge === badgeStr;
                    return (
                      <View
                        key={b.id}
                        style={{
                          flexGrow: 1,
                          flexBasis: 225,
                          backgroundColor: Theme.colors.background,
                          borderWidth: 1.5,
                          borderColor: equipped ? '#00E5FF' : b.unlocked ? '#F59E0B' : Theme.colors.border,
                          borderRadius: 10,
                          padding: 11,
                          opacity: b.unlocked ? 1 : 0.55,
                          gap: 6,
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 13, fontWeight: '900', color: b.unlocked ? '#FBBF24' : Theme.colors.textLight }}>
                            {b.icon} {b.label}
                          </Text>
                          <Text style={{ fontSize: 10, fontWeight: '900', color: b.unlocked ? '#4ADE80' : '#64748B', fontFamily: 'monospace' }}>
                            {b.unlocked ? 'UNLOCKED' : 'LOCKED'}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 11, color: Theme.colors.textLight }}>{b.desc}</Text>
                        {b.unlocked && (
                          <TouchableOpacity
                            onPress={() => handleEquip(badgeStr)}
                            disabled={equippingId === badgeStr}
                            style={{
                              marginTop: 'auto',
                              backgroundColor: equipped ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.surface,
                              borderWidth: 1,
                              borderColor: equipped ? '#00E5FF' : Theme.colors.border,
                              paddingVertical: 5,
                              borderRadius: 6,
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: '900', color: equipped ? '#00E5FF' : Theme.colors.text }}>
                              {equipped ? '✓ 장착 중' : '✨ 대표 뱃지 장착'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
