import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, Platform } from 'react-native';
import { Theme } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

interface I18nRow {
  key: string;
  ko: string;
  en: string;
  ja: string;
  zh: string;
}

const INITIAL_ROWS: I18nRow[] = [
  { key: 'UI_PLAY', ko: '게임 시작', en: 'Play Game', ja: 'ゲーム開始', zh: '开始游戏' },
  { key: 'UI_CONTINUE', ko: '이어하기', en: 'Continue', ja: 'つづきから', zh: '继续游戏' },
  { key: 'UI_SETTINGS', ko: '환경설정', en: 'Settings', ja: '設定', zh: '设置' },
  { key: 'UI_WISHLIST', ko: '스팀 위시리스트 등록', en: 'Add to Steam Wishlist', ja: 'ウィッシュリストに追加', zh: '加入愿望单' },
  { key: 'HUD_HP', ko: '체력', en: 'Health', ja: '体力', zh: '生命值' },
  { key: 'BOSS_WARNING', ko: '경고! 심연의 수호자가 깨어납니다!', en: 'WARNING! Guardian of the Abyss awakens!', ja: '警告！深淵の守護者が目覚めます！', zh: '警告！深渊守护者已苏醒！' },
  { key: 'CREDITS_TITLE', ko: '후원자 및 QA 테스터', en: 'Supporters & QA Testers', ja: 'サポーターとQAテスター', zh: '赞助者与测试人员' },
];

