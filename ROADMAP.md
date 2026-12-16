# DevGround // 도트·인디공방 업데이트 로드맵

> 마지막 업데이트: 2026-12-16

## 1순위: 유입 & 스토어 확장
- [ ] **#1 삼성 갤럭시 스토어 무료 출시** (`in_progress`) — 릴리즈 APK + 512x512 아이콘 + 1024x500 커버 + 스크린샷 4장 등록
- [ ] **#2 네이버 서치어드바이저 등록** — `NAVER_SITE_VERIFICATION` 태그 연동 + `sitemap.xml` 제출
- [ ] **#3 개인 도메인 연결** (예: `devground.kr`) — Vercel `SITE_URL` / `EXPO_PUBLIC_SITE_URL` 설정으로 검색 결과 `Vercel` 표시 제거

## 2순위: 핵심 기능 실전 고도화
- [x] **#4 AI Script Code Auditor 실전 코드 입력 분석기** (`codeAuditor.ts` + `V3StationDashboard.tsx` 실시간 채점·리팩토링 구현 완료)
- [x] **#5 대시보드 100% 실데이터 연동** (`PlayLoop BaaS` 실서버 DB 리더보드 + 최신 `DevLog` 실데이터 연동 완료)
- [ ] **#6 모바일 앱 내 스튜디오 통합 (`WebView`)** — 안드로이드/iOS 앱 내부에서 도트 스튜디오·BGM 스튜디오 직접 실행 및 저장

## 3순위: 바이럴 & 커뮤니티 성장
- [ ] **#7 개발일지 개별 링크 동적 OG 썸네일** — `/?devlog=ID` 공유 시 해당 글의 제목·스크린샷이 카카오톡/디스코드 미리보기 카드로 노출
- [ ] **#8 개발자 포트폴리오 페이지 (`/?dev=닉네임`)** — 내 게임·개발일지·에셋·게임잼 뱃지를 한눈에 공유하는 전용 페이지
- [ ] **#9 실시간 알림 고도화** — 댓글·스쿼드 지원·48H 게임잼 마감 웹/앱 푸시 알림

---

## 완료된 마일스톤
- [x] DevGround v3.0 메인 대시보드 UI 반영 (`V3StationDashboard.tsx`)
- [x] `ui-ux-pro-max-skill` 디자인 시스템 적용 (WCAG AA+ 명암비, 4/8px 그리드, 44px+ 터치 타겟, 다크/라이트 대응)
- [x] 구글·네이버 SEO 기술 최적화 (동적 메타태그, 6개 정적 랜딩 페이지, 동적 26 URL `sitemap.xml`, `WebApplication` JSON-LD, `Googlebot`/`Yeti` `robots.txt`)
- [x] Expo EAS Android `.aab` (Google Play용) & `.apk` (원스토어/갤럭시 스토어용) 빌드 성공
- [x] 원스토어 정식 출시 심사 제출 완료 (`OA01015060`, 검증중)

