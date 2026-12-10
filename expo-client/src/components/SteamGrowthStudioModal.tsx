import React, { useState } from 'react';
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

interface SteamGrowthStudioModalProps {
  visible: boolean;
  onClose: () => void;
}

const QUICK_APPS = [
  { id: '2828020', label: 'Citystate Metropolis' },
  { id: '3797790', label: '심연의 세공사' },
  { id: '3384600', label: '레이튼 교수 신작' },
];

const UTM_CHANNELS = [
  { key: 'devground', label: 'DevGround 피드' },
  { key: 'youtube', label: '유튜브 쇼츠/영상' },
  { key: 'discord', label: '디스코드 공지' },
  { key: 'twitter_x', label: 'X (트위터)' },
  { key: 'reddit', label: 'Reddit r/indiegames' },
  { key: 'naver_cafe', label: '네이버 카페/블로그' },
];

export default function SteamGrowthStudioModal({ visible, onClose }: SteamGrowthStudioModalProps) {
  const [tab, setTab] = useState<'audit' | 'utm'>('audit');
  const [appInput, setAppInput] = useState('2828020');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<any | null>(null);

  // UTM Builder
  const [utmAppId, setUtmAppId] = useState('2828020');
  const [utmSource, setUtmSource] = useState('devground');
  const [utmCampaign, setUtmCampaign] = useState('nextfest_2026_kr');
  const [copiedUtm, setCopiedUtm] = useState(false);

  const runAudit = async (target?: string) => {
    const val = (target ?? appInput).trim();
    if (!val) return;
    setAppInput(val);
    setLoading(true);
    setError(null);
    try {
      const res = await ApiClient.auditSteamPage(val);
      setAuditResult(res);
      if (res?.appId) setUtmAppId(String(res.appId));
    } catch (e: any) {
      setError(e?.message || '스팀 상점 정보를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const cleanUtmAppId = (utmAppId.match(/(\d{4,10})/) || ['', '2828020'])[1];
  const generatedUtmUrl = `https://store.steampowered.com/app/${cleanUtmAppId}/?utm_source=${encodeURIComponent(utmSource)}&utm_medium=community&utm_campaign=${encodeURIComponent(utmCampaign.trim() || 'launch')}`;

  const copyText = (txt: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(txt);
      }
    } catch {}
    setCopiedUtm(true);
    setTimeout(() => setCopiedUtm(false), 2000);
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.title}>📈 스팀 상점 진단기 & Steamworks UTM 스튜디오</Text>
              <Text style={styles.sub}>
                Steam Next Fest·정식 출시 전 상점 페이지 전환율 점수를 즉시 진단하고 유입 추적 링크를 생성하세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>[X CLOSE]</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tabRow}>
            <TouchableOpacity
              onPress={() => setTab('audit')}
              style={[styles.tabBtn, tab === 'audit' && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, tab === 'audit' && styles.tabTextActive]}>🔍 스팀 상점 100점 진단</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setTab('utm')}
              style={[styles.tabBtn, tab === 'utm' && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, tab === 'utm' && styles.tabTextActive]}>🔗 Steamworks UTM 링크</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            {tab === 'audit' ? (
              <View>
                <Text style={styles.label}>Steam App ID 또는 스토어 URL 입력</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={appInput}
                    onChangeText={setAppInput}
                    placeholder="예: 2828020 또는 https://store.steampowered.com/app/..."
                    placeholderTextColor="#64748B"
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    onPress={() => runAudit()}
                    disabled={loading}
                    style={styles.actionBtn}
                  >
                    <Text style={styles.actionText}>{loading ? '분석 중...' : '진단 시작'}</Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                  <Text style={{ fontSize: 11, color: '#94A3B8', alignSelf: 'center' }}>빠른 테스트:</Text>
                  {QUICK_APPS.map((q) => (
                    <TouchableOpacity key={q.id} onPress={() => runAudit(q.id)} style={styles.quickChip}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#E2E8F0' }}>{q.label} ({q.id})</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {loading && <ActivityIndicator color="#66C0F4" style={{ marginVertical: 16 }} />}
                {error && <Text style={{ color: '#F87171', fontSize: 12.5, marginBottom: 12 }}>{error}</Text>}

                {auditResult && (
                  <View style={styles.resultBox}>
                    {auditResult.headerImage ? (
                      <Image
                        source={{ uri: auditResult.headerImage }}
                        style={{ width: '100%', height: 150, borderRadius: 6, marginBottom: 12, backgroundColor: '#0F172A' }}
                        resizeMode="cover"
                      />
                    ) : null}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={{ fontSize: 16, fontWeight: '900', color: '#F8FAFC' }}>{auditResult.name}</Text>
                        <Text style={{ fontSize: 11.5, color: '#94A3B8', marginTop: 2 }}>
                          출시일: {auditResult.releaseDate} · {(auditResult.genres || []).join(', ')}
                        </Text>
                      </View>
                      <View style={styles.scoreBadge}>
                        <Text style={{ fontSize: 18, fontWeight: '900', color: '#11131C' }}>
                          {auditResult.score}점 ({auditResult.grade})
                        </Text>
                      </View>
                    </View>

                    <View style={{ gap: 8, marginBottom: 14 }}>
                      {(auditResult.checks || []).map((c: any, idx: number) => (
                        <View key={idx} style={styles.checkRow}>
                          <Text style={{ fontSize: 14 }}>{c.passed ? '✅' : '⚠️'}</Text>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                              <Text style={{ fontSize: 12.5, fontWeight: '800', color: c.passed ? '#A7F3D0' : '#FDE68A' }}>
                                {c.label}
                              </Text>
                              <Text style={{ fontSize: 11, fontWeight: '800', color: '#94A3B8' }}>
                                {c.points}/{c.maxPoints}pt
                              </Text>
                            </View>
                            <Text style={{ fontSize: 11.5, color: '#CBD5E1', marginTop: 2 }}>{c.tip}</Text>
                          </View>
                        </View>
                      ))}
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => auditResult.steamUrl && Linking.openURL(auditResult.steamUrl).catch(() => {})}
                        style={[styles.actionBtn, { flex: 1, backgroundColor: '#1B2838', borderWidth: 1, borderColor: '#66C0F4' }]}
                      >
                        <Text style={[styles.actionText, { color: '#66C0F4' }]}>🎮 스팀 상점 열기 ↗</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setTab('utm')}
                        style={[styles.actionBtn, { flex: 1, backgroundColor: '#10B981' }]}
                      >
                        <Text style={[styles.actionText, { color: '#11131C' }]}>🔗 UTM 추적 링크 만들기</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.resultBox}>
                <Text style={styles.label}>1. 내 게임 Steam App ID</Text>
                <TextInput
                  style={[styles.input, { marginBottom: 12 }]}
                  value={utmAppId}
                  onChangeText={setUtmAppId}
                  placeholder="예: 2828020"
                  placeholderTextColor="#64748B"
                />
                <Text style={styles.label}>2. 홍보 유입 채널 선택 (utm_source)</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                  {UTM_CHANNELS.map((ch) => {
                    const active = utmSource === ch.key;
                    return (
                      <TouchableOpacity
                        key={ch.key}
                        onPress={() => setUtmSource(ch.key)}
                        style={[styles.quickChip, active && { backgroundColor: '#66C0F4', borderColor: '#66C0F4' }]}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#11131C' : '#E2E8F0' }}>
                          {ch.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={styles.label}>3. 캠페인 태그 (utm_campaign)</Text>
                <TextInput
                  style={[styles.input, { marginBottom: 14 }]}
                  value={utmCampaign}
                  onChangeText={setUtmCampaign}
                  placeholder="예: nextfest_2026_kr"
                  placeholderTextColor="#64748B"
                />
                <Text style={styles.label}>생성된 Steamworks UTM 추적 URL</Text>
                <View style={styles.utmPreview}>
                  <Text selectable style={{ fontSize: 12, color: '#67E8F9', fontFamily: 'monospace' }}>
                    {generatedUtmUrl}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <TouchableOpacity
                    onPress={() => copyText(generatedUtmUrl)}
                    style={[styles.actionBtn, { flex: 1, backgroundColor: copiedUtm ? '#10B981' : '#FFD166' }]}
                  >
                    <Text style={[styles.actionText, { color: '#11131C' }]}>
                      {copiedUtm ? '✅ 클립보드 복사 완료!' : '📋 UTM 링크 1클릭 복사'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => Linking.openURL(generatedUtmUrl).catch(() => {})}
                    style={[styles.actionBtn, { backgroundColor: '#334155' }]}
                  >
                    <Text style={styles.actionText}>테스트 열기 ↗</Text>
                  </TouchableOpacity>
                </View>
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
  card: { width: '100%', maxWidth: 780, maxHeight: '90%', backgroundColor: '#111827', borderWidth: 2, borderColor: '#66C0F4', borderRadius: 8, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', padding: 16, backgroundColor: '#0F172A', borderBottomWidth: 1.5, borderBottomColor: '#1E293B' },
  title: { fontSize: 16, fontWeight: '900', color: '#F8FAFC' },
  sub: { fontSize: 12, color: '#94A3B8', marginTop: 4 },
  closeBtn: { backgroundColor: '#1E293B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4, borderWidth: 1, borderColor: '#334155' },
  closeText: { color: '#F8FAFC', fontWeight: '800', fontSize: 11, fontFamily: 'monospace' },
  tabRow: { flexDirection: 'row', padding: 12, gap: 8, backgroundColor: '#0F172A', borderBottomWidth: 1, borderBottomColor: '#1E293B' },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: 5, backgroundColor: '#1E293B', alignItems: 'center' },
  tabBtnActive: { backgroundColor: '#66C0F4' },
  tabText: { fontSize: 12.5, fontWeight: '800', color: '#CBD5E1' },
  tabTextActive: { color: '#11131C' },
  label: { fontSize: 12, fontWeight: '800', color: '#CBD5E1', marginBottom: 6 },
  input: { backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155', borderRadius: 5, paddingHorizontal: 10, paddingVertical: 9, color: '#F8FAFC', fontSize: 12.5 },
  actionBtn: { backgroundColor: '#66C0F4', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: '#11131C', fontWeight: '900', fontSize: 12.5 },
  quickChip: { backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 4 },
  resultBox: { backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#1E293B', borderRadius: 6, padding: 14 },
  scoreBadge: { backgroundColor: '#FFD166', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  checkRow: { flexDirection: 'row', gap: 10, backgroundColor: '#1E293B', padding: 10, borderRadius: 5 },
  utmPreview: { backgroundColor: '#020617', borderWidth: 1, borderColor: '#334155', padding: 12, borderRadius: 5 },
});
