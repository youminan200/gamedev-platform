# DevGround // 도트·인디공방 업데이트 로드맵

> 마지막 업데이트: 2026-12-16

## 1순위: 유입 & 스토어 확장
- [ ] **#1 삼성 갤럭시 스토어 무료 출시** (`in_progress`) — 릴리즈 APK + 512x512 아이콘 + 1024x500 커버 + 스크린샷 4장 등록
- [ ] **#2 네이버 서치어드바이저 등록** — `NAVER_SITE_VERIFICATION` 태그 연동 + `sitemap.xml` 제출
- [ ] **#3 개인 도메인 연결** (예: `devground.kr`) — Vercel `SITE_URL` / `EXPO_PUBLIC_SITE_URL` 설정으로 검색 결과 `Vercel` 표시 제거

## 2순위: 핵심 기능 실전 고도화
- [x] **#4 AI Script Code Auditor 실전 코드 입력 분석기** (`codeAuditor.ts` + `V3StationDashboard.tsx` 실시간 채점·리팩토링 구현 완료)
- [x] **#5 대시보드 100% 실데이터 연동** (`PlayLoop BaaS` 실서버 DB 리더보드 + 최신 `DevLog` 실데이터 연동 완료)
- [x] **#6 모바일 앱 내 스튜디오 통합 (`StudioEmbedModal`)** — 웹/모바일 공용 인앱 공방 스위처(도트·BGM·SFX·던전·파티클) 구현 완료

## 3순위: 바이럴 & 커뮤니티 성장
- [x] **#7 개발일지 개별 링크 동적 OG 썸네일** (`/devlog/:id` → Vercel `/api/share` 동적 OG 카드 + 자동 리다이렉트 구현 완료)
- [x] **#8 개발자 포트폴리오 페이지 (`/?dev=닉네임`)** (`DeveloperPortfolioScreen.tsx` + 원클릭 링크 복사 구현 완료)
- [x] **#9 실시간 알림 고도화** (`notifications.ts` 브라우저 푸시 알림 + SSE 실시간 알림 브리지 구현 완료)

---

## 완료된 마일스톤
- [x] DevGround v3.0 메인 대시보드 UI 반영 (`V3StationDashboard.tsx`)
- [x] `ui-ux-pro-max-skill` 디자인 시스템 적용 (WCAG AA+ 명암비, 4/8px 그리드, 44px+ 터치 타겟, 다크/라이트 대응)
- [x] 구글·네이버 SEO 기술 최적화 (동적 메타태그, 6개 정적 랜딩 페이지, 동적 26 URL `sitemap.xml`, `WebApplication` JSON-LD, `Googlebot`/`Yeti` `robots.txt`)
- [x] Expo EAS Android `.aab` (Google Play용) & `.apk` (원스토어/갤럭시 스토어용) 빌드 성공
- [x] 원스토어 정식 출시 심사 제출 완료 (`OA01015060`, 검증중)

