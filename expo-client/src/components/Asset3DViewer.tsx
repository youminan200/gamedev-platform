import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import { Theme } from '../theme';

type ShaderMode = 'CEL' | 'WIRE' | 'NEON';

interface MeshData {
  vertices: Array<[number, number, number]>;
  faces: Array<{ idx: number[]; baseColor: string }>;
  sourceLabel: string;
}

interface Asset3DViewerProps {
  title: string;
  fileUrl?: string;
  square?: boolean;
}

const DEFAULT_MESH: MeshData = {
  vertices: [
    [-1, -1, -1],
    [1, -1, -1],
    [1, 1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
    [1, -1, 1],
    [1, 1, 1],
    [-1, 1, 1],
    [0, 1.65, 0],
  ],
  faces: [
    { idx: [4, 5, 6, 7], baseColor: '#FF6B2C' },
    { idx: [0, 1, 2, 3], baseColor: '#1E293B' },
    { idx: [0, 3, 7, 4], baseColor: '#334155' },
    { idx: [1, 5, 6, 2], baseColor: '#0EA5E9' },
    { idx: [0, 4, 5, 1], baseColor: '#0F172A' },
    { idx: [3, 2, 8], baseColor: '#A855F7' },
    { idx: [2, 6, 8], baseColor: '#F97316' },
    { idx: [6, 7, 8], baseColor: '#00E5FF' },
    { idx: [7, 3, 8], baseColor: '#6366F1' },
  ],
  sourceLabel: 'PREVIEW MESH',
};

const PALETTE = ['#FF6B2C', '#0EA5E9', '#A855F7', '#334155', '#00E5FF', '#F59E0B'];

function normalizeMesh(vertices: Array<[number, number, number]>, faces: Array<{ idx: number[]; baseColor: string }>, sourceLabel: string): MeshData {
  if (vertices.length === 0 || faces.length === 0) return DEFAULT_MESH;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const [x, y, z] of vertices) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;
  const maxSpan = Math.max(0.0001, maxX - minX, maxY - minY, maxZ - minZ);
  const scale = 2.4 / maxSpan;
  const normVerts: Array<[number, number, number]> = vertices.map(([x, y, z]) => [
    (x - cx) * scale,
    (y - cy) * scale,
    (z - cz) * scale,
  ]);

  // Keep <= 1800 faces smoothly sorted at 60fps
  let sampledFaces = faces;
  if (faces.length > 1800) {
    const step = Math.ceil(faces.length / 1800);
    sampledFaces = faces.filter((_, idx) => idx % step === 0);
  }
  return { vertices: normVerts, faces: sampledFaces, sourceLabel };
}

function parseObjMesh(objText: string, name = 'OBJ'): MeshData | null {
  const vertices: Array<[number, number, number]> = [];
  const faces: Array<{ idx: number[]; baseColor: string }> = [];
  const lines = objText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('v ')) {
      const parts = line.split(/\s+/);
      if (parts.length >= 4) {
        vertices.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0]);
      }
    } else if (line.startsWith('f ')) {
      const parts = line.split(/\s+/).slice(1);
      const idxs: number[] = [];
      for (const p of parts) {
        const rawIdx = parseInt(p.split('/')[0], 10);
        if (!Number.isNaN(rawIdx)) {
          const resolved = rawIdx < 0 ? vertices.length + rawIdx : rawIdx - 1;
          if (resolved >= 0 && resolved < vertices.length) idxs.push(resolved);
        }
      }
      if (idxs.length >= 3) {
        faces.push({ idx: idxs.slice(0, 4), baseColor: PALETTE[faces.length % PALETTE.length] });
      }
    }
  }
  if (vertices.length === 0 || faces.length === 0) return null;
  return normalizeMesh(vertices, faces, `${name} · ${vertices.length}V / ${faces.length}F`);
}

