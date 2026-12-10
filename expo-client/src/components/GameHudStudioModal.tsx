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

type HudTheme = 'pixel' | 'cyber' | 'fantasy' | 'minimal';
type InputDevice = 'PC' | 'Xbox' | 'PS' | 'SteamDeck';

export const GameHudStudioModal: React.FC<Props> = ({ visible, onClose, onPublished, onRequireLogin }) => {
  const [hudTheme, setHudTheme] = useState<HudTheme>('cyber');
  const [device, setDevice] = useState<InputDevice>('SteamDeck');
  const [hpPct, setHpPct] = useState<number>(78);
  const [mpPct, setMpPct] = useState<number>(62);
  const [accent, setAccent] = useState<string>('#00E5FF');
  const [publishing, setPublishing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Checkerboard transparent hint or subtle studio frame
    ctx.fillStyle = hudTheme === 'pixel' ? '#131624' : hudTheme === 'fantasy' ? '#1C140D' : '#0B101B';
    ctx.fillRect(0, 0, w, h);

    const radius = hudTheme === 'pixel' ? 0 : hudTheme === 'cyber' ? 6 : 12;
    const drawBox = (x: number, y: number, bw: number, bh: number, borderCol: string, fillCol: string) => {
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = hudTheme === 'pixel' ? 3 : 2;
      ctx.beginPath();
      if (radius === 0) {
        ctx.rect(x, y, bw, bh);
      } else {
        ctx.roundRect(x, y, bw, bh, radius);
      }
      ctx.fill();
      ctx.stroke();
    };

    // 1. HP & MP Bars
    drawBox(24, 24, 260, 26, accent, '#0F172A');
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(28, 28, Math.round((252 * hpPct) / 100), 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`HP ${hpPct}/100`, 36, 41);

    drawBox(24, 58, 210, 20, '#38BDF8', '#0F172A');
    ctx.fillStyle = '#3B82F6';
    ctx.fillRect(28, 62, Math.round((202 * mpPct) / 100), 12);
    ctx.fillStyle = '#E0F2FE';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`MP ${mpPct}%`, 36, 72);

    // 2. Gamepad / Keyboard Prompt Badges
    const prompts =
      device === 'PC'
        ? ['[E] 상호작용', '[SPACE] 점프', '[SHIFT] 대시']
        : device === 'PS'
          ? ['(△) 스킬', '(✕) 점프', '(○) 회피']
          : ['(Y) 스킬', '(A) 점프', '(B) 회피'];
    prompts.forEach((txt, idx) => {
      const px = 24 + idx * 142;
      drawBox(px, 98, 132, 34, accent, '#162032');
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(txt, px + 14, 119);
    });

    // 3. 9-Slice Dialogue Window Kit
    drawBox(24, 150, 432, 86, hudTheme === 'fantasy' ? '#F59E0B' : accent, 'rgba(15, 23, 42, 0.94)');
    ctx.fillStyle = accent;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`◆ NPC DIALOGUE // ${hudTheme.toUpperCase()} 9-SLICE HUD`, 40, 174);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '12px sans-serif';
    ctx.fillText('“패링 타이밍에 맞춰 [회피] 키를 누르면 무적 판정이 발동합니다!”', 40, 202);
  }, [visible, hudTheme, device, hpPct, mpPct, accent]);

  const handleDownloadPng = () => {
    if (Platform.OS !== 'web' || !canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `devground_hud_${hudTheme}_${device.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setStatusMsg('✅ HUD 키트 .PNG 다운로드 완료!');
  };

  const handlePublish = async () => {
    if (!ApiClient.getToken()) {
      onRequireLogin?.();
      return;
    }
    if (Platform.OS !== 'web' || !canvasRef.current) return;
    setStatusMsg(null);
    setPublishing(true);
    try {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      const uploaded = await ApiClient.uploadGeneratedAssetData(dataUrl, `hud_${hudTheme}_${device}.png`);
      await ApiClient.postAsset({
        title: `[UI Kit] ${hudTheme.toUpperCase()} HUD & ${device} 프롬프트 세트`,
        description: `Game HUD Studio로 생성한 HP/MP 바 · 버튼 프롬프트 · 9-Slice 대화창 UI 키트 (CC0 무료 상업 사용 가능).`,
        category: 'UI',
        license: 'CC0',
        image_url: uploaded.url,
        file_url: uploaded.url,
        tags: ['UI', 'HUD', device, 'CC0'],
      });
      setStatusMsg('✅ Asset Forge(UI 카테고리)에 CC0 에셋으로 즉시 공유되었습니다!');
      onPublished?.();
    } catch (e: any) {
      setStatusMsg(`⚠️ ${e?.message || '공유 실패'}`);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.88)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 820,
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
                🎛️ GAME_HUD_STUDIO // 체력바 · 게임패드 프롬프트 · 9-Slice UI 키트
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                테마와 플랫폼 키셋을 골라 `.PNG` UI 시트로 저장하거나 Asset Forge에 CC0로 공유하세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(['pixel', 'cyber', 'fantasy', 'minimal'] as const).map((th) => (
                <TouchableOpacity
                  key={th}
                  onPress={() => setHudTheme(th)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: hudTheme === th ? '#00E5FF' : Theme.colors.border,
                    backgroundColor: hudTheme === th ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.background,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: hudTheme === th ? '#00E5FF' : Theme.colors.textLight, fontFamily: 'monospace' }}>
                    {th.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
              {(['PC', 'Xbox', 'PS', 'SteamDeck'] as const).map((dv) => (
                <TouchableOpacity
                  key={dv}
                  onPress={() => setDevice(dv)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: device === dv ? '#A855F7' : Theme.colors.border,
                    backgroundColor: device === dv ? 'rgba(168, 85, 247, 0.18)' : Theme.colors.background,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: device === dv ? '#E9D5FF' : Theme.colors.textLight }}>
                    {dv}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ backgroundColor: '#090D16', borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 12, alignItems: 'center' }}>
              {Platform.OS === 'web' ? (
                React.createElement('canvas', {
                  ref: canvasRef,
                  width: 480,
                  height: 260,
                  style: { width: '100%', maxWidth: 520, height: 'auto', borderRadius: 8 },
                })
              ) : (
                <Text style={{ color: '#94A3B8' }}>UI 캔버스 생성기는 웹 환경에서 지원됩니다.</Text>
              )}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <TouchableOpacity onPress={() => setHpPct((v) => Math.max(10, (v + 25) % 105 || 25))} style={{ borderWidth: 1, borderColor: '#EF4444', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#FCA5A5' }}>HP 비율 ({hpPct}%)</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setMpPct((v) => Math.max(10, (v + 25) % 105 || 25))} style={{ borderWidth: 1, borderColor: '#3B82F6', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#93C5FD' }}>MP 비율 ({mpPct}%)</Text>
              </TouchableOpacity>
              {['#00E5FF', '#22C55E', '#F59E0B', '#A855F7', '#FF6B2C'].map((hex) => (
                <TouchableOpacity
                  key={hex}
                  onPress={() => setAccent(hex)}
                  style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: hex, borderWidth: accent === hex ? 2.5 : 1, borderColor: '#FFF' }}
                />
              ))}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <TouchableOpacity onPress={handleDownloadPng} style={{ flex: 1, minWidth: 180, backgroundColor: '#00E5FF', paddingVertical: 11, borderRadius: 8, alignItems: 'center' }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>⬇️ HUD 키트 .PNG 저장</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={publishing} onPress={handlePublish} style={{ flex: 1, minWidth: 200, backgroundColor: '#22C55E', paddingVertical: 11, borderRadius: 8, alignItems: 'center' }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                  {publishing ? '⏳ 공유 중...' : '🚀 Asset Forge(UI)에 CC0 공유'}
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
