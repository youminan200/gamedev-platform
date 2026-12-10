import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  onClose: () => void;
  onPublished?: () => void;
  onRequireLogin?: () => void;
}

type PresetId = 'hitflash' | 'crt' | 'dissolve' | 'outline' | 'wave' | 'chroma';

const SHADER_PRESETS: Array<{ id: PresetId; label: string; desc: string }> = [
  { id: 'hitflash', label: '⚡ 히트 플래시', desc: '피격 시 캐릭터가 순백/네온으로 번쩍이는 타격감 셰이더' },
  { id: 'crt', label: '📺 CRT 스캔라인', desc: '레트로 브라운관 주사선 및 미세 비네팅 효과' },
  { id: 'dissolve', label: '🔥 픽셀 디졸브', desc: '몬스터 처치 시 픽셀 단위로 불타며 사라지는 연출' },
  { id: 'outline', label: '✨ 2D 외곽선', desc: '상호작용 오브젝트·보스 실루엣 강조 네온 아웃라인' },
  { id: 'wave', label: '🌊 물결 왜곡', desc: '수면·열기·포탈 주변의 사인파 굴절 왜곡' },
  { id: 'chroma', label: '🌈 색수차 충격파', desc: '강한 피격/보스 등장 시 RGB 채널 분리 연출' },
];

const COLORS = ['#FFFFFF', '#00E5FF', '#FF6B2C', '#F59E0B', '#A855F7', '#22C55E'];