function parseGlbMesh(buffer: ArrayBuffer, name = 'GLB'): MeshData | null {
  if (buffer.byteLength < 20) return null;
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546C67) return null; // 'glTF'

  let offset = 12;
  let gltfJson: any = null;
  let binBuffer: Uint8Array | null = null;

  while (offset + 8 <= buffer.byteLength) {
    const chunkLen = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const chunkData = new Uint8Array(buffer, offset + 8, Math.min(chunkLen, buffer.byteLength - (offset + 8)));
    if (chunkType === 0x4E4F534A) {
      gltfJson = JSON.parse(new TextDecoder().decode(chunkData));
    } else if (chunkType === 0x004E4942) {
      binBuffer = chunkData;
    }
    offset += 8 + chunkLen;
  }
  if (!gltfJson || !binBuffer || !Array.isArray(gltfJson.meshes) || gltfJson.meshes.length === 0) return null;

  const accessors = gltfJson.accessors || [];
  const bufferViews = gltfJson.bufferViews || [];
  const allVertices: Array<[number, number, number]> = [];
  const allFaces: Array<{ idx: number[]; baseColor: string }> = [];

  for (const mesh of gltfJson.meshes) {
    for (const prim of mesh.primitives || []) {
      const posIdx = prim.attributes?.POSITION;
      if (posIdx === undefined) continue;
      const posAcc = accessors[posIdx];
      const posView = bufferViews[posAcc.bufferView];
      if (!posAcc || !posView) continue;

      const baseVertexOffset = allVertices.length;
      const posOffset = binBuffer.byteOffset + (posView.byteOffset || 0) + (posAcc.byteOffset || 0);
      const posStride = posView.byteStride || 12;
      const posDv = new DataView(binBuffer.buffer, posOffset, posAcc.count * posStride);
      for (let i = 0; i < posAcc.count; i++) {
        const b = i * posStride;
        allVertices.push([
          posDv.getFloat32(b, true),
          posDv.getFloat32(b + 4, true),
          posDv.getFloat32(b + 8, true),
        ]);
      }

      if (prim.indices !== undefined) {
        const idxAcc = accessors[prim.indices];
        const idxView = bufferViews[idxAcc.bufferView];
        if (idxAcc && idxView) {
          const iOff = binBuffer.byteOffset + (idxView.byteOffset || 0) + (idxAcc.byteOffset || 0);
          const iDv = new DataView(binBuffer.buffer, iOff, idxView.byteLength);
          const readIdx = (k: number) =>
            idxAcc.componentType === 5123 ? iDv.getUint16(k * 2, true)
            : idxAcc.componentType === 5121 ? iDv.getUint8(k)
            : iDv.getUint32(k * 4, true);

          for (let i = 0; i + 2 < idxAcc.count; i += 3) {
            allFaces.push({
              idx: [baseVertexOffset + readIdx(i), baseVertexOffset + readIdx(i + 1), baseVertexOffset + readIdx(i + 2)],
              baseColor: PALETTE[allFaces.length % PALETTE.length],
            });
          }
        }
      } else {
        for (let i = 0; i + 2 < posAcc.count; i += 3) {
          allFaces.push({
            idx: [baseVertexOffset + i, baseVertexOffset + i + 1, baseVertexOffset + i + 2],
            baseColor: PALETTE[allFaces.length % PALETTE.length],
          });
        }
      }
    }
  }

  if (allVertices.length === 0 || allFaces.length === 0) return null;
  return normalizeMesh(allVertices, allFaces, `${name} · ${allVertices.length}V / ${allFaces.length}T`);
}

