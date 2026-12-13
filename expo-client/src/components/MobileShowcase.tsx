import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Share, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { ApiClient } from '../api/ApiClient';
import { gameLink, matchesGame } from '../utils/gameLinks';

type Game = {
  id: number | string;
  title: string;
  developer: string;
  engine: string;
  description?: string;
  homepage_url: string;
  thumbnail_url?: string;
};
type Props = {
  games: Game[];
  status: 'loading' | 'ready' | 'error';
  refresh: () => void;
  register: () => void;
  username: string | null | undefined;
};

const policy = 'https://gamedev-platform-expo-client.vercel.app/privacy.html';
function Action({ title, onPress, primary = false }: { title: string; onPress: () => void; primary?: boolean }) {
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} style={[s.action, primary && s.primary]}>
      <Text style={[s.label, primary && s.primaryLabel]}>{title}</Text>
    </TouchableOpacity>
  );
}

function openLink(link: string, id?: Game['id']) {
  const url = gameLink(link);
  if (!url) return Alert.alert('주소 확인', '유효한 HTTPS 웹 주소가 필요합니다.');
  const open = async () => {
    try {
      await WebBrowser.openBrowserAsync(url);
      if (id != null) void ApiClient.visitShowcase(id).catch(() => {});
    } catch {
      Alert.alert('페이지를 열 수 없습니다', '인터넷 연결과 브라우저를 확인해 주세요.');
    }
  };
  if (id == null) return void open();
  Alert.alert('개발자가 등록한 웹사이트', new URL(url).hostname, [
    { text: '취소', style: 'cancel' }, { text: '브라우저로 열기', onPress: open },
  ]);
}

export function MobileShowcase({ games, status, refresh, register, username }: Props) {
  const [query, setQuery] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);
  const [saved, setSaved] = useState(() => ApiClient.getBookmarks('game'));
  const [blocked, setBlocked] = useState(() => ApiClient.getBlockedUsers());
  const [manage, setManage] = useState(false);
  const visible = games.filter(game => matchesGame(game, query, blocked)
    && (!savedOnly || saved.includes(String(game.id))));

  function report(game: Game) {
    async function send(reason: string) {
      try {
        await ApiClient.reportContent({
          target_type: 'showcase', target_id: String(game.id), target_author: game.developer,
          reason, reporter: username || 'Anonymous',
        });
        Alert.alert('신고가 접수되었습니다.');
      } catch {
        Alert.alert('신고를 전송하지 못했습니다', '잠시 후 다시 시도해 주세요.');
      }
    }
    Alert.alert('게임 신고', game.title, [
      { text: '스팸 또는 부적절한 콘텐츠', onPress: () => send('스팸 또는 부적절한 콘텐츠') },
      { text: '저작권 침해', onPress: () => send('저작권 침해') },
      { text: '취소', style: 'cancel' },
    ]);
  }

  return (
    <View style={s.stack}>
      <Text style={s.title}>게임 쇼케이스</Text>
      <Text style={s.note}>개발자가 공개한 게임과 웹 데모를 만나보세요.</Text>
      <View style={s.row}>
        <Action title="내 게임 등록" primary onPress={register} />
        <Action title={savedOnly ? '전체 게임 보기' : '저장한 게임'} onPress={() => setSavedOnly(!savedOnly)} />
        <Action title="새로고침" onPress={refresh} />
      </View>
      <TextInput style={s.search} placeholder="게임, 개발자, 엔진 검색" accessibilityLabel="게임 검색"
        placeholderTextColor="#94A3B8" value={query} onChangeText={setQuery} autoCapitalize="none" />
      <View style={s.row}>
        <Action title="이용약관 및 개인정보 처리방침" onPress={() => openLink(policy)} />
        {blocked.length > 0 && <Action title="차단 관리" onPress={() => setManage(!manage)} />}
      </View>
      {manage && blocked.map(name => (
        <Action key={name} title={name + ' 차단 해제'} onPress={() => setBlocked(ApiClient.unblockUser(name))} />
      ))}
      {status === 'loading' && <ActivityIndicator color="#FF6B2C" />}
      {status === 'error' && <Text style={s.note}>게임을 불러오지 못했습니다. 새로고침을 눌러 주세요.</Text>}
      {status === 'ready' && !visible.length && (
        <Text style={s.note}>{savedOnly ? '현재 목록에 저장한 게임이 없습니다.' : '표시할 게임이 없습니다.'}</Text>
      )}
      {visible.map(game => {
        const id = String(game.id);
        const url = gameLink(game.homepage_url);
        const cover = gameLink(game.thumbnail_url);
        return (
          <View key={id} style={s.card}>
            {cover && <Image source={{ uri: cover }} style={s.cover} resizeMode="cover" />}
            <Text style={s.title}>{game.title}</Text>
            <Text style={s.note}>{game.developer} · {game.engine}</Text>
            {!!game.description && <Text numberOfLines={4} style={s.label}>{game.description}</Text>}
            {url ? (
              <View style={s.row}>
                <Action title="게임 페이지 열기 ↗" primary onPress={() => openLink(url, game.id)} />
                <Action title="공유" onPress={() => {
                  Share.share({ message: game.title + '\n' + url }).catch(() => Alert.alert('공유할 수 없습니다.'));
                }} />
              </View>
            ) : <Text style={s.note}>지원하지 않는 주소입니다.</Text>}
            <View style={s.row}>
              <Action title={saved.includes(id) ? '저장 해제' : '저장'} onPress={() => {
                ApiClient.toggleBookmark(id, 'game');
                setSaved(ApiClient.getBookmarks('game'));
              }} />
              <Action title="신고" onPress={() => report(game)} />
              <Action title="작성자 차단" onPress={() => Alert.alert('작성자 차단',
                game.developer + ' 이름으로 게시된 작품과 개발일지를 이 기기에서 숨길까요?', [
                  { text: '취소', style: 'cancel' },
                  { text: '차단', style: 'destructive', onPress: () => setBlocked(ApiClient.blockUser(game.developer)) },
                ])} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: 12, marginBottom: 28, backgroundColor: '#0F131A', borderRadius: 14, padding: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  search: { backgroundColor: '#1E2634', color: '#fff', padding: 12, borderRadius: 10, minHeight: 46 },
  card: { borderRadius: 12, padding: 12, gap: 10, backgroundColor: '#161C26', borderWidth: 1, borderColor: '#273244' },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: 8 },
  title: { color: '#F1F5F9', fontSize: 20, fontWeight: '800' },
  note: { color: '#B8C7DA', fontSize: 14, lineHeight: 21 },
  action: { backgroundColor: '#273244', borderRadius: 9, minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  label: { color: '#F1F5F9', fontSize: 14, fontWeight: '600' },
  primary: { backgroundColor: '#FF793D' },
  primaryLabel: { color: '#11151E', fontWeight: '800' },
});
