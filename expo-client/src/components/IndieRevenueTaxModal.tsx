import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, Platform } from 'react-native';
import { Theme } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const CONTRACT_CLAUSES = [
  { id: 'c1', title: '원작 IP · 소스코드 소유권(IP Ownership) 100% 개발사 유지', desc: '퍼블리싱 계약 종료 후에도 게임 IP, 캐릭터, 후속작 권리가 개발사에 남아야 합니다.' },
  { id: 'c2', title: 'MG(미니멈 개런티) · 마케팅 리쿱(Recoup) 상한선 및 내역 공개', desc: '퍼블리셔가 정산 전 공제하는 마케팅 비용 상한과 증빙 영수증 확인 권한이 명시돼야 합니다.' },
  { id: 'c3', title: '해외 스팀 W-8BEN 조세조약 세금 감면 (한국-미국 0~10%)', desc: '스팀 파트너 포털 세금 인터뷰에서 W-8BEN(법인/개인)을 완료해 미국 원천징수 30% 공제를 막아야 합니다.' },
  { id: 'c4', title: '최소 마케팅 집행 보장액 & 마일스톤 검수 거절 사유 객관화', desc: '단순 변심으로 마일스톤 지급을 미루지 못하도록 합격 기준이 구체적이어야 합니다.' },
  { id: 'c5', title: '자동 갱신(Auto-Renewal) 금지 및 미출시/계약위반 시 해지·권리 반환', desc: '일정 기한 내 퍼블리셔가 출시 의무를 다하지 않으면 권리가 즉시 반환돼야 합니다.' },
  { id: 'c6', title: '차기작 우선협상권(First Look) 과도한 구속 배제', desc: '동일 조건 매칭 정도를 넘어 차기작 개발 자유를 묶는 독소조항을 주의해야 합니다.' },
  { id: 'c7', title: '분기/월별 정산 리포트 제공 및 회계 감사권(Audit Right)', desc: '스토어 원본 매출 리포트 열람권이 있어야 투명한 수익 정산이 가능합니다.' },
];