export const Asset3DViewer: React.FC<Asset3DViewerProps> = ({ title, fileUrl, square = false }) => {
  const [shader, setShader] = useState<ShaderMode>('CEL');
  const [autoSpin, setAutoSpin] = useState<boolean>(true);
  const [meshSource, setMeshSource] = useState<string>(DEFAULT_MESH.sourceLabel);
  const meshRef = useRef<MeshData>(DEFAULT_MESH);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rotRef = useRef({ yaw: 0.65, pitch: 0.42, dragging: false, lastX: 0, lastY: 0 });
  const shaderRef = useRef<ShaderMode>(shader);
  const autoSpinRef = useRef<boolean>(autoSpin);

  useEffect(() => {
    shaderRef.current = shader;
  }, [shader]);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !fileUrl) return;
    const clean = fileUrl.trim();
    if (!/\.(glb|obj)(\?.*)?$/i.test(clean)) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(clean);
        if (!res.ok || cancelled) return;
        if (/\.glb(\?.*)?$/i.test(clean)) {
          const buf = await res.arrayBuffer();
          const parsed = parseGlbMesh(buf, 'REMOTE GLB');
          if (parsed && !cancelled) {
            meshRef.current = parsed;
            setMeshSource(parsed.sourceLabel);
          }
        } else {
          const text = await res.text();
          const parsed = parseObjMesh(text, 'REMOTE OBJ');
          if (parsed && !cancelled) {
            meshRef.current = parsed;
            setMeshSource(parsed.sourceLabel);
          }
        }
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [fileUrl]);

  const handleOpenLocalModel = (e: any) => {
    e?.stopPropagation?.();
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (!fileInputRef.current) {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.glb,.obj';
      inp.onchange = (ev: any) => {
        const file = ev.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        if (file.name.toLowerCase().endsWith('.glb')) {
          reader.onload = () => {
            const parsed = parseGlbMesh(reader.result as ArrayBuffer, file.name.slice(0, 14));
            if (parsed) {
              meshRef.current = parsed;
              setMeshSource(parsed.sourceLabel);
            }
          };
          reader.readAsArrayBuffer(file);
        } else {
          reader.onload = () => {
            const parsed = parseObjMesh(String(reader.result || ''), file.name.slice(0, 14));
            if (parsed) {
              meshRef.current = parsed;
              setMeshSource(parsed.sourceLabel);
            }
          };
          reader.readAsText(file);
        }
      };
      fileInputRef.current = inp;
    }
    fileInputRef.current.value = '';
    fileInputRef.current.click();
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const onDown = (e: PointerEvent) => {
      e.stopPropagation();
      rotRef.current.dragging = true;
      rotRef.current.lastX = e.clientX;
      rotRef.current.lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!rotRef.current.dragging) return;
      e.stopPropagation();
      const dx = e.clientX - rotRef.current.lastX;
      const dy = e.clientY - rotRef.current.lastY;
      rotRef.current.yaw += dx * 0.012;
      rotRef.current.pitch = Math.max(-1.2, Math.min(1.2, rotRef.current.pitch + dy * 0.012));
      rotRef.current.lastX = e.clientX;
      rotRef.current.lastY = e.clientY;
    };
    const onUp = () => {
      rotRef.current.dragging = false;
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let rafId = 0;
    const render = () => {
      if (autoSpinRef.current && !rotRef.current.dragging) {
        rotRef.current.yaw += 0.014;
      }

      const cw = Math.max(220, Math.round(canvas.clientWidth || (square ? 260 : 420)));
      const ch = Math.max(170, Math.round(canvas.clientHeight || (square ? 220 : 185)));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#070B12';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = shaderRef.current === 'WIRE' ? 'rgba(0, 229, 255, 0.22)' : 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 24) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 24) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      const { yaw, pitch } = rotRef.current;
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
      const activeMesh = meshRef.current;

      const scaleBase = Math.min(w, h) * 0.85;
      const projected = activeMesh.vertices.map(([vx, vy, vz]) => {
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosP - z1 * sinP;
        const z2 = vy * sinP + z1 * cosP;
        const dist = 4.2;
        const scale = scaleBase / Math.max(0.5, dist - z2);
        return {
          x: w / 2 + x1 * scale,
          y: h / 2 - y2 * scale + 6,
          z: z2,
        };
      });

      const sortedFaces = activeMesh.faces.map((face) => {
        const avgZ = face.idx.reduce((sum, idx) => sum + (projected[idx]?.z || 0), 0) / face.idx.length;
        return { ...face, avgZ };
      }).sort((a, b) => a.avgZ - b.avgZ);

      sortedFaces.forEach((face) => {
        ctx.beginPath();
        face.idx.forEach((vIdx, idx) => {
          const p = projected[vIdx];
          if (!p) return;
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();

        if (shaderRef.current === 'WIRE') {
          ctx.fillStyle = 'rgba(0, 229, 255, 0.08)';
          ctx.fill();
          ctx.strokeStyle = '#00E5FF';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else if (shaderRef.current === 'NEON') {
          ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
          ctx.fill();
          ctx.strokeStyle = '#E879F9';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        } else {
          ctx.fillStyle = face.baseColor;
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      });

      ctx.lineWidth = 2;
      ctx.strokeStyle = '#EF4444'; ctx.beginPath(); ctx.moveTo(22, h - 18); ctx.lineTo(42, h - 11); ctx.stroke();
      ctx.strokeStyle = '#22C55E'; ctx.beginPath(); ctx.moveTo(22, h - 18); ctx.lineTo(22, h - 38); ctx.stroke();
      ctx.strokeStyle = '#38BDF8'; ctx.beginPath(); ctx.moveTo(22, h - 18); ctx.lineTo(8, h - 11); ctx.stroke();
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(square ? 'DRAG 3D · ORBIT' : 'DRAG TO ORBIT · GLB/OBJ REALTIME VIEWPORT', 52, h - 12);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [square]);

  return (
    <View
      style={{
        backgroundColor: '#0B0F16',
        borderWidth: 1,
        borderColor: Theme.colors.border,
        borderRadius: 6,
        overflow: 'hidden',
        marginBottom: square ? 8 : 10,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: 8,
          paddingVertical: 6,
          borderBottomWidth: 1,
          borderBottomColor: '#273244',
          flexWrap: 'wrap',
          gap: 4,
        }}
      >
        <Text numberOfLines={1} style={{ color: '#00E5FF', fontSize: 10, fontWeight: '900', fontFamily: 'monospace' }}>
          🧊 {meshSource}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
          {Platform.OS === 'web' && (
            <TouchableOpacity
              onPress={handleOpenLocalModel}
              style={{ backgroundColor: '#1E2634', borderWidth: 1, borderColor: '#00E5FF', paddingHorizontal: 6, paddingVertical: 2.5, borderRadius: 4 }}
            >
              <Text style={{ color: '#00E5FF', fontSize: 9.5, fontWeight: '900', fontFamily: 'monospace' }}>📂 .GLB</Text>
            </TouchableOpacity>
          )}
          {(['CEL', 'WIRE', 'NEON'] as const).map((mode) => (
            <TouchableOpacity
              key={mode}
              onPress={(e: any) => {
                e?.stopPropagation?.();
                setShader(mode);
              }}
              style={{
                backgroundColor: shader === mode ? '#FF6B2C' : '#1E2634',
                paddingHorizontal: 6,
                paddingVertical: 2.5,
                borderRadius: 4,
              }}
            >
              <Text style={{ color: '#FFF', fontSize: 9.5, fontWeight: '800', fontFamily: 'monospace' }}>{mode}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            onPress={(e: any) => {
              e?.stopPropagation?.();
              setAutoSpin((s) => !s);
            }}
            style={{
              backgroundColor: autoSpin ? '#22C55E' : '#1E2634',
              paddingHorizontal: 6,
              paddingVertical: 2.5,
              borderRadius: 4,
            }}
          >
            <Text style={{ color: '#FFF', fontSize: 9.5, fontWeight: '800', fontFamily: 'monospace' }}>
              {autoSpin ? '⟳' : '⏸'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {Platform.OS === 'web' ? (
        React.createElement('canvas', {
          ref: canvasRef,
          style: square
            ? { width: '100%', aspectRatio: '1 / 1', maxHeight: 225, display: 'block', cursor: 'grab' }
            : { width: '100%', height: 195, display: 'block', cursor: 'grab' },
        })
      ) : (
        <View style={{ padding: 16, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#00E5FF', fontSize: 12, fontWeight: '800', fontFamily: 'monospace' }}>
            🧊 3D 에셋: {title}
          </Text>
        </View>
      )}
    </View>
  );
};
