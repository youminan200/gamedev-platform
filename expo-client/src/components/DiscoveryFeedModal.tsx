import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, Image, Linking, Platform } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  logs: any[];
  onClose: () => void;
  onDevLogClick: (id: string) => void;
}

export const DiscoveryFeedModal: React.FC<Props> = ({ visible, logs, onClose, onDevLogClick }) => {
  const [index, setIndex] = useState(0);
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [likeOffsetMap, setLikeOffsetMap] = useState<Record<string, number>>({});
  const [reactionMsg, setReactionMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setIndex(0);
      setReactionMsg(null);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined' || logs.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % logs.length);
      else if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + logs.length) % logs.length);
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, logs.length, onClose]);

  const current = logs[index];
  if (!current) return null;

  const cid = String(current.id);
  const isLiked = likedMap[cid] ?? Boolean(current.is_liked);
  const likesCount = Number(current.likes || 0) + (likeOffsetMap[cid] || 0);

  const handleToggleLike = async () => {
    try {
      const res = await ApiClient.toggleLikeDevLog(cid);
      const nextLiked = typeof res?.liked === 'boolean' ? res.liked : !isLiked;
      setLikedMap((p) => ({ ...p, [cid]: nextLiked }));
      if (typeof res?.likes === 'number') {
        setLikeOffsetMap((p) => ({ ...p, [cid]: res.likes - Number(current.likes || 0) }));
      } else {
        setLikeOffsetMap((p) => ({ ...p, [cid]: (p[cid] || 0) + (nextLiked ? 1 : -1) }));
      }
    } catch {
      setReactionMsg('좋아요는 로그인 후 누를 수 있습니다.');
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.92)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 680,
            backgroundColor: Theme.colors.surface,
            borderWidth: 1.5,
            borderColor: '#FF6B2C',
            borderRadius: 16,
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 11, backgroundColor: '#0B0F16', borderBottomWidth: 1, borderBottomColor: '#273244' }}>
            <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#FF6B2C', fontFamily: 'monospace' }}>
              🎬 DISCOVERY_REELS // 인디게임 클립 빠른 탐색 ({index + 1} / {logs.length})
            </Text>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          {/* Visual Cover */}
          {current.image_url ? (
            <Image source={{ uri: current.image_url }} style={{ width: '100%', height: 260, backgroundColor: '#090D16' }} resizeMode="cover" />
          ) : (
            <View style={{ width: '100%', height: 220, backgroundColor: '#090D16', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
              <Text style={{ fontSize: 13, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace', marginBottom: 8 }}>
                {current.post_category || 'DEVLOG'} #{current.id}
              </Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#F1F5F9', textAlign: 'center' }}>
                {current.title}
              </Text>
            </View>
          )}

          {/* Details & Quick Reactions */}
          <View style={{ padding: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text numberOfLines={2} style={{ fontSize: 17, fontWeight: '900', color: Theme.colors.text, flex: 1 }}>
                {current.title}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '800', color: Theme.colors.primary, fontFamily: 'monospace' }}>
                @{current.author}
              </Text>
            </View>

            {current.content ? (
              <Text numberOfLines={3} style={{ fontSize: 12.5, color: Theme.colors.textLight, lineHeight: 19 }}>
                {String(current.content).replace(/```[\s\S]*?```/g, '[코드 포함] ')}
              </Text>
            ) : null}

            {/* Quick reactions */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
              <TouchableOpacity
                onPress={handleToggleLike}
                style={{
                  backgroundColor: isLiked ? '#FF6B2C' : Theme.colors.background,
                  borderWidth: 1,
                  borderColor: '#FF6B2C',
                  paddingHorizontal: 11,
                  paddingVertical: 7,
                  borderRadius: 7,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: isLiked ? '#FFF' : '#FF6B2C' }}>♥ 응원 {likesCount}</Text>
              </TouchableOpacity>
              {['🔥 타격감 최고', '🎨 아트 취향저격', '🎵 사운드 굿'].map((rx) => (
                <TouchableOpacity
                  key={rx}
                  onPress={() => setReactionMsg(`✨ [${rx}] 리액션을 보냈습니다!`)}
                  style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 7 }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.textLight }}>{rx}</Text>
                </TouchableOpacity>
              ))}
              {current.steam_app_id && (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`https://store.steampowered.com/app/${current.steam_app_id}/`)}
                  style={{ backgroundColor: '#1B2838', borderWidth: 1, borderColor: '#00E5FF', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 7 }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#00E5FF' }}>🎮 Steam 찜하기 ↗</Text>
                </TouchableOpacity>
              )}
            </View>

            {reactionMsg ? <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#4ADE80' }}>{reactionMsg}</Text> : null}

            {/* Navigation Footer */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: Theme.colors.border }}>
              <TouchableOpacity
                onPress={() => {
                  setReactionMsg(null);
                  setIndex((i) => (i - 1 + logs.length) % logs.length);
                }}
                style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8 }}
              >
                <Text style={{ fontSize: 12, fontWeight: '900', color: Theme.colors.text }}>◀ 이전</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onDevLogClick(cid);
                }}
                style={{ flex: 1, backgroundColor: '#00E5FF', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>📄 전체 개발일지 & QA 보기</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setReactionMsg(null);
                  setIndex((i) => (i + 1) % logs.length);
                }}
                style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8 }}
              >
                <Text style={{ fontSize: 12, fontWeight: '900', color: Theme.colors.text }}>다음 ▶</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};
