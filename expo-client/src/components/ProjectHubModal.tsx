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

const ROADMAP_STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  planned: { label: '예정', color: '#A855F7', bg: 'rgba(168, 85, 247, 0.16)' },
  in_progress: { label: '개발 중', color: '#00E5FF', bg: 'rgba(0, 229, 255, 0.16)' },
  shipped: { label: '완료', color: '#22C55E', bg: 'rgba(34, 197, 94, 0.16)' },
};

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

  // Privacy / Invite Code Gate
  const [privateGate, setPrivateGate] = useState<{ error: string; requiresCode: boolean } | null>(null);
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [ownerIsPrivate, setOwnerIsPrivate] = useState(false);
  const [ownerAccessCode, setOwnerAccessCode] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  // Roadmap
  const [roadmapTitle, setRoadmapTitle] = useState('');
  const [roadmapDesc, setRoadmapDesc] = useState('');
  const [addingRoadmap, setAddingRoadmap] = useState(false);

  // Wave 13: Team Members
  const [inviteMemberName, setInviteMemberName] = useState('');
  const [inviteMemberRole, setInviteMemberRole] = useState('프로그래머');
  const [invitingMember, setInvitingMember] = useState(false);

  // Wave 10 & 11: Detail Tabs + Releases + Creator Analytics + In-Game News API
  const [detailTab, setDetailTab] = useState<'overview' | 'releases' | 'analytics' | 'ingame'>('overview');
  const [ingameEngine, setIngameEngine] = useState<'Unity' | 'Godot'>('Unity');
  const [copiedIngameKey, setCopiedIngameKey] = useState<'url' | 'code' | null>(null);
  const [relVersion, setRelVersion] = useState('');
  const [relChannel, setRelChannel] = useState<'alpha' | 'beta' | 'demo' | 'release'>('alpha');
  const [relChangelog, setRelChangelog] = useState('');
  const [relBuildUrl, setRelBuildUrl] = useState('');
  const [publishingRelease, setPublishingRelease] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [analyticsData, setAnalyticsData] = useState<any | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [copiedPatchId, setCopiedPatchId] = useState<string | null>(null);

  // Guestbook & Share
  const [guestMsg, setGuestMsg] = useState('');
  const [submittingGuest, setSubmittingGuest] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const loadProjects = () => {
    setLoadingList(true);
    ApiClient.getProjects()
      .then(setProjects)
      .catch(() => {})
      .finally(() => setLoadingList(false));
  };

  const loadDetail = (title: string, code?: string) => {
    setLoadingDetail(true);
    setPrivateGate(null);
    setSettingsMsg(null);
    setDetailTab('overview');
    setAnalyticsData(null);
    ApiClient.getProjectDetail(title, code)
      .then((res) => {
        setDetailData(res);
        setOwnerIsPrivate(Boolean(res?.project?.is_private));
        setOwnerAccessCode(String(res?.project?.access_code || ''));
        if (res?.project?.is_owner) {
          setLoadingAnalytics(true);
          ApiClient.getProjectAnalytics(title)
            .then(setAnalyticsData)
            .catch(() => {})
            .finally(() => setLoadingAnalytics(false));
        }
      })
      .catch((err: any) => {
        setDetailData(null);
        if (err?.isPrivate) {
          setPrivateGate({ error: err.message, requiresCode: Boolean(err.requiresCode) });
        }
      })
      .finally(() => setLoadingDetail(false));
  };

  useEffect(() => {
    if (!visible) return;
    setSelectedTitle(initialProjectTitle || null);
    setAccessCodeInput('');
    setPrivateGate(null);
    loadProjects();
  }, [visible, initialProjectTitle]);

  useEffect(() => {
    if (!visible || !selectedTitle) {
      setDetailData(null);
      setPrivateGate(null);
      return;
    }
    loadDetail(selectedTitle);
  }, [visible, selectedTitle]);

  const handleCopyShareLink = (title: string) => {
    const shareUrl = `https://gamedev-platform-expo-client.vercel.app/?project=${encodeURIComponent(title)}`;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleSavePrivacy = async () => {
    if (!selectedTitle || savingSettings) return;
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const res = await ApiClient.updateProjectSettings(selectedTitle, {
        is_private: ownerIsPrivate,
        access_code: ownerAccessCode.trim(),
      });
      setDetailData((prev: any) =>
        prev ? { ...prev, project: { ...prev.project, is_private: res.is_private, access_code: res.access_code } } : prev
      );
      setSettingsMsg(res.is_private ? '🔒 비공개로 전환되었습니다. (제작자·초대코드만 열람)' : '🌐 전체 공개로 전환되었습니다.');
      loadProjects();
    } catch (e: any) {
      setSettingsMsg(`⚠️ ${e?.message || '저장 실패'}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddRoadmap = async () => {
    if (!selectedTitle || !roadmapTitle.trim() || addingRoadmap) return;
    setAddingRoadmap(true);
    try {
      const updated = await ApiClient.createProjectRoadmapItem(selectedTitle, {
        title: roadmapTitle.trim(),
        description: roadmapDesc.trim() || undefined,
        status: 'planned',
      });
      setDetailData((prev: any) => (prev ? { ...prev, roadmap: updated } : prev));
      setRoadmapTitle('');
      setRoadmapDesc('');
    } catch {} finally {
      setAddingRoadmap(false);
    }
  };

  const handleToggleRoadmapUpvote = async (itemId: string) => {
    if (!selectedTitle) return;
    const voterKey = username || ApiClient.getClientVoterKey();
    try {
      const updated = await ApiClient.upvoteProjectRoadmapItem(selectedTitle, itemId, voterKey);
      setDetailData((prev: any) => (prev ? { ...prev, roadmap: updated } : prev));
    } catch {}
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

  const voterKey = username || ApiClient.getClientVoterKey();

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
                  공개된 프로젝트가 아직 없습니다. 글쓰기에서 프로젝트명을 입력하면 전용 미니 홈페이지가 자동 생성됩니다!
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
                        borderColor: p.is_private ? '#F59E0B' : Theme.colors.border,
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
                            {p.is_private ? '🔒 ' : ''}{p.title}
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
                          {p.is_private && (
                            <View style={{ backgroundColor: 'rgba(245, 158, 11, 0.16)', borderWidth: 1, borderColor: '#F59E0B', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                              <Text style={{ fontSize: 10, fontWeight: '900', color: '#FBBF24' }}>🔒 비공개 (나만/초대코드)</Text>
                            </View>
                          )}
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
            ) : privateGate ? (
              <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1.5, borderColor: '#F59E0B', borderRadius: 12, padding: 20, gap: 12, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>
                  🔒 비공개 프로젝트입니다
                </Text>
                <Text style={{ fontSize: 13, color: Theme.colors.textLight, textAlign: 'center' }}>
                  {privateGate.error}
                </Text>
                {privateGate.requiresCode && (
                  <View style={{ flexDirection: 'row', gap: 8, width: '100%', maxWidth: 380 }}>
                    <TextInput
                      style={{ flex: 1, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13 }}
                      value={accessCodeInput}
                      onChangeText={setAccessCodeInput}
                      placeholder="초대 코드 입력..."
                      placeholderTextColor={Theme.colors.textLight}
                    />
                    <TouchableOpacity
                      onPress={() => loadDetail(selectedTitle, accessCodeInput)}
                      style={{ backgroundColor: '#F59E0B', paddingHorizontal: 14, borderRadius: 6, justifyContent: 'center' }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>🔓 열람</Text>
                    </TouchableOpacity>
                  </View>
                )}
                {!username && onAuthClick && (
                  <TouchableOpacity
                    onPress={() => {
                      onClose();
                      onAuthClick();
                    }}
                    style={{ backgroundColor: '#00E5FF', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8 }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>제작자 계정으로 로그인</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : !detailData?.project ? (
              <Text style={{ color: Theme.colors.textLight, padding: 20 }}>프로젝트 정보를 불러올 수 없습니다.</Text>
            ) : (
              <>
                {/* Hero Banner */}
                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: detailData.project.is_private ? '#F59E0B' : Theme.colors.border, borderRadius: 12, overflow: 'hidden' }}>
                  {detailData.project.cover_image ? (
                    <Image source={{ uri: detailData.project.cover_image }} style={{ width: '100%', height: 210 }} resizeMode="cover" />
                  ) : null}
                  <View style={{ padding: 14, gap: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <View>
                        <Text style={{ fontSize: 19, fontWeight: '900', color: Theme.colors.text }}>
                          {detailData.project.is_private ? '🔒 ' : ''}{detailData.project.title}
                        </Text>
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

                    {/* 👥 Wave 13 Feature 5: Project Team Credits & Member Access */}
                    <View style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10, gap: 7 }}>
                      <Text style={{ fontSize: 11, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                        👥 프로젝트 공동 제작 팀 크레딧 ({1 + (detailData.members?.length || 0)}명)
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        <View style={{ backgroundColor: 'rgba(255, 107, 44, 0.16)', borderWidth: 1, borderColor: '#FF6B2C', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 5 }}>
                          <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#FB923C', fontFamily: 'monospace' }}>
                            👑 @{detailData.project.author} [총괄 리더]
                          </Text>
                        </View>
                        {(detailData.members || []).map((m: any) => (
                          <View key={m.member_username} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0, 229, 255, 0.12)', borderWidth: 1, borderColor: '#00E5FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 5 }}>
                            <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#00E5FF', fontFamily: 'monospace' }}>
                              @{m.member_username} [{m.role}]
                            </Text>
                            {detailData.project.is_owner && (
                              <TouchableOpacity
                                onPress={async () => {
                                  if (!selectedTitle) return;
                                  const updated = await ApiClient.removeProjectMember(selectedTitle, m.member_username);
                                  setDetailData((prev: any) => (prev ? { ...prev, members: updated } : prev));
                                }}
                              >
                                <Text style={{ fontSize: 10, color: '#F43F5E', fontWeight: '900' }}>✕</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        ))}
                      </View>
                      {detailData.project.is_owner && (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                          <TextInput
                            style={{ flex: 1, minWidth: 135, backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 5, fontSize: 11.5 }}
                            value={inviteMemberName}
                            onChangeText={setInviteMemberName}
                            placeholder="팀원 @닉네임 (비공개도 바로 열람)"
                            placeholderTextColor={Theme.colors.textLight}
                            autoCapitalize="none"
                          />
                          <TextInput
                            style={{ width: 105, backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 5, fontSize: 11.5 }}
                            value={inviteMemberRole}
                            onChangeText={setInviteMemberRole}
                            placeholder="역할"
                            placeholderTextColor={Theme.colors.textLight}
                          />
                          <TouchableOpacity
                            disabled={invitingMember}
                            onPress={async () => {
                              if (!selectedTitle || !inviteMemberName.trim() || invitingMember) return;
                              setInvitingMember(true);
                              try {
                                const updated = await ApiClient.addProjectMember(selectedTitle, inviteMemberName.trim(), inviteMemberRole.trim() || '팀원');
                                setDetailData((prev: any) => (prev ? { ...prev, members: updated } : prev));
                                setInviteMemberName('');
                              } catch {} finally {
                                setInvitingMember(false);
                              }
                            }}
                            style={{ backgroundColor: '#00E5FF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, justifyContent: 'center' }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                              {invitingMember ? '추가 중...' : '+ 팀원 등록'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>

                    {/* Owner-only Privacy & Invite Code Settings */}
                    {detailData.project.is_owner && (
                      <View style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: ownerIsPrivate ? '#F59E0B' : Theme.colors.border, borderRadius: 8, padding: 10, gap: 8 }}>
                        <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>
                          🔐 프로젝트 공개 / 프라이버시 설정 (제작자 전용)
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                          <TouchableOpacity
                            onPress={() => setOwnerIsPrivate(false)}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: !ownerIsPrivate ? '#22C55E' : Theme.colors.border,
                              backgroundColor: !ownerIsPrivate ? 'rgba(34, 197, 94, 0.16)' : Theme.colors.background,
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: !ownerIsPrivate ? '#4ADE80' : Theme.colors.textLight }}>
                              🌐 전체 공개
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setOwnerIsPrivate(true)}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: ownerIsPrivate ? '#F59E0B' : Theme.colors.border,
                              backgroundColor: ownerIsPrivate ? 'rgba(245, 158, 11, 0.18)' : Theme.colors.background,
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: ownerIsPrivate ? '#FBBF24' : Theme.colors.textLight }}>
                              🔒 비공개 (나만/초대코드)
                            </Text>
                          </TouchableOpacity>
                          {ownerIsPrivate && (
                            <TextInput
                              style={{ flex: 1, minWidth: 160, backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5, fontSize: 12 }}
                              value={ownerAccessCode}
                              onChangeText={setOwnerAccessCode}
                              placeholder="팀원·테스터 초대 코드 (선택)"
                              placeholderTextColor={Theme.colors.textLight}
                            />
                          )}
                          <TouchableOpacity
                            onPress={handleSavePrivacy}
                            disabled={savingSettings}
                            style={{ backgroundColor: '#00E5FF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                              {savingSettings ? '저장 중...' : '설정 저장'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                        {settingsMsg ? <Text style={{ fontSize: 11, fontWeight: '700', color: '#22C55E' }}>{settingsMsg}</Text> : null}
                      </View>
                    )}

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

                {/* Wave 10: Project Detail 3-Tab Switcher */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {([
                    { k: 'overview', l: '🏠 개요 · 로드맵 · 타임라인' },
                    { k: 'releases', l: `📦 빌드 릴리즈 (${detailData.releases?.length || 0})` },
                    { k: 'ingame', l: '📡 인게임 패치노트 API' },
                    ...(detailData.project.is_owner ? [{ k: 'analytics', l: '📊 크리에이터 통계' }] : []),
                  ] as Array<{ k: 'overview' | 'releases' | 'analytics' | 'ingame'; l: string }>).map((t) => {
                    const active = detailTab === t.k;
                    return (
                      <TouchableOpacity
                        key={t.k}
                        onPress={() => setDetailTab(t.k)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: active ? '#A855F7' : Theme.colors.border,
                          backgroundColor: active ? 'rgba(168, 85, 247, 0.2)' : Theme.colors.background,
                        }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#E9D5FF' : Theme.colors.textLight }}>
                          {t.l}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {detailTab === 'releases' ? (
                  <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: '#00E5FF', borderRadius: 12, padding: 14, gap: 12 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                      📦 버전별 릴리즈 노트 & 빌드 아카이브 (새 배포 시 팔로워 자동 알림)
                    </Text>

                    {detailData.project.is_owner && (
                      <View style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10, gap: 8 }}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                          <TextInput
                            style={{ width: 140, backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                            value={relVersion}
                            onChangeText={setRelVersion}
                            placeholder="버전 (예: v0.3.0)"
                            placeholderTextColor={Theme.colors.textLight}
                          />
                          {(['alpha', 'beta', 'demo', 'release'] as const).map((ch) => (
                            <TouchableOpacity
                              key={ch}
                              onPress={() => setRelChannel(ch)}
                              style={{
                                paddingHorizontal: 9,
                                paddingVertical: 5,
                                borderRadius: 5,
                                borderWidth: 1,
                                borderColor: relChannel === ch ? '#00E5FF' : Theme.colors.border,
                                backgroundColor: relChannel === ch ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.background,
                              }}
                            >
                              <Text style={{ fontSize: 10.5, fontWeight: '800', color: relChannel === ch ? '#00E5FF' : Theme.colors.textLight, fontFamily: 'monospace' }}>
                                {ch.toUpperCase()}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <TextInput
                          style={{ backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                          value={relBuildUrl}
                          onChangeText={setRelBuildUrl}
                          placeholder="빌드 다운로드 / WebGL 데모 URL (선택)"
                          placeholderTextColor={Theme.colors.textLight}
                          autoCapitalize="none"
                        />
                        <TextInput
                          style={{ backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, minHeight: 56 }}
                          multiline
                          value={relChangelog}
                          onChangeText={setRelChangelog}
                          placeholder="이번 버전 패치 노트 및 개선 사항..."
                          placeholderTextColor={Theme.colors.textLight}
                        />
                        {releaseError ? <Text style={{ fontSize: 11, color: '#F43F5E', fontWeight: '700' }}>⚠️ {releaseError}</Text> : null}
                        <TouchableOpacity
                          disabled={publishingRelease}
                          onPress={async () => {
                            if (!selectedTitle || publishingRelease) return;
                            setReleaseError(null);
                            setPublishingRelease(true);
                            try {
                              const updated = await ApiClient.createProjectRelease(selectedTitle, {
                                version: relVersion.trim(),
                                channel: relChannel,
                                changelog: relChangelog.trim(),
                                build_url: relBuildUrl.trim() || undefined,
                              });
                              setDetailData((prev: any) => (prev ? { ...prev, releases: updated } : prev));
                              setRelVersion('');
                              setRelChangelog('');
                              setRelBuildUrl('');
                            } catch (e: any) {
                              setReleaseError(e?.message || '릴리즈 등록 실패');
                            } finally {
                              setPublishingRelease(false);
                            }
                          }}
                          style={{ backgroundColor: '#22C55E', paddingVertical: 8, borderRadius: 6, alignItems: 'center' }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                            {publishingRelease ? '배포 등록 중...' : '🚀 새 빌드 릴리즈 등록 & 팔로워 알림 발송'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {(detailData.releases || []).length === 0 ? (
                      <Text style={{ fontSize: 12, color: Theme.colors.textLight }}>등록된 빌드 릴리즈가 없습니다.</Text>
                    ) : (
                      (detailData.releases || []).map((rel: any) => {
                        const chColor = rel.channel === 'release' ? '#22C55E' : rel.channel === 'demo' ? '#00E5FF' : rel.channel === 'beta' ? '#A855F7' : '#F59E0B';
                        return (
                          <View key={rel.id} style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 9, padding: 11, gap: 6 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                                <View style={{ borderWidth: 1, borderColor: chColor, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                                  <Text style={{ fontSize: 10, fontWeight: '900', color: chColor, fontFamily: 'monospace' }}>
                                    {String(rel.channel || 'alpha').toUpperCase()}
                                  </Text>
                                </View>
                                <Text style={{ fontSize: 14, fontWeight: '900', color: Theme.colors.text, fontFamily: 'monospace' }}>
                                  {rel.version}
                                </Text>
                              </View>
                              <Text style={{ fontSize: 10.5, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                                @{rel.author} • {String(rel.created_at || '').slice(0, 10)}
                              </Text>
                            </View>
                            <Text style={{ fontSize: 12, color: Theme.colors.textLight, lineHeight: 18 }}>{rel.changelog}</Text>
                            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                              {rel.build_url ? (
                                <TouchableOpacity
                                  onPress={() => Linking.openURL(rel.build_url)}
                                  style={{ backgroundColor: '#00E5FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 5 }}
                                >
                                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>▶ 빌드 실행/다운로드 ↗</Text>
                                </TouchableOpacity>
                              ) : null}
                              <TouchableOpacity
                                onPress={() => {
                                  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
                                    navigator.clipboard.writeText(`[${rel.version}] ${rel.changelog}`).catch(() => {});
                                  }
                                  setCopiedPatchId(rel.id);
                                  setTimeout(() => setCopiedPatchId((p) => (p === rel.id ? null : p)), 1500);
                                }}
                                style={{ borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 5 }}
                              >
                                <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.textLight }}>
                                  {copiedPatchId === rel.id ? '✅ 복사됨' : '📋 패치노트 복사'}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        );
                      })
                    )}
                  </View>
                ) : detailTab === 'analytics' && detailData.project.is_owner ? (
                  <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: '#22C55E', borderRadius: 12, padding: 14, gap: 12 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#4ADE80', fontFamily: 'monospace' }}>
                      📊 CREATOR_ANALYTICS // 제작자 전용 프로젝트 성과 대시보드
                    </Text>
                    {loadingAnalytics || !analyticsData ? (
                      <ActivityIndicator size="small" color="#22C55E" />
                    ) : (
                      <>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                          {[
                            { label: '누적 조회수', val: `${analyticsData.totalViews}`, color: '#00E5FF' },
                            { label: 'Steam 위시 전환', val: `${analyticsData.totalWishlistClicks}회 (${analyticsData.wishlistCtrPct}%)`, color: '#66C0F4' },
                            { label: '데모 플레이', val: `${analyticsData.totalDemoPlays}회 (평균 ${analyticsData.avgDemoPlaySec}s)`, color: '#F59E0B' },
                            { label: 'QA 해결률', val: `${analyticsData.qaFixed}/${analyticsData.qaTotal} (${analyticsData.qaResolveRatePct}%)`, color: '#22C55E' },
                            { label: '크리에이터 팔로워', val: `${analyticsData.followerCount}명`, color: '#A855F7' },
                          ].map((kpi) => (
                            <View key={kpi.label} style={{ flexGrow: 1, flexBasis: 145, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: kpi.color, borderRadius: 8, padding: 10 }}>
                              <Text style={{ fontSize: 10.5, color: Theme.colors.textLight, fontFamily: 'monospace' }}>{kpi.label}</Text>
                              <Text style={{ fontSize: 14.5, fontWeight: '900', color: kpi.color, marginTop: 4, fontFamily: 'monospace' }}>{kpi.val}</Text>
                            </View>
                          ))}
                        </View>

                        <View style={{ gap: 6 }}>
                          <Text style={{ fontSize: 12, fontWeight: '900', color: Theme.colors.text, fontFamily: 'monospace' }}>
                            📈 에피소드별 조회/찜/데모 성과
                          </Text>
                          {(analyticsData.perPostMetrics || []).map((m: any) => {
                            const maxViews = Math.max(1, ...(analyticsData.perPostMetrics || []).map((x: any) => Number(x.views || 0)));
                            const barPct = Math.max(8, Math.round((Number(m.views || 0) / maxViews) * 100));
                            return (
                              <View key={m.id} style={{ gap: 3 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                                  <Text numberOfLines={1} style={{ fontSize: 11.5, fontWeight: '700', color: Theme.colors.text, flex: 1 }}>{m.title}</Text>
                                  <Text style={{ fontSize: 10.5, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                                    👁 {m.views} · ♥ {m.likes} · 찜 {m.wishlistClicks} · ▶ {m.demoPlays}
                                  </Text>
                                </View>
                                <View style={{ height: 6, backgroundColor: Theme.colors.pillBg, borderRadius: 3, overflow: 'hidden' }}>
                                  <View style={{ width: `${barPct}%`, height: '100%', backgroundColor: '#00E5FF' }} />
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      </>
                    )}
                  </View>
                ) : detailTab === 'ingame' ? (() => {
                  const codeSuffix =
                    detailData.project.is_private && detailData.project.access_code
                      ? `?code=${encodeURIComponent(detailData.project.access_code)}`
                      : '';
                  const newsApiUrl = `https://gamedev-platform.onrender.com/api/public/projects/${encodeURIComponent(detailData.project.title)}/news.json${codeSuffix}`;
                  const snippet =
                    ingameEngine === 'Unity'
                      ? `// UnityWebRequest — 타이틀 화면에 DevGround 최신 패치노트 바로 띄우기\nIEnumerator LoadDevGroundNews() {\n    using var req = UnityEngine.Networking.UnityWebRequest.Get("${newsApiUrl}");\n    yield return req.SendWebRequest();\n    if (req.result == UnityEngine.Networking.UnityWebRequest.Result.Success) {\n        Debug.Log("DevGround News JSON: " + req.downloadHandler.text);\n    }\n}`
                      : `# Godot 4 HTTPRequest — 타이틀 화면에 DevGround 최신 패치노트 바로 띄우기\nfunc _ready():\n    var http = HTTPRequest.new()\n    add_child(http)\n    http.request_completed.connect(func(_res, _code, _hdrs, body):\n        var data = JSON.parse_string(body.get_string_from_utf8())\n        print("Latest Release: ", data.get("latest_release"))\n    )\n    http.request("${newsApiUrl}")`;

                  return (
                    <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: '#00E5FF', borderRadius: 12, padding: 14, gap: 12 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                        📡 IN_GAME_NEWS_API // 게임 타이틀 화면 실시간 패치노트 연동
                      </Text>
                      <Text style={{ fontSize: 12, color: Theme.colors.textLight, lineHeight: 18 }}>
                        프로젝트 허브에 빌드 릴리즈나 개발일지를 올리면 아래 공개 JSON 피드가 자동 갱신됩니다. 게임 클라이언트에서 바로 호출해 인게임 공지창으로 쓰세요.
                      </Text>

                      <View style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10, gap: 8 }}>
                        <Text selectable style={{ fontSize: 11.5, color: '#00E5FF', fontFamily: 'monospace' }}>{newsApiUrl}</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                          <TouchableOpacity
                            onPress={() => {
                              if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
                                navigator.clipboard.writeText(newsApiUrl).catch(() => {});
                              }
                              setCopiedIngameKey('url');
                              setTimeout(() => setCopiedIngameKey(null), 1600);
                            }}
                            style={{ backgroundColor: copiedIngameKey === 'url' ? '#22C55E' : '#00E5FF', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 6 }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                              {copiedIngameKey === 'url' ? '✅ API URL 복사됨' : '📋 API 주소 복사'}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => Linking.openURL(newsApiUrl)}
                            style={{ borderWidth: 1, borderColor: '#00E5FF', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 6 }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#00E5FF', fontFamily: 'monospace' }}>↗ JSON 라이브 보기</Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {(['Unity', 'Godot'] as const).map((eng) => (
                          <TouchableOpacity
                            key={eng}
                            onPress={() => setIngameEngine(eng)}
                            style={{
                              paddingHorizontal: 11,
                              paddingVertical: 6,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: ingameEngine === eng ? '#A855F7' : Theme.colors.border,
                              backgroundColor: ingameEngine === eng ? 'rgba(168, 85, 247, 0.2)' : Theme.colors.surface,
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: ingameEngine === eng ? '#E9D5FF' : Theme.colors.textLight }}>
                              {eng === 'Unity' ? 'Unity (C#)' : 'Godot 4 (GDScript)'}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <View style={{ backgroundColor: '#090B10', borderWidth: 1, borderColor: '#273244', borderRadius: 8, padding: 11 }}>
                        <Text selectable style={{ fontSize: 11, color: '#A5F3FC', fontFamily: 'monospace', lineHeight: 16 }}>
                          {snippet}
                        </Text>
                      </View>

                      <TouchableOpacity
                        onPress={() => {
                          if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
                            navigator.clipboard.writeText(snippet).catch(() => {});
                          }
                          setCopiedIngameKey('code');
                          setTimeout(() => setCopiedIngameKey(null), 1600);
                        }}
                        style={{ backgroundColor: copiedIngameKey === 'code' ? '#22C55E' : '#A855F7', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>
                          {copiedIngameKey === 'code' ? '✅ 연동 스니펫 복사 완료!' : `📋 ${ingameEngine} 인게임 뉴스 연동 코드 복사`}
                        </Text>
                      </TouchableOpacity>

                      {/* 🏷️ Wave 12 Feature 3: Dynamic SVG Badge for GitHub README / Notion */}
                      {(() => {
                        const svgUrl = `https://gamedev-platform.onrender.com/api/embed/project/${encodeURIComponent(detailData.project.title)}.svg${codeSuffix}`;
                        const mdBadge = `[![DevGround](${svgUrl})](https://gamedev-platform-expo-client.vercel.app/?project=${encodeURIComponent(detailData.project.title)})`;
                        return (
                          <View style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: '#A855F7', borderRadius: 8, padding: 10, gap: 6 }}>
                            <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#C084FC', fontFamily: 'monospace' }}>
                              🏷️ GitHub README · 노션 실시간 SVG 상태 배지
                            </Text>
                            <Text selectable style={{ fontSize: 10.5, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                              {mdBadge}
                            </Text>
                            <TouchableOpacity
                              onPress={() => {
                                if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
                                  navigator.clipboard.writeText(mdBadge).catch(() => {});
                                }
                                setCopiedIngameKey('url');
                                setTimeout(() => setCopiedIngameKey(null), 1600);
                              }}
                              style={{ backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#A855F7', paddingVertical: 7, borderRadius: 6, alignItems: 'center' }}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '800', color: '#E9D5FF', fontFamily: 'monospace' }}>
                                📋 GitHub README 마크다운 배지 복사
                              </Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })()}
                    </View>
                  );
                })() : (
                  <>
                {/* 🗺️ Wave 9 Feature 4: Public Roadmap & Fan Upvote */}
                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: '#00E5FF', borderRadius: 12, padding: 14, gap: 10 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                    🗺️ 개발 로드맵 & 팬 기대 기능 투표 (▲ Upvote)
                  </Text>

                  {detailData.project.is_owner && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      <TextInput
                        style={{ flex: 1, minWidth: 180, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                        value={roadmapTitle}
                        onChangeText={setRoadmapTitle}
                        placeholder="새 로드맵 기능 (예: 코옵 멀티플레이 추가)"
                        placeholderTextColor={Theme.colors.textLight}
                      />
                      <TextInput
                        style={{ flex: 1, minWidth: 180, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                        value={roadmapDesc}
                        onChangeText={setRoadmapDesc}
                        placeholder="간단 설명 (선택)"
                        placeholderTextColor={Theme.colors.textLight}
                      />
                      <TouchableOpacity
                        onPress={handleAddRoadmap}
                        disabled={addingRoadmap}
                        style={{ backgroundColor: '#00E5FF', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 6, justifyContent: 'center' }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                          {addingRoadmap ? '추가 중...' : '+ 항목 추가'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {(detailData.roadmap || []).length === 0 ? (
                    <Text style={{ fontSize: 12, color: Theme.colors.textLight }}>
                      아직 등록된 로드맵 항목이 없습니다.
                    </Text>
                  ) : (
                    (detailData.roadmap || []).map((rm: any) => {
                      const st = ROADMAP_STATUS_META[rm.status] || ROADMAP_STATUS_META.planned;
                      const voted = Array.isArray(rm.voters) && rm.voters.includes(voterKey);
                      return (
                        <View
                          key={rm.id}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            backgroundColor: Theme.colors.surface,
                            borderWidth: 1,
                            borderColor: Theme.colors.border,
                            borderRadius: 8,
                            padding: 10,
                            gap: 10,
                          }}
                        >
                          <TouchableOpacity
                            onPress={() => handleToggleRoadmapUpvote(rm.id)}
                            style={{
                              minWidth: 52,
                              paddingVertical: 6,
                              paddingHorizontal: 8,
                              borderRadius: 7,
                              borderWidth: 1.5,
                              borderColor: voted ? '#00E5FF' : Theme.colors.border,
                              backgroundColor: voted ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.background,
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '900', color: voted ? '#00E5FF' : Theme.colors.textLight }}>▲</Text>
                            <Text style={{ fontSize: 11.5, fontWeight: '900', color: voted ? '#00E5FF' : Theme.colors.text, fontFamily: 'monospace' }}>
                              {rm.votes || 0}
                            </Text>
                          </TouchableOpacity>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <View style={{ backgroundColor: st.bg, borderWidth: 1, borderColor: st.color, paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 4 }}>
                                <Text style={{ fontSize: 10, fontWeight: '900', color: st.color, fontFamily: 'monospace' }}>{st.label}</Text>
                              </View>
                              <Text style={{ fontSize: 13, fontWeight: '800', color: Theme.colors.text }}>{rm.title}</Text>
                            </View>
                            {rm.description ? (
                              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 3 }}>{rm.description}</Text>
                            ) : null}
                          </View>
                          {detailData.project.is_owner && (
                            <View style={{ flexDirection: 'row', gap: 4 }}>
                              {(['planned', 'in_progress', 'shipped'] as const).map((nextSt) => (
                                <TouchableOpacity
                                  key={nextSt}
                                  onPress={async () => {
                                    const updated = await ApiClient.updateProjectRoadmapStatus(selectedTitle, rm.id, nextSt);
                                    setDetailData((prev: any) => (prev ? { ...prev, roadmap: updated } : prev));
                                  }}
                                  style={{
                                    paddingHorizontal: 6,
                                    paddingVertical: 3,
                                    borderRadius: 4,
                                    borderWidth: 1,
                                    borderColor: rm.status === nextSt ? ROADMAP_STATUS_META[nextSt].color : Theme.colors.border,
                                  }}
                                >
                                  <Text style={{ fontSize: 9.5, fontWeight: '800', color: ROADMAP_STATUS_META[nextSt].color }}>
                                    {ROADMAP_STATUS_META[nextSt].label}
                                  </Text>
                                </TouchableOpacity>
                              ))}
                            </View>
                          )}
                        </View>
                      );
                    })
                  )}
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
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
