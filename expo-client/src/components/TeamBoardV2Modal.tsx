import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Linking } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  username?: string | null;
  onClose: () => void;
  onAuthClick?: () => void;
  onAuthorClick?: (author: string) => void;
}

const ROLES = ['전체', '프로그래머', '2D 도트', '3D 모델러', '사운드', '기획'] as const;
const COMPS = ['전체', '수익배분', '48H 게임잼', '포트폴리오', '유급/외주'] as const;

const APP_STATUS_META: Record<string, { label: string; color: string }> = {
  PENDING: { label: '검토중', color: '#F59E0B' },
  ACCEPTED: { label: '✅ 승인됨', color: '#22C55E' },
  HOLD: { label: '⏸ 보류', color: '#00E5FF' },
  REJECTED: { label: '❌ 거절', color: '#F43F5E' },
};

export const TeamBoardV2Modal: React.FC<Props> = ({
  visible,
  username,
  onClose,
  onAuthClick,
  onAuthorClick,
}) => {
  const [roleFilter, setRoleFilter] = useState<string>('전체');
  const [compFilter, setCompFilter] = useState<string>('전체');
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [projTitle, setProjTitle] = useState('');
  const [engine, setEngine] = useState('Unity 6');
  const [roleNeeded, setRoleNeeded] = useState('2D 도트/애니메이션');
  const [compensation, setCompensation] = useState('수익배분(Rev-Share)');
  const [summary, setSummary] = useState('');
  const [contactUrl, setContactUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [applyTargetId, setApplyTargetId] = useState<string | null>(null);
  const [applyRole, setApplyRole] = useState('');
  const [applyMsg, setApplyMsg] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const list = await ApiClient.getTeamBoardV2({ role: roleFilter, compensation: compFilter });
      setPosts(list);
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) loadPosts();
  }, [visible, roleFilter, compFilter]);

  const handleCreate = async () => {
    if (!username) {
      onAuthClick?.();
      return;
    }
    if (!projTitle.trim() || !summary.trim() || submitting) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      const updated = await ApiClient.createTeamBoardV2({
        project_title: projTitle.trim(),
        author: username,
        engine,
        role_needed: roleNeeded,
        compensation,
        summary: summary.trim(),
        contact_url: contactUrl.trim() || undefined,
      });
      setPosts(updated);
      setCreateOpen(false);
      setProjTitle('');
      setSummary('');
      setContactUrl('');
    } catch (e: any) {
      setFeedback(`⚠️ ${e?.message || '등록 실패'}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApply = async (post: any) => {
    if (!username) {
      onAuthClick?.();
      return;
    }
    if (!applyMsg.trim() || applyingId) return;
    setFeedback(null);
    setApplyingId(post.id);
    try {
      const res = await ApiClient.applyTeamBoardV2(post.id, {
        applicant: username,
        role: applyRole.trim() || post.role_needed,
        message: applyMsg.trim(),
      });
      if (res?.post) {
        setPosts((prev) => prev.map((p) => (p.id === post.id ? res.post : p)));
      }
      setApplyTargetId(null);
      setApplyRole('');
      setApplyMsg('');
      setFeedback('✅ DevGround 포트폴리오 요약 카드와 함께 지원서가 발송되었습니다!');
    } catch (e: any) {
      setFeedback(`⚠️ ${e?.message || '지원 실패'}`);
    } finally {
      setApplyingId(null);
    }
  };

  const handleDecision = async (postId: string, appId: string, status: 'ACCEPTED' | 'HOLD' | 'REJECTED') => {
    try {
      const res = await ApiClient.updateTeamAppStatusV2(postId, appId, status);
      if (res?.post) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      }
    } catch {}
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
            borderColor: '#22C55E',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Theme.colors.background, borderBottomWidth: 1, borderBottomColor: Theme.colors.border }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#4ADE80', fontFamily: 'monospace' }}>
                🤝 TEAM_BUILDING_2.0 // 역할·보상 필터 & 포트폴리오 자동 첨부 팀 모집
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                지원 시 DevGround 개발일지·에셋·활동일수가 자동 첨부되며, 팀장이 즉시 승인·보류를 결정할 수 있습니다.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {/* Filters & Create */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <Text style={{ fontSize: 11, fontWeight: '900', color: Theme.colors.textLight }}>직군:</Text>
                  {ROLES.map((r) => (
                    <TouchableOpacity
                      key={r}
                      onPress={() => setRoleFilter(r)}
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 5,
                        borderWidth: 1,
                        borderColor: roleFilter === r ? '#00E5FF' : Theme.colors.border,
                        backgroundColor: roleFilter === r ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.background,
                      }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: roleFilter === r ? '#00E5FF' : Theme.colors.textLight }}>{r}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity
                  onPress={() => setCreateOpen((v) => !v)}
                  style={{ backgroundColor: '#22C55E', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 7 }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                    {createOpen ? '닫기 ▲' : '+ 팀원 모집 등록'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: Theme.colors.textLight }}>보상:</Text>
                {COMPS.map((c) => (
                  <TouchableOpacity
                    key={c}
                    onPress={() => setCompFilter(c)}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: 5,
                      borderWidth: 1,
                      borderColor: compFilter === c ? '#22C55E' : Theme.colors.border,
                      backgroundColor: compFilter === c ? 'rgba(34, 197, 94, 0.16)' : Theme.colors.background,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: compFilter === c ? '#4ADE80' : Theme.colors.textLight }}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {feedback ? (
              <Text style={{ fontSize: 12, fontWeight: '800', color: feedback.startsWith('⚠️') ? '#F43F5E' : '#22C55E' }}>
                {feedback}
              </Text>
            ) : null}

            {createOpen && (
              <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: '#22C55E', borderRadius: 10, padding: 12, gap: 8 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <TextInput
                    style={{ flex: 1, minWidth: 200, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 }}
                    value={projTitle}
                    onChangeText={setProjTitle}
                    placeholder="프로젝트/팀 이름..."
                    placeholderTextColor={Theme.colors.textLight}
                  />
                  <TextInput
                    style={{ width: 150, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 }}
                    value={roleNeeded}
                    onChangeText={setRoleNeeded}
                    placeholder="필요 직군"
                    placeholderTextColor={Theme.colors.textLight}
                  />
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {(['Unity 6', 'Godot 4', 'Unreal 5'] as const).map((eng) => (
                    <TouchableOpacity
                      key={eng}
                      onPress={() => setEngine(eng)}
                      style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 5, borderWidth: 1, borderColor: engine === eng ? '#00E5FF' : Theme.colors.border }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: engine === eng ? '#00E5FF' : Theme.colors.textLight }}>{eng}</Text>
                    </TouchableOpacity>
                  ))}
                  {(['수익배분(Rev-Share)', '48H 게임잼', '포트폴리오', '유급/외주'] as const).map((cp) => (
                    <TouchableOpacity
                      key={cp}
                      onPress={() => setCompensation(cp)}
                      style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 5, borderWidth: 1, borderColor: compensation === cp ? '#22C55E' : Theme.colors.border }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: compensation === cp ? '#4ADE80' : Theme.colors.textLight }}>{cp}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TextInput
                  style={{ backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5, minHeight: 56 }}
                  multiline
                  value={summary}
                  onChangeText={setSummary}
                  placeholder="현재 진척도, 필요한 작업 범위, 예상 일정 등을 적어주세요..."
                  placeholderTextColor={Theme.colors.textLight}
                />
                <TextInput
                  style={{ backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12 }}
                  value={contactUrl}
                  onChangeText={setContactUrl}
                  placeholder="디스코드/노션 소개 링크 (선택)"
                  placeholderTextColor={Theme.colors.textLight}
                />
                <TouchableOpacity
                  onPress={handleCreate}
                  disabled={submitting}
                  style={{ backgroundColor: '#22C55E', paddingVertical: 9, borderRadius: 7, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                    {submitting ? '등록 중...' : '✅ 모집 공고 등록'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {loading ? (
              <ActivityIndicator size="large" color="#22C55E" />
            ) : posts.length === 0 ? (
              <Text style={{ color: Theme.colors.textLight, padding: 24, textAlign: 'center' }}>
                조건에 맞는 팀원 모집 글이 없습니다.
              </Text>
            ) : (
              posts.map((post) => {
                const isOwner = Boolean(username && username === post.author);
                const apps = Array.isArray(post.applications) ? post.applications : [];
                return (
                  <View
                    key={post.id}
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <View style={{ backgroundColor: 'rgba(34, 197, 94, 0.16)', borderWidth: 1, borderColor: '#22C55E', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: 10, fontWeight: '900', color: '#4ADE80', fontFamily: 'monospace' }}>{post.compensation}</Text>
                        </View>
                        <View style={{ backgroundColor: 'rgba(0, 229, 255, 0.14)', borderWidth: 1, borderColor: '#00E5FF', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: 10, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>{post.role_needed}</Text>
                        </View>
                        <Text style={{ fontSize: 14, fontWeight: '900', color: Theme.colors.text }}>{post.project_title}</Text>
                      </View>
                      <Text style={{ fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace' }}>{post.engine}</Text>
                    </View>

                    <Text style={{ fontSize: 12.5, color: Theme.colors.textLight, lineHeight: 18 }}>{post.summary}</Text>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <TouchableOpacity onPress={() => { onClose(); onAuthorClick?.(post.author); }}>
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: Theme.colors.primary, fontFamily: 'monospace' }}>
                          팀장 @{post.author} ↗ • 지원자 {apps.length}명
                        </Text>
                      </TouchableOpacity>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {post.contact_url ? (
                          <TouchableOpacity
                            onPress={() => Linking.openURL(post.contact_url)}
                            style={{ borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.textLight }}>소개 링크 ↗</Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          onPress={() => setApplyTargetId((prev) => (prev === post.id ? null : post.id))}
                          style={{ backgroundColor: '#00E5FF', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 6 }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                            🤝 포트폴리오 자동 첨부 지원
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {applyTargetId === post.id && (
                      <View style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: '#00E5FF', borderRadius: 8, padding: 10, gap: 6 }}>
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#00E5FF', fontFamily: 'monospace' }}>
                          💡 지원 시 내 DevGround 개발일지·에셋·90일 활동일수 요약 카드가 자동으로 함께 전송됩니다.
                        </Text>
                        <TextInput
                          style={{ backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                          value={applyRole}
                          onChangeText={setApplyRole}
                          placeholder={`지원 희망 포지션 (기본: ${post.role_needed})`}
                          placeholderTextColor={Theme.colors.textLight}
                        />
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <TextInput
                            style={{ flex: 1, backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                            value={applyMsg}
                            onChangeText={setApplyMsg}
                            placeholder="지원 각오 및 작업 가능 시간..."
                            placeholderTextColor={Theme.colors.textLight}
                          />
                          <TouchableOpacity
                            onPress={() => handleApply(post)}
                            disabled={applyingId === post.id}
                            style={{ backgroundColor: '#22C55E', paddingHorizontal: 14, borderRadius: 6, justifyContent: 'center' }}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                              {applyingId === post.id ? '전송 중...' : '지원 완료'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}

                    {/* Applicants list with auto-attached DevGround portfolio summary */}
                    {apps.length > 0 && (
                      <View style={{ borderTopWidth: 1, borderTopColor: Theme.colors.border, paddingTop: 8, gap: 6 }}>
                        {apps.map((a: any) => {
                          const st = APP_STATUS_META[a.status] || APP_STATUS_META.PENDING;
                          const pf = a.portfolio || {};
                          return (
                            <View
                              key={a.id}
                              style={{
                                backgroundColor: Theme.colors.surface,
                                borderWidth: 1,
                                borderColor: Theme.colors.border,
                                borderRadius: 7,
                                padding: 8,
                                gap: 4,
                              }}
                            >
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                <Text style={{ fontSize: 11.5, fontWeight: '800', color: Theme.colors.text }}>
                                  @{a.applicant} ({a.role})
                                </Text>
                                <Text style={{ fontSize: 10.5, fontWeight: '900', color: st.color, fontFamily: 'monospace' }}>
                                  {st.label}
                                </Text>
                              </View>
                              <Text style={{ fontSize: 11, color: Theme.colors.textLight }}>{a.message}</Text>
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                <Text style={{ fontSize: 10, color: '#00E5FF', fontFamily: 'monospace' }}>
                                  📊 자동첨부: 일지 {pf.devlogCount ?? 0} • 에셋 {pf.assetCount ?? 0} • ♥ {pf.totalLikes ?? 0} • 최근활동 {pf.activeDaysLast90 ?? 0}일
                                </Text>
                                {isOwner && (
                                  <View style={{ flexDirection: 'row', gap: 4 }}>
                                    {(['ACCEPTED', 'HOLD', 'REJECTED'] as const).map((nextSt) => (
                                      <TouchableOpacity
                                        key={nextSt}
                                        onPress={() => handleDecision(post.id, a.id, nextSt)}
                                        style={{
                                          paddingHorizontal: 6,
                                          paddingVertical: 2.5,
                                          borderRadius: 4,
                                          borderWidth: 1,
                                          borderColor: APP_STATUS_META[nextSt].color,
                                        }}
                                      >
                                        <Text style={{ fontSize: 9.5, fontWeight: '900', color: APP_STATUS_META[nextSt].color }}>
                                          {nextSt === 'ACCEPTED' ? '승인' : nextSt === 'HOLD' ? '보류' : '거절'}
                                        </Text>
                                      </TouchableOpacity>
                                    ))}
                                  </View>
                                )}
                              </View>
                            </View>
                          );
                        })}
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
