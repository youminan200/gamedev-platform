# 🎮 DevGround // 도트·인디공방 (인디게임 개발자 올인원 워크스테이션 & 커뮤니티)

**[Windows에서 iOS·Android 테스트 및 출시하기](docs/windows-store-release.md)** · 모바일 쇼케이스는 로그인한 개발자의 게임 홈페이지나 웹 데모 링크를 공개합니다. 방문자는 앱에서 게임을 검색하고 브라우저에서 열 수 있습니다.

[![Live Web App](https://img.shields.io/badge/🌐_Live_Web_App-gamedev--platform--expo--client.vercel.app-FF2A85?style=for-the-badge)](https://gamedev-platform-expo-client.vercel.app)
[![Admin Dashboard](https://img.shields.io/badge/📊_이용자_현황_대시보드-/admin-00E5FF?style=for-the-badge)](https://gamedev-platform.onrender.com/admin)
[![Backend API](https://img.shields.io/badge/⚡_24/7_API_Server-Render_Live-10B981?style=for-the-badge)](https://gamedev-platform.onrender.com/api/devlogs)

---

## 🔗 공식 서비스 바로가기 (24시간 상시 가동)

| 구분 | 바로가기 링크 | 설명 |
| :--- | :--- | :--- |
| 🌐 **공식 웹앱 (유저용)** | **[https://gamedev-platform-expo-client.vercel.app](https://gamedev-platform-expo-client.vercel.app)** | 설치·로그인 없이 즉시 개발일지, 에셋 허브, 33종 인디 개발 공방 이용 가능 |
| 📊 **이용자 현황 대시보드** | **[https://gamedev-platform.onrender.com/admin](https://gamedev-platform.onrender.com/admin)** | 실시간 가입자 수, 게시글/에셋 통계 및 가입 회원 목록 표 |
| 📈 **실시간 통계 JSON API** | **[https://gamedev-platform.onrender.com/api/stats](https://gamedev-platform.onrender.com/api/stats)** | 전체 이용자 및 콘텐츠 통계 JSON 응답 |
| ⚡ **백엔드 상태 확인** | **[https://gamedev-platform.onrender.com/](https://gamedev-platform.onrender.com/)** | 24/7 Render 클라우드 API 서버 상태 확인 |

---

## ✨ 프로젝트 소개
**DevGround (`도트·인디공방`)**는 인디 게임 개발자와 1인 창작자가 모바일(iOS/Android) 및 웹 환경에서 **개발 일지(DevLog)**, **인게임 에셋(2D/3D/Audio/UI/Code)**, **웹 데모 쇼케이스**를 공유하고, 별도 프로그램 설치 없이 브라우저에서 바로 **도트 찍기·효과음/칩튠 브금 작곡·Unity/Godot 에러 진단·C# 코드 생성·스팀 출시 준비**까지 해결할 수 있는 **올인원 인디게임 개발 워크스테이션**입니다.

---

## 🔥 2026 대규모 업데이트 내역 (v2.5 — 도트·인디공방 에디션)

### 1. 🕹️ `도트·인디공방` 레트로 아케이드 & 픽셀 UI 전면 개편
- **Itch.io × 레트로 아케이드 공방 감성 테마**: 다크 슬레이트(`#0E1017`), 네온 마젠타(`#FF2A85`), 아케이드 시안(`#00E5FF`), 골드(`#FFD166`) 컬러와 2px 하드 픽셀 보더 디자인 적용
- **3-모드 상단 워크스테이션 스위처**: `[01] 개발일지` · `[02] 인디쇼케이스` · `[03] 에러사전·오락실(32종 공방)` 원클릭 전환
- **동적 픽셀 배너 & 인라인 A/B 투표 위젯**: 이미지가 없는 개발일지도 엔진/장르별 도트 배너가 자동 생성되며, 피드에서 바로 **A안 vs B안 유저 플레이테스트 투표** 가능
- **도트 스티커 리액션 & 개발자 라이선스 명함(.PNG)**: 게시글 상세 페이지 1초 도트 리액션 스티커 및 프로필 화면에서 **레트로 도트 개발자 신분증(.PNG)** 발급 지원

### 2. 🎮 `[02] 인디쇼케이스` — 사이트 내 즉시 플레이 가능한 HTML5 웹 데모 탑재
- 외부 사이트 `X-Frame-Options` 차단 없이 앱 안에서 즉시 실행되는 3종의 인터랙티브 HTML5 캔버스 인디게임 데모(`Shadow Dungeon`, `Cozy Farm Island`, `Cyber Arena 2099`) 및 실시간 한줄 개발 터미널(Shoutbox) 제공

### 3. 🛠️ `[03] 에러사전·오락실` — 32종 무료($0) 인디게임 개발 워크스테이션 카트리지
상단 **초고속 키워드 검색창 & 카테고리 탭 필터(`전체 32` · `🎨 도트·사운드·연출` · `💻 코딩·기획·에러` · `🚀 스팀출시·심의·번역` · `🕹️ 오락실·팀원·아이디어`)**를 통해 원하는 개발 도구를 1초 만에 실행할 수 있습니다.

| 카트리지 코드 | 도구 명칭 | 핵심 기능 |
| :--- | :--- | :--- |
| **`MOD_01`** | **16×16 · 32×32 웹 도트 & 4프레임 스프라이트 시트 스튜디오** | 좌우대칭·어니언스킨·4프레임 애니메이션 미리보기 및 투명 `.PNG` 시트 추출 |
| **`MOD_02`** | **Unity / C# 필수 스크립트 자판기** | 2D 플랫포머 이동/점프, 3D 카메라, 오브젝트 풀링, JSON 세이브 C# 코드 자동 생성 |
| **`MOD_03`** | **Unity · Unreal · Godot 만능 에러 해결 센터** | **50종+ 필수 에러 사전** & 17개 증상별 필터 칩 + 콘솔 에러 로그 자동 한글 진단 |
| **`MOD_04`** | **8-Bit 레트로 효과음(SFX) 합성 스튜디오** | Web Audio API 기반 점프·타격·폭발·코인 효과음 파형 합성 및 상업용 무료 `.WAV` 추출 |
| **`MOD_05`** | **8-Bit 칩튠 브금(BGM) 작곡 시퀀서** | 16스텝 피아노롤 시퀀서 및 보스전/마을/아케이드 프리셋 루프 `.WAV` 다운로드 |
| **`MOD_06`** | **스팀·스토어 캡슐 썸네일 시뮬레이터** | 실제 스팀 스토어 진열대 썸네일 가독성 비교 및 출시 준비도 점수 진단 |
| **`MOD_07`** | **60FPS 최적화 방어 진단기 & 엔진 단축키 사전** | Draw Call·GC Alloc·배칭·물리 최적화 체크리스트 및 Unity/Unreal/Godot 단축키 |
| **`MOD_08`** | **인디게임 밸런스 & 확률 계산기** | 데미지/방어력 공식 비교, 레벨별 요구 경험치 곡선, 가챠/드랍 확률 시뮬레이션 & C# 변환 |
| **`MOD_09`** | **스팀(BBCode) · 디스코드 패치노트 빌더** | 신규 기능·밸런스·버그 수정 입력 시 스팀 공지사항 BBCode 및 마크다운 1초 변환 |
| **`MOD_10`** | **2D 타일맵 · 절차적 던전 맵 생성기** | 로그라이크 방+복도(BSP), 동굴(Cellular), 보스방 생성 및 미니맵 `.PNG` / C# `int[,]` 추출 |
| **`MOD_11`** | **Unity / Godot 셰이더(Shader) 레시피 사전** | 피격 하얀 점멸(Hit Flash), 2D 도트 외곽선, 노이즈 디졸브, 홀로그램, 물결 셰이더 코드 |
| **`MOD_12`** | **인디게임 다국어 번역 시트 생성기** | 한국어 게임 UI/전투/상점 문구를 영어·일본어·중국어(간체) CSV & JSON으로 즉시 변환 |
| **`MOD_13`** | **레트로 명작 & 인디 도트 컬러 팔레트 도감** | PICO-8, Sweetie-16, GameBoy DMG 등 명작 팔레트 Hex 코드 및 Unity `Color` 복사 |
| **`MOD_14`** | **NPC 대사창 & 선택지 분기 에디터** | 화자·감정·선택지 분기 RPG 대화창 실시간 프리뷰 및 JSON / C# 타이핑 코루틴 추출 |
| **`MOD_15`** | **2D 파티클 · 타격 이펙트 & 카메라 흔들림 실험실** | 피격 스파크·도트 폭발·레벨업 오라 캔버스 시뮬레이션 및 Unity `ParticleSystem` C# 코드 |
| **`MOD_16`** | **스팀 도전과제 기획 & Steamworks C# 생성기** | 장르별 필수 도전과제 템플릿과 `SteamUserStats.SetAchievement` 연동 코드 생성 |
| **`MOD_17`** | **PC 키보드 & Xbox/PS/Switch 게임패드 매핑 빌더** | 4대 컨트롤러 표준 조작키 매핑 시트 및 스팀 상점 안내문 / Unity 입력 코드 추출 |
| **`MOD_18`** | **2D 히트박스 · 피격 판정 & 60FPS 프레임 에디터** | 선딜레이(Startup)·공격 판정(Active)·후딜레이(Recovery) 설계 및 `OverlapBoxAll` 코드 |
| **`MOD_19`** | **세이브 파일(JSON) 암호화 & 치트 방지 생성기** | XOR + Base64 난독화 및 SHA256 무결성 해시 검증 Unity C# / Godot 4 코드 생성 |
| **`MOD_20`** | **스팀 출시 트레일러 60초 황금 비율 콘티 빌더** | 0~5초 초반 훅부터 위시리스트 유도까지 60초 타임코드 콘티 & 한·영 자막 시트 생성 |
| **`MOD_21`** | **보스 패턴 & 몬스터 AI 유한상태머신(FSM) 설계기** | 대기➔추적➔전조(Telegraph)➔공격➔2페이즈 광폭화 설계 및 C# 코루틴 상태머신 추출 |
| **`MOD_22`** | **RPG 아이템 · 인벤토리 & 장비 DB 생성기** | 등급별(Common~Legendary) 툴팁 프리뷰 및 Unity `ScriptableObject` C# & JSON 추출 |
| **`MOD_23`** | **2D 카메라 연출 & 타격 역경직(Hitstop) 계산기** | `TimeScale` 프레임 정지 역경직 + 카메라 줌 펀치 + `SmoothDamp` 통합 C# 매니저 |
| **`MOD_24`** | **상업적 무료 폰트 · 에셋 라이선스 검증 사전** | 갈무리·둥근모꼴·프리텐다드·CC0/CC-BY 상업적 이용 검증 및 엔딩 `Credits.txt` 생성 |
| **`MOD_25`** | **스팀 프레스킷 & 스트리머 리뷰키 메일 생성기** | 보도자료 팩트시트(Fact Sheet) 및 국내/글로벌 스트리머 리뷰키 전달 한·영 메일 작성 |
| **`MOD_26`** | **RPG 스킬 트리 & 로그라이크 퍽(Perk) 노드 설계기** | 선행 스킬 해금 조건(Prerequisite)과 스킬 포인트 투자 시뮬레이션 및 C# 매니저 추출 |
| **`MOD_27`** | **뱀서라이크 · 디펜스 몬스터 웨이브 스포너 설계기** | 시간대별 스폰 물량·오브젝트 풀 크기·보스 주기 계산 및 화면 외곽 원형 스포너 C# 코드 |
| **`MOD_28`** | **한국 심의(GRAC) & 스토어 출시 검수(QA) 체크리스트** | 스팀/모바일 빌드 반려 1위 사유 방어 및 자체등급분류/확률형 아이템 필수 점검 리포트 |
| **`MOD_29`~`32`** | **미니오락실(`Bug Slayer`) · 팀원 모집 · 아이디어 뽑기 · 명예의 전당** | 실시간 랭킹 미니게임, 직군별 인디 팀원 구인 보드, 게임잼 주제 슬롯머신, PWA 앱 설치 |
| **`MOD_33`** | **🤖 자율 운영 4인 로봇 에이전트 스튜디오** | 대표(보트) · 과장(피미) · 차장(데비) · 부장(쿠아) 순환형 멀티에이전트 실시간 파이프라인 |

---

## 🛠️ Tech Stack
- **Frontend (Web & Mobile):** React Native, Expo (Web / iOS / Android), TypeScript, HTML5 Canvas & Web Audio API, Vercel
- **Backend (24/7 Cloud API):** Node.js, Express / NestJS, TypeScript, SQLite (`better-sqlite3`), JWT & Kakao OAuth 2.0, Render

---

## 👤 Team
- **안유민** — Fullstack & Mobile Lead
