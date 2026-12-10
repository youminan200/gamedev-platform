import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, Image, Platform } from 'react-native';
import { Theme } from '../theme';

interface RivalGame {
  title: string;
  headerImage: string;
  screenshotUrl?: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  rivalGames?: RivalGame[];
}

export const SteamCapsuleSimulatorModal: React.FC<Props> = ({ visible, onClose, rivalGames = [] }) => {
  const [capsuleUrl, setCapsuleUrl] = useState(
    'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=920&q=80'
  );
  const [gameTitle, setGameTitle] = useState('Shadow Dungeon: Abyss');
  const [priceTag, setPriceTag] = useState('₩16,500');
  const [discountPct, setDiscountPct] = useState('-20%');
  const [tagsText, setTagsText] = useState('액션 로그라이크 · 픽셀 그래픽 · 도트');

  const handlePickLocalFile = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') setCapsuleUrl(reader.result);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const titleCleanLen = gameTitle.trim().length;
  const titleScore = titleCleanLen >= 4 && titleCleanLen <= 26 ? 35 : 18;
  const imgScore = capsuleUrl.trim() ? 35 : 0;
  const tagScore = tagsText.split('·').filter((s) => s.trim()).length >= 2 ? 30 : 15;
  const totalScore = titleScore + imgScore + tagScore;

  const fallbackRivals: RivalGame[] =
    rivalGames.length >= 2
      ? rivalGames.slice(0, 2)
      : [
          {
            title: 'Hades II',
            headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1145350/header.jpg',
          },
          {
            title: 'Balatro',
            headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2379780/header.jpg',
          },
        ];

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.88)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 920,
            maxHeight: '90%',
            backgroundColor: '#1B2838',
            borderWidth: 1.5,
            borderColor: '#66C0F4',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#121A24', borderBottomWidth: 1, borderBottomColor: '#2A475E' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#66C0F4', fontFamily: 'monospace' }}>
                🖼️ STEAM_CAPSULE_SIM // 스팀 캡슐·썸네일 가독성 실전 시뮬레이터
              </Text>
              <Text style={{ fontSize: 11.5, color: '#9FB4C7', marginTop: 2 }}>
                스팀 검색 리스트(231×87), 스팀 덱 소형 그리드(184×69), 피처드 배너에서 내 캡슐이 경쟁작 사이에서 살아남는지 검증하세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
            {/* Input Bar */}
            <View style={{ backgroundColor: '#121A24', borderWidth: 1, borderColor: '#2A475E', borderRadius: 10, padding: 12, gap: 8 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <TextInput
                  style={{ flex: 2, minWidth: 220, backgroundColor: '#0B1219', color: '#E2E8F0', borderWidth: 1, borderColor: '#2A475E', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 }}
                  value={capsuleUrl}
                  onChangeText={setCapsuleUrl}
                  placeholder="캡슐 이미지 URL (권장 460×215 또는 616×353)"
                  placeholderTextColor="#64748B"
                  autoCapitalize="none"
                />
                {Platform.OS === 'web' && (
                  <TouchableOpacity
                    onPress={handlePickLocalFile}
                    style={{ backgroundColor: '#66C0F4', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, justifyContent: 'center' }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B1219' }}>📁 내 PC 캡슐 이미지 선택</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <TextInput
                  style={{ flex: 1.5, minWidth: 180, backgroundColor: '#0B1219', color: '#E2E8F0', borderWidth: 1, borderColor: '#2A475E', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                  value={gameTitle}
                  onChangeText={setGameTitle}
                  placeholder="게임 타이틀"
                  placeholderTextColor="#64748B"
                />
                <TextInput
                  style={{ width: 110, backgroundColor: '#0B1219', color: '#E2E8F0', borderWidth: 1, borderColor: '#2A475E', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                  value={priceTag}
                  onChangeText={setPriceTag}
                  placeholder="가격"
                  placeholderTextColor="#64748B"
                />
                <TextInput
                  style={{ width: 90, backgroundColor: '#0B1219', color: '#A3E635', borderWidth: 1, borderColor: '#2A475E', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                  value={discountPct}
                  onChangeText={setDiscountPct}
                  placeholder="할인율"
                  placeholderTextColor="#64748B"
                />
                <TextInput
                  style={{ flex: 1.5, minWidth: 180, backgroundColor: '#0B1219', color: '#E2E8F0', borderWidth: 1, borderColor: '#2A475E', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                  value={tagsText}
                  onChangeText={setTagsText}
                  placeholder="태그 (· 구분)"
                  placeholderTextColor="#64748B"
                />
              </View>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: totalScore >= 85 ? '#4ADE80' : '#FBBF24', fontFamily: 'monospace' }}>
                🛡️ 캡슐 경쟁력 진단: {totalScore}점/100 ({titleCleanLen <= 26 ? '제목 길이 양호' : '제목이 길어 소형 캡슐에서 잘릴 수 있음'} · 축소 시 로고 외곽선/고대비 필수)
              </Text>
            </View>

            {/* 1. Steam Search Result Comparison */}
            <View style={{ backgroundColor: '#121A24', borderWidth: 1, borderColor: '#2A475E', borderRadius: 10, padding: 12, gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '900', color: '#66C0F4', fontFamily: 'monospace' }}>
                1️⃣ Steam 상점 검색 결과 비교 (231×87 소형 캡슐 · 실제 리스트 환경)
              </Text>
              {[
                { isMine: false, title: fallbackRivals[0].title, img: fallbackRivals[0].headerImage, price: '₩32,000', disc: '', tags: '액션 · 로그라이크' },
                { isMine: true, title: gameTitle || '내 인디게임', img: capsuleUrl, price: priceTag, disc: discountPct, tags: tagsText },
                { isMine: false, title: fallbackRivals[1].title, img: fallbackRivals[1].headerImage, price: '₩16,500', disc: '-15%', tags: '덱빌딩 · 로그라이크' },
              ].map((row, idx) => (
                <View
                  key={idx}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: row.isMine ? '#1E3448' : '#16202D',
                    borderWidth: row.isMine ? 1.5 : 1,
                    borderColor: row.isMine ? '#00E5FF' : '#233447',
                    borderRadius: 6,
                    padding: 6,
                    gap: 10,
                  }}
                >
                  <Image source={{ uri: row.img }} style={{ width: 154, height: 58, borderRadius: 3, backgroundColor: '#090E14' }} resizeMode="cover" />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', color: row.isMine ? '#00E5FF' : '#C7D5E0' }}>
                      {row.isMine ? `★ [내 게임] ${row.title}` : row.title}
                    </Text>
                    <Text numberOfLines={1} style={{ fontSize: 11, color: '#8F98A0', marginTop: 2 }}>{row.tags}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    {row.disc ? (
                      <View style={{ backgroundColor: '#4C6B22', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 3 }}>
                        <Text style={{ fontSize: 11, fontWeight: '900', color: '#BEEE11' }}>{row.disc}</Text>
                      </View>
                    ) : null}
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#E2E8F0' }}>{row.price}</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* 2. Featured Large vs Steam Deck Tiny */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              <View style={{ flex: 1.4, minWidth: 260, backgroundColor: '#121A24', borderWidth: 1, borderColor: '#2A475E', borderRadius: 10, padding: 12, gap: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#66C0F4', fontFamily: 'monospace' }}>
                  2️⃣ 메인 피처드 대형 캡슐 (460×215 비율)
                </Text>
                <Image source={{ uri: capsuleUrl }} style={{ width: '100%', aspectRatio: 460 / 215, borderRadius: 6, backgroundColor: '#090E14' }} resizeMode="cover" />
                <Text style={{ fontSize: 11, color: '#9FB4C7' }}>
                  체크포인트: 메인 타이틀 텍스트가 화면 가로폭의 40% 이상을 차지하고 배경과 명암 대비가 선명한가요?
                </Text>
              </View>

              <View style={{ flex: 1, minWidth: 220, backgroundColor: '#121A24', borderWidth: 1, borderColor: '#2A475E', borderRadius: 10, padding: 12, gap: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#66C0F4', fontFamily: 'monospace' }}>
                  3️⃣ 스팀 덱 / 위시리스트 극소형 (184×69)
                </Text>
                <View style={{ alignItems: 'flex-start', paddingVertical: 8 }}>
                  <Image source={{ uri: capsuleUrl }} style={{ width: 184, height: 69, borderRadius: 4, borderWidth: 1, borderColor: '#00E5FF', backgroundColor: '#090E14' }} resizeMode="cover" />
                </View>
                <Text style={{ fontSize: 11, color: '#9FB4C7', lineHeight: 16 }}>
                  체크포인트: 이 184×69 크기에서도 부제/작은 글씨 없이 메인 로고와 캐릭터 실루엣이 바로 읽히면 클릭률(CTR)이 크게 오릅니다.
                </Text>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