function generateShaderCode(
  engine: 'Unity' | 'Godot',
  preset: PresetId,
  intensity: number,
  speed: number,
  colorHex: string
): string {
  const fInt = (intensity / 100).toFixed(2);
  const fSpd = (speed / 50).toFixed(2);
  const r = parseInt(colorHex.slice(1, 3), 16) / 255;
  const g = parseInt(colorHex.slice(3, 5), 16) / 255;
  const b = parseInt(colorHex.slice(5, 7), 16) / 255;
  const vec3 = `${r.toFixed(2)}, ${g.toFixed(2)}, ${b.toFixed(2)}`;

  if (engine === 'Godot') {
    if (preset === 'hitflash') {
      return `shader_type canvas_item;\nuniform vec4 flash_color : source_color = vec4(${vec3}, 1.0);\nuniform float flash_amount : hint_range(0.0, 1.0) = ${fInt};\nvoid fragment() {\n  vec4 tex = texture(TEXTURE, UV);\n  tex.rgb = mix(tex.rgb, flash_color.rgb, flash_amount);\n  COLOR = tex;\n}`;
    }
    if (preset === 'crt') {
      return `shader_type canvas_item;\nuniform float scan_strength : hint_range(0.0, 1.0) = ${fInt};\nuniform float speed = ${fSpd};\nvoid fragment() {\n  vec4 tex = texture(TEXTURE, UV);\n  float scan = sin(UV.y * 240.0 + TIME * speed * 6.0) * 0.5 + 0.5;\n  tex.rgb *= 1.0 - (scan * scan_strength * 0.45);\n  COLOR = tex;\n}`;
    }
    if (preset === 'dissolve') {
      return `shader_type canvas_item;\nuniform float dissolve_amt : hint_range(0.0, 1.0) = ${fInt};\nuniform vec4 edge_color : source_color = vec4(${vec3}, 1.0);\nfloat hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nvoid fragment() {\n  vec4 tex = texture(TEXTURE, UV);\n  float n = hash(floor(UV * 32.0));\n  if (n < dissolve_amt) discard;\n  if (n < dissolve_amt + 0.08) tex.rgb = edge_color.rgb;\n  COLOR = tex;\n}`;
    }
    if (preset === 'outline') {
      return `shader_type canvas_item;\nuniform vec4 line_color : source_color = vec4(${vec3}, 1.0);\nuniform float width : hint_range(0.0, 6.0) = ${(intensity / 25).toFixed(2)};\nvoid fragment() {\n  vec2 px = TEXTURE_PIXEL_SIZE * width;\n  float a = texture(TEXTURE, UV).a;\n  float around = texture(TEXTURE, UV + vec2(px.x, 0.0)).a + texture(TEXTURE, UV - vec2(px.x, 0.0)).a + texture(TEXTURE, UV + vec2(0.0, px.y)).a + texture(TEXTURE, UV - vec2(0.0, px.y)).a;\n  COLOR = (a == 0.0 && around > 0.0) ? line_color : texture(TEXTURE, UV);\n}`;
    }
    if (preset === 'wave') {
      return `shader_type canvas_item;\nuniform float amp = ${(intensity * 0.0005).toFixed(4)};\nuniform float speed = ${fSpd};\nvoid fragment() {\n  vec2 uv = UV;\n  uv.x += sin(uv.y * 20.0 + TIME * speed * 4.0) * amp;\n  COLOR = texture(TEXTURE, uv);\n}`;
    }
    return `shader_type canvas_item;\nuniform float shift = ${(intensity * 0.00025).toFixed(4)};\nvoid fragment() {\n  float r = texture(TEXTURE, UV + vec2(shift, 0.0)).r;\n  float g = texture(TEXTURE, UV).g;\n  float b = texture(TEXTURE, UV - vec2(shift, 0.0)).b;\n  float a = texture(TEXTURE, UV).a;\n  COLOR = vec4(r, g, b, a);\n}`;
  }

  // Unity 2D URP HLSL
  return `// DevGround Shader Forge — Unity 2D URP (${preset.toUpperCase()})\nShader "DevGround/2D_${preset.toUpperCase()}" {\n  Properties {\n    _MainTex ("Sprite Texture", 2D) = "white" {}\n    _AccentColor ("Accent Color", Color) = (${vec3}, 1)\n    _Intensity ("Intensity", Range(0, 1)) = ${fInt}\n    _Speed ("Speed", Float) = ${fSpd}\n  }\n  SubShader {\n    Tags { "Queue"="Transparent" "RenderType"="Transparent" }\n    Blend SrcAlpha OneMinusSrcAlpha\n    Pass {\n      HLSLPROGRAM\n      #pragma vertex vert\n      #pragma fragment frag\n      #include "UnityCG.cginc"\n      sampler2D _MainTex; float4 _MainTex_TexelSize;\n      float4 _AccentColor; float _Intensity; float _Speed;\n      struct appdata { float4 vertex : POSITION; float2 uv : TEXCOORD0; };\n      struct v2f { float4 pos : SV_POSITION; float2 uv : TEXCOORD0; };\n      v2f vert(appdata v) { v2f o; o.pos = UnityObjectToClipPos(v.vertex); o.uv = v.uv; return o; }\n      float4 frag(v2f i) : SV_Target {\n        float2 uv = i.uv;\n${
    preset === 'wave'
      ? '        uv.x += sin(uv.y * 20.0 + _Time.y * _Speed * 4.0) * (_Intensity * 0.04);'
      : preset === 'chroma'
        ? '        float r = tex2D(_MainTex, uv + float2(_Intensity * 0.02, 0)).r; float g = tex2D(_MainTex, uv).g; float b = tex2D(_MainTex, uv - float2(_Intensity * 0.02, 0)).b; return float4(r, g, b, tex2D(_MainTex, uv).a);'
        : ''
  }\n        float4 col = tex2D(_MainTex, uv);\n${
    preset === 'hitflash'
      ? '        col.rgb = lerp(col.rgb, _AccentColor.rgb, _Intensity);'
      : preset === 'crt'
        ? '        float scan = 1.0 - (0.5 + 0.5 * sin(uv.y * 240.0 + _Time.y * _Speed * 6.0)) * _Intensity * 0.45; col.rgb *= scan;'
        : preset === 'dissolve'
          ? '        float n = frac(sin(dot(floor(uv * 32.0), float2(12.9898, 78.233))) * 43758.5453); clip(n - _Intensity); if (n < _Intensity + 0.08) col.rgb = _AccentColor.rgb;'
          : preset === 'outline'
            ? '        float aSum = tex2D(_MainTex, uv + float2(_MainTex_TexelSize.x * 2, 0)).a + tex2D(_MainTex, uv - float2(_MainTex_TexelSize.x * 2, 0)).a + tex2D(_MainTex, uv + float2(0, _MainTex_TexelSize.y * 2)).a + tex2D(_MainTex, uv - float2(0, _MainTex_TexelSize.y * 2)).a; if (col.a == 0 && aSum > 0) col = _AccentColor;'
            : ''
  }\n        return col;\n      }\n      ENDHLSL\n    }\n  }\n}`;
}

