import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSendToDevLog: () => void;
}

const COLS = 20;
const ROWS = 12;

type TileId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const TILES: Array<{ id: TileId; label: string; short: string; color: string }> = [
  { id: 0, label: '빈 공간', short: '·', color: '#090D16' },
  { id: 1, label: '벽(Wall)', short: '#', color: '#475569' },
  { id: 2, label: '바닥(Floor)', short: ' ', color: '#1E293B' },
  { id: 3, label: '함정(Trap)', short: '^', color: '#F43F5E' },
  { id: 4, label: '보물(Loot)', short: '$', color: '#F59E0B' },
  { id: 5, label: '스폰(Spawn)', short: 'S', color: '#22C55E' },
  { id: 6, label: '보스(Boss)', short: 'B', color: '#A855F7' },
];

function createEmptyGrid(): TileId[][] {
  return Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => 0 as TileId));
}

function generateProceduralDungeon(): TileId[][] {
  const g: TileId[][] = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => 1 as TileId));
  const carveRect = (x0: number, y0: number, w: number, h: number) => {
    for (let y = Math.max(1, y0); y < Math.min(ROWS - 1, y0 + h); y++) {
      for (let x = Math.max(1, x0); x < Math.min(COLS - 1, x0 + w); x++) {
        g[y][x] = 2;
      }
    }
  };
  // Carve 3 rooms & corridors
  carveRect(1, 2, 5, 6);
  carveRect(8, 1, 5, 5);
  carveRect(14, 4, 5, 6);
  carveRect(5, 4, 4, 2);
  carveRect(11, 5, 4, 2);

  g[4][2] = 5; // Spawn
  g[7][16] = 6; // Boss
  g[2][10] = 4; // Loot
  g[5][7] = 3; // Trap
  g[5][13] = 3; // Trap
  return g;
}

