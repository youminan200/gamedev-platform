import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Linking,
  StyleSheet,
} from 'react-native';
import { ApiClient } from '../api/ApiClient';

interface IndieLaunchHubModalProps {
  visible: boolean;
  onClose: () => void;
  username?: string | null;
}

interface FestivalItem {
  id: string;
  name: string;
  region: '국내' | '글로벌';
  targetDate: string; // YYYY-MM-DD (submission / opening date)
  eventWindow: string;
  tip: string;
  url: string;
}

const INDIE_FESTIVALS: FestivalItem[] = [
  {
    id: 'snf-feb-2027',
    name: 'Steam Next Fest (2027년 2월 에디션)',
    region: '글로벌',
    targetDate: '2027-01-15',
    eventWindow: '2027년 2월 예정 (참가 마감 ~1월 중순)',
    tip: '행사 최소 2주 전 데모 빌드 검수 제출 및 위시리스트 1,000+ 선확보 권장',
    url: 'https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest',
  },
  {
    id: 'bitsummit-2027',
    name: 'BitSummit 2027 (교토 인디 게임 페스티벌)',
    region: '글로벌',
    targetDate: '2027-02-28',
    eventWindow: '2027년 5월 개최 (출품 접수 ~2월 말)',
    tip: '일본어/영어 데모 빌드 및 1분 플레이 영상 필수 제출',
    url: 'https://bitsummit.org/',
  },
  {
    id: 'dotd-sgf-2027',
    name: 'Day of the Devs: Summer Game Fest 2027',
    region: '글로벌',
    targetDate: '2027-04-06',
    eventWindow: '2027년 6월 쇼케이스 (투고 마감 4월 초)',
    tip: '수수료 0원! 독창적 아트·내러티브 중심 2분 트레일러로 지원',
    url: 'https://www.dayofthedevs.com/',
  },
  {
    id: 'bic-2027',
    name: 'BIC 부산인디커넥트 페스티벌 2027',
    region: '국내',
    targetDate: '2027-05-15',
    eventWindow: '2027년 8월 부산 벡스코·온라인 (경쟁부문 ~5월 중순)',
    tip: '일반/루키/커넥트픽 부문 분리 접수, 한국어 빌드 & 플레이 가이드 준비',
    url: 'https://bicfest.org/',
  },
  {
    id: 'snf-jun-2027',
    name: 'Steam Next Fest (2027년 6월 에디션)',
    region: '글로벌',
    targetDate: '2027-04-28',
    eventWindow: '2027년 6월 개최 (등록 마감 ~4월 말)',
    tip: '데모 엔딩 화면에 원클릭 스팀 위시리스트 유도 UI 반드시 배치',
    url: 'https://partner.steamgames.com/',
  },
  {
    id: 'snf-oct-2027',
    name: 'Steam Next Fest (2027년 10월 에디션)',
    region: '글로벌',
    targetDate: '2027-08-31',
    eventWindow: '2027년 10월 개최 (등록 마감 8월 말)',
    tip: '연말 출시작을 위한 마지막 대형 데모 부스트 기회',
    url: 'https://partner.steamgames.com/',
  },
  {
    id: 'gstar-indie-2027',
    name: 'G-STAR 2027 인디 쇼케이스 2.0 (스팀 연계)',
    region: '국내',
    targetDate: '2027-09-20',
    eventWindow: '2027년 11월 부산 벡스코 (참가 모집 ~9월)',
    tip: '지스타 공식 스팀 특집 페이지 동시 노출 혜택 활용 가능',
    url: 'https://www.gstar.or.kr/',
  },
];

