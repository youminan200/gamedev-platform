import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, Platform } from 'react-native';
import { Theme } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

interface DialogueChoice {
  label: string;
  nextId: string;
}

interface DialogueNode {
  id: string;
  speaker: string;
  emotion: string;
  text: string;
  choices: DialogueChoice[];
}

const INITIAL_NODES: DialogueNode[] = [
  {
    id: 'node_start',
    speaker: '수상한 자판기',
    emotion: '🤖 [신비]',
    text: '삐빅- 던전 3층까지 살아남은 모험가로군요! 지금 100골드로 [수상한 에너지 포션]을 뽑아보시겠어요?',
    choices: [
      { label: '🪙 100골드 넣고 뽑는다', nextId: 'node_buy' },
      { label: '⚔️ 정체를 묻는다', nextId: 'node_lore' },
      { label: '🚶 그냥 지나간다', nextId: 'node_end' },
    ],
  },
  {
    id: 'node_buy',
    speaker: '수상한 자판기',
    emotion: '✨ [행운]',
    text: '철컹! [전설의 에스프레소 포션]이 나왔습니다! 보스전에서 공격 속도가 25% 상승합니다.',
    choices: [{ label: '👍 고맙다 (대화 종료)', nextId: 'node_end' }],
  },
  {
    id: 'node_lore',
    speaker: '수상한 자판기',
    emotion: '⚡ [경고]',
    text: '나는 고대 인디 개발자가 남긴 디버그 터미널의 후예... 패링 타이밍을 0.06초에 맞추면 숨겨진 방이 열립니다.',
    choices: [
      { label: '🪙 그럼 포션 하나 뽑을게', nextId: 'node_buy' },
      { label: '🙏 정보 고맙다', nextId: 'node_end' },
    ],
  },
  {
    id: 'node_end',
    speaker: '시스템',
    emotion: '📜 [종료]',
    text: '대화가 종료되었습니다. 던전 탐험을 계속합니다.',
    choices: [],
  },
];