export const IndieRevenueTaxModal: React.FC<Props> = ({ visible, onClose }) => {
  const [tab, setTab] = useState<'calc' | 'contract'>('calc');
  const [storeFeePct, setStoreFeePct] = useState<number>(30);
  const [priceUsd, setPriceUsd] = useState<string>('14.99');
  const [copies, setCopies] = useState<string>('5000');
  const [refundPct, setRefundPct] = useState<string>('8');
  const [fxRate, setFxRate] = useState<string>('1380');
  const [hasW8Ben, setHasW8Ben] = useState<boolean>(true);
  const [pubSharePct, setPubSharePct] = useState<string>('0'); // 0 = self-published
  const [mgUsd, setMgUsd] = useState<string>('0');
  const [checkedIds, setCheckedIds] = useState<string[]>(['c1', 'c3']);
  const [copiedReport, setCopiedReport] = useState(false);

  const pUsd = Math.max(0, parseFloat(priceUsd) || 0);
  const sold = Math.max(0, parseInt(copies, 10) || 0);
  const ref = Math.max(0, Math.min(50, parseFloat(refundPct) || 0));
  const fx = Math.max(900, parseFloat(fxRate) || 1380);
  const pubShare = Math.max(0, Math.min(80, parseFloat(pubSharePct) || 0));
  const mg = Math.max(0, parseFloat(mgUsd) || 0);

  const grossUsd = pUsd * sold;
  const afterRefundUsd = grossUsd * (1 - ref / 100);
  const storeCutUsd = afterRefundUsd * (storeFeePct / 100);
  const netReceiptsUsd = afterRefundUsd - storeCutUsd;
  const usTaxPct = hasW8Ben ? 0 : 30;
  const afterTaxUsd = netReceiptsUsd * (1 - usTaxPct / 100);
  const afterPubUsd = afterTaxUsd * (1 - pubShare / 100);
  const recoupRemain = Math.max(0, mg - afterPubUsd);
  const finalDevUsd = mg > 0 ? Math.max(0, afterPubUsd - mg) + mg : afterPubUsd;
  const finalKrw = Math.round(finalDevUsd * fx);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5, 8, 15, 0.88)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 840,
            maxHeight: '90%',
            backgroundColor: Theme.colors.surface,
            borderWidth: 1.5,
            borderColor: '#22C55E',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Theme.colors.background, borderBottomWidth: 1, borderBottomColor: Theme.colors.border }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#4ADE80', fontFamily: 'monospace' }}>
                💰 INDIE_REVENUE_LAB // 한국 인디개발자 실수령액 · W-8BEN · 퍼블리셔 계약 체크
              </Text>
              <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, marginTop: 2 }}>
                스팀 수수료·환불률·미국 원천징수(W-8BEN)·MG 리쿱까지 반영한 실질 원화 정산액과 계약 독소조항을 점검하세요.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ backgroundColor: '#FF6B2C', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>[X 닫기]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                onPress={() => setTab('calc')}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 7,
                  borderWidth: 1,
                  borderColor: tab === 'calc' ? '#22C55E' : Theme.colors.border,
                  backgroundColor: tab === 'calc' ? 'rgba(34, 197, 94, 0.16)' : Theme.colors.background,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: tab === 'calc' ? '#4ADE80' : Theme.colors.textLight }}>💰 실수령액 시뮬레이터</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setTab('contract')}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 7,
                  borderWidth: 1,
                  borderColor: tab === 'contract' ? '#F59E0B' : Theme.colors.border,
                  backgroundColor: tab === 'contract' ? 'rgba(245, 158, 11, 0.16)' : Theme.colors.background,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: tab === 'contract' ? '#FBBF24' : Theme.colors.textLight }}>📑 퍼블리셔 계약 독소조항 체크</Text>
              </TouchableOpacity>
            </View>

            {tab === 'calc' ? (
              <View style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {[
                    { l: 'Steam (30%)', f: 30 },
                    { l: 'Google Play 소규모 (15%)', f: 15 },
                    { l: 'itch.io / 직접판매 (10%)', f: 10 },
                  ].map((st) => (
                    <TouchableOpacity
                      key={st.l}
                      onPress={() => setStoreFeePct(st.f)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 6,
                        borderWidth: 1,
                        borderColor: storeFeePct === st.f ? '#00E5FF' : Theme.colors.border,
                        backgroundColor: storeFeePct === st.f ? 'rgba(0, 229, 255, 0.16)' : Theme.colors.background,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: storeFeePct === st.f ? '#00E5FF' : Theme.colors.textLight }}>{st.l}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    onPress={() => setHasW8Ben((v) => !v)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 6,
                      borderWidth: 1,
                      borderColor: hasW8Ben ? '#22C55E' : '#F43F5E',
                      backgroundColor: hasW8Ben ? 'rgba(34, 197, 94, 0.18)' : 'rgba(244, 63, 94, 0.16)',
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '900', color: hasW8Ben ? '#4ADE80' : '#FDA4AF' }}>
                      {hasW8Ben ? '✅ W-8BEN 제출됨 (미국 원천징수 0%)' : '⚠️ W-8BEN 미제출 (미국세 -30%)'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { l: '판매가 (USD)', v: priceUsd, s: setPriceUsd },
                    { l: '판매량 (장)', v: copies, s: setCopies },
                    { l: '환불률 (%)', v: refundPct, s: setRefundPct },
                    { l: '환율 (원/달러)', v: fxRate, s: setFxRate },
                    { l: '퍼블리셔 쉐어 (%)', v: pubSharePct, s: setPubSharePct },
                    { l: 'MG 선급금 (USD)', v: mgUsd, s: setMgUsd },
                  ].map((f) => (
                    <View key={f.l} style={{ flexGrow: 1, flexBasis: 130, backgroundColor: Theme.colors.background, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 8, padding: 8 }}>
                      <Text style={{ fontSize: 10.5, color: Theme.colors.textLight, marginBottom: 4 }}>{f.l}</Text>
                      <TextInput
                        style={{ backgroundColor: Theme.colors.surface, color: Theme.colors.text, borderWidth: 1, borderColor: Theme.colors.border, borderRadius: 5, paddingHorizontal: 8, paddingVertical: 5, fontSize: 12.5, fontFamily: 'monospace' }}
                        value={f.v}
                        onChangeText={f.s}
                        keyboardType="numeric"
                      />
                    </View>
                  ))}
                </View>

                <View style={{ backgroundColor: '#090D16', borderWidth: 1.5, borderColor: '#22C55E', borderRadius: 10, padding: 14, gap: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#4ADE80', fontFamily: 'monospace' }}>
                    📊 예상 정산 내역 요약
                  </Text>
                  <Text style={{ fontSize: 12, color: '#CBD5E1', fontFamily: 'monospace' }}>
                    총 매출: ${grossUsd.toLocaleString()} → 환불 차감 후 ${Math.round(afterRefundUsd).toLocaleString()} → 스토어 수수료(-${Math.round(storeCutUsd).toLocaleString()})
                  </Text>
                  <Text style={{ fontSize: 12, color: '#CBD5E1', fontFamily: 'monospace' }}>
                    미국 원천징수({usTaxPct}%) & 퍼블리셔 쉐어({pubShare}%) 반영 개발사 몫: ${Math.round(afterPubUsd).toLocaleString()}
                  </Text>
                  {mg > 0 && (
                    <Text style={{ fontSize: 12, color: recoupRemain === 0 ? '#4ADE80' : '#FBBF24', fontFamily: 'monospace' }}>
                      MG ${mg.toLocaleString()} 리쿱 상태: {recoupRemain === 0 ? '✅ 전액 회수 돌파 (추가 로열티 발생!)' : `⏳ 미회수 잔액 $${Math.round(recoupRemain).toLocaleString()}`}
                    </Text>
                  )}
                  <Text style={{ fontSize: 20, fontWeight: '900', color: '#4ADE80', marginTop: 4, fontFamily: 'monospace' }}>
                    예상 실수령액: ₩{finalKrw.toLocaleString()} (${Math.round(finalDevUsd).toLocaleString()})
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                {CONTRACT_CLAUSES.map((cl) => {
                  const ok = checkedIds.includes(cl.id);
                  return (
                    <TouchableOpacity
                      key={cl.id}
                      onPress={() => setCheckedIds((prev) => (ok ? prev.filter((x) => x !== cl.id) : [...prev, cl.id]))}
                      style={{
                        backgroundColor: Theme.colors.background,
                        borderWidth: 1,
                        borderColor: ok ? '#22C55E' : Theme.colors.border,
                        borderRadius: 8,
                        padding: 11,
                        gap: 3,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '900', color: ok ? '#4ADE80' : Theme.colors.text }}>
                        {ok ? '✅ ' : '⬜ '}
                        {cl.title}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: Theme.colors.textLight, lineHeight: 17 }}>{cl.desc}</Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  onPress={() => {
                    const txt = CONTRACT_CLAUSES.map((c) => `${checkedIds.includes(c.id) ? '✅' : '⬜'} ${c.title}`).join('\n');
                    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
                      navigator.clipboard.writeText(txt).catch(() => {});
                    }
                    setCopiedReport(true);
                    setTimeout(() => setCopiedReport(false), 1600);
                  }}
                  style={{ backgroundColor: copiedReport ? '#22C55E' : '#F59E0B', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B0F16', fontFamily: 'monospace' }}>
                    {copiedReport ? '✅ 계약 검토 체크리스트 복사됨!' : `📋 계약 검토 리포트 복사 (${checkedIds.length}/${CONTRACT_CLAUSES.length} 확인됨)`}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