const getDDayLabel = (targetIso: string): { label: string; isPast: boolean } => {
  const target = new Date(`${targetIso}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return { label: 'D-DAY', isPast: false };
  if (diffDays > 0) return { label: `D-${diffDays}`, isPast: false };
  return { label: `마감 (+${Math.abs(diffDays)}일)`, isPast: true };
};

export default function IndieLaunchHubModal({ visible, onClose, username }: IndieLaunchHubModalProps) {
  const [tab, setTab] = useState<'revenue' | 'presskit' | 'pitch' | 'festivals'>('revenue');

  // Tab 1: Steam Revenue & Boxleiter Calculator
  const [wishlists, setWishlists] = useState('5000');
  const [priceUsd, setPriceUsd] = useState('14.99');
  const [discountPct, setDiscountPct] = useState('10');
  const [conversionPct, setConversionPct] = useState<number>(14);
  const [budgetKrw, setBudgetKrw] = useState('15000000');
  const [reviewCount, setReviewCount] = useState('120');
  const [boxMultiplier, setBoxMultiplier] = useState<number>(35);

  // Tab 2: Press Kit Builder
  const [presskits, setPresskits] = useState<any[]>([]);
  const [pkAppId, setPkAppId] = useState('3797790');
  const [pkTitle, setPkTitle] = useState('Shadow Dungeon: Abyss');
  const [pkStudio, setPkStudio] = useState(username ? `${username} Studio` : 'PixelKnight Studio');
  const [pkRelease, setPkRelease] = useState('2027 Q1 예정');
  const [pkPrice, setPkPrice] = useState('$14.99');
  const [pkPitch, setPkPitch] = useState('0.06초 히트스톱과 패링 손맛이 살아있는 2D 도트 액션 로그라이크');
  const [pkDesc, setPkDesc] = useState('스팀 출시 예정작 1인 인디 액션 게임입니다. 리뷰어·스트리머분들께 무료 베타 키를 지원합니다.');
  const [pkTrailer, setPkTrailer] = useState('https://store.steampowered.com/app/3797790/');
  const [pkEmail, setPkEmail] = useState('press@devground.io');
  const [pkHeaderImg, setPkHeaderImg] = useState('');
  const [savingPk, setSavingPk] = useState(false);
  const [importingSteam, setImportingSteam] = useState(false);
  const [savedPkUrl, setSavedPkUrl] = useState<string | null>(null);
  const [pkError, setPkError] = useState<string | null>(null);

  // Tab 3: Streamer Pitch Generator
  const [pitchGame, setPitchGame] = useState('Shadow Dungeon: Abyss');
  const [pitchGenre, setPitchGenre] = useState('2D 액션 로그라이크');
  const [pitchHook, setPitchHook] = useState('단 한 번의 패링으로 보스 패턴을 역전시키는 0.06초 타격감 액션');
  const [pitchSteamUrl, setPitchSteamUrl] = useState('https://store.steampowered.com/app/3797790/');
  const [pitchPkUrl, setPitchPkUrl] = useState('https://gamedev-platform.onrender.com/api/presskits/shadow-dungeon?format=html');
  const [pitchLang, setPitchLang] = useState<'KR' | 'EN' | 'JP'>('KR');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Tab 4: Festival Calendar
  const [festRegion, setFestRegion] = useState<'전체' | '국내' | '글로벌'>('전체');
  const [festBookmarks, setFestBookmarks] = useState<string[]>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem('devground_fest_bookmarks');
        return raw ? JSON.parse(raw) : ['bic-2027', 'snf-feb-2027'];
      }
    } catch {}
    return ['bic-2027', 'snf-feb-2027'];
  });

  useEffect(() => {
    if (visible && tab === 'presskit') {
      ApiClient.getPressKits().then(setPresskits).catch(() => {});
    }
  }, [visible, tab]);

  const copyClip = (text: string, key: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text);
      }
    } catch {}
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Calculations for Tab 1
  const wl = Math.max(0, Number(wishlists.replace(/,/g, '')) || 0);
  const basePrice = Math.max(0, Number(priceUsd) || 0);
  const effPrice = basePrice * (1 - Math.min(90, Math.max(0, Number(discountPct) || 0)) / 100);
  const week1Units = Math.round(wl * (conversionPct / 100));
  const year1Units = Math.round(week1Units * 2.8);
  // Steam 30% cut, ~9% refund, ~12% regional/VAT adjustment => ~0.56 net multiplier
  const netFactor = 0.56;
  const week1NetUsd = Math.round(week1Units * effPrice * netFactor);
  const year1NetUsd = Math.round(year1Units * effPrice * netFactor);
  const krwRate = 1380;
  const week1NetKrw = week1NetUsd * krwRate;
  const year1NetKrw = year1NetUsd * krwRate;
  const budgetVal = Math.max(0, Number(budgetKrw.replace(/,/g, '')) || 0);
  const breakEvenWishlists =
    effPrice > 0 && conversionPct > 0
      ? Math.ceil(budgetVal / krwRate / (effPrice * netFactor * (conversionPct / 100) * 2.8))
      : 0;

  const reviewsNum = Math.max(0, Number(reviewCount.replace(/,/g, '')) || 0);
  const boxUnits = reviewsNum * boxMultiplier;
  const boxNetUsd = Math.round(boxUnits * effPrice * netFactor);

  // Tab 2 handlers
  const handleImportFromSteam = async () => {
    if (!pkAppId.trim()) return;
    setImportingSteam(true);
    setPkError(null);
    try {
      const info = await ApiClient.auditSteamPage(pkAppId.trim());
      if (info?.name) setPkTitle(info.name);
      if (info?.releaseDate) setPkRelease(info.releaseDate);
      if (info?.headerImage) setPkHeaderImg(info.headerImage);
      if (info?.steamUrl) setPkTrailer(info.steamUrl);
    } catch (e: any) {
      setPkError(e?.message || '스팀 정보를 불러오지 못했습니다.');
    } finally {
      setImportingSteam(false);
    }
  };

  const handleSavePressKit = async () => {
    if (!pkTitle.trim()) {
      setPkError('게임 제목을 입력해 주세요.');
      return;
    }
    setSavingPk(true);
    setPkError(null);
    try {
      const res = await ApiClient.savePressKit({
        game_title: pkTitle.trim(),
        studio_name: pkStudio.trim() || 'Indie Studio',
        steam_app_id: pkAppId.trim(),
        release_date: pkRelease.trim(),
        price_usd: pkPrice.trim(),
        short_pitch: pkPitch.trim(),
        description: pkDesc.trim(),
        trailer_url: pkTrailer.trim(),
        header_image: pkHeaderImg.trim(),
        contact_email: pkEmail.trim(),
      });
      setSavedPkUrl(res.publicUrl);
      setPitchGame(pkTitle.trim());
      setPitchHook(pkPitch.trim());
      setPitchPkUrl(res.publicUrl);
      const list = await ApiClient.getPressKits();
      setPresskits(list);
    } catch (e: any) {
      setPkError(e?.message || '프레스킷 저장 실패');
    } finally {
      setSavingPk(false);
    }
  };

  const buildPitchEmail = () => {
    if (pitchLang === 'EN') {
      return `Subject: [Steam Key & Press Kit] ${pitchGame} — ${pitchGenre}\n\nHi there,\n\nI'm an indie dev working on "${pitchGame}" (${pitchGenre}) — ${pitchHook}.\n\nI'd love to offer you early Steam key access for coverage or a quick showcase stream (zero embargo).\n\n• Steam Store: ${pitchSteamUrl}\n• Press Kit (Screenshots & Fact Sheet): ${pitchPkUrl}\n\nIf you'd like a Steam key right away, just reply to this email!\nBest regards,\n${pkStudio}`;
    }
    if (pitchLang === 'JP') {
      return `件名: 【先行Steamキー送付のご案内】${pitchGame}（${pitchGenre}）\n\nはじめまして。インディーゲーム「${pitchGame}」を開発している ${pkStudio} です。\n\n本作は「${pitchHook}」を特徴とする新作タイトルです。\nぜひ配信・紹介動画の候補としてご検討いただきたく、ご連絡いたしました（配信ガイドライン・収益化OK）。\n\n• Steamストア: ${pitchSteamUrl}\n• プレスキット（公式SS・概要）: ${pitchPkUrl}\n\nご希望でしたらすぐにテストキーをお送りいたします！`;
    }
    return `제목: [선행 리뷰·방송용 스팀 키 제공] ${pitchGame} (${pitchGenre})\n\n안녕하세요! 인디 게임 "${pitchGame}"를 개발 중인 ${pkStudio}입니다.\n\n저희 게임은 "${pitchHook}"에 집중한 신작입니다. 콘텐츠 소재로 잘 어울릴 것 같아 엠바고 없는 선행 체험 키를 전달드리고자 메일 드립니다.\n\n• Steam 상점: ${pitchSteamUrl}\n• 공식 프레스킷(스샷·소개자료): ${pitchPkUrl}\n\n답장 주시면 즉시 사용 가능한 스팀 키를 보내드리겠습니다. 감사합니다!`;
  };

  const toggleFestBookmark = (id: string) => {
    const next = festBookmarks.includes(id)
      ? festBookmarks.filter((x) => x !== id)
      : [...festBookmarks, id];
    setFestBookmarks(next);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('devground_fest_bookmarks', JSON.stringify(next));
      }
    } catch {}
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.title}>💼 인디 게임 출시·수익·홍보 비즈 허브 (Launch Hub)</Text>
              <Text style={styles.sub}>
                스팀 순수익 시뮬레이션, 1초 HTML 프레스킷 생성, 다국어 스트리머 피칭, 글로벌 행사 D-Day 캘린더를 한 번에 제공합니다.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>[X CLOSE]</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip} contentContainerStyle={{ gap: 6, paddingHorizontal: 12, paddingVertical: 10 }}>
            {[
              { key: 'revenue', label: '💰 스팀 수익·Boxleiter' },
              { key: 'presskit', label: '📰 프레스킷 생성기' },
              { key: 'pitch', label: '🎙️ 스트리머 피칭 메일' },
              { key: 'festivals', label: '📅 2027 페스티벌 D-Day' },
            ].map((t) => {
              const active = tab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => setTab(t.key as any)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            {tab === 'revenue' && (
              <View style={{ gap: 12 }}>
                <View style={styles.box}>
                  <Text style={styles.secTitle}>📊 위시리스트 기반 예상 스팀 실수령액 계산기</Text>
                  <Text style={styles.hint}>Steam 수수료(30%), 환불(~9%), 지역 가격/VAT 보정 후 실제 개발사 정산(약 56%) 기준</Text>

                  <View style={styles.row2}>
                    <View style={{ flex: 1, minWidth: 140 }}>
                      <Text style={styles.label}>보유 위시리스트 수</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={wishlists} onChangeText={setWishlists} />
                    </View>
                    <View style={{ flex: 1, minWidth: 120 }}>
                      <Text style={styles.label}>정가 (USD $)</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={priceUsd} onChangeText={setPriceUsd} />
                    </View>
                    <View style={{ flex: 1, minWidth: 110 }}>
                      <Text style={styles.label}>출시 할인 (%)</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={discountPct} onChangeText={setDiscountPct} />
                    </View>
                  </View>

                  <Text style={styles.label}>첫 주 위시리스트 구매 전환율 시나리오</Text>
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    {[
                      { pct: 8, label: '보수적 (8%)' },
                      { pct: 14, label: '인디 평균 (14%)' },
                      { pct: 22, label: '호평/인기 (22%)' },
                    ].map((s) => (
                      <TouchableOpacity
                        key={s.pct}
                        onPress={() => setConversionPct(s.pct)}
                        style={[styles.pill, conversionPct === s.pct && styles.pillActive]}
                      >
                        <Text style={[styles.pillText, conversionPct === s.pct && styles.pillTextActive]}>{s.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.label}>목표 개발비 / 손익분기 기준 (원 KRW)</Text>
                  <TextInput style={styles.input} keyboardType="numeric" value={budgetKrw} onChangeText={setBudgetKrw} />

                  <View style={styles.kpiGrid}>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiLabel}>출시 첫 주 예상 판매/정산</Text>
                      <Text style={styles.kpiVal}>{week1Units.toLocaleString()}장 · ${(week1NetUsd).toLocaleString()}</Text>
                      <Text style={styles.kpiSub}>약 {(week1NetKrw / 10000).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}만 원</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiLabel}>1년 누적 예상 판매/실수령</Text>
                      <Text style={[styles.kpiVal, { color: '#34D399' }]}>{year1Units.toLocaleString()}장 · ${(year1NetUsd).toLocaleString()}</Text>
                      <Text style={styles.kpiSub}>약 {(year1NetKrw / 10000).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}만 원</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 12, color: '#FDE68A', fontWeight: '700', marginTop: 8 }}>
                    🎯 개발비 회수(BEP) 필요 위시리스트: 약 {breakEvenWishlists.toLocaleString()}개 이상 (할인가 ${effPrice.toFixed(2)} 기준)
                  </Text>
                </View>

                <View style={styles.box}>
                  <Text style={styles.secTitle}>🔎 경쟁작 리뷰 수 기반 매출 역산 (Boxleiter 공식)</Text>
                  <View style={styles.row2}>
                    <View style={{ flex: 1, minWidth: 140 }}>
                      <Text style={styles.label}>경쟁 게임 스팀 리뷰 수</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={reviewCount} onChangeText={setReviewCount} />
                    </View>
                    <View style={{ flex: 2, minWidth: 200 }}>
                      <Text style={styles.label}>장르별 배수 (Boxleiter Multiplier)</Text>
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                        {[
                          { m: 25, label: '매니아 (25x)' },
                          { m: 35, label: '표준 (35x)' },
                          { m: 50, label: '스트리머 히트 (50x)' },
                        ].map((b) => (
                          <TouchableOpacity
                            key={b.m}
                            onPress={() => setBoxMultiplier(b.m)}
                            style={[styles.pill, boxMultiplier === b.m && styles.pillActive]}
                          >
                            <Text style={[styles.pillText, boxMultiplier === b.m && styles.pillTextActive]}>{b.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '900', color: '#67E8F9', marginTop: 4 }}>
                    추정 판매량: 약 {boxUnits.toLocaleString()}장 · 추정 순매출: 약 ${boxNetUsd.toLocaleString()} ({Math.round((boxNetUsd * krwRate) / 10000).toLocaleString()}만 원)
                  </Text>
                </View>
              </View>
            )}

            {tab === 'presskit' && (
              <View style={{ gap: 12 }}>
                <View style={styles.box}>
                  <Text style={styles.secTitle}>📰 기자·스트리머 배포용 공식 Press Kit HTML 웹페이지 즉시 생성</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0 }]}
                      value={pkAppId}
                      onChangeText={setPkAppId}
                      placeholder="스팀 App ID로 자동 채우기 (예: 3797790)"
                      placeholderTextColor="#64748B"
                    />
                    <TouchableOpacity onPress={handleImportFromSteam} disabled={importingSteam} style={styles.secondaryBtn}>
                      <Text style={styles.secondaryBtnText}>{importingSteam ? '불러오는 중...' : '스팀 정보 불러오기'}</Text>
                    </TouchableOpacity>
                  </View>
                  {pkError && <Text style={{ color: '#F87171', fontSize: 12, marginBottom: 8 }}>{pkError}</Text>}
                  <View style={styles.row2}>
                    <TextInput style={[styles.input, { flex: 1, minWidth: 160 }]} value={pkTitle} onChangeText={setPkTitle} placeholder="게임명" placeholderTextColor="#64748B" />
                    <TextInput style={[styles.input, { flex: 1, minWidth: 160 }]} value={pkStudio} onChangeText={setPkStudio} placeholder="스튜디오/개발자명" placeholderTextColor="#64748B" />
                  </View>
                  <View style={styles.row2}>
                    <TextInput style={[styles.input, { flex: 1, minWidth: 140 }]} value={pkRelease} onChangeText={setPkRelease} placeholder="출시 일정" placeholderTextColor="#64748B" />
                    <TextInput style={[styles.input, { flex: 1, minWidth: 110 }]} value={pkPrice} onChangeText={setPkPrice} placeholder="가격 ($14.99)" placeholderTextColor="#64748B" />
                    <TextInput style={[styles.input, { flex: 1, minWidth: 160 }]} value={pkEmail} onChangeText={setPkEmail} placeholder="보도/키 문의 이메일" placeholderTextColor="#64748B" autoCapitalize="none" />
                  </View>
                  <TextInput style={styles.input} value={pkPitch} onChangeText={setPkPitch} placeholder="한 줄 매력 요약 (Elevator Pitch)" placeholderTextColor="#64748B" />
                  <TextInput style={[styles.input, { height: 70, textAlignVertical: 'top' }]} multiline value={pkDesc} onChangeText={setPkDesc} placeholder="게임 상세 소개" placeholderTextColor="#64748B" />
                  <TouchableOpacity onPress={handleSavePressKit} disabled={savingPk} style={styles.primaryBtn}>
                    <Text style={styles.primaryBtnText}>{savingPk ? '저장 중...' : '🚀 공식 Press Kit 페이지 생성 & URL 발급'}</Text>
                  </TouchableOpacity>

                  {savedPkUrl && (
                    <View style={{ marginTop: 12, backgroundColor: '#064E3B', borderWidth: 1, borderColor: '#10B981', borderRadius: 6, padding: 12 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#A7F3D0', marginBottom: 4 }}>✅ 공유 가능한 Press Kit URL 생성 완료!</Text>
                      <Text selectable style={{ fontSize: 11.5, color: '#67E8F9', fontFamily: 'monospace', marginBottom: 8 }}>{savedPkUrl}</Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity onPress={() => copyClip(savedPkUrl, 'PK_URL')} style={styles.pillActive}>
                          <Text style={styles.pillTextActive}>{copiedId === 'PK_URL' ? '복사됨!' : '📋 URL 복사'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => Linking.openURL(savedPkUrl).catch(() => {})} style={styles.secondaryBtn}>
                          <Text style={styles.secondaryBtnText}>🌐 웹페이지 미리보기 ↗</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>

                {presskits.length > 0 && (
                  <View style={styles.box}>
                    <Text style={styles.secTitle}>📚 등록된 공식 Press Kit ({presskits.length}개)</Text>
                    {presskits.map((p) => (
                      <View key={p.slug} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1E293B', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: '800', color: '#F8FAFC' }}>{p.game_title}</Text>
                          <Text numberOfLines={1} style={{ fontSize: 11, color: '#94A3B8' }}>{p.studio_name} · {p.release_date}</Text>
                        </View>
                        <TouchableOpacity onPress={() => p.publicUrl && Linking.openURL(p.publicUrl).catch(() => {})} style={styles.pill}>
                          <Text style={styles.pillText}>열기 ↗</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {tab === 'pitch' && (
              <View style={styles.box}>
                <Text style={styles.secTitle}>🎙️ 스트리머·유튜버·웹진 스팀 키 피칭 메일 자동 생성기</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                  {(['KR', 'EN', 'JP'] as const).map((lng) => (
                    <TouchableOpacity key={lng} onPress={() => setPitchLang(lng)} style={[styles.pill, pitchLang === lng && styles.pillActive]}>
                      <Text style={[styles.pillText, pitchLang === lng && styles.pillTextActive]}>
                        {lng === 'KR' ? '🇰🇷 한국어' : lng === 'EN' ? '🇺🇸 English' : '🇯🇵 日本語'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={styles.row2}>
                  <TextInput style={[styles.input, { flex: 1, minWidth: 150 }]} value={pitchGame} onChangeText={setPitchGame} placeholder="게임명" placeholderTextColor="#64748B" />
                  <TextInput style={[styles.input, { flex: 1, minWidth: 150 }]} value={pitchGenre} onChangeText={setPitchGenre} placeholder="장르" placeholderTextColor="#64748B" />
                </View>
                <TextInput style={styles.input} value={pitchHook} onChangeText={setPitchHook} placeholder="방송/리뷰에 매력적인 1줄 훅" placeholderTextColor="#64748B" />
                <TextInput style={styles.input} value={pitchSteamUrl} onChangeText={setPitchSteamUrl} placeholder="Steam 스토어 URL" placeholderTextColor="#64748B" autoCapitalize="none" />
                <TextInput style={styles.input} value={pitchPkUrl} onChangeText={setPitchPkUrl} placeholder="Press Kit URL" placeholderTextColor="#64748B" autoCapitalize="none" />
                <View style={{ backgroundColor: '#020617', borderWidth: 1, borderColor: '#334155', borderRadius: 6, padding: 12, marginBottom: 10 }}>
                  <Text selectable style={{ fontSize: 12, color: '#E2E8F0', lineHeight: 19 }}>{buildPitchEmail()}</Text>
                </View>
                <TouchableOpacity onPress={() => copyClip(buildPitchEmail(), 'PITCH')} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>{copiedId === 'PITCH' ? '✅ 피칭 메일 복사 완료!' : '📋 메일 전문 1클릭 복사하기'}</Text>
                </TouchableOpacity>
              </View>
            )}

            {tab === 'festivals' && (
              <View style={styles.box}>
                <Text style={styles.secTitle}>📅 글로벌·국내 인디 게임 페스티벌 출품 D-Day 캘린더</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                  {(['전체', '국내', '글로벌'] as const).map((r) => (
                    <TouchableOpacity key={r} onPress={() => setFestRegion(r)} style={[styles.pill, festRegion === r && styles.pillActive]}>
                      <Text style={[styles.pillText, festRegion === r && styles.pillTextActive]}>{r}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ gap: 10 }}>
                  {INDIE_FESTIVALS.filter((f) => festRegion === '전체' || f.region === festRegion).map((f) => {
                    const dday = getDDayLabel(f.targetDate);
                    const marked = festBookmarks.includes(f.id);
                    return (
                      <View key={f.id} style={{ backgroundColor: '#1E293B', borderWidth: 1, borderColor: marked ? '#FFD166' : '#334155', borderRadius: 6, padding: 12 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <View style={{ backgroundColor: dday.isPast ? '#475569' : '#059669', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                              <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#FFF', fontFamily: 'monospace' }}>{dday.label}</Text>
                            </View>
                            <Text style={{ fontSize: 10.5, fontWeight: '800', color: f.region === '국내' ? '#38BDF8' : '#C084FC' }}>[{f.region}]</Text>
                          </View>
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TouchableOpacity onPress={() => toggleFestBookmark(f.id)} style={[styles.pill, marked && styles.pillActive]}>
                              <Text style={[styles.pillText, marked && styles.pillTextActive]}>{marked ? '★ 알림찜' : '☆ 찜'}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => Linking.openURL(f.url).catch(() => {})} style={styles.secondaryBtn}>
                              <Text style={styles.secondaryBtnText}>공식 사이트 ↗</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                        <Text style={{ fontSize: 14, fontWeight: '900', color: '#F8FAFC', marginBottom: 2 }}>{f.name}</Text>
                        <Text style={{ fontSize: 11.5, color: '#94A3B8', marginBottom: 4 }}>{f.eventWindow}</Text>
                        <Text style={{ fontSize: 11.5, color: '#E2E8F0' }}>💡 {f.tip}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 14 },
  card: { width: '100%', maxWidth: 840, maxHeight: '92%', backgroundColor: '#111827', borderWidth: 2, borderColor: '#10B981', borderRadius: 8, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', padding: 16, backgroundColor: '#0F172A', borderBottomWidth: 1.5, borderBottomColor: '#1E293B' },
  title: { fontSize: 16, fontWeight: '900', color: '#F8FAFC' },
  sub: { fontSize: 12, color: '#94A3B8', marginTop: 4 },
  closeBtn: { backgroundColor: '#1E293B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4, borderWidth: 1, borderColor: '#334155' },
  closeText: { color: '#F8FAFC', fontWeight: '800', fontSize: 11, fontFamily: 'monospace' },
  tabStrip: { maxHeight: 54, backgroundColor: '#0F172A', borderBottomWidth: 1, borderBottomColor: '#1E293B' },
  tabBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 5, backgroundColor: '#1E293B' },
  tabBtnActive: { backgroundColor: '#10B981' },
  tabText: { fontSize: 12, fontWeight: '800', color: '#CBD5E1' },
  tabTextActive: { color: '#11131C' },
  box: { backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#1E293B', borderRadius: 6, padding: 14 },
  secTitle: { fontSize: 14, fontWeight: '900', color: '#F8FAFC', marginBottom: 6 },
  hint: { fontSize: 11.5, color: '#94A3B8', marginBottom: 10 },
  label: { fontSize: 11.5, fontWeight: '800', color: '#CBD5E1', marginBottom: 5 },
  input: { backgroundColor: '#020617', borderWidth: 1, borderColor: '#334155', borderRadius: 5, paddingHorizontal: 10, paddingVertical: 8, color: '#F8FAFC', fontSize: 12.5, marginBottom: 10 },
  row2: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4 },
  pillActive: { backgroundColor: '#FFD166', borderColor: '#FFD166', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4 },
  pillText: { fontSize: 11.5, fontWeight: '800', color: '#E2E8F0' },
  pillTextActive: { fontSize: 11.5, fontWeight: '900', color: '#11131C' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  kpiCard: { flex: 1, minWidth: 220, backgroundColor: '#1E293B', borderRadius: 6, padding: 12, borderWidth: 1, borderColor: '#334155' },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: '#94A3B8', marginBottom: 4 },
  kpiVal: { fontSize: 15, fontWeight: '900', color: '#FFD166' },
  kpiSub: { fontSize: 12, fontWeight: '700', color: '#E2E8F0', marginTop: 2 },
  primaryBtn: { backgroundColor: '#10B981', paddingVertical: 11, borderRadius: 5, alignItems: 'center' },
  primaryBtnText: { color: '#11131C', fontWeight: '900', fontSize: 13 },
  secondaryBtn: { backgroundColor: '#1B2838', borderWidth: 1, borderColor: '#66C0F4', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4, justifyContent: 'center' },
  secondaryBtnText: { color: '#66C0F4', fontWeight: '800', fontSize: 11.5 },
});
