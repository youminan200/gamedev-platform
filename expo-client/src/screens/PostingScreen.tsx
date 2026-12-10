import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Image, ScrollView, Platform, Modal } from 'react-native';
import { Theme } from '../theme';
import { ApiClient, SteamUpcomingGame } from '../api/ApiClient';
import { NeumorphView } from '../components/NeumorphView';

interface Props {
  username: string;
  onCancel: () => void;
  onPostSuccess: () => void;
}

const PRESET_TAGS = ['게임잼', '쇼케이스', '데모버전', '팀원모집', 'Unity', 'Unreal', 'Godot', 'C#', 'Graphics', 'Release'];

export const PostingScreen: React.FC<Props> = ({ username, onCancel, onPostSuccess }) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [beforeImageUrl, setBeforeImageUrl] = useState('');
  const [isUploadingBefore, setIsUploadingBefore] = useState(false);
  const [projectIsPrivate, setProjectIsPrivate] = useState(false);
  const [demoUrl, setDemoUrl] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionA, setPollOptionA] = useState('');
  const [pollOptionB, setPollOptionB] = useState('');
  const [seriesTitle, setSeriesTitle] = useState('');
  const [progressPct, setProgressPct] = useState<number>(0);
  const [postCategory, setPostCategory] = useState<string>('개발일지');
  const [steamAppId, setSteamAppId] = useState<string>('');
  const [selectedTags, setSelectedTags] = useState<string[]>(['Unity']);
  const [isPosting, setIsPosting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [pixelModalOpen, setPixelModalOpen] = useState(false);
  const [steamGames, setSteamGames] = useState<SteamUpcomingGame[]>([]);
  const [showSteamPicker, setShowSteamPicker] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [memoGeneratorOpen, setMemoGeneratorOpen] = useState(false);
  const [rawMemoInput, setRawMemoInput] = useState('');
  const [memoCopiedKey, setMemoCopiedKey] = useState<'steam' | 'sns' | 'devlog' | null>(null);
  const [githubRepoInput, setGithubRepoInput] = useState('');
  const [fetchingGithub, setFetchingGithub] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);

  const buildGeneratedFormats = (raw: string) => {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*\d.)\s]+/, '').trim())
      .filter(Boolean);
    const bullets = lines.length > 0
      ? lines
      : ['플레이어 대시 무적 프레임(i-frame) 0.18초 보정', '보스 2페이즈 탄막 히트스톱 0.05초 추가', 'GPU 인스탄싱 적용으로 프레임 드랍 60FPS 방어'];
    const headline = bullets[0].replace(/^(feat|fix|perf|refactor|art|chore)(\([^)]*\))?:\s*/i, '');
    const devlogTitle = `[DevLog] ${headline.slice(0, 56)}`;
    const tagLine = (selectedTags.length > 0 ? selectedTags : ['IndieDev', 'Unity']).map((t) => `#${t.replace(/\s+/g, '')}`).join(' ');
    const devlogMd = `## 🛠️ 오늘의 빌드 패치 노트\n\n${bullets.map((b) => `- ✅ **${b}**`).join('\n')}\n\n### 📌 기술/연출 코멘트\n- 코어 전투 템포와 시각적 피드백을 중심으로 다듬었습니다.\n- 다음 빌드에서는 테스트 플레이 피드백을 반영해 밸런스를 조정할 예정입니다.\n\n> 💡 작성자: @${username} · DevGround 3줄 메모 자동 생성`;
    const steamLink = steamAppId.trim() ? `\n\n[url=https://store.steampowered.com/app/${steamAppId.trim()}/]▶ Steam 위시리스트 등록하기[/url]` : '';
    const steamBBCode = `[h2]🔥 DevLog Update — ${headline}[/h2]\n안녕하세요, [b]${username}[/b]입니다! 오늘 빌드에서 개선된 핵심 변경점을 공유합니다.\n[list]\n${bullets.map((b) => `[*] ${b}`).join('\n')}\n[/list]\n앞으로도 꾸준히 개발 일지를 업로드할 예정이니 많은 관심과 피드백 부탁드립니다!${steamLink}`;
    const snsPost = `🎮 [${headline}]\n\n오늘 개발 진척 3줄 요약 👇\n${bullets.slice(0, 3).map((b) => `▸ ${b}`).join('\n')}\n\n${steamAppId.trim() ? `👉 Steam: https://store.steampowered.com/app/${steamAppId.trim()}/\n` : ''}#인디게임 #게임개발 #DevGround ${tagLine}`;
    return { devlogTitle, devlogMd, steamBBCode, snsPost };
  };

  const handleCopyText = (text: string, key: 'steam' | 'sns' | 'devlog') => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setMemoCopiedKey(key);
    setTimeout(() => setMemoCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const insertMarkdownSnippet = (snippet: string) => {
    setContent((prev) => (prev ? `${prev.replace(/\n*$/, '')}\n${snippet}` : snippet));
  };

  useEffect(() => {
    ApiClient.getSteamUpcomingGames().then(setSteamGames).catch(() => {});
    const draft = ApiClient.consumeWorkshopDevlogDraft();
    if (draft) {
      if (draft.title) setTitle(draft.title);
      if (draft.content) setContent(draft.content);
      if (draft.imageUrl) setImageUrl(draft.imageUrl);
      if (draft.seriesTitle) setSeriesTitle(draft.seriesTitle);
      if (typeof draft.progressPct === 'number') setProgressPct(draft.progressPct);
      if (Array.isArray(draft.tags) && draft.tags.length > 0) setSelectedTags(draft.tags);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handler = (e: MessageEvent) => {
        if (e.data && e.data.type === 'PIXEL_ART_EXPORT' && e.data.dataUrl) {
          setImageUrl(e.data.dataUrl);
          if (!title.trim() && e.data.suggestedTitle) setTitle(e.data.suggestedTitle);
          setPixelModalOpen(false);
        } else if (e.data && e.data.type === 'WORKSHOP_EXPORT') {
          if (e.data.imageUrl) setImageUrl(e.data.imageUrl);
          if (!title.trim() && e.data.title) setTitle(e.data.title);
          if (e.data.devlogContent) {
            setContent((prev) => (prev ? `${prev}\n\n${e.data.devlogContent}` : e.data.devlogContent));
          }
          setPixelModalOpen(false);
        }
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    }
  }, [title]);

  const handlePickImage = async () => {
    try {
      setIsUploading(true);
      const url = await ApiClient.pickAndUploadImage();
      if (url) setImageUrl(url);
    } catch (e: any) {
      if (typeof window !== 'undefined' && (window as any).alert) (window as any).alert(e.message || '업로드 실패');
    } finally {
      setIsUploading(false);
    }
  };

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter(t => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const handlePost = async () => {
    if (!title.trim()) return;
    try {
      setIsPosting(true);
      await ApiClient.postDevLog({
        title,
        content,
        image_url: imageUrl.trim() || undefined,
        before_image_url: beforeImageUrl.trim() || undefined,
        demo_url: demoUrl.trim() || undefined,
        poll_question: pollQuestion.trim() || undefined,
        poll_option_a: pollOptionA.trim() || undefined,
        poll_option_b: pollOptionB.trim() || undefined,
        series_title: seriesTitle.trim() || undefined,
        progress_pct: progressPct > 0 ? progressPct : undefined,
        post_category: postCategory,
        steam_app_id: steamAppId.trim() || undefined,
        project_is_private: seriesTitle.trim() ? projectIsPrivate : undefined,
        tags: selectedTags.length > 0 ? selectedTags : ['DevLog']
      });
      onPostSuccess();
    } catch (e) {
      console.error(e);
      setIsPosting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onCancel} disabled={isPosting}>
          <Text style={styles.headerButton}>[← CANCEL]</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>// NEW_DEVLOG_POST</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>📂 글 유형 분류 (itch.io Devlog 스타일)</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {['개발일지', '업데이트', '포스트모템', '기술 팁', '밸런스 패치', '마케팅 팁'].map((cat) => {
            const active = postCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setPostCategory(cat)}
                style={{
                  backgroundColor: active ? Theme.colors.primary : Theme.colors.pillBg,
                  borderWidth: 1.5,
                  borderColor: active ? Theme.colors.primary : Theme.colors.border,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 4,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#FFF' : Theme.colors.text }}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ⚡ Wave 7 Feature 3: 3줄 메모 · Git 커밋 -> DevLog + Steam BBCode + SNS 홍보 동시 생성기 */}
        <View
          style={{
            marginBottom: 14,
            backgroundColor: Theme.isDark ? '#101622' : '#F8FAFC',
            borderWidth: 1.5,
            borderColor: '#00E5FF',
            borderRadius: 10,
            padding: 12,
          }}
        >
          <TouchableOpacity
            onPress={() => setMemoGeneratorOpen((v) => !v)}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                ⚡ 3줄 메모 · Git 커밋 ➔ 3종 포맷 동시 생성기
              </Text>
              <Text style={{ fontSize: 11, color: Theme.colors.textLight, marginTop: 2 }}>
                커밋 로그나 짧은 메모만 적으면 개발일지 마크다운 + 스팀 공지 BBCode + X/디스코드 홍보글을 한 번에 뽑아줍니다.
              </Text>
            </View>
            <View style={{ backgroundColor: memoGeneratorOpen ? '#00E5FF' : Theme.colors.pillBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: '900', color: memoGeneratorOpen ? '#0B0F16' : Theme.colors.text }}>
                {memoGeneratorOpen ? '접기 ▲' : '열기 ▼'}
              </Text>
            </View>
          </TouchableOpacity>

          {memoGeneratorOpen && (() => {
            const generated = buildGeneratedFormats(rawMemoInput);
            return (
              <View style={{ marginTop: 12, gap: 10 }}>
                {/* 🐙 Wave 8 Feature 2: GitHub 레포 최근 커밋 자동 불러오기 */}
                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10, gap: 6 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <TextInput
                      style={[styles.input, { flex: 1, minWidth: 200, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }]}
                      value={githubRepoInput}
                      onChangeText={setGithubRepoInput}
                      placeholder="🐙 GitHub 레포 연결 (예: owner/repo 또는 GitHub URL)"
                      placeholderTextColor={Theme.colors.textLight}
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      disabled={fetchingGithub}
                      onPress={async () => {
                        if (!githubRepoInput.trim() || fetchingGithub) return;
                        setGithubError(null);
                        setFetchingGithub(true);
                        try {
                          const res = await ApiClient.fetchGithubCommits(githubRepoInput.trim());
                          const lines = (res.commits || []).slice(0, 5).map((c) => c.message).filter(Boolean);
                          if (lines.length === 0) {
                            setGithubError('최근 커밋 내역이 없습니다.');
                          } else {
                            setRawMemoInput(lines.join('\n'));
                          }
                        } catch (e: any) {
                          setGithubError(e?.message || 'GitHub 커밋 불러오기 실패');
                        } finally {
                          setFetchingGithub(false);
                        }
                      }}
                      style={{ backgroundColor: '#22C55E', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6 }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                        {fetchingGithub ? '불러오는 중...' : '🐙 최근 커밋 가져오기'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {githubError ? <Text style={{ fontSize: 11, color: '#F43F5E', fontWeight: '700' }}>⚠️ {githubError}</Text> : null}
                </View>

                <TextInput
                  style={[styles.input, { minHeight: 82, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10, fontFamily: Platform.OS === 'web' ? 'monospace' : undefined, fontSize: 12.5 }]}
                  multiline
                  value={rawMemoInput}
                  onChangeText={setRawMemoInput}
                  placeholder={'예시 (한 줄씩 입력):\nfeat(combat): 대시 무적 프레임 0.18초 보정\nfix(boss): 2페이즈 탄막 히트스톱 0.05s 추가\nperf: GPU 인스탄싱으로 60FPS 방어'}
                  placeholderTextColor={Theme.colors.textLight}
                  textAlignVertical="top"
                />

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => {
                      setTitle(generated.devlogTitle);
                      setContent(generated.devlogMd);
                      handleCopyText(generated.devlogMd, 'devlog');
                    }}
                    style={{ backgroundColor: '#00E5FF', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6 }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                      {memoCopiedKey === 'devlog' ? '✅ 제목·본문에 적용됨!' : '✨ 개발일지 제목·본문에 바로 적용'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleCopyText(generated.steamBBCode, 'steam')}
                    style={{ backgroundColor: '#1B2838', borderWidth: 1, borderColor: '#66C0F4', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6 }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#66C0F4', fontFamily: 'monospace' }}>
                      {memoCopiedKey === 'steam' ? '✅ BBCode 복사 완료!' : '🎮 스팀 BBCode 복사'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleCopyText(generated.snsPost, 'sns')}
                    style={{ backgroundColor: 'rgba(168, 85, 247, 0.18)', borderWidth: 1, borderColor: '#A855F7', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6 }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: Theme.isDark ? '#E9D5FF' : '#7E22CE', fontFamily: 'monospace' }}>
                      {memoCopiedKey === 'sns' ? '✅ SNS 글 복사 완료!' : '📣 X · 디스코드 홍보글 복사'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <View style={{ flex: 1, minWidth: 230, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#66C0F4', fontFamily: 'monospace', marginBottom: 4 }}>
                      [STEAM_BBCODE_PREVIEW]
                    </Text>
                    <Text selectable style={{ fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace', lineHeight: 16 }}>
                      {generated.steamBBCode}
                    </Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 230, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#C084FC', fontFamily: 'monospace', marginBottom: 4 }}>
                      [X_DISCORD_PROMO_PREVIEW]
                    </Text>
                    <Text selectable style={{ fontSize: 11, color: Theme.colors.textLight, lineHeight: 16 }}>
                      {generated.snsPost}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })()}
        </View>

        <Text style={styles.label}>Title (제목)</Text>
        <NeumorphView radius={6} style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            editable={!isPosting}
            placeholder="오늘의 개발일지 제목을 입력하세요..."
            placeholderTextColor={Theme.colors.textLight}
          />
        </NeumorphView>

        <Text style={styles.label}>Thumbnail Image / GIF / 도트 스프라이트 (선택)</Text>
        <NeumorphView radius={6} style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={imageUrl}
            onChangeText={setImageUrl}
            editable={!isPosting}
            placeholder="https://... 또는 도트 공방에서 바로 전송"
            placeholderTextColor={Theme.colors.textLight}
            autoCapitalize="none"
          />
        </NeumorphView>

        {Platform.OS === 'web' && (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <TouchableOpacity style={[styles.uploadFileBtn, { flex: 1, minWidth: 160, marginBottom: 0 }]} onPress={handlePickImage} disabled={isUploading || isPosting}>
              <Text style={styles.uploadFileBtnText}>
                {isUploading ? '업로드 중...' : '📁 내 PC에서 이미지 업로드'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.uploadFileBtn, { flex: 1, minWidth: 160, marginBottom: 0, backgroundColor: '#FFD166', borderWidth: 1.5, borderColor: '#11131C' }]}
              onPress={() => setPixelModalOpen(true)}
            >
              <Text style={[styles.uploadFileBtnText, { color: '#11131C', fontWeight: '900' }]}>
                🎨 웹 도트 직접 찍기 (16×16)
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.label}>🪞 Before / After 드래그 비교용 Before 이미지 URL (선택)</Text>
        <NeumorphView radius={6} style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={beforeImageUrl}
            onChangeText={setBeforeImageUrl}
            editable={!isPosting}
            placeholder="개선 전(초기 프로토타입) 이미지 URL — 입력 시 상세/카드에서 비교 슬라이더 생성"
            placeholderTextColor={Theme.colors.textLight}
            autoCapitalize="none"
          />
        </NeumorphView>
        {Platform.OS === 'web' && (
          <TouchableOpacity
            style={[styles.uploadFileBtn, { marginBottom: 12, backgroundColor: Theme.isDark ? '#1E293B' : '#F1F5F9', borderWidth: 1, borderColor: '#00E5FF' }]}
            disabled={isUploadingBefore || isPosting}
            onPress={async () => {
              try {
                setIsUploadingBefore(true);
                const url = await ApiClient.pickAndUploadImage();
                if (url) setBeforeImageUrl(url);
              } catch (e: any) {
                if (typeof window !== 'undefined' && (window as any).alert) (window as any).alert(e.message || '업로드 실패');
              } finally {
                setIsUploadingBefore(false);
              }
            }}
          >
            <Text style={[styles.uploadFileBtnText, { color: '#00E5FF' }]}>
              {isUploadingBefore ? 'Before 이미지 업로드 중...' : '🪞 내 PC에서 Before 이미지 업로드'}
            </Text>
          </TouchableOpacity>
        )}

        {steamGames.length > 0 && (
          <View style={{ marginBottom: 14 }}>
            <TouchableOpacity
              style={[styles.uploadFileBtn, { marginBottom: showSteamPicker ? 10 : 0, backgroundColor: '#1B2838', borderWidth: 1.5, borderColor: '#66C0F4' }]}
              onPress={() => setShowSteamPicker((v) => !v)}
            >
              <Text style={[styles.uploadFileBtnText, { color: '#66C0F4', fontWeight: '800' }]}>
                {showSteamPicker ? '▲ 스팀 신작 레퍼런스 스샷 닫기' : '🎮 스팀 신작 공식 스샷 1탭 불러오기'}
              </Text>
            </TouchableOpacity>
            {showSteamPicker && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {steamGames.map((g) => (
                  <TouchableOpacity
                    key={String(g.appId)}
                    onPress={() => {
                      setImageUrl(g.screenshotUrl || g.headerImage);
                      if (!demoUrl.trim() && g.steamUrl) setDemoUrl(g.steamUrl);
                      if (!steamAppId.trim() && g.appId) setSteamAppId(String(g.appId));
                      setShowSteamPicker(false);
                    }}
                    style={{
                      width: 156,
                      backgroundColor: Theme.colors.surface,
                      borderWidth: 1.5,
                      borderColor: Theme.colors.border,
                      borderRadius: 6,
                      overflow: 'hidden',
                    }}
                  >
                    <Image
                      source={{ uri: g.screenshotUrl || g.headerImage }}
                      style={{ width: '100%', height: 82, backgroundColor: '#141824' }}
                      resizeMode="cover"
                    />
                    <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '700', color: Theme.colors.text, padding: 6 }}>
                      {g.title}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        )}

        {(imageUrl.trim().startsWith('http') || imageUrl.trim().startsWith('data:image/')) && (
          <View style={styles.previewWrapper}>
            <Image source={{ uri: imageUrl.trim() }} style={styles.previewImage} resizeMode="contain" />
          </View>
        )}

        <Text style={styles.label}>🎮 데모 플레이 / Steam / Itch.io 링크 (선택)</Text>
        <NeumorphView radius={6} style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={demoUrl}
            onChangeText={setDemoUrl}
            editable={!isPosting}
            placeholder="https://... (웹 데모 또는 스토어 링크 입력 시 플레이 버튼 생성)"
            placeholderTextColor={Theme.colors.textLight}
            autoCapitalize="none"
          />
        </NeumorphView>

        <Text style={styles.label}>🎮 스팀 위시리스트 위젯 임베드 App ID (선택 · 카드 하단 찜 버튼 생성)</Text>
        <NeumorphView radius={6} style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={steamAppId}
            onChangeText={setSteamAppId}
            editable={!isPosting}
            placeholder="스팀 App ID 또는 스토어 URL (예: 2828020)"
            placeholderTextColor={Theme.colors.textLight}
            autoCapitalize="none"
          />
        </NeumorphView>

        <Text style={styles.label}>📚 연재 시리즈명 & 개발 마일스톤 진척도 (%) (선택)</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
          <NeumorphView radius={6} style={[styles.inputContainer, { flex: 1, minWidth: 210, marginBottom: 6 }]}>
            <TextInput
              style={styles.input}
              value={seriesTitle}
              onChangeText={setSeriesTitle}
              editable={!isPosting}
              placeholder="프로젝트/시리즈명 (예: 섀도우 던전 개발기)"
              placeholderTextColor={Theme.colors.textLight}
            />
          </NeumorphView>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
            {[0, 20, 40, 60, 80, 100].map((pct) => (
              <TouchableOpacity
                key={pct}
                onPress={() => setProgressPct(pct)}
                style={{
                  backgroundColor: progressPct === pct ? '#10B981' : Theme.colors.pillBg,
                  borderWidth: 1.5,
                  borderColor: progressPct === pct ? '#10B981' : Theme.colors.border,
                  paddingHorizontal: 9,
                  paddingVertical: 8,
                  borderRadius: 4,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '900', color: progressPct === pct ? '#11131C' : Theme.colors.text, fontFamily: 'monospace' }}>
                  {pct === 0 ? '미표시' : `${pct}%`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        {seriesTitle.trim() ? (
          <TouchableOpacity
            onPress={() => setProjectIsPrivate((v) => !v)}
            style={{
              marginBottom: 14,
              padding: 10,
              borderRadius: 8,
              borderWidth: 1.5,
              borderColor: projectIsPrivate ? '#F59E0B' : Theme.colors.border,
              backgroundColor: projectIsPrivate ? 'rgba(245, 158, 11, 0.14)' : Theme.colors.pillBg,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '800', color: projectIsPrivate ? '#FBBF24' : Theme.colors.text }}>
              {projectIsPrivate
                ? `🔒 [${seriesTitle.trim()}] 프로젝트 허브를 비공개로 보호 (나만/초대코드만 열람)`
                : `🌐 [${seriesTitle.trim()}] 프로젝트 허브 전체 공개 (클릭 시 비공개로 전환)`}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '900', color: projectIsPrivate ? '#FBBF24' : '#22C55E', fontFamily: 'monospace' }}>
              {projectIsPrivate ? 'PRIVATE' : 'PUBLIC'}
            </Text>
          </TouchableOpacity>
        ) : null}
        {progressPct > 0 && (
          <View style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 11, color: '#10B981', fontWeight: '900', fontFamily: 'monospace' }}>
                {seriesTitle.trim() ? `[${seriesTitle.trim()}] ` : ''}마일스톤 달성률: {progressPct}%
              </Text>
              <Text style={{ fontSize: 10.5, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                {progressPct >= 90 ? '🚀 출시 임박 (Gold Master)' : progressPct >= 60 ? '⚙️ 베타/폴리싱 단계' : '🌱 프로토타입/알파 개발 중'}
              </Text>
            </View>
            <View style={{ height: 8, backgroundColor: Theme.colors.pillBg, borderRadius: 4, overflow: 'hidden', borderWidth: 1, borderColor: Theme.colors.border }}>
              <View style={{ width: `${progressPct}%`, height: '100%', backgroundColor: '#10B981' }} />
            </View>
          </View>
        )}

        <Text style={styles.label}>Content (본문 · 마크다운 에디터 &amp; 원클릭 양식)</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {[
            { label: 'H2 제목', snippet: '## 핵심 구현 포인트\n' },
            { label: '굵게', snippet: '**강조할 내용** ' },
            { label: '☑️ 체크리스트', snippet: '- [x] 구현 완료\n- [ ] 다음 패치 예정\n' },
            { label: '💻 C# 코드', snippet: '```csharp\npublic void Execute() {\n    Debug.Log("Engine Forge!");\n}\n```\n' },
            { label: '> 요약 콜아웃', snippet: '> 💡 핵심 팁: 오브젝트 풀링으로 GC 스파이크 제거\n' },
          ].map((tool) => (
            <TouchableOpacity
              key={tool.label}
              onPress={() => {
                setPreviewMode(false);
                insertMarkdownSnippet(tool.snippet);
              }}
              style={{ backgroundColor: Theme.colors.pillBg, borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.text, fontFamily: 'monospace' }}>{tool.label}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            onPress={() => setPreviewMode((p) => !p)}
            style={{ backgroundColor: previewMode ? '#00E5FF' : '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
          >
            <Text style={{ fontSize: 11, fontWeight: '900', color: previewMode ? '#0B0F16' : '#FFF', fontFamily: 'monospace' }}>
              {previewMode ? '✏️ 편집 돌아가기' : '👁️ 마크다운 미리보기'}
            </Text>
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          <TouchableOpacity
            onPress={() => {
              if (!title.trim()) setTitle('[v0.2.0 패치노트] 신규 콘텐츠 추가 및 밸런스·버그 수정 안내');
              setContent(
                `📦 [UPDATE // v0.2.0 PATCH NOTES]\n\n✨ 신규 추가 (New Features)\n- 신규 스테이지 및 보스 패턴 추가\n- 타격감 카메라 쉐이크 및 8비트 효과음 적용\n\n⚖️ 밸런스 조정 (Balance Changes)\n- 기본 이동속도 10% 상향 및 스킬 쿨타임 감소\n- 초반부 몬스터 체력 하향 조정\n\n🐛 버그 수정 (Bug Fixes)\n- 특정 해상도에서 UI 버튼이 안 눌리던 현상 수정\n- 간헐적으로 바닥 타일맵에 끼이던 충돌 이슈 해결\n\n💬 플레이해보시고 아래 A vs B 투표함과 댓글로 피드백 남겨주시면 큰 힘이 됩니다!`
              );
            }}
            style={{ backgroundColor: '#10B981', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4 }}
          >
            <Text style={{ fontSize: 11, fontWeight: '900', color: '#11131C', fontFamily: 'monospace' }}>
              [📋 패치노트(Changelog) 양식 자동채우기]
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              if (!title.trim()) setTitle('[개발일지 #1] 핵심 전투 시스템 프로토타입 및 도트 그래픽 작업기');
              setContent(
                '🛠️ [오늘의 개발 진척도 요약]\n- 작업 목표: 핵심 이동/전투 조작감 구현 및 도트 스프라이트 적용\n- 사용 엔진: Unity / C#\n\n💡 [구현 내용 & 시행착오]\n1. 코요테 타임(Coyote Time) 점프를 적용해 조작감을 개선했습니다.\n2. 오브젝트 풀링을 적용해 탄막 생성 시 가비지 컬렉션(GC) 렉을 잡았습니다.\n\n```csharp\n// 핵심 구현 코드 스니펫\nrb.linearVelocity = new Vector2(moveInput * moveSpeed, rb.linearVelocity.y);\n```\n\n🎯 [다음 업데이트 목표]\n- 보스전 페이즈 연출 및 브금(BGM) 적용 예정'
              );
            }}
            style={{ backgroundColor: Theme.colors.pillBg, borderWidth: 1.5, borderColor: '#00E5FF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4 }}
          >
            <Text style={{ fontSize: 11, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
              [📝 개발일지 표준 양식 채우기]
            </Text>
          </TouchableOpacity>
        </View>
        {previewMode ? (
          <View style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.accent, borderRadius: 10, padding: 14, minHeight: 160, marginBottom: 18, gap: 6 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '900', color: Theme.colors.accent, fontFamily: 'monospace', marginBottom: 4 }}>// MARKDOWN LIVE PREVIEW</Text>
            {(content || '미리볼 본문을 입력해 주세요.').split('\n').map((line, i) => {
              const t = line.trim();
              if (t.startsWith('## ')) return <Text key={i} style={{ fontSize: 16, fontWeight: '900', color: Theme.colors.primary, marginTop: 4 }}>{t.slice(3)}</Text>;
              if (t.startsWith('### ')) return <Text key={i} style={{ fontSize: 14.5, fontWeight: '800', color: Theme.colors.accent, marginTop: 2 }}>{t.slice(4)}</Text>;
              if (t.startsWith('> ')) return <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: Theme.colors.accent, paddingLeft: 10, paddingVertical: 3, backgroundColor: Theme.colors.insetBg }}><Text style={{ fontSize: 13, color: Theme.colors.text }}>{t.slice(2)}</Text></View>;
              if (t.startsWith('- [x] ') || t.startsWith('- [ ] ')) return <Text key={i} style={{ fontSize: 13, color: t.startsWith('- [x]') ? '#22C55E' : Theme.colors.textLight }}>{t.startsWith('- [x]') ? '✅ ' : '⬜ '}{t.slice(6)}</Text>;
              return <Text key={i} style={{ fontSize: 13.5, color: Theme.colors.text, lineHeight: 20 }}>{line}</Text>;
            })}
          </View>
        ) : (
          <NeumorphView radius={6} style={[styles.inputContainer, styles.textAreaContainer]}>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={content}
              onChangeText={setContent}
              editable={!isPosting}
              multiline
              placeholder="개발 진척도, 시행착오, 스크린샷 설명, 유튜브 링크 등을 자유롭게 적어보세요..."
              placeholderTextColor={Theme.colors.textLight}
            />
          </NeumorphView>
        )}

        <Text style={styles.label}>📊 A안 vs B안 밸런스·디자인 투표함 추가 (선택 · 1클릭 프리셋)</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {[
            { label: '+ 도트/아트 디자인 A vs B', q: '이번 캐릭터/오브젝트 아트 스타일 중 어떤 쪽이 더 마음에 드시나요?', a: 'A안 (선명한 레트로 도트 감성)', b: 'B안 (부드러운 라이팅 & 효과)' },
            { label: '+ 게임 난이도·밸런스 투표', q: '데모 플레이 기준 현재 스테이지/보스 난이도는 어떤가요?', a: 'A안 (적당하고 쫄깃함!)', b: 'B안 (조금 더 쉽게 너프 필요)' },
            { label: '+ 다음 업데이트 우선순위', q: '다음 패치에서 가장 먼저 추가되었으면 하는 콘텐츠는?', a: 'A안 (신규 보스 & 스테이지)', b: 'B안 (신규 무기 & 스킬 트리)' },
          ].map((preset) => (
            <TouchableOpacity
              key={preset.label}
              onPress={() => {
                setPollQuestion(preset.q);
                setPollOptionA(preset.a);
                setPollOptionB(preset.b);
              }}
              style={{
                backgroundColor: Theme.colors.pillBg,
                borderWidth: 1.5,
                borderColor: Theme.colors.border,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 4,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFD166', fontFamily: 'monospace' }}>
                {preset.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <NeumorphView radius={6} style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={pollQuestion}
            onChangeText={setPollQuestion}
            editable={!isPosting}
            placeholder="투표 질문 (예: 보스 연출 A안 vs B안 중 어떤 게 더 좋나요?)"
            placeholderTextColor={Theme.colors.textLight}
          />
        </NeumorphView>
        {pollQuestion.trim().length > 0 && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <NeumorphView radius={6} style={[styles.inputContainer, { flex: 1 }]}>
              <TextInput
                style={styles.input}
                value={pollOptionA}
                onChangeText={setPollOptionA}
                placeholder="A안 (예: 빠르고 경쾌한 연출)"
                placeholderTextColor={Theme.colors.textLight}
              />
            </NeumorphView>
            <NeumorphView radius={6} style={[styles.inputContainer, { flex: 1 }]}>
              <TextInput
                style={styles.input}
                value={pollOptionB}
                onChangeText={setPollOptionB}
                placeholder="B안 (예: 묵직한 타격감 연출)"
                placeholderTextColor={Theme.colors.textLight}
              />
            </NeumorphView>
          </View>
        )}

        <Text style={styles.label}>Select Tags</Text>
        <View style={styles.tagsRow}>
          {PRESET_TAGS.map((tag) => {
            const isSelected = selectedTags.includes(tag);
            return (
              <TouchableOpacity
                key={tag}
                style={[styles.tagPill, isSelected && styles.activeTagPill]}
                onPress={() => toggleTag(tag)}
              >
                <Text style={[styles.tagPillText, isSelected && styles.activeTagPillText]}>
                  #{tag}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity style={styles.postButtonContainer} onPress={handlePost} disabled={isPosting} activeOpacity={0.8}>
          <NeumorphView radius={6} style={styles.postButton}>
            {isPosting ? (
              <ActivityIndicator color={Theme.colors.primary} />
            ) : (
              <Text style={styles.postButtonText}>[PUBLISH_DEVLOG // 등록하기]</Text>
            )}
          </NeumorphView>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={pixelModalOpen} transparent animationType="fade" onRequestClose={() => setPixelModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 12 }}>
          <View style={{ width: '100%', maxWidth: 740, height: '88%', backgroundColor: '#11131C', borderWidth: 2, borderColor: '#FFD166', borderRadius: 6, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, backgroundColor: '#1A1D2B', borderBottomWidth: 2, borderBottomColor: '#3A415E' }}>
              <Text style={{ color: '#FFD166', fontWeight: '900', fontSize: 13, fontFamily: 'monospace' }}>
                🎨 PIXEL_SPRITE_WORKSHOP // 도트 찍고 게시글에 바로 첨부
              </Text>
              <TouchableOpacity onPress={() => setPixelModalOpen(false)} style={{ backgroundColor: '#FF4D6D', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4 }}>
                <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 11, fontFamily: 'monospace' }}>[X CLOSE]</Text>
              </TouchableOpacity>
            </View>
            {Platform.OS === 'web' ? (
              React.createElement('iframe', {
                src: '/pixel-studio.html',
                style: { width: '100%', height: '100%', border: 'none', backgroundColor: '#11131C' },
              })
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingTop: 20,
    borderBottomWidth: 2,
    borderBottomColor: Theme.colors.border,
    backgroundColor: Theme.colors.surface,
  },
  headerButton: {
    color: Theme.colors.primary,
    fontWeight: '900',
    fontSize: 13,
    fontFamily: 'monospace',
  },
  headerTitle: {
    color: '#FFD166',
    fontSize: 15,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  content: {
    padding: 20,
    paddingBottom: 60,
  },
  label: {
    color: Theme.colors.textLight,
    fontWeight: '800',
    fontSize: 12.5,
    marginBottom: 8,
    marginLeft: 2,
  },
  inputContainer: {
    marginBottom: 18,
  },
  previewWrapper: {
    marginBottom: 18,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Theme.colors.border,
    overflow: 'hidden',
    height: 160,
    backgroundColor: Theme.colors.pillBg,
  },
  uploadFileBtn: {
    backgroundColor: Theme.colors.pillBg,
    paddingVertical: 11,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    marginBottom: 16,
  },
  uploadFileBtnText: { color: Theme.colors.text, fontWeight: '800', fontSize: 12 },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  textAreaContainer: {
    minHeight: 160,
  },
  input: {
    color: Theme.colors.text,
    padding: 14,
    fontSize: 14.5,
  },
  textArea: {
    minHeight: 160,
    textAlignVertical: 'top',
  },
  postButtonContainer: {
    marginTop: 8,
  },
  postButton: {
    padding: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.colors.primary,
  },
  postButtonText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14,
    fontFamily: 'monospace',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  tagPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Theme.colors.border,
    backgroundColor: Theme.colors.pillBg,
  },
  activeTagPill: {
    backgroundColor: Theme.colors.primary,
    borderColor: Theme.colors.primary,
  },
  tagPillText: {
    fontSize: 12,
    color: Theme.colors.textLight,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  activeTagPillText: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
});
