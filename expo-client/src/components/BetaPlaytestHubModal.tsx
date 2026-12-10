import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Image,
  Linking,
  StyleSheet,
} from 'react-native';
import { ApiClient } from '../api/ApiClient';

interface BetaPlaytestHubModalProps {
  visible: boolean;
  onClose: () => void;
  username?: string | null;
}

export default function BetaPlaytestHubModal({ visible, onClose, username }: BetaPlaytestHubModalProps) {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<any | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Survey state
  const [testerName, setTesterName] = useState(username || 'IndieTester');
  const [funRating, setFunRating] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<'쉬움' | '적당함' | '매운맛'>('적당함');
  const [dropoffStage, setDropoffStage] = useState('없음 (클리어)');
  const [feedbackText, setFeedbackText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [grantedResult, setGrantedResult] = useState<{ grantedKey: string | null; remaining_keys: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Create campaign form
  const [newTitle, setNewTitle] = useState('');
  const [newEngine, setNewEngine] = useState('Unity');
  const [newBuildUrl, setNewBuildUrl] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newKeys, setNewKeys] = useState('BETA-KEY-0001\nBETA-KEY-0002\nBETA-KEY-0003');
  const [creating, setCreating] = useState(false);

  const loadCampaigns = async () => {
    setLoading(true);
    try {
      const list = await ApiClient.getPlaytests();
      setCampaigns(list);
      if (list.length > 0 && !selected) {
        setSelected(list[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      setTesterName(username || 'IndieTester');
      loadCampaigns();
    }
  }, [visible, username]);

  const handleSubmitSurvey = async () => {
    if (!selected) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await ApiClient.submitPlaytestSurvey(selected.id, {
        tester_name: testerName.trim() || 'GuestTester',
        fun_rating: funRating,
        difficulty,
        dropoff_stage: dropoffStage,
        would_recommend: funRating >= 3,
        feedback_text: feedbackText.trim(),
      });
      setGrantedResult({ grantedKey: res.grantedKey || null, remaining_keys: res.remaining_keys ?? 0 });
      setFeedbackText('');
      await loadCampaigns();
    } catch (e: any) {
      setError(e?.message || '설문 제출 실패');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCampaign = async () => {
    if (!newTitle.trim() || !newBuildUrl.trim()) {
      setError('게임명과 테스트 빌드 URL을 입력해 주세요.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await ApiClient.createPlaytest({
        game_title: newTitle.trim(),
        engine: newEngine,
        build_url: newBuildUrl.trim(),
        summary: newSummary.trim(),
        keys: newKeys,
      });
      setNewTitle('');
      setNewBuildUrl('');
      setNewSummary('');
      setShowCreate(false);
      await loadCampaigns();
    } catch (e: any) {
      setError(e?.message || '캠페인 등록 실패 (먼저 로그인해 주세요)');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.title}>🔑 베타 키 보상형 플레이테스트 & QA 설문 허브</Text>
              <Text style={styles.sub}>
                데모를 플레이하고 1분 QA 설문을 제출하면 선착순으로 베타 테스트 키를 즉시 지급합니다.
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                onPress={() => {
                  setShowCreate((v) => !v);
                  setError(null);
                }}
                style={[styles.closeBtn, { backgroundColor: '#F59E0B', borderColor: '#F59E0B' }]}
              >
                <Text style={[styles.closeText, { color: '#11131C' }]}>{showCreate ? '설문 참여' : '+ 캠페인 등록'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Text style={styles.closeText}>[X]</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            {error && <Text style={{ color: '#F87171', fontSize: 12.5, marginBottom: 10 }}>{error}</Text>}

            {showCreate ? (
              <View style={styles.box}>
                <Text style={styles.sectionTitle}>🚀 새 베타 테스트 캠페인 & 리워드 키 등록 (로그인 필요)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="게임/빌드 제목 (예: Neon Knight v0.2 클로즈 베타)"
                  placeholderTextColor="#64748B"
                  value={newTitle}
                  onChangeText={setNewTitle}
                />
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                  {['Unity', 'Godot 4', 'Unreal 5'].map((eng) => (
                    <TouchableOpacity
                      key={eng}
                      onPress={() => setNewEngine(eng)}
                      style={[styles.pill, newEngine === eng && { backgroundColor: '#FFD166', borderColor: '#FFD166' }]}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: newEngine === eng ? '#11131C' : '#E2E8F0' }}>{eng}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="데모/테스트 빌드 URL (Itch.io / Steam / WebGL)"
                  placeholderTextColor="#64748B"
                  value={newBuildUrl}
                  onChangeText={setNewBuildUrl}
                  autoCapitalize="none"
                />
                <TextInput
                  style={styles.input}
                  placeholder="테스터에게 검증받고 싶은 핵심 포인트 설명"
                  placeholderTextColor="#64748B"
                  value={newSummary}
                  onChangeText={setNewSummary}
                />
                <Text style={{ fontSize: 11.5, color: '#94A3B8', marginBottom: 4 }}>지급할 베타 키 목록 (줄바꿈 또는 쉼표 구분)</Text>
                <TextInput
                  style={[styles.input, { height: 82, textAlignVertical: 'top' }]}
                  multiline
                  value={newKeys}
                  onChangeText={setNewKeys}
                />
                <TouchableOpacity onPress={handleCreateCampaign} disabled={creating} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>{creating ? '등록 중...' : '✅ 베타 테스트 캠페인 공개하기'}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                {loading && <ActivityIndicator color="#FFD166" style={{ marginBottom: 10 }} />}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginBottom: 14 }}>
                  {campaigns.map((c) => {
                    const isSel = selected?.id === c.id;
                    return (
                      <TouchableOpacity
                        key={String(c.id)}
                        onPress={() => {
                          setSelected(c);
                          setGrantedResult(null);
                          setError(null);
                        }}
                        style={[styles.campCard, isSel && { borderColor: '#FFD166', backgroundColor: '#1E293B' }]}
                      >
                        {c.thumbnail_url ? (
                          <Image source={{ uri: c.thumbnail_url }} style={{ width: '100%', height: 92, backgroundColor: '#020617' }} resizeMode="cover" />
                        ) : null}
                        <View style={{ padding: 10 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <Text style={{ fontSize: 10, fontWeight: '800', color: '#38BDF8' }}>{c.engine}</Text>
                            <View style={{ backgroundColor: c.remaining_keys > 0 ? '#064E3B' : '#3F1D24', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                              <Text style={{ fontSize: 10, fontWeight: '800', color: c.remaining_keys > 0 ? '#6EE7B7' : '#FDA4AF' }}>
                                🔑 잔여 {c.remaining_keys}키
                              </Text>
                            </View>
                          </View>
                          <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', color: '#F8FAFC' }}>{c.game_title}</Text>
                          <Text numberOfLines={1} style={{ fontSize: 11, color: '#94A3B8' }}>by @{c.developer} · 참여 {c.submissions_count}명</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {selected && (
                  <View style={styles.box}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                      <Text style={{ fontSize: 15, fontWeight: '900', color: '#FFD166', flex: 1 }}>{selected.game_title}</Text>
                      <TouchableOpacity
                        onPress={() => selected.build_url && Linking.openURL(selected.build_url).catch(() => {})}
                        style={{ backgroundColor: '#0EA5E9', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 5 }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF' }}>▶ 데모 실행하기 ↗</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={{ fontSize: 12.5, color: '#CBD5E1', marginBottom: 12, lineHeight: 18 }}>{selected.summary}</Text>

                    {grantedResult ? (
                      <View style={{ backgroundColor: '#064E3B', borderWidth: 1.5, borderColor: '#10B981', borderRadius: 6, padding: 14, marginBottom: 10 }}>
                        <Text style={{ fontSize: 14, fontWeight: '900', color: '#A7F3D0', marginBottom: 6 }}>
                          🎉 QA 설문 제출 완료! 참여해 주셔서 감사합니다.
                        </Text>
                        {grantedResult.grantedKey ? (
                          <View>
                            <Text style={{ fontSize: 12, color: '#D1FAE5', marginBottom: 6 }}>발급된 베타 테스트 키:</Text>
                            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                              <Text selectable style={{ fontSize: 15, fontWeight: '900', color: '#FDE68A', fontFamily: 'monospace' }}>
                                {grantedResult.grantedKey}
                              </Text>
                              <TouchableOpacity
                                onPress={() => {
                                  try {
                                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                      navigator.clipboard.writeText(grantedResult.grantedKey!);
                                    }
                                  } catch {}
                                  setCopiedKey(true);
                                  setTimeout(() => setCopiedKey(false), 2000);
                                }}
                                style={{ backgroundColor: '#FFD166', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 4 }}
                              >
                                <Text style={{ fontSize: 11, fontWeight: '900', color: '#11131C' }}>
                                  {copiedKey ? '복사됨!' : '키 복사'}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        ) : (
                          <Text style={{ fontSize: 12, color: '#FDE68A' }}>준비된 베타 키는 모두 소진되었으나, 개발자에게 피드백이 전달되었습니다.</Text>
                        )}
                      </View>
                    ) : (
                      <View>
                        <Text style={styles.sectionTitle}>📝 1분 QA 설문 제출하고 베타 키 받기</Text>
                        <TextInput
                          style={styles.input}
                          placeholder="테스터 닉네임"
                          placeholderTextColor="#64748B"
                          value={testerName}
                          onChangeText={setTesterName}
                        />
                        <Text style={{ fontSize: 11.5, color: '#94A3B8', marginBottom: 6 }}>재미 점수 (1~5점) · 체감 난이도</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <TouchableOpacity
                              key={n}
                              onPress={() => setFunRating(n)}
                              style={[styles.pill, funRating === n && { backgroundColor: '#FFD166', borderColor: '#FFD166' }]}
                            >
                              <Text style={{ fontSize: 11.5, fontWeight: '800', color: funRating === n ? '#11131C' : '#E2E8F0' }}>⭐ {n}</Text>
                            </TouchableOpacity>
                          ))}
                          {(['쉬움', '적당함', '매운맛'] as const).map((diff) => (
                            <TouchableOpacity
                              key={diff}
                              onPress={() => setDifficulty(diff)}
                              style={[styles.pill, difficulty === diff && { backgroundColor: '#38BDF8', borderColor: '#38BDF8' }]}
                            >
                              <Text style={{ fontSize: 11.5, fontWeight: '800', color: difficulty === diff ? '#11131C' : '#E2E8F0' }}>{diff}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <Text style={{ fontSize: 11.5, color: '#94A3B8', marginBottom: 6 }}>막히거나 이탈할 뻔한 구간</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                          {['없음 (클리어)', '튜토리얼/조작', '중반 구간', '보스전/밸런스'].map((st) => (
                            <TouchableOpacity
                              key={st}
                              onPress={() => setDropoffStage(st)}
                              style={[styles.pill, dropoffStage === st && { backgroundColor: '#A855F7', borderColor: '#A855F7' }]}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '800', color: '#F8FAFC' }}>{st}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <TextInput
                          style={[styles.input, { height: 74, textAlignVertical: 'top' }]}
                          multiline
                          placeholder="가장 인상 깊었던 점이나 개선할 버그를 적어주세요 (5자 이상)"
                          placeholderTextColor="#64748B"
                          value={feedbackText}
                          onChangeText={setFeedbackText}
                        />
                        <TouchableOpacity onPress={handleSubmitSurvey} disabled={submitting} style={styles.primaryBtn}>
                          <Text style={styles.primaryBtnText}>
                            {submitting ? '제출 중...' : '🔑 설문 제출하고 베타 키 즉시 받기'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'center', alignItems: 'center', padding: 14 },
  card: { width: '100%', maxWidth: 800, maxHeight: '90%', backgroundColor: '#111827', borderWidth: 2, borderColor: '#FFD166', borderRadius: 8, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', padding: 16, backgroundColor: '#0F172A', borderBottomWidth: 1.5, borderBottomColor: '#1E293B' },
  title: { fontSize: 16, fontWeight: '900', color: '#F8FAFC' },
  sub: { fontSize: 12, color: '#94A3B8', marginTop: 4 },
  closeBtn: { backgroundColor: '#1E293B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4, borderWidth: 1, borderColor: '#334155' },
  closeText: { color: '#F8FAFC', fontWeight: '800', fontSize: 11, fontFamily: 'monospace' },
  campCard: { width: 225, backgroundColor: '#0F172A', borderWidth: 1.5, borderColor: '#334155', borderRadius: 6, overflow: 'hidden' },
  box: { backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#1E293B', borderRadius: 6, padding: 14 },
  sectionTitle: { fontSize: 13.5, fontWeight: '900', color: '#F8FAFC', marginBottom: 10 },
  input: { backgroundColor: '#020617', borderWidth: 1, borderColor: '#334155', borderRadius: 5, paddingHorizontal: 10, paddingVertical: 9, color: '#F8FAFC', fontSize: 12.5, marginBottom: 10 },
  pill: { backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4 },
  primaryBtn: { backgroundColor: '#FFD166', paddingVertical: 11, borderRadius: 5, alignItems: 'center' },
  primaryBtnText: { color: '#11131C', fontWeight: '900', fontSize: 13 },
});