export const LocalizationBuilderModal: React.FC<Props> = ({ visible, onClose }) => {
  const [rows, setRows] = useState<I18nRow[]>(INITIAL_ROWS);
  const [newKey, setNewKey] = useState('');
  const [copiedType, setCopiedType] = useState<'csv' | 'json' | null>(null);

  const updateCell = (idx: number, field: keyof I18nRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const addRow = () => {
    const clean = newKey.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_') || `KEY_${rows.length + 1}`;
    if (rows.some((r) => r.key === clean)) return;
    setRows((prev) => [...prev, { key: clean, ko: '', en: '', ja: '', zh: '' }]);
    setNewKey('');
  };

  const csvEscape = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`;
  const buildCsv = () => [
    'keys,ko,en,ja,zh',
    ...rows.map((r) => [r.key, r.ko, r.en, r.ja, r.zh].map(csvEscape).join(',')),
  ].join('\n');

  const buildJson = () => {
    const out: Record<string, Record<string, string>> = { ko: {}, en: {}, ja: {}, zh: {} };
    rows.forEach((r) => {
      out.ko[r.key] = r.ko;
      out.en[r.key] = r.en;
      out.ja[r.key] = r.ja;
      out.zh[r.key] = r.zh;
    });
    return JSON.stringify(out, null, 2);
  };

  const handleCopy = (kind: 'csv' | 'json') => {
    const text = kind === 'csv' ? buildCsv() : buildJson();
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedType(kind);
    setTimeout(() => setCopiedType((p) => (p === kind ? null : p)), 1600);
  };

  const handleDownload = (kind: 'csv' | 'json') => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const text = kind === 'csv' ? '\uFEFF' + buildCsv() : buildJson();
    const blob = new Blob([text], { type: kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devground_localization.${kind}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const missingCount = rows.reduce(
    (sum, r) => sum + [r.ko, r.en, r.ja, r.zh].filter((c) => !String(c || '').trim()).length,
    0
  );

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.88)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 940,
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
                🌐 GAME_I18N_SHEET // 다국어(KR·EN·JA·ZH) 로컬라이징 시트 빌더
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                누락 번역 및 영어/일본어 UI 길이 넘침을 자동 검증하고 Unity/Godot용 CSV · JSON으로 바로 내보냅니다.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {/* Top summary & Add key */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ backgroundColor: missingCount === 0 ? 'rgba(34, 197, 94, 0.16)' : 'rgba(245, 158, 11, 0.18)', borderWidth: 1, borderColor: missingCount === 0 ? '#22C55E' : '#F59E0B', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '900', color: missingCount === 0 ? '#4ADE80' : '#FBBF24', fontFamily: 'monospace' }}>
                    {missingCount === 0 ? `✅ 전체 ${rows.length}개 키 4개국어 100% 완료` : `⚠️ 미번역 셀 ${missingCount}개 있음`}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TextInput
                  style={{ width: 170, backgroundColor: Theme.colors.background, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 5, fontSize: 12 }}
                  value={newKey}
                  onChangeText={setNewKey}
                  placeholder="새 키 (예: ITEM_POTION)"
                  placeholderTextColor={Theme.colors.textLight}
                  autoCapitalize="characters"
                />
                <TouchableOpacity onPress={addRow} style={{ backgroundColor: '#00E5FF', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 6, justifyContent: 'center' }}>
                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>+ 키 추가</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Rows */}
            {rows.map((r, idx) => {
              const koLen = Math.max(4, r.ko.trim().length);
              const overflowEn = r.en.trim().length > koLen * 2.2 && r.en.trim().length > 16;
              return (
                <View key={r.key} style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: overflowEn ? '#F59E0B' : Theme.colors.border, borderRadius: 9, padding: 10, gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                      {r.key} {overflowEn ? '⚠️ [EN UI 텍스트 길이 주의]' : ''}
                    </Text>
                    <TouchableOpacity onPress={() => setRows((prev) => prev.filter((_, i) => i !== idx))}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#F43F5E' }}>삭제</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {([
                      { f: 'ko', l: '🇰🇷 KO' },
                      { f: 'en', l: '🇺🇸 EN' },
                      { f: 'ja', l: '🇯🇵 JA' },
                      { f: 'zh', l: '🇨🇳 ZH' },
                    ] as const).map((lang) => (
                      <View key={lang.f} style={{ flexGrow: 1, flexBasis: 195 }}>
                        <Text style={{ fontSize: 10, color: Theme.colors.textLight, marginBottom: 2 }}>{lang.l}</Text>
                        <TextInput
                          style={{
                            backgroundColor: Theme.colors.surface,
                            color: Theme.colors.text,
                            borderWidth: 1,
                            borderColor: !r[lang.f].trim() ? '#F59E0B' : Theme.colors.border,
                            borderRadius: 5,
                            paddingHorizontal: 8,
                            paddingVertical: 5,
                            fontSize: 12,
                          }}
                          value={r[lang.f]}
                          onChangeText={(val) => updateCell(idx, lang.f, val)}
                          placeholder={`${lang.l} 입력...`}
                          placeholderTextColor={Theme.colors.textLight}
                        />
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}

            {/* Export Buttons */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <TouchableOpacity
                onPress={() => handleCopy('csv')}
                style={{ flex: 1, minWidth: 165, backgroundColor: copiedType === 'csv' ? '#22C55E' : '#00E5FF', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                  {copiedType === 'csv' ? '✅ CSV 복사됨!' : '📋 Unity/Godot CSV 복사'}
                </Text>
              </TouchableOpacity>
              {Platform.OS === 'web' && (
                <TouchableOpacity
                  onPress={() => handleDownload('csv')}
                  style={{ flex: 1, minWidth: 165, backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#00E5FF', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>⬇️ localization.csv 저장</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => handleCopy('json')}
                style={{ flex: 1, minWidth: 155, backgroundColor: copiedType === 'json' ? '#22C55E' : '#A855F7', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>
                  {copiedType === 'json' ? '✅ JSON 복사됨!' : '📋 i18n JSON 복사'}
                </Text>
              </TouchableOpacity>
              {Platform.OS === 'web' && (
                <TouchableOpacity
                  onPress={() => handleDownload('json')}
                  style={{ flex: 1, minWidth: 155, backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#A855F7', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#D8B4FE', fontFamily: 'monospace' }}>⬇️ localization.json 저장</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
