import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, ActivityIndicator } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  username?: string | null;
  onClose: () => void;
  onAuthClick?: () => void;
}

const ENGINES = ['전체', 'Unity', 'Godot', 'Unreal', 'Graphics'] as const;

export const DevQnaModal: React.FC<Props> = ({ visible, username, onClose, onAuthClick }) => {
  const [engineFilter, setEngineFilter] = useState<string>('전체');
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [askOpen, setAskOpen] = useState(false);
  const [newEngine, setNewEngine] = useState('Unity');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newCode, setNewCode] = useState('');
  const [submittingQ, setSubmittingQ] = useState(false);

  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [replyCode, setReplyCode] = useState('');
  const [submittingA, setSubmittingA] = useState(false);

  const loadQna = async () => {
    setLoading(true);
    try {
      const list = await ApiClient.getQnaList(engineFilter);
      setQuestions(list);
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) loadQna();
  }, [visible, engineFilter]);

  const handleAsk = async () => {
    if (!username) {
      onAuthClick?.();
      return;
    }
    if (!newTitle.trim() || !newBody.trim() || submittingQ) return;
    setSubmittingQ(true);
    try {
      const updated = await ApiClient.createQnaQuestion({
        engine: newEngine,
        title: newTitle.trim(),
        body: newBody.trim(),
        code_snippet: newCode.trim() || undefined,
        author: username,
      });
      setQuestions(updated);
      setAskOpen(false);
      setNewTitle('');
      setNewBody('');
      setNewCode('');
    } catch {} finally {
      setSubmittingQ(false);
    }
  };

  const handleAnswer = async (qId: string) => {
    if (!username) {
      onAuthClick?.();
      return;
    }
    if (!replyBody.trim() || submittingA) return;
    setSubmittingA(true);
    try {
      const res = await ApiClient.postQnaAnswer(qId, {
        author: username,
        body: replyBody.trim(),
        code_snippet: replyCode.trim() || undefined,
      });
      if (res?.question) {
        setQuestions((prev) => prev.map((q) => (q.id === qId ? res.question : q)));
      }
      setReplyOpenId(null);
      setReplyBody('');
      setReplyCode('');
    } catch {} finally {
      setSubmittingA(false);
    }
  };

  const handleAccept = async (qId: string, aId: string) => {
    try {
      const res = await ApiClient.acceptQnaAnswer(qId, aId);
      if (res?.question) {
        setQuestions((prev) => prev.map((q) => (q.id === qId ? res.question : q)));
      }
    } catch {}
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.88)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 920,
            maxHeight: '90%',
            backgroundColor: Theme.colors.surface,
            borderWidth: 1.5,
            borderColor: '#38BDF8',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Theme.colors.background, borderBottomWidth: 1, borderBottomColor: Theme.colors.border }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#38BDF8', fontFamily: 'monospace' }}>
                🧠 DEV_QNA_SOLVER // 게임개발 코드·에러 질문 & 해결책 채택소
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                에러 로그나 최적화 질문을 코드와 함께 올리고, 도움이 된 답변에 ✅ 채택을 눌러주세요. (채택 시 업적 뱃지 해금)
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {ENGINES.map((eng) => (
                  <TouchableOpacity
                    key={eng}
                    onPress={() => setEngineFilter(eng)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 6,
                      borderWidth: 1,
                      borderColor: engineFilter === eng ? '#38BDF8' : Theme.colors.border,
                      backgroundColor: engineFilter === eng ? 'rgba(56, 189, 248, 0.18)' : Theme.colors.background,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: engineFilter === eng ? '#38BDF8' : Theme.colors.textLight }}>{eng}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity onPress={() => setAskOpen((v) => !v)} style={{ backgroundColor: '#38BDF8', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 7 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                  {askOpen ? '닫기 ▲' : '+ 에러/코드 질문하기'}
                </Text>
              </TouchableOpacity>
            </View>

            {askOpen && (
              <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: '#38BDF8', borderRadius: 10, padding: 12, gap: 8 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {(['Unity', 'Godot', 'Unreal', 'Graphics'] as const).map((eng) => (
                    <TouchableOpacity
                      key={eng}
                      onPress={() => setNewEngine(eng)}
                      style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 5, borderWidth: 1, borderColor: newEngine === eng ? '#38BDF8' : Theme.colors.border }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: newEngine === eng ? '#38BDF8' : Theme.colors.textLight }}>{eng}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={{ backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 }}
                  value={newTitle}
                  onChangeText={setNewTitle}
                  placeholder="질문 제목 (예: Unity Addressables WebGL 로딩 멈춤 현상)"
                  placeholderTextColor={Theme.colors.textLight}
                />
                <TextInput
                  style={{ backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12, minHeight: 54 }}
                  multiline
                  value={newBody}
                  onChangeText={setNewBody}
                  placeholder="발생 상황, 엔진 버전, 시도해본 방법을 적어주세요..."
                  placeholderTextColor={Theme.colors.textLight}
                />
                <TextInput
                  style={{ backgroundColor: '#090B10', color: '#93C5FD', borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 11.5, fontFamily: 'monospace', minHeight: 54 }}
                  multiline
                  value={newCode}
                  onChangeText={setNewCode}
                  placeholder="관련 코드 또는 에러 스택트레이스 (선택)"
                  placeholderTextColor="#64748B"
                />
                <TouchableOpacity onPress={handleAsk} disabled={submittingQ} style={{ backgroundColor: '#22C55E', paddingVertical: 9, borderRadius: 7, alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                    {submittingQ ? '등록 중...' : '✅ 질문 등록하기'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {loading ? (
              <ActivityIndicator size="large" color="#38BDF8" />
            ) : (
              questions.map((q) => {
                const isAsker = Boolean(username && username === q.author);
                const isSolved = Boolean(q.accepted_answer_id);
                return (
                  <View key={q.id} style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: isSolved ? '#22C55E' : Theme.colors.border, borderRadius: 10, padding: 13, gap: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <View style={{ borderWidth: 1, borderColor: '#38BDF8', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: 10, fontWeight: '900', color: '#38BDF8', fontFamily: 'monospace' }}>{q.engine}</Text>
                        </View>
                        {isSolved && (
                          <View style={{ backgroundColor: 'rgba(34, 197, 94, 0.18)', borderWidth: 1, borderColor: '#22C55E', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                            <Text style={{ fontSize: 10, fontWeight: '900', color: '#4ADE80', fontFamily: 'monospace' }}>✅ 해결됨</Text>
                          </View>
                        )}
                        <Text style={{ fontSize: 14, fontWeight: '900', color: Theme.colors.text, flex: 1 }}>{q.title}</Text>
                      </View>
                      <Text style={{ fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace' }}>@{q.author}</Text>
                    </View>

                    <Text style={{ fontSize: 12.5, color: Theme.colors.textLight, lineHeight: 18 }}>{q.body}</Text>

                    {q.code_snippet ? (
                      <View style={{ backgroundColor: '#090B10', borderWidth: 1, borderColor: '#273244', borderRadius: 7, padding: 10 }}>
                        <Text selectable style={{ fontSize: 11, color: '#93C5FD', fontFamily: 'monospace', lineHeight: 16 }}>{q.code_snippet}</Text>
                      </View>
                    ) : null}

                    {/* Answers */}
                    {(q.answers || []).map((a: any) => (
                      <View
                        key={a.id}
                        style={{
                          backgroundColor: Theme.colors.surface,
                          borderWidth: 1,
                          borderColor: a.is_accepted ? '#22C55E' : Theme.colors.border,
                          borderRadius: 8,
                          padding: 10,
                          gap: 5,
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: '900', color: a.is_accepted ? '#4ADE80' : '#00E5FF', fontFamily: 'monospace' }}>
                            {a.is_accepted ? '✅ 채택된 해결책 · ' : '💬 '}@{a.author}
                          </Text>
                          {isAsker && !a.is_accepted && (
                            <TouchableOpacity
                              onPress={() => handleAccept(q.id, a.id)}
                              style={{ backgroundColor: 'rgba(34, 197, 94, 0.16)', borderWidth: 1, borderColor: '#22C55E', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 5 }}
                            >
                              <Text style={{ fontSize: 10, fontWeight: '900', color: '#4ADE80' }}>✅ 해결책으로 채택</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                        <Text style={{ fontSize: 12, color: Theme.colors.text, lineHeight: 18 }}>{a.body}</Text>
                        {a.code_snippet ? (
                          <View style={{ backgroundColor: '#090B10', padding: 8, borderRadius: 6 }}>
                            <Text selectable style={{ fontSize: 10.5, color: '#86EFAC', fontFamily: 'monospace' }}>{a.code_snippet}</Text>
                          </View>
                        ) : null}
                      </View>
                    ))}

                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                      <TouchableOpacity onPress={() => setReplyOpenId((prev) => (prev === q.id ? null : q.id))} style={{ backgroundColor: '#38BDF8', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 6 }}>
                        <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>💬 해결 답변 달기</Text>
                      </TouchableOpacity>
                    </View>

                    {replyOpenId === q.id && (
                      <View style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: '#38BDF8', borderRadius: 8, padding: 10, gap: 6 }}>
                        <TextInput
                          style={{ backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, minHeight: 50 }}
                          multiline
                          value={replyBody}
                          onChangeText={setReplyBody}
                          placeholder="해결 방법 설명..."
                          placeholderTextColor={Theme.colors.textLight}
                        />
                        <TextInput
                          style={{ backgroundColor: '#090B10', color: '#86EFAC', borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 11.5, fontFamily: 'monospace', minHeight: 44 }}
                          multiline
                          value={replyCode}
                          onChangeText={setReplyCode}
                          placeholder="해결 코드 스니펫 (선택)"
                          placeholderTextColor="#64748B"
                        />
                        <TouchableOpacity onPress={() => handleAnswer(q.id)} disabled={submittingA} style={{ backgroundColor: '#22C55E', paddingVertical: 8, borderRadius: 6, alignItems: 'center' }}>
                          <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                            {submittingA ? '등록 중...' : '답변 등록'}
                          </Text>
                        </TouchableOpacity>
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