export const LevelBlueprintModal: React.FC<Props> = ({ visible, onClose, onSendToDevLog }) => {
  const [grid, setGrid] = useState<TileId[][]>(() => generateProceduralDungeon());
  const [brush, setBrush] = useState<TileId>(1);
  const [copiedType, setCopiedType] = useState<'unity' | 'godot' | 'json' | null>(null);

  const paintCell = (r: number, c: number) => {
    setGrid((prev) =>
      prev.map((row, rIdx) => (rIdx === r ? row.map((cell, cIdx) => (cIdx === c ? brush : cell)) : row))
    );
  };

  const renderOffscreenPng = (): string | null => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
    const cellPx = 24;
    const canvas = document.createElement('canvas');
    canvas.width = COLS * cellPx;
    canvas.height = ROWS * cellPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = TILES.find((x) => x.id === grid[r][c]) || TILES[0];
        ctx.fillStyle = t.color;
        ctx.fillRect(c * cellPx, r * cellPx, cellPx - 1, cellPx - 1);
      }
    }
    return canvas.toDataURL('image/png');
  };

  const buildExport = (kind: 'unity' | 'godot' | 'json') => {
    if (kind === 'json') {
      return JSON.stringify({ width: COLS, height: ROWS, legend: '0=Void,1=Wall,2=Floor,3=Trap,4=Loot,5=Spawn,6=Boss', tiles: grid }, null, 2);
    }
    if (kind === 'godot') {
      return `# Godot 4 Level Blueprint (${COLS}x${ROWS})\nvar level_grid: Array = [\n${grid.map((row) => `  [${row.join(', ')}]`).join(',\n')}\n]`;
    }
    return `// Unity C# 2D Level Grid (${COLS}x${ROWS})\nint[,] levelGrid = new int[${ROWS}, ${COLS}] {\n${grid.map((row) => `    { ${row.join(', ')} }`).join(',\n')}\n};`;
  };

  const handleCopy = (kind: 'unity' | 'godot' | 'json') => {
    const txt = buildExport(kind);
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(txt).catch(() => {});
    }
    setCopiedType(kind);
    setTimeout(() => setCopiedType((p) => (p === kind ? null : p)), 1600);
  };

  const handleDownloadPng = () => {
    const dataUrl = renderOffscreenPng();
    if (!dataUrl || typeof document === 'undefined') return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'devground_level_blueprint.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSendToDevLog = () => {
    const ascii = grid
      .map((row) => row.map((id) => (TILES.find((t) => t.id === id) || TILES[0]).short).join(''))
      .join('\n');
    const dataUrl = renderOffscreenPng();
    ApiClient.setWorkshopDevlogDraft({
      title: `[레벨 디자인] ${COLS}×${ROWS} 던전 블루프린트 시안`,
      content: `## 🗺️ 오늘 설계한 레벨 블루프린트 (${COLS}×${ROWS})\n\n\`\`\`text\n${ascii}\n\`\`\`\n\n- S: 스폰 지점 / $: 보물 / ^: 함정 / B: 보스방`,
      imageUrl: dataUrl || undefined,
      tags: ['DevLog', 'LevelDesign'],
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
            maxWidth: 880,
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
                🗺️ LEVEL_BLUEPRINT // 2D 타일맵 & 로그라이크 던전 에디터
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                타일 브러시로 맵을 그리거나 랜덤 던전을 생성해 Unity/Godot 배열·PNG·개발일지 초안으로 바로 내보내세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {/* Brush & Generators */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                {TILES.map((t) => {
                  const active = brush === t.id;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => setBrush(t.id)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 8,
                        paddingVertical: 5,
                        borderRadius: 6,
                        borderWidth: active ? 2 : 1,
                        borderColor: active ? '#00E5FF' : Theme.colors.border,
                        backgroundColor: Theme.colors.background,
                      }}
                    >
                      <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: t.color, borderWidth: 1, borderColor: '#64748B' }} />
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#00E5FF' : Theme.colors.textLight }}>{t.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity onPress={() => setGrid(generateProceduralDungeon())} style={{ backgroundColor: '#A855F7', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#FFF' }}>🎲 랜덤 던전</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setGrid(createEmptyGrid())} style={{ borderWidth: 1, borderColor: Theme.colors.border, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.textLight }}>초기화</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Interactive 20x12 Grid */}
            <View style={{ backgroundColor: '#05080F', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: Theme.colors.border, alignSelf: 'center', width: '100%', maxWidth: 640 }}>
              {grid.map((row, rIdx) => (
                <View key={rIdx} style={{ flexDirection: 'row', gap: 2, marginBottom: 2 }}>
                  {row.map((cell, cIdx) => {
                    const meta = TILES.find((x) => x.id === cell) || TILES[0];
                    return (
                      <TouchableOpacity
                        key={cIdx}
                        onPress={() => paintCell(rIdx, cIdx)}
                        style={{
                          flex: 1,
                          aspectRatio: 1,
                          backgroundColor: meta.color,
                          borderRadius: 2,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {cell >= 3 && (
                          <Text style={{ fontSize: 9, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>{meta.short}</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* Export Row */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <TouchableOpacity onPress={() => handleCopy('unity')} style={{ flex: 1, minWidth: 145, backgroundColor: copiedType === 'unity' ? '#22C55E' : '#1E293B', borderWidth: 1, borderColor: '#00E5FF', paddingVertical: 9, borderRadius: 7, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>{copiedType === 'unity' ? '✅ 복사됨' : '📋 Unity C# int[,]'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleCopy('godot')} style={{ flex: 1, minWidth: 145, backgroundColor: copiedType === 'godot' ? '#22C55E' : '#1E293B', borderWidth: 1, borderColor: '#A855F7', paddingVertical: 9, borderRadius: 7, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#D8B4FE', fontFamily: 'monospace' }}>{copiedType === 'godot' ? '✅ 복사됨' : '📋 Godot 4 Array'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleCopy('json')} style={{ flex: 1, minWidth: 135, backgroundColor: copiedType === 'json' ? '#22C55E' : '#1E293B', borderWidth: 1, borderColor: '#F59E0B', paddingVertical: 9, borderRadius: 7, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>{copiedType === 'json' ? '✅ 복사됨' : '📋 Tiled JSON'}</Text>
              </TouchableOpacity>
              {Platform.OS === 'web' && (
                <TouchableOpacity onPress={handleDownloadPng} style={{ flex: 1, minWidth: 135, backgroundColor: '#00E5FF', paddingVertical: 9, borderRadius: 7, alignItems: 'center' }}>
                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>⬇️ 미니맵 .PNG</Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity onPress={handleSendToDevLog} style={{ backgroundColor: '#FF6B2C', paddingVertical: 11, borderRadius: 8, alignItems: 'center' }}>
              <Text style={{ fontSize: 12, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>
                📝 완성된 레벨 미니맵 ➔ 개발일지 초안으로 즉시 보내기
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
