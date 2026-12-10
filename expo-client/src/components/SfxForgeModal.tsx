import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, TextInput, ScrollView, Platform } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  visible: boolean;
  onClose: () => void;
  onPublished?: () => void;
  onRequireLogin?: () => void;
}

type WaveType = 'square' | 'sawtooth' | 'triangle' | 'sine' | 'noise';

interface SfxPreset {
  id: string;
  label: string;
  wave: WaveType;
  freqStart: number;
  freqEnd: number;
  durationMs: number;
  volume: number;
}

const SFX_PRESETS: SfxPreset[] = [
  { id: 'jump', label: '🦘 점프', wave: 'square', freqStart: 220, freqEnd: 620, durationMs: 220, volume: 0.45 },
  { id: 'laser', label: '🔫 레이저', wave: 'sawtooth', freqStart: 960, freqEnd: 170, durationMs: 240, volume: 0.42 },
  { id: 'coin', label: '🪙 코인 획득', wave: 'square', freqStart: 988, freqEnd: 1319, durationMs: 260, volume: 0.4 },
  { id: 'explosion', label: '💥 폭발', wave: 'noise', freqStart: 180, freqEnd: 40, durationMs: 480, volume: 0.55 },
  { id: 'hit', label: '💢 피격/패링', wave: 'noise', freqStart: 540, freqEnd: 90, durationMs: 180, volume: 0.5 },
  { id: 'powerup', label: '⚡ 파워업', wave: 'triangle', freqStart: 300, freqEnd: 1120, durationMs: 360, volume: 0.48 },
  { id: 'click', label: '🖱️ UI 클릭', wave: 'sine', freqStart: 780, freqEnd: 440, durationMs: 90, volume: 0.4 },
];

function synthesizeSamples(
  wave: WaveType,
  freqStart: number,
  freqEnd: number,
  durationMs: number,
  volume: number,
  sampleRate = 22050
): Float32Array {
  const len = Math.max(128, Math.floor((sampleRate * durationMs) / 1000));
  const out = new Float32Array(len);
  let phase = 0;
  let noiseHold = 0;
  let noiseCounter = 0;

  for (let i = 0; i < len; i++) {
    const t = i / len;
    const freq = Math.max(20, freqStart + (freqEnd - freqStart) * t);
    const env = Math.pow(1 - t, 1.35) * volume;
    phase += (2 * Math.PI * freq) / sampleRate;

    let sample = 0;
    if (wave === 'sine') {
      sample = Math.sin(phase);
    } else if (wave === 'square') {
      sample = Math.sin(phase) >= 0 ? 1 : -1;
    } else if (wave === 'sawtooth') {
      const p = (phase / (2 * Math.PI)) % 1;
      sample = 2 * p - 1;
    } else if (wave === 'triangle') {
      const p = (phase / (2 * Math.PI)) % 1;
      sample = 1 - 4 * Math.abs(Math.round(p - 0.25) - (p - 0.25));
    } else {
      // Stepped retro noise
      const step = Math.max(1, Math.round(sampleRate / Math.max(60, freq * 6)));
      if (noiseCounter % step === 0) {
        noiseHold = Math.random() * 2 - 1;
      }
      noiseCounter += 1;
      sample = noiseHold;
    }
    out[i] = Math.max(-1, Math.min(1, sample * env));
  }
  return out;
}

function encodeWavBytes(samples: Float32Array, sampleRate = 22050): Uint8Array {
  const dataLen = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataLen);
  const view = new DataView(buf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLen, true);

  let pos = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    pos += 2;
  }
  return new Uint8Array(buf);
}