export const ShaderVfxLabModal: React.FC<Props> = ({ visible, onClose, onPublished, onRequireLogin }) => {
  const [preset, setPreset] = useState<PresetId>('hitflash');
  const [engine, setEngine] = useState<'Unity' | 'Godot'>('Unity');
  const [intensity, setIntensity] = useState<number>(65);
  const [speed, setSpeed] = useState<number>(60);
  const [accentColor, setAccentColor] = useState<string>('#00E5FF');
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    let rafId = 0;
    let t = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          t += 0.016 * (speed / 50);

          // Dark grid backdrop
          ctx.fillStyle = '#090D16';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
          ctx.lineWidth = 1;
          for (let gx = 0; gx < w; gx += 20) {
            ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
          }
          for (let gy = 0; gy < h; gy += 20) {
            ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
          }

          // Pixel Hero Sprite (10x10)
          const px = 12;
          const spriteW = 10 * px;
          const baseX = w / 2 - spriteW / 2;
          const baseY = h / 2 - spriteW / 2 + Math.sin(t * 2.5) * 4;
          const amt = intensity / 100;

          const bodyColor = preset === 'hitflash' && Math.sin(t * 5) > 0
            ? accentColor
            : '#38BDF8';

          for (let row = 0; row < 10; row++) {
            for (let col = 0; col < 10; col++) {
              const isKnight =
                (row >= 1 && row <= 8 && col >= 2 && col <= 7) &&
                !(row === 3 && (col === 3 || col === 6));
              if (!isKnight) continue;

              if (preset === 'dissolve') {
                const hash = Math.abs(Math.sin(row * 12.9898 + col * 78.233) * 43758.5453) % 1;
                const thr = (Math.sin(t * 1.8) * 0.5 + 0.5) * amt;
                if (hash < thr) continue;
                ctx.fillStyle = hash < thr + 0.14 ? accentColor : '#38BDF8';
              } else {
                ctx.fillStyle = row <= 2 ? '#A855F7' : bodyColor;
              }

              const waveShift = preset === 'wave' ? Math.sin(row * 0.8 + t * 5) * amt * 12 : 0;

              if (preset === 'outline') {
                ctx.fillStyle = accentColor;
                ctx.fillRect(baseX + col * px + waveShift - 2, baseY + row * px - 2, px + 4, px + 4);
                ctx.fillStyle = row <= 2 ? '#A855F7' : '#38BDF8';
              }

              if (preset === 'chroma') {
                const shift = amt * 10 * Math.abs(Math.sin(t * 3));
                ctx.fillStyle = 'rgba(255, 59, 92, 0.65)';
                ctx.fillRect(baseX + col * px - shift, baseY + row * px, px - 1, px - 1);
                ctx.fillStyle = 'rgba(0, 229, 255, 0.65)';
                ctx.fillRect(baseX + col * px + shift, baseY + row * px, px - 1, px - 1);
                ctx.fillStyle = '#E2E8F0';
              }

              ctx.fillRect(baseX + col * px + waveShift, baseY + row * px, px - 1, px - 1);
            }
          }

          if (preset === 'crt') {
            ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * amt})`;
            for (let y = (Math.floor(t * 20) % 4); y < h; y += 4) {
              ctx.fillRect(0, y, w, 2);
            }
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [visible, preset, intensity, speed, accentColor]);

  const shaderCode = generateShaderCode(engine, preset, intensity, speed, accentColor);
  const currentMeta = SHADER_PRESETS.find((p) => p.id === preset) || SHADER_PRESETS[0];

  const handleCopy = () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shaderCode).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePublish = async () => {
    if (!ApiClient.getToken()) {
      onRequireLogin?.();
      return;
    }
    setStatusMsg(null);
    setPublishing(true);
    try {
      await ApiClient.postAsset({
        title: `[Shader] ${engine} ${currentMeta.label.replace(/^[^\s]+\s/, '')}`,
        description: `${currentMeta.desc} (강도 ${intensity}%, 속도 ${speed}% 설정). MIT 라이선스 무료 공유.`,
        category: 'Code',
        license: 'MIT',
        code_snippet: shaderCode,
        tags: ['Shader', engine, 'VFX', 'MIT'],
      });
      setStatusMsg('✅ Asset Forge에 MIT 코드 에셋으로 즉시 공유되었습니다!');
      onPublished?.();
    } catch (e: any) {
      setStatusMsg(`⚠️ ${e?.message || '공유 실패'}`);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.86)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 860,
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
                ✨ SHADER_VFX_LAB // 2D 셰이더 · 타격감 라이브 실험실
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                피격 플래시·CRT·디졸브·외곽선 효과를 실시간으로 확인하고 Unity(HLSL) / Godot 4(.gdshader) 코드로 바로 뽑으세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {/* Presets */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {SHADER_PRESETS.map((p) => {
                const active = preset === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setPreset(p.id)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 7,
                      borderWidth: 1,
                      borderColor: active ? '#A855F7' : Theme.colors.border,
                      backgroundColor: active ? 'rgba(168, 85, 247, 0.2)' : Theme.colors.background,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#E9D5FF' : Theme.colors.textLight }}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {/* Live Canvas Preview */}
              <View style={{ flex: 1, minWidth: 260, backgroundColor: '#090D16', borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 10, alignItems: 'center', gap: 8 }}>
                {Platform.OS === 'web' ? (
                  React.createElement('canvas', {
                    ref: canvasRef,
                    width: 300,
                    height: 190,
                    style: { width: '100%', maxWidth: 320, height: 190, borderRadius: 8, border: '1px solid #1E293B' },
                  })
                ) : (
                  <View style={{ height: 150, justifyContent: 'center' }}>
                    <Text style={{ color: '#94A3B8' }}>라이브 캔버스 미리보기는 웹에서 지원됩니다.</Text>
                  </View>
                )}
                <Text style={{ fontSize: 11, color: '#94A3B8', textAlign: 'center' }}>{currentMeta.desc}</Text>
              </View>

              {/* Controls */}
              <View style={{ flex: 1, minWidth: 260, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 12, gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {(['Unity', 'Godot'] as const).map((eng) => (
                    <TouchableOpacity
                      key={eng}
                      onPress={() => setEngine(eng)}
                      style={{
                        flex: 1,
                        paddingVertical: 7,
                        borderRadius: 6,
                        borderWidth: 1,
                        borderColor: engine === eng ? '#00E5FF' : Theme.colors.border,
                        backgroundColor: engine === eng ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.surface,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '900', color: engine === eng ? '#00E5FF' : Theme.colors.textLight }}>
                        {eng === 'Unity' ? 'Unity URP (HLSL)' : 'Godot 4 (.gdshader)'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {[
                  { label: `강도 (${intensity}%)`, val: intensity, set: setIntensity },
                  { label: `속도 (${speed}%)`, val: speed, set: setSpeed },
                ].map((c) => (
                  <View key={c.label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: Theme.colors.text, fontFamily: 'monospace' }}>{c.label}</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => c.set((v) => Math.max(10, v - 10))}
                        style={{ width: 34, paddingVertical: 4, borderRadius: 5, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, alignItems: 'center' }}
                      >
                        <Text style={{ fontWeight: '900', color: Theme.colors.text }}>-</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => c.set((v) => Math.min(100, v + 10))}
                        style={{ width: 34, paddingVertical: 4, borderRadius: 5, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, alignItems: 'center' }}
                      >
                        <Text style={{ fontWeight: '900', color: Theme.colors.text }}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: Theme.colors.textLight }}>강조색:</Text>
                  {COLORS.map((hex) => (
                    <TouchableOpacity
                      key={hex}
                      onPress={() => setAccentColor(hex)}
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: hex,
                        borderWidth: accentColor === hex ? 2.5 : 1,
                        borderColor: accentColor === hex ? '#FFF' : '#475569',
                      }}
                    />
                  ))}
                </View>
              </View>
            </View>

            {/* Generated Code */}
            <View style={{ backgroundColor: '#090B10', borderWidth: 1, borderColor: '#273244', borderRadius: 10, padding: 12 }}>
              <Text selectable style={{ fontSize: 11, color: '#C4B5FD', fontFamily: 'monospace', lineHeight: 16 }}>
                {shaderCode}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <TouchableOpacity
                onPress={handleCopy}
                style={{ flex: 1, minWidth: 180, backgroundColor: copied ? '#10B981' : '#A855F7', paddingVertical: 11, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>
                  {copied ? '✅ 셰이더 코드 복사 완료!' : `📋 ${engine} 셰이더 코드 복사`}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={publishing}
                onPress={handlePublish}
                style={{ flex: 1, minWidth: 200, backgroundColor: '#22C55E', paddingVertical: 11, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                  {publishing ? '⏳ 공유 중...' : '🚀 Asset Forge에 MIT 에셋 즉시 공유'}
                </Text>
              </TouchableOpacity>
            </View>

            {statusMsg ? (
              <Text style={{ fontSize: 12, fontWeight: '800', color: statusMsg.startsWith('⚠️') ? '#F43F5E' : '#22C55E' }}>
                {statusMsg}
              </Text>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
