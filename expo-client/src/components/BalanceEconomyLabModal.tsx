import React, { useMemo, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Theme } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const BalanceEconomyLabModal: React.FC<Props> = ({ visible, onClose }) => {
  const [tab, setTab] = useState<'dps' | 'exp' | 'gacha'>('dps');

  // DPS params
  const [atk, setAtk] = useState(120);
  const [critPct, setCritPct] = useState(25);
  const [critMult, setCritMult] = useState(200); // %
  const [atkSpeed, setAtkSpeed] = useState(1.4);

  // EXP params
  const [baseExp, setBaseExp] = useState(100);
  const [expGrowth, setExpGrowth] = useState(1.28);
  const [maxLv, setMaxLv] = useState(12);

  // Drop/Pity sim params
  const [dropRatePct, setDropRatePct] = useState(2.5);
  const [hardPity, setHardPity] = useState(50);
  const [simSeed, setSimSeed] = useState(0);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (text: string, key: string) => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1600);
  };

  const dpsRows = useMemo(() => {
    const cr = critPct / 100;
    const cm = critMult / 100;
    const avgHit = atk * (1 - cr + cr * cm);
    const rawDps = avgHit * atkSpeed;
    return [0, 25, 50, 100, 150, 200].map((def) => {
      const mitigation = 100 / (100 + def);
      const effDps = Math.round(rawDps * mitigation);
      return { def, effDps, pctOfMax: Math.round(mitigation * 100) };
    });
  }, [atk, critPct, critMult, atkSpeed]);

  const expRows = useMemo(() => {
    const rows: Array<{ lv: number; reqExp: number; totalExp: number }> = [];
    let total = 0;
    for (let lv = 1; lv <= maxLv; lv++) {
      const req = Math.round(baseExp * Math.pow(expGrowth, lv - 1));
      total += req;
      rows.push({ lv, reqExp: req, totalExp: total });
    }
    return rows;
  }, [baseExp, expGrowth, maxLv]);

  const simResult = useMemo(() => {
    const trials = 10000;
    const p = dropRatePct / 100;
    const pulls: number[] = [];
    let pityCount = 0;
    for (let t = 0; t < trials; t++) {
      let n = 0;
      while (n < hardPity) {
        n += 1;
        if (n === hardPity) {
          pityCount += 1;
          break;
        }
        if (Math.random() < p) break;
      }
      pulls.push(n);
    }
    pulls.sort((a, b) => a - b);
    const avg = (pulls.reduce((s, x) => s + x, 0) / trials).toFixed(1);
    const median = pulls[Math.floor(trials * 0.5)];
    const p90 = pulls[Math.floor(trials * 0.9)];
    const pityPct = ((pityCount / trials) * 100).toFixed(1);

    const bucketSize = Math.max(1, Math.ceil(hardPity / 5));
    const buckets = Array.from({ length: 5 }, (_, idx) => {
      const lo = idx * bucketSize + 1;
      const hi = Math.min(hardPity, (idx + 1) * bucketSize);
      const count = pulls.filter((x) => x >= lo && x <= hi).length;
      return { label: `${lo}~${hi}회`, count, pct: Math.round((count / trials) * 100) };
    });

    return { avg, median, p90, pityPct, buckets };
  }, [dropRatePct, hardPity, simSeed]);

  const expCsv = ['Level,RequiredEXP,CumulativeEXP', ...expRows.map((r) => `${r.lv},${r.reqExp},${r.totalExp}`)].join('\n');
  const unityCombatCs = `public static class CombatFormula {\n    public static float CalcDps(float atk = ${atk}f, float critChance = ${(critPct / 100).toFixed(2)}f, float critMult = ${(critMult / 100).toFixed(2)}f, float atkSpeed = ${atkSpeed}f, float def = 50f) {\n        float avgMult = 1f + critChance * (critMult - 1f);\n        float mitigation = 100f / (100f + Mathf.Max(0f, def));\n        return atk * avgMult * atkSpeed * mitigation;\n    }\n}`;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.88)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 860,
            maxHeight: '90%',
            backgroundColor: Theme.colors.surface,
            borderWidth: 1.5,
            borderColor: '#F59E0B',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Theme.colors.background, borderBottomWidth: 1, borderBottomColor: Theme.colors.border }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>
                ⚖️ GAME_BALANCE_LAB // 전투 DPS · EXP 곡선 · 천장 드랍률 10,000회 시뮬레이터
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                수치를 조절해 즉시 그래프/확률을 검증하고 CSV 또는 Unity C# 공식으로 내보내세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {([
                { k: 'dps', l: '⚔️ 전투 DPS · 방어력 곡선' },
                { k: 'exp', l: '📈 레벨업 EXP 곡선 & CSV' },
                { k: 'gacha', l: '🎲 드랍률·천장 10,000회 시뮬' },
              ] as const).map((t) => (
                <TouchableOpacity
                  key={t.k}
                  onPress={() => setTab(t.k)}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 7,
                    borderWidth: 1,
                    borderColor: tab === t.k ? '#F59E0B' : Theme.colors.border,
                    backgroundColor: tab === t.k ? 'rgba(245, 158, 11, 0.18)' : Theme.colors.background,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: tab === t.k ? '#FBBF24' : Theme.colors.textLight }}>{t.l}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {tab === 'dps' ? (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { l: '공격력 (ATK)', v: `${atk}`, dec: () => setAtk((x) => Math.max(10, x - 20)), inc: () => setAtk((x) => x + 20) },
                    { l: '치명타율 (%)', v: `${critPct}%`, dec: () => setCritPct((x) => Math.max(0, x - 5)), inc: () => setCritPct((x) => Math.min(100, x + 5)) },
                    { l: '치명타 배율', v: `${critMult}%`, dec: () => setCritMult((x) => Math.max(120, x - 25)), inc: () => setCritMult((x) => Math.min(400, x + 25)) },
                    { l: '공속 (회/초)', v: `${atkSpeed.toFixed(1)}`, dec: () => setAtkSpeed((x) => Math.max(0.4, Number((x - 0.2).toFixed(1)))), inc: () => setAtkSpeed((x) => Math.min(5, Number((x + 0.2).toFixed(1)))) },
                  ].map((c) => (
                    <View key={c.l} style={{ flexGrow: 1, flexBasis: 170, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10, gap: 6 }}>
                      <Text style={{ fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                        {c.l}: <Text style={{ color: '#FBBF24', fontWeight: '900' }}>{c.v}</Text>
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <TouchableOpacity onPress={c.dec} style={{ flex: 1, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, paddingVertical: 4, borderRadius: 4, alignItems: 'center' }}><Text style={{ color: Theme.colors.text, fontWeight: '900' }}>-</Text></TouchableOpacity>
                        <TouchableOpacity onPress={c.inc} style={{ flex: 1, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, paddingVertical: 4, borderRadius: 4, alignItems: 'center' }}><Text style={{ color: Theme.colors.text, fontWeight: '900' }}>+</Text></TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 12, gap: 7 }}>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
                    📊 적 방어력(DEF)별 실질 DPS 감쇠 곡선 (100 / (100 + DEF))
                  </Text>
                  {dpsRows.map((r) => (
                    <View key={r.def} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ width: 65, fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace' }}>DEF {r.def}</Text>
                      <View style={{ flex: 1, height: 10, backgroundColor: Theme.colors.pillBg, borderRadius: 4, overflow: 'hidden' }}>
                        <View style={{ width: `${r.pctOfMax}%`, height: '100%', backgroundColor: '#F59E0B' }} />
                      </View>
                      <Text style={{ width: 105, textAlign: 'right', fontSize: 11, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>
                        {r.effDps} DPS ({r.pctOfMax}%)
                      </Text>
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  onPress={() => copyText(unityCombatCs, 'combat')}
                  style={{ backgroundColor: copiedKey === 'combat' ? '#22C55E' : '#F59E0B', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                    {copiedKey === 'combat' ? '✅ Unity CombatFormula.cs 복사 완료!' : '📋 Unity C# 전투 공식(CombatFormula.cs) 복사'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : tab === 'exp' ? (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { l: 'Lv1 기본 EXP', v: `${baseExp}`, dec: () => setBaseExp((x) => Math.max(20, x - 20)), inc: () => setBaseExp((x) => x + 20) },
                    { l: '성장 배율', v: `${expGrowth.toFixed(2)}x`, dec: () => setExpGrowth((x) => Math.max(1.05, Number((x - 0.05).toFixed(2)))), inc: () => setExpGrowth((x) => Math.min(2.0, Number((x + 0.05).toFixed(2)))) },
                    { l: '미리보기 레벨', v: `Lv.${maxLv}`, dec: () => setMaxLv((x) => Math.max(5, x - 3)), inc: () => setMaxLv((x) => Math.min(30, x + 3)) },
                  ].map((c) => (
                    <View key={c.l} style={{ flexGrow: 1, flexBasis: 170, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10, gap: 6 }}>
                      <Text style={{ fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                        {c.l}: <Text style={{ color: '#00E5FF', fontWeight: '900' }}>{c.v}</Text>
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <TouchableOpacity onPress={c.dec} style={{ flex: 1, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, paddingVertical: 4, borderRadius: 4, alignItems: 'center' }}><Text style={{ color: Theme.colors.text, fontWeight: '900' }}>-</Text></TouchableOpacity>
                        <TouchableOpacity onPress={c.inc} style={{ flex: 1, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, paddingVertical: 4, borderRadius: 4, alignItems: 'center' }}><Text style={{ color: Theme.colors.text, fontWeight: '900' }}>+</Text></TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 12, gap: 6 }}>
                  {expRows.map((r) => {
                    const maxReq = expRows[expRows.length - 1]?.reqExp || 1;
                    const barW = Math.max(6, Math.round((r.reqExp / maxReq) * 100));
                    return (
                      <View key={r.lv} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ width: 46, fontSize: 11, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>Lv.{r.lv}</Text>
                        <View style={{ flex: 1, height: 8, backgroundColor: Theme.colors.pillBg, borderRadius: 3, overflow: 'hidden' }}>
                          <View style={{ width: `${barW}%`, height: '100%', backgroundColor: '#00E5FF' }} />
                        </View>
                        <Text style={{ width: 155, textAlign: 'right', fontSize: 10.5, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                          {r.reqExp} EXP (누적 {r.totalExp})
                        </Text>
                      </View>
                    );
                  })}
                </View>
                <TouchableOpacity
                  onPress={() => copyText(expCsv, 'expcsv')}
                  style={{ backgroundColor: copiedKey === 'expcsv' ? '#22C55E' : '#00E5FF', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                    {copiedKey === 'expcsv' ? '✅ EXP 테이블 CSV 복사 완료!' : '📋 EXP 테이블 CSV 복사 (엑셀/Unity Import용)'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { l: '기본 드랍률', v: `${dropRatePct.toFixed(1)}%`, dec: () => setDropRatePct((x) => Math.max(0.5, Number((x - 0.5).toFixed(1)))), inc: () => setDropRatePct((x) => Math.min(25, Number((x + 0.5).toFixed(1)))) },
                    { l: '천장(확정) 횟수', v: `${hardPity}회`, dec: () => setHardPity((x) => Math.max(10, x - 10)), inc: () => setHardPity((x) => Math.min(120, x + 10)) },
                  ].map((c) => (
                    <View key={c.l} style={{ flexGrow: 1, flexBasis: 190, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 10, gap: 6 }}>
                      <Text style={{ fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
                        {c.l}: <Text style={{ color: '#4ADE80', fontWeight: '900' }}>{c.v}</Text>
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <TouchableOpacity onPress={c.dec} style={{ flex: 1, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, paddingVertical: 4, borderRadius: 4, alignItems: 'center' }}><Text style={{ color: Theme.colors.text, fontWeight: '900' }}>-</Text></TouchableOpacity>
                        <TouchableOpacity onPress={c.inc} style={{ flex: 1, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.border, paddingVertical: 4, borderRadius: 4, alignItems: 'center' }}><Text style={{ color: Theme.colors.text, fontWeight: '900' }}>+</Text></TouchableOpacity>
                      </View>
                    </View>
                  ))}
                  <TouchableOpacity
                    onPress={() => setSimSeed((s) => s + 1)}
                    style={{ backgroundColor: '#A855F7', paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center', paddingVertical: 10 }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>🎲 10,000회 재시뮬레이션</Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { l: '평균 획득 시도', v: `${simResult.avg}회`, c: '#00E5FF' },
                    { l: '중앙값 (50%)', v: `${simResult.median}회`, c: '#4ADE80' },
                    { l: '상위 90% 컷', v: `${simResult.p90}회`, c: '#FBBF24' },
                    { l: '천장 도달 비율', v: `${simResult.pityPct}%`, c: '#FB7185' },
                  ].map((k) => (
                    <View key={k.l} style={{ flexGrow: 1, flexBasis: 145, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: k.c, borderRadius: 8, padding: 10 }}>
                      <Text style={{ fontSize: 10.5, color: Theme.colors.textLight }}>{k.l}</Text>
                      <Text style={{ fontSize: 15, fontWeight: '900', color: k.c, marginTop: 3, fontFamily: 'monospace' }}>{k.v}</Text>
                    </View>
                  ))}
                </View>

                <View style={{ backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 10, padding: 12, gap: 6 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#C084FC', fontFamily: 'monospace' }}>
                    📊 10,000회 시행 횟수 구간 분포
                  </Text>
                  {simResult.buckets.map((b) => (
                    <View key={b.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ width: 72, fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace' }}>{b.label}</Text>
                      <View style={{ flex: 1, height: 9, backgroundColor: Theme.colors.pillBg, borderRadius: 4, overflow: 'hidden' }}>
                        <View style={{ width: `${Math.min(100, Math.max(4, b.pct))}%`, height: '100%', backgroundColor: '#A855F7' }} />
                      </View>
                      <Text style={{ width: 95, textAlign: 'right', fontSize: 11, fontWeight: '800', color: Theme.colors.text, fontFamily: 'monospace' }}>
                        {b.count}명 ({b.pct}%)
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