export const DialogueStudioModal: React.FC<Props> = ({ visible, onClose }) => {
  const [nodes, setNodes] = useState<DialogueNode[]>(INITIAL_NODES);
  const [selectedId, setSelectedId] = useState<string>('node_start');
  const [mode, setMode] = useState<'edit' | 'play'>('edit');
  const [playNodeId, setPlayNodeId] = useState<string>('node_start');
  const [playHistory, setPlayHistory] = useState<string[]>([]);
  const [copiedType, setCopiedType] = useState<'yarn' | 'json' | 'csharp' | null>(null);

  const activeNode = nodes.find((n) => n.id === selectedId) || nodes[0];
  const playNode = nodes.find((n) => n.id === playNodeId) || nodes[0];

  const updateActiveNode = (patch: Partial<DialogueNode>) => {
    setNodes((prev) => prev.map((n) => (n.id === activeNode.id ? { ...n, ...patch } : n)));
  };

  const addNewNode = () => {
    const newId = `node_${nodes.length + 1}`;
    setNodes((prev) => [
      ...prev,
      { id: newId, speaker: 'NPC', emotion: '💬 [기본]', text: '새로운 대사를 입력하세요.', choices: [] },
    ]);
    setSelectedId(newId);
  };

  const buildYarn = () =>
    nodes
      .map((n) => {
        const lines = [
          `title: ${n.id}`,
          `tags: ${n.speaker}`,
          '---',
          `${n.speaker} (${n.emotion}): ${n.text}`,
          ...n.choices.map((c) => `-> ${c.label}\n    <<jump ${c.nextId}>>`),
          '===',
        ];
        return lines.join('\n');
      })
      .join('\n\n');

  const buildUnityCSharp = () =>
    `// DevGround Dialogue Studio — Unity Data\nusing System;\n[Serializable] public class DlgChoice { public string label; public string nextId; }\n[Serializable] public class DlgNode { public string id; public string speaker; public string text; public DlgChoice[] choices; }\n/* JSON Payload:\n${JSON.stringify(nodes, null, 2)}\n*/`;

  const copyExport = (kind: 'yarn' | 'json' | 'csharp') => {
    const payload = kind === 'yarn' ? buildYarn() : kind === 'json' ? JSON.stringify(nodes, null, 2) : buildUnityCSharp();
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(payload).catch(() => {});
    }
    setCopiedType(kind);
    setTimeout(() => setCopiedType((p) => (p === kind ? null : p)), 1600);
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
            borderColor: '#A855F7',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Theme.colors.background, borderBottomWidth: 1, borderBottomColor: Theme.colors.border }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#D8B4FE', fontFamily: 'monospace' }}>
                💬 DIALOGUE_STUDIO // NPC 분기 대화 · 퀘스트 트리 편집기 & 플레이테스트
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                선택지 분기 노드를 만들고 인게임 대화창에서 직접 눌러본 뒤 Yarn Spinner / JSON / Unity C#으로 내보내세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => setMode('edit')}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 7,
                    borderWidth: 1,
                    borderColor: mode === 'edit' ? '#A855F7' : Theme.colors.border,
                    backgroundColor: mode === 'edit' ? 'rgba(168, 85, 247, 0.2)' : Theme.colors.background,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: mode === 'edit' ? '#E9D5FF' : Theme.colors.textLight }}>✏️ 노드 편집기</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setPlayNodeId(nodes[0]?.id || 'node_start');
                    setPlayHistory([]);
                    setMode('play');
                  }}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 7,
                    borderWidth: 1,
                    borderColor: mode === 'play' ? '#00E5FF' : Theme.colors.border,
                    backgroundColor: mode === 'play' ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.background,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: mode === 'play' ? '#00E5FF' : Theme.colors.textLight }}>▶️ 인게임 대화 플레이테스트</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={addNewNode} style={{ backgroundColor: '#22C55E', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>+ 새 대화 노드 추가</Text>
              </TouchableOpacity>
            </View>

            {mode === 'edit' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {/* Node List */}
                <View style={{ flex: 1, minWidth: 220, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 10, gap: 6 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>노드 목록 ({nodes.length})</Text>
                  {nodes.map((n) => (
                    <TouchableOpacity
                      key={n.id}
                      onPress={() => setSelectedId(n.id)}
                      style={{
                        padding: 9,
                        borderRadius: 7,
                        borderWidth: 1,
                        borderColor: n.id === activeNode.id ? '#A855F7' : Theme.colors.border,
                        backgroundColor: n.id === activeNode.id ? 'rgba(168, 85, 247, 0.18)' : Theme.colors.surface,
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '900', color: Theme.colors.text, fontFamily: 'monospace' }}>
                        {n.id} · {n.speaker}
                      </Text>
                      <Text numberOfLines={1} style={{ fontSize: 10.5, color: Theme.colors.textLight, marginTop: 2 }}>{n.text}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Active Node Editor */}
                <View style={{ flex: 2, minWidth: 280, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 12, gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#D8B4FE', fontFamily: 'monospace' }}>EDIT // {activeNode.id}</Text>
                    {nodes.length > 1 && (
                      <TouchableOpacity
                        onPress={() => {
                          const rem = nodes.filter((x) => x.id !== activeNode.id);
                          setNodes(rem);
                          setSelectedId(rem[0].id);
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#F43F5E' }}>노드 삭제</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      style={{ flex: 1, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                      value={activeNode.speaker}
                      onChangeText={(v) => updateActiveNode({ speaker: v })}
                      placeholder="화자 이름"
                      placeholderTextColor={Theme.colors.textLight}
                    />
                    <TextInput
                      style={{ width: 130, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 }}
                      value={activeNode.emotion}
                      onChangeText={(v) => updateActiveNode({ emotion: v })}
                      placeholder="감정 태그"
                      placeholderTextColor={Theme.colors.textLight}
                    />
                  </View>

                  <TextInput
                    style={{ backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5, minHeight: 68 }}
                    multiline
                    value={activeNode.text}
                    onChangeText={(v) => updateActiveNode({ text: v })}
                    placeholder="대사 내용..."
                    placeholderTextColor={Theme.colors.textLight}
                  />

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#00E5FF', fontFamily: 'monospace' }}>선택지 분기 ({activeNode.choices.length})</Text>
                    <TouchableOpacity
                      onPress={() =>
                        updateActiveNode({
                          choices: [...activeNode.choices, { label: '새 선택지', nextId: nodes[nodes.length - 1]?.id || 'node_end' }],
                        })
                      }
                      style={{ backgroundColor: 'rgba(0, 229, 255, 0.16)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 5 }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#00E5FF' }}>+ 선택지 추가</Text>
                    </TouchableOpacity>
                  </View>

                  {activeNode.choices.map((ch, idx) => (
                    <View key={idx} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                      <TextInput
                        style={{ flex: 2, backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5, fontSize: 12 }}
                        value={ch.label}
                        onChangeText={(v) => {
                          const next = activeNode.choices.map((x, i) => (i === idx ? { ...x, label: v } : x));
                          updateActiveNode({ choices: next });
                        }}
                      />
                      <TextInput
                        style={{ width: 110, backgroundColor: Theme.colors.surface, color: '#00E5FF', borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5, fontSize: 11.5, fontFamily: 'monospace' }}
                        value={ch.nextId}
                        onChangeText={(v) => {
                          const next = activeNode.choices.map((x, i) => (i === idx ? { ...x, nextId: v } : x));
                          updateActiveNode({ choices: next });
                        }}
                      />
                      <TouchableOpacity
                        onPress={() => updateActiveNode({ choices: activeNode.choices.filter((_, i) => i !== idx) })}
                      >
                        <Text style={{ color: '#F43F5E', fontWeight: '900', fontSize: 12 }}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </View>
            ) : (
              /* Interactive RPG Dialogue Player */
              <View style={{ backgroundColor: '#090D16', borderWidth: 2, borderColor: '#00E5FF', borderRadius: 12, padding: 16, gap: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>
                    {playNode.emotion} {playNode.speaker} (NODE: {playNode.id})
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setPlayNodeId(nodes[0]?.id || 'node_start');
                      setPlayHistory([]);
                    }}
                    style={{ backgroundColor: '#1E293B', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 5 }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#00E5FF', fontFamily: 'monospace' }}>↺ 처음부터 다시 테스트</Text>
                  </TouchableOpacity>
                </View>

                <View style={{ backgroundColor: '#111827', borderWidth: 1, borderColor: '#334155', borderRadius: 8, padding: 14, minHeight: 84 }}>
                  <Text style={{ fontSize: 14.5, color: '#F1F5F9', lineHeight: 22 }}>{playNode.text}</Text>
                </View>

                <View style={{ gap: 7 }}>
                  {playNode.choices.length === 0 ? (
                    <Text style={{ fontSize: 12, color: '#4ADE80', fontFamily: 'monospace' }}>
                      [대화 종료 도달 — 지나온 경로: {[...playHistory, playNode.id].join(' → ')}]
                    </Text>
                  ) : (
                    playNode.choices.map((ch, idx) => (
                      <TouchableOpacity
                        key={idx}
                        onPress={() => {
                          setPlayHistory((h) => [...h, `${playNode.id}(${ch.label})`]);
                          setPlayNodeId(ch.nextId);
                        }}
                        style={{
                          backgroundColor: '#162032',
                          borderWidth: 1,
                          borderColor: '#00E5FF',
                          borderRadius: 8,
                          paddingHorizontal: 12,
                          paddingVertical: 10,
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '800', color: '#E0F2FE' }}>{ch.label}</Text>
                        <Text style={{ fontSize: 11, color: '#64748B', fontFamily: 'monospace' }}>→ {ch.nextId}</Text>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              </View>
            )}

            {/* Export Row */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <TouchableOpacity onPress={() => copyExport('yarn')} style={{ flex: 1, minWidth: 160, backgroundColor: copiedType === 'yarn' ? '#22C55E' : '#A855F7', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}>
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>
                  {copiedType === 'yarn' ? '✅ .YARN 복사됨' : '📋 Yarn Spinner (.yarn) 복사'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => copyExport('json')} style={{ flex: 1, minWidth: 160, backgroundColor: copiedType === 'json' ? '#22C55E' : '#00E5FF', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}>
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                  {copiedType === 'json' ? '✅ JSON 복사됨' : '📋 Dialogue JSON 복사'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => copyExport('csharp')} style={{ flex: 1, minWidth: 160, backgroundColor: copiedType === 'csharp' ? '#22C55E' : '#F59E0B', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}>
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                  {copiedType === 'csharp' ? '✅ C# 복사됨' : '📋 Unity C# 모델 복사'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
