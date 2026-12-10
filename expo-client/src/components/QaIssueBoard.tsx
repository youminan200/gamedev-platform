import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  devlogId: string;
  devlogAuthor: string;
  currentUsername?: string | null;
  onRequireLogin?: () => void;
  compact?: boolean;
}

const QA_CATEGORIES = ['🐛 버그', '⚖️ 밸런스', '🎮 조작감', '💡 아이디어'] as const;

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  open: { label: '접수됨', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.16)' },
  in_progress: { label: '수정중', color: '#00E5FF', bg: 'rgba(0, 229, 255, 0.16)' },
  fixed: { label: '패치완료', color: '#22C55E', bg: 'rgba(34, 197, 94, 0.16)' },
};

export const QaIssueBoard: React.FC<Props> = ({
  devlogId,
  devlogAuthor,
  currentUsername,
  onRequireLogin,
  compact = false,
}) => {
  const [issues, setIssues] = useState<any[]>([]);
  const [qaHunters, setQaHunters] = useState<Array<{ reporter: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'fixed'>('all');
  const [category, setCategory] = useState<string>('🐛 버그');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAuthor = Boolean(currentUsername && currentUsername === devlogAuthor);

  const loadIssues = async () => {
    try {
      setLoading(true);
      const data = await ApiClient.getDevLogIssues(devlogId);
      setIssues(data.issues || []);
      setQaHunters(data.qaHunters || []);
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIssues();
  }, [devlogId]);

  const handleCreate = async () => {
    if (!currentUsername) {
      onRequireLogin?.();
      return;
    }
    if (!title.trim() || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await ApiClient.createDevLogIssue(devlogId, {
        category,
        title: title.trim(),
        detail: detail.trim() || undefined,
        reporter: currentUsername,
      });
      setIssues(res.issues || []);
      setQaHunters(res.qaHunters || []);
      setTitle('');
      setDetail('');
    } catch (e: any) {
      setErrorMsg(e?.message || '티켓 등록 실패');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (issueId: string, nextStatus: 'open' | 'in_progress' | 'fixed') => {
    try {
      const res = await ApiClient.updateDevLogIssueStatus(devlogId, issueId, nextStatus);
      setIssues(res.issues || []);
      setQaHunters(res.qaHunters || []);
    } catch {}
  };

  const filteredIssues =
    statusFilter === 'all' ? issues : issues.filter((it) => it.status === statusFilter);

  return (
    <View
      style={{
        backgroundColor: Theme.isDark ? '#101622' : '#F8FAFC',
        borderWidth: 1.5,
        borderColor: '#00E5FF',
        borderRadius: 12,
        padding: compact ? 11 : 16,
        marginVertical: compact ? 8 : 14,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <View>
          <Text style={{ fontSize: compact ? 13 : 15, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
            🐛 QA_ISSUE_TRACKER // 플레이테스트 버그·밸런스 제보 ({issues.length})
          </Text>
          {!compact && (
            <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
              채택/패치 완료된 제보자는 자동 QA 헌터 뱃지 및 엔딩 크레딧 후보로 등재됩니다.
            </Text>
          )}
        </View>
        {qaHunters.length > 0 && (
          <View style={{ backgroundColor: 'rgba(245, 158, 11, 0.16)', borderWidth: 1, borderColor: '#F59E0B', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>
              🎖️ QA 크레딧 후보: {qaHunters.map((h) => `@${h.reporter}(${h.count})`).join(', ')}
            </Text>
          </View>
        )}
      </View>

      {/* 제보 입력 폼 */}
      <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10, gap: 8 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {QA_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setCategory(cat)}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 5,
                  borderWidth: 1,
                  borderColor: active ? '#00E5FF' : Theme.colors.border,
                  backgroundColor: active ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.pillBg,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#00E5FF' : Theme.colors.textLight }}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <TextInput
            style={{
              flex: 1,
              minWidth: 180,
              backgroundColor: Theme.colors.surface,
              color: Theme.colors.text,
              borderWidth: 1,
              borderColor: Theme.colors.border,
              borderRadius: 6,
              paddingHorizontal: 10,
              paddingVertical: 7,
              fontSize: 12.5,
            }}
            value={title}
            onChangeText={setTitle}
            placeholder="발견한 버그/밸런스 의견 한 줄 요약..."
            placeholderTextColor={Theme.colors.textLight}
          />
          <TouchableOpacity
            onPress={handleCreate}
            disabled={submitting}
            style={{ backgroundColor: '#00E5FF', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6, justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
              {submitting ? '등록 중...' : '+ 티켓 등록'}
            </Text>
          </TouchableOpacity>
        </View>

        {!compact && (
          <TextInput
            style={{
              backgroundColor: Theme.colors.surface,
              color: Theme.colors.text,
              borderWidth: 1,
              borderColor: Theme.colors.border,
              borderRadius: 6,
              paddingHorizontal: 10,
              paddingVertical: 6,
              fontSize: 12,
            }}
            value={detail}
            onChangeText={setDetail}
            placeholder="재현 환경, 발생 조건 또는 개선 제안 상세 (선택)"
            placeholderTextColor={Theme.colors.textLight}
          />
        )}

        {errorMsg ? <Text style={{ fontSize: 11, color: '#F43F5E', fontWeight: '700' }}>⚠️ {errorMsg}</Text> : null}
      </View>

      {/* 상태 필터 */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {([
          { k: 'all', l: `전체 (${issues.length})` },
          { k: 'open', l: `접수됨 (${issues.filter((i) => i.status === 'open').length})` },
          { k: 'in_progress', l: `수정중 (${issues.filter((i) => i.status === 'in_progress').length})` },
          { k: 'fixed', l: `패치완료 (${issues.filter((i) => i.status === 'fixed').length})` },
        ] as const).map((tab) => {
          const active = statusFilter === tab.k;
          return (
            <TouchableOpacity
              key={tab.k}
              onPress={() => setStatusFilter(tab.k)}
              style={{
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 5,
                borderWidth: 1,
                borderColor: active ? '#00E5FF' : Theme.colors.border,
                backgroundColor: active ? 'rgba(0, 229, 255, 0.14)' : Theme.colors.surface,
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#00E5FF' : Theme.colors.textLight, fontFamily: 'monospace' }}>
                {tab.l}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 티켓 리스트 */}
      {loading ? (
        <ActivityIndicator size="small" color="#00E5FF" />
      ) : filteredIssues.length === 0 ? (
        <Text style={{ fontSize: 12, color: Theme.colors.textLight, paddingVertical: 6 }}>
          아직 등록된 QA 피드백 티켓이 없습니다. 첫 번째 테스터가 되어보세요!
        </Text>
      ) : (
        <View style={{ gap: 8 }}>
          {filteredIssues.slice(0, compact ? 4 : 20).map((it) => {
            const st = STATUS_META[it.status] || STATUS_META.open;
            return (
              <View
                key={it.id}
                style={{
                  backgroundColor: Theme.colors.background,
                  borderWidth: 1,
                  borderColor: Theme.colors.border,
                  borderRadius: 8,
                  padding: 10,
                  gap: 5,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFD166' }}>{it.category}</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: Theme.colors.text, flex: 1 }}>
                      {it.title}
                    </Text>
                  </View>
                  <View style={{ backgroundColor: st.bg, borderWidth: 1, borderColor: st.color, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                    <Text style={{ fontSize: 10, fontWeight: '900', color: st.color, fontFamily: 'monospace' }}>{st.label}</Text>
                  </View>
                </View>

                {it.detail ? (
                  <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, lineHeight: 17 }}>{it.detail}</Text>
                ) : null}

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={{ fontSize: 10.5, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                    제보자 @{it.reporter} • {String(it.created_at || '').slice(0, 10)}
                  </Text>
                  {isAuthor && (
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      {(['open', 'in_progress', 'fixed'] as const).map((nextSt) => (
                        <TouchableOpacity
                          key={nextSt}
                          onPress={() => handleUpdateStatus(it.id, nextSt)}
                          style={{
                            paddingHorizontal: 7,
                            paddingVertical: 3,
                            borderRadius: 4,
                            borderWidth: 1,
                            borderColor: it.status === nextSt ? STATUS_META[nextSt].color : Theme.colors.border,
                            backgroundColor: it.status === nextSt ? STATUS_META[nextSt].bg : Theme.colors.surface,
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '800', color: it.status === nextSt ? STATUS_META[nextSt].color : Theme.colors.textLight }}>
                            {STATUS_META[nextSt].label}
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
};