export const SfxForgeModal: React.FC<Props> = ({ visible, onClose, onPublished, onRequireLogin }) => {
  const [title, setTitle] = useState('8-Bit Retro Jump SFX');
  const [wave, setWave] = useState<WaveType>('square');
  const [freqStart, setFreqStart] = useState<number>(220);
  const [freqEnd, setFreqEnd] = useState<number>(620);
  const [durationMs, setDurationMs] = useState<number>(220);
  const [volume, setVolume] = useState<number>(0.45);
  const [publishing, setPublishing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const applyPreset = (p: SfxPreset) => {
    setTitle(`8-Bit ${p.label.replace(/^[^\s]+\s/, '')} SFX`);
    setWave(p.wave);
    setFreqStart(p.freqStart);
    setFreqEnd(p.freqEnd);
    setDurationMs(p.durationMs);
    setVolume(p.volume);
    playPreview(p.wave, p.freqStart, p.freqEnd, p.durationMs, p.volume);
  };

  const handleRandomize = () => {
    const waves: WaveType[] = ['square', 'sawtooth', 'triangle', 'sine', 'noise'];
    const nextWave = waves[Math.floor(Math.random() * waves.length)];
    const nextStart = Math.round(120 + Math.random() * 900);
    const nextEnd = Math.round(60 + Math.random() * 1100);
    const nextDur = Math.round(90 + Math.random() * 380);
    setWave(nextWave);
    setFreqStart(nextStart);
    setFreqEnd(nextEnd);
    setDurationMs(nextDur);
    setTitle(`Retro ${nextWave.toUpperCase()} SFX #${Math.floor(Math.random() * 90 + 10)}`);
    playPreview(nextWave, nextStart, nextEnd, nextDur, volume);
  };

  const playPreview = (
    w: WaveType = wave,
    fs: number = freqStart,
    fe: number = freqEnd,
    dur: number = durationMs,
    vol: number = volume
  ) => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const samples = synthesizeSamples(w, fs, fe, dur, vol, 22050);
      const buffer = ctx.createBuffer(1, samples.length, 22050);
      buffer.getChannelData(0).set(samples);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start();
    } catch {}
  };

  const handleDownloadWav = () => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const samples = synthesizeSamples(wave, freqStart, freqEnd, durationMs, volume, 22050);
    const bytes = encodeWavBytes(samples, 22050);
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const slug = (title || 'retro_sfx').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'retro_sfx';
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg(`✅ ${slug}.wav 다운로드 완료!`);
  };

  const handlePublishToForge = async () => {
    if (!ApiClient.getToken()) {
      onRequireLogin?.();
      return;
    }
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    setStatusMsg(null);
    setPublishing(true);
    try {
      const samples = synthesizeSamples(wave, freqStart, freqEnd, durationMs, volume, 22050);
      const bytes = encodeWavBytes(samples, 22050);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      const dataUrl = `data:audio/wav;base64,${window.btoa(bin)}`;
      const slug = (title || 'retro_sfx').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 28) || 'retro_sfx';

      const uploaded = await ApiClient.uploadGeneratedAssetData(dataUrl, `${slug}.wav`);
      await ApiClient.postAsset({
        title: title.trim() || '8-Bit Retro SFX',
        description: `SFX Forge 합성 효과음 (${wave}, ${freqStart}Hz -> ${freqEnd}Hz, ${durationMs}ms). 상업적 게임잼/인디게임 자유 사용 가능 (CC0).`,
        category: 'Audio',
        license: 'CC0',
        file_url: uploaded.url,
        tags: ['Audio', 'SFX', '8Bit', 'CC0'],
      });
      setStatusMsg('✅ Asset Forge에 CC0 .WAV 에셋으로 즉시 공유되었습니다!');
      onPublished?.();
    } catch (e: any) {
      setStatusMsg(`⚠️ ${e?.message || '공유 실패'}`);
    } finally {
      setPublishing(false);
    }
  };

  const adjustValue = (setter: React.Dispatch<React.SetStateAction<number>>, delta: number, min: number, max: number) => {
    setter((prev) => Math.max(min, Math.min(max, prev + delta)));
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.86)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 720,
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
                🎹 WEB_SFX_FORGE // 8비트 레트로 효과음 합성기 (.WAV 생성)
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                프리셋 클릭 한 번으로 게임잼 효과음을 생성하고 `.WAV` 다운로드 또는 Asset Forge에 바로 공유하세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
            {/* Presets */}
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: Theme.colors.text, fontFamily: 'monospace' }}>
                ⚡ 1클릭 게임 프리셋 (누르면 즉시 재생)
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {SFX_PRESETS.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => applyPreset(p)}
                    style={{
                      backgroundColor: Theme.colors.background,
                      borderWidth: 1,
                      borderColor: Theme.colors.border,
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                      borderRadius: 7,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: Theme.colors.text }}>{p.label}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  onPress={handleRandomize}
                  style={{ backgroundColor: 'rgba(168, 85, 247, 0.2)', borderWidth: 1, borderColor: '#A855F7', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 7 }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#D8B4FE' }}>🎲 랜덤 변주</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Title + Waveform */}
            <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 12, gap: 10 }}>
              <TextInput
                style={{
                  backgroundColor: Theme.colors.surface,
                  color: Theme.colors.text,
                  borderWidth: 1,
                  borderColor: Theme.colors.border,
                  borderRadius: 6,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  fontSize: 13,
                  fontWeight: '700',
                }}
                value={title}
                onChangeText={setTitle}
                placeholder="효과음 이름..."
                placeholderTextColor={Theme.colors.textLight}
              />

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(['square', 'sawtooth', 'triangle', 'sine', 'noise'] as const).map((w) => (
                  <TouchableOpacity
                    key={w}
                    onPress={() => setWave(w)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 6,
                      borderWidth: 1,
                      borderColor: wave === w ? '#00E5FF' : Theme.colors.border,
                      backgroundColor: wave === w ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.surface,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: wave === w ? '#00E5FF' : Theme.colors.textLight, fontFamily: 'monospace' }}>
                      {w.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Numeric steppers */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {[
                  { label: '시작 주파수', val: `${freqStart} Hz`, dec: () => adjustValue(setFreqStart, -40, 40, 2000), inc: () => adjustValue(setFreqStart, 40, 40, 2000) },
                  { label: '종료 주파수', val: `${freqEnd} Hz`, dec: () => adjustValue(setFreqEnd, -40, 20, 2000), inc: () => adjustValue(setFreqEnd, 40, 20, 2000) },
                  { label: '길이', val: `${durationMs} ms`, dec: () => adjustValue(setDurationMs, -40, 40, 1200), inc: () => adjustValue(setDurationMs, 40, 40, 1200) },
                ].map((ctrl) => (
                  <View
                    key={ctrl.label}
                    style={{
                      flex: 1,
                      minWidth: 165,
                      backgroundColor: Theme.colors.surface,
                      borderWidth: 1,
                      borderColor: Theme.colors.border,
                      borderRadius: 8,
                      padding: 9,
                      gap: 6,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                      {ctrl.label}: <Text style={{ color: '#00E5FF' }}>{ctrl.val}</Text>
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={ctrl.dec}
                        style={{ flex: 1, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, paddingVertical: 5, borderRadius: 5, alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '900', color: Theme.colors.text }}>-</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={ctrl.inc}
                        style={{ flex: 1, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, paddingVertical: 5, borderRadius: 5, alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '900', color: Theme.colors.text }}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Actions */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <TouchableOpacity
                onPress={() => playPreview()}
                style={{ flex: 1, minWidth: 140, backgroundColor: '#00E5FF', paddingVertical: 11, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                  ▶ 효과음 미리듣기
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleDownloadWav}
                style={{ flex: 1, minWidth: 140, backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#38BDF8', paddingVertical: 11, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#38BDF8', fontFamily: 'monospace' }}>
                  ⬇️ .WAV 다운로드
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={publishing}
                onPress={handlePublishToForge}
                style={{ flex: 1.3, minWidth: 190, backgroundColor: '#22C55E', paddingVertical: 11, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                  {publishing ? '⏳ 업로드 중...' : '🚀 Asset Forge에 CC0 즉시 공유'}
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
