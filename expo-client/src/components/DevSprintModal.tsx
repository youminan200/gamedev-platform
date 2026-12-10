import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, Platform } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSendToDevLog: () => void;
}

interface SprintTask {
  id: string;
  title: string;
  status: 'todo' | 'doing' | 'done';
}

const STORAGE_KEY = 'devground_sprint_kanban_v1';

const DEFAULT_TASKS: SprintTask[] = [
  { id: 't1', title: '플레이어 대시 무적 프레임(0.18s) 튜닝', status: 'done' },
  { id: 't2', title: '보스 2페이즈 경고 이펙트 추가', status: 'doing' },
  { id: 't3', title: '스팀 덱 1280×800 HUD 해상도 점검', status: 'todo' },
];

export const DevSprintModal: React.FC<Props> = ({ visible, onClose, onSendToDevLog }) => {
  const [tasks, setTasks] = useState<SprintTask[]>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch {}
    }
    return DEFAULT_TASKS;
  });
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Pomodoro state
  const [presetMin, setPresetMin] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [sessionsDone, setSessionsDone] = useState<number>(0);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
      } catch {}
    }
  }, [tasks]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setSessionsDone((s) => s + 1);
          return presetMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running, presetMin]);

  const addTask = () => {
    if (!newTaskTitle.trim()) return;
    setTasks((prev) => [{ id: String(Date.now()), title: newTaskTitle.trim(), status: 'todo' }, ...prev]);
    setNewTaskTitle('');
  };

  const moveTask = (id: string, nextStatus: SprintTask['status']) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)));
  };

  const doneTasks = tasks.filter((t) => t.status === 'done');
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const handleExportToDevLog = () => {
    const items = doneTasks.length > 0 ? doneTasks : tasks.slice(0, 3);
    const mdLines = items.map((t) => `- ✅ ${t.title}`).join('\n');
    ApiClient.setWorkshopDevlogDraft({
      title: `[DevLog] 오늘의 개발 스프린트 (${items.length}개 작업 완료)`,
      content: `## 🛠️ 오늘 완료한 개발 스프린트 (${sessionsDone}뽀모도로 집중)\n\n${mdLines}\n\n### 📌 다음 작업 예정\n${
        tasks.filter((t) => t.status !== 'done').slice(0, 3).map((t) => `- ⬜ ${t.title}`).join('\n') || '- 다음 마일스톤 정리'
      }`,
      tags: ['DevLog', 'Sprint'],
    });
    onClose();
    onSendToDevLog();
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
            borderColor: '#00E5FF',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Theme.colors.background, borderBottomWidth: 1, borderBottomColor: Theme.colors.border }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                ⏱️ DEV_SPRINT // 개발 스프린트 칸반 & 25분 뽀모도로 타이머
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                집중 타이머로 작업을 끝내고 완료된 태스크들을 클릭 한 번으로 개발일지 초안으로 변환하세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
            {/* Pomodoro Focus Bar */}
            <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1.5, borderColor: running ? '#22C55E' : '#00E5FF', borderRadius: 12, padding: 14, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View>
                <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                  🍅 FOCUS_TIMER (완료 세션 {sessionsDone}회)
                </Text>
                <Text style={{ fontSize: 32, fontWeight: '900', color: running ? '#4ADE80' : '#00E5FF', fontFamily: 'monospace' }}>
                  {mm}:{ss}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                {[5, 25, 50].map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => {
                      setRunning(false);
                      setPresetMin(m);
                      setSecondsLeft(m * 60);
                    }}
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 6,
                      borderRadius: 6,
                      borderWidth: 1,
                      borderColor: presetMin === m ? '#00E5FF' : Theme.colors.border,
                      backgroundColor: presetMin === m ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.surface,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: presetMin === m ? '#00E5FF' : Theme.colors.textLight }}>{m}분</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  onPress={() => setRunning((r) => !r)}
                  style={{ backgroundColor: running ? '#F59E0B' : '#22C55E', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 7 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                    {running ? '⏸ 일시정지' : '▶ 집중 시작'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setRunning(false);
                    setSecondsLeft(presetMin * 60);
                  }}
                  style={{ borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 7 }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.textLight }}>초기화</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Add Task */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                style={{ flex: 1, backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 7, paddingHorizontal: 11, paddingVertical: 8, fontSize: 12.5 }}
                value={newTaskTitle}
                onChangeText={setNewTaskTitle}
                placeholder="새 개발 태스크 추가 (예: 인벤토리 드래그 앤 드롭 구현)..."
                placeholderTextColor={Theme.colors.textLight}
              />
              <TouchableOpacity onPress={addTask} style={{ backgroundColor: '#00E5FF', paddingHorizontal: 14, borderRadius: 7, justifyContent: 'center' }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>+ 추가</Text>
              </TouchableOpacity>
            </View>

            {/* 3-Column Kanban */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {([
                { key: 'todo', label: '📋 할 일 (TODO)', color: '#94A3B8' },
                { key: 'doing', label: '⚙️ 진행 중 (DOING)', color: '#00E5FF' },
                { key: 'done', label: '✅ 완료 (DONE)', color: '#22C55E' },
              ] as const).map((col) => {
                const colItems = tasks.filter((t) => t.status === col.key);
                return (
                  <View
                    key={col.key}
                    style={{ flexGrow: 1, flexBasis: 240, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 10, gap: 8 }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '900', color: col.color, fontFamily: 'monospace' }}>
                      {col.label} ({colItems.length})
                    </Text>
                    {colItems.map((t) => (
                      <View key={t.id} style={{ backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 7, padding: 9, gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: Theme.colors.text }}>{t.title}</Text>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                          <View style={{ flexDirection: 'row', gap: 4 }}>
                            {(['todo', 'doing', 'done'] as const)
                              .filter((s) => s !== t.status)
                              .map((ns) => (
                                <TouchableOpacity
                                  key={ns}
                                  onPress={() => moveTask(t.id, ns)}
                                  style={{ borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 6, paddingVertical: 2.5, borderRadius: 4 }}
                                >
                                  <Text style={{ fontSize: 9.5, fontWeight: '800', color: ns === 'done' ? '#4ADE80' : '#00E5FF' }}>
                                    → {ns.toUpperCase()}
                                  </Text>
                                </TouchableOpacity>
                              ))}
                          </View>
                          <TouchableOpacity onPress={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}>
                            <Text style={{ fontSize: 10, color: '#F43F5E', fontWeight: '800' }}>삭제</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </View>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={handleExportToDevLog}
              style={{ backgroundColor: '#FF6B2C', paddingVertical: 12, borderRadius: 9, alignItems: 'center' }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>
                📝 완료 태스크({doneTasks.length}건) ➔ 오늘의 개발일지 초안으로 바로 보내기
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
