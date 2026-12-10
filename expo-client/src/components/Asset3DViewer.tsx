import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import { Theme } from '../theme';

type ShaderMode = 'CEL' | 'WIRE' | 'NEON';

interface Asset3DViewerProps {
  title: string;
  fileUrl?: string;
}

const VERTICES: Array<[number, number, number]> = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
  [0, 1.65, 0],
];

const FACES: Array<{ idx: number[]; baseColor: string }> = [
  { idx: [4, 5, 6, 7], baseColor: '#FF6B2C' },
  { idx: [0, 1, 2, 3], baseColor: '#1E293B' },
  { idx: [0, 3, 7, 4], baseColor: '#334155' },
  { idx: [1, 5, 6, 2], baseColor: '#0EA5E9' },
  { idx: [0, 4, 5, 1], baseColor: '#0F172A' },
  { idx: [3, 2, 8], baseColor: '#A855F7' },
  { idx: [2, 6, 8], baseColor: '#F97316' },
  { idx: [6, 7, 8], baseColor: '#00E5FF' },
  { idx: [7, 3, 8], baseColor: '#6366F1' },
];

export const Asset3DViewer: React.FC<Asset3DViewerProps> = ({ title, fileUrl }) => {
  const [shader, setShader] = useState<ShaderMode>('CEL');
  const [autoSpin, setAutoSpin] = useState<boolean>(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#070B12';
      ctx.fillRect(0, 0, w, h);

      // Blueprint floor grid
      ctx.strokeStyle = shaderRef.current === 'WIRE' ? 'rgba(0, 229, 255, 0.22)' : 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 28) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 28) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      const { yaw, pitch } = rotRef.current;
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

      const projected = VERTICES.map(([vx, vy, vz]) => {
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosP - z1 * sinP;
        const z2 = vy * sinP + z1 * cosP;
        const dist = 4.6;
        const scale = 165 / (dist - z2);
        return {
          x: w / 2 + x1 * scale,
          y: h / 2 - y2 * scale + 10,
          z: z2,
        };
      });

      const sortedFaces = FACES.map((face) => {
        const avgZ = face.idx.reduce((sum, idx) => sum + projected[idx].z, 0) / face.idx.length;
        return { ...face, avgZ };
      }).sort((a, b) => a.avgZ - b.avgZ);

      sortedFaces.forEach((face) => {
        ctx.beginPath();
        face.idx.forEach((vIdx, idx) => {
          const p = projected[vIdx];
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();

        if (shaderRef.current === 'WIRE') {
          ctx.fillStyle = 'rgba(0, 229, 255, 0.08)';
          ctx.fill();
          ctx.strokeStyle = '#00E5FF';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (shaderRef.current === 'NEON') {
          ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
          ctx.fill();
          ctx.strokeStyle = '#E879F9';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.fillStyle = face.baseColor;
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      });

      // RGB X/Y/Z Gizmo overlay (bottom-left)
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#EF4444'; ctx.beginPath(); ctx.moveTo(26, h - 22); ctx.lineTo(50, h - 14); ctx.stroke();
      ctx.strokeStyle = '#22C55E'; ctx.beginPath(); ctx.moveTo(26, h - 22); ctx.lineTo(26, h - 46); ctx.stroke();
      ctx.strokeStyle = '#38BDF8'; ctx.beginPath(); ctx.moveTo(26, h - 22); ctx.lineTo(10, h - 14); ctx.stroke();
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText('DRAG TO ORBIT · 3D MESH VIEWPORT', 66, h - 14);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  return (
    <View
      style={{
        backgroundColor: '#0B0F16',
        borderWidth: 1,
        borderColor: Theme.colors.border,
        borderRadius: 10,
        overflow: 'hidden',
        marginBottom: 10,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: 10,
          paddingVertical: 7,
          borderBottomWidth: 1,
          borderBottomColor: '#273244',
          flexWrap: 'wrap',
          gap: 6,
        }}
      >
        <Text style={{ color: '#00E5FF', fontSize: 10.5, fontWeight: '900', fontFamily: 'monospace' }}>
          🧊 3D_TURNTABLE // {fileUrl && /\.(glb|gltf|fbx|obj)/i.test(fileUrl) ? 'MODEL READY' : 'MESH PREVIEW'}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {(['CEL', 'WIRE', 'NEON'] as const).map((mode) => (
            <TouchableOpacity
              key={mode}
              onPress={(e: any) => {
                e?.stopPropagation?.();
                setShader(mode);
              }}
              style={{
                backgroundColor: shader === mode ? '#FF6B2C' : '#1E2634',
                paddingHorizontal: 7,
                paddingVertical: 3,
                borderRadius: 5,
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
              paddingHorizontal: 7,
              paddingVertical: 3,
              borderRadius: 5,
            }}
          >
            <Text style={{ color: '#FFF', fontSize: 9.5, fontWeight: '800', fontFamily: 'monospace' }}>
              {autoSpin ? '⟳ SPIN ON' : '⏸ PAUSED'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {Platform.OS === 'web' ? (
        React.createElement('canvas', {
          ref: canvasRef,
          width: 480,
          height: 170,
          style: { width: '100%', height: 170, display: 'block', cursor: 'grab' },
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
