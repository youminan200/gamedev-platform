const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const baseDir = 'E:\\gamedev-platform\\docs-output';
const tmpRoot = path.join(baseDir, '_tmp_extract');
const buildRoot = path.join(baseDir, '_tmp_build');

fs.rmSync(buildRoot, { recursive: true, force: true });
fs.mkdirSync(buildRoot, { recursive: true });

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function zipFolder(srcFolder, outFile) {
  if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
  const tmpZip = path.join(buildRoot, `_tmp_${Date.now()}_${Math.random().toString(36).slice(2)}.zip`);
  const entries = fs.readdirSync(srcFolder);
  execFileSync('tar', ['-a', '-cf', tmpZip, ...entries], { cwd: srcFolder, stdio: 'inherit' });
  fs.renameSync(tmpZip, outFile);
}

// =========================================================================
// 1. DevGround_기능명세서.xlsx
// =========================================================================
function buildXlsx() {
  const workDir = path.join(buildRoot, 'xlsx');
  copyDir(path.join(tmpRoot, 'xlsx'), workDir);

  const headers = [
    '기능 ID', '상위 기능', '세부 기능', '기능 설명',
    '입력 항목', '입력 조건', '예외 처리', '관련 화면', '구현 상태'
  ];

  const rows = [
    ['AUTH-01', '회원가입/인증', '이메일 회원가입', '이메일·비밀번호·닉네임을 입력받아 신규 개발자 계정을 생성하고 JWT 토큰을 발급한다.', '이메일, 비밀번호, 닉네임', '이메일 @ 형식, 닉네임 2~20자, 비밀번호 6자 이상', '이메일/닉네임 중복 시 오류 메시지 출력', '회원가입 화면', '구현'],
    ['AUTH-02', '회원가입/인증', '로그인 및 소셜 인증', '이메일/비밀번호 로그인 및 OAuth 소셜 로그인(카카오/네이버)을 통해 세션을 유지한다.', '아이디, 비밀번호, 소셜 버튼', '가입된 계정 정보 또는 유효한 OAuth 콜백 토큰', '인증 실패 시 재입력 안내, 만료 토큰 자동 로그아웃', '로그인 화면', '구현'],
    ['AUTH-03', '회원가입/인증', '회원 탈퇴(계정 영구 삭제)', '프로필 화면에서 사용자 요청 시 계정 및 작성 데이터를 영구 삭제한다(스토어 정책 준수).', '회원 탈퇴 버튼, 확인 다이얼로그', '로그인 상태 및 최종 삭제 확인 승인', '네트워크 오류 시 삭제 실패 안내 및 재시도 허용', '내 프로필 화면', '구현'],
    ['FEED-01', '개발일지(DevLog)', 'v3.0 메인 피드 및 대시보드 조회', '최신/인기/팔로잉/저장한 개발일지 피드와 v3.0 대시보드(TOP 3, BaaS, 코드감사)를 표시한다.', '정렬 탭, 태그 필터, 검색어', '비로그인 상태에서도 전체 피드 열람 가능', '서버 슬립/지연 시 자동 재시도(fetchWithRetry) 및 오프라인 안내', '메인 피드 화면', '구현'],
    ['FEED-02', '개발일지(DevLog)', '개발일지 작성 및 이미지·데모 첨부', '제목, 본문, 엔진 태그, 스크린샷, 웹 데모 URL을 입력해 개발일지를 등록한다.', '제목, 본문, 태그, 이미지, 데모 URL', '로그인 필수, 제목·본문 비어있지 않음', '비로그인 시 로그인 화면으로 이동, 업로드 실패 시 임시보관 유지', '글쓰기 화면', '구현'],
    ['FEED-03', '개발일지(DevLog)', '개발일지 상세·좋아요·댓글·북마크', '개발일지 본문, 유튜브 영상, 코드 블록 복사, 좋아요 토글 및 댓글 작성을 지원한다.', '좋아요 버튼, 북마크 버튼, 댓글 입력', '댓글 작성 시 1자 이상 입력 및 로그인 필요', '삭제된 게시물 접근 시 목록 복귀 안내', '개발일지 상세 화면', '구현'],
    ['FEED-04', '커뮤니티 안전', '게시물 신고 및 작성자 차단(UGC)', '부적절한 게시물 신고 및 특정 작성자 차단 시 즉시 피드에서 숨김 처리한다.', '신고 버튼, 차단 버튼', '대상 게시물/작성자 선택', '중복 신고 방지 및 차단 해제 지원', '상세/메인 피드 화면', '구현'],
    ['SHOW-01', '인디게임 쇼케이스', '주간 인기 쇼케이스 TOP 3 랭킹', '플레이 수 및 인기 기준으로 주간 TOP 3 인디 게임을 카드 형태로 노출한다.', '게임 열기 & QA 버튼, 홈 ↗ 버튼', '등록된 쇼케이스 데이터 존재(미존재 시 기본 추천작 표시)', '외부 링크 오류 시 안전 예외 처리', '메인 대시보드 / 쇼케이스 탭', '구현'],
    ['SHOW-02', '인디게임 쇼케이스', '신규 웹 데모 쇼케이스 등록 및 QA', 'Unity WebGL/Godot 웹 데모 URL을 등록하고 인앱 미리보기 및 QA 피드백을 수집한다.', '게임 제목, 엔진, 데모 URL, 설명', '유효한 http/https URL 형식', 'URL 누락 또는 등록 실패 시 오류 토스트 표시', '쇼케이스 등록 모달', '구현'],
    ['JAM-01', '48H 게임잼', '실시간 카운트다운 & 4축 평점 투표', '48시간 게임잼 테마 추첨, 출품작 등록 및 4축(참신성·타격감·아트·사운드) 투표를 처리한다.', '출품 제목, 엔진, URL, 4축 평점(1~5)', '항목당 1회 투표(voterKey 중복 차단)', '이미 투표한 출품작 재투표 시 차단 안내', '48H 게임잼 탭', '구현'],
    ['JAM-02', '48H 게임잼', '원클릭 스쿼드(팀원) 모집 및 합류', '게임잼 스쿼드를 생성하고 [프로그래머/도트/사운드/기획] 빈자리에 원클릭 합류한다.', '스쿼드명, 엔진, 포지션 슬롯 버튼', '로그인 상태 및 빈 포지션 선택', '이미 채워진 슬롯 또는 비로그인 시 로그인 유도', '48H 게임잼 탭', '구현'],
    ['BAAS-01', 'PlayLoop BaaS', '게임 등록 및 X-API-Key 발급', '인디 게임 프로젝트를 등록하고 클라우드 연동용 고유 X-API-Key를 발급·복사한다.', '게임명, 엔진, 장르, 복사 버튼', '게임명 1자 이상 입력', '네트워크 오류 시 데모 API 키 폴백 표시', 'PlayLoop BaaS 콘솔', '구현'],
    ['BAAS-02', 'PlayLoop BaaS', '실시간 클라우드 리더보드 & SDK 생성', 'DB 연동 글로벌 리더보드 TOP 랭킹을 조회하고 Unity C# / Godot 4 연동 코드를 생성한다.', '새로고침 버튼, SDK 엔진 선택, 복사 버튼', '등록된 게임 ID 존재', '점수 데이터 부재 시 기본 안내 표시', '메인 대시보드 / BaaS 모달', '구현'],
    ['AUD-01', 'AI 코드 감사', 'Unity C# / Godot 4 정적 성능 분석', '사용자가 입력한 스크립트에서 Update() 병목, GC Alloc, Unity 6 구버전 API를 실시간 채점한다.', '스크립트 코드 입력창, 샘플 프리셋 버튼', 'C# 또는 GDScript 텍스트 입력', '빈 입력 시 기본 샘플 유지 및 10~100점 안전 범위 보장', '메인 대시보드 코드 감사 패널', '구현'],
    ['AUD-02', 'AI 코드 감사', '60FPS 리팩토링 코드 자동 생성·복사', '탐지된 성능 병목을 Awake/@onready 캐싱 및 linearVelocity로 개선한 코드를 제공한다.', '리팩토링 코드 복사 버튼', '분석 결과 생성 완료 상태', '클립보드 미지원 환경에서도 크래시 없이 토스트 표시', '메인 대시보드 코드 감사 패널', '구현'],
    ['STD-01', '인앱 창작 공방', '통합 스튜디오 스위처(도트·BGM·SFX)', '도트 공방, 8비트 BGM, SFX 합성, 던전 생성, 파티클 랩을 모달 탭 전환으로 실행한다.', '스튜디오 탭 선택, 새 창 ↗, 닫기 버튼', '웹(iframe 내장) 및 모바일(인앱 런처) 지원', '모바일 환경 외부 브라우저 안전 연결(Linking)', '인앱 통합 공방 모달', '구현'],
    ['AST-01', '무료 에셋 창고', '2D·3D·오디오·코드 에셋 공유/다운로드', '카테고리별 무료 게임 에셋을 검색·미리듣기·다운로드하고 신규 에셋을 업로드한다.', '카테고리 필터, 검색어, 업로드 폼', '필수 메타정보 입력(업로드 시 로그인 필요)', '파일 URL 오류 시 안전 예외 처리', '무료 에셋 창고 화면', '구현'],
    ['PROF-01', '개발자 포트폴리오', '전용 포트폴리오 URL(/?dev=닉네임)', '특정 개발자의 프로필, 등급, Steam/GitHub/Itch 링크, 개발일지 타임라인을 공유한다.', 'URL 쿼리(?dev=), 링크 복사 버튼', '유효한 개발자 닉네임 파라미터', '게시글 미존재 시 빈 상태 UI 표시', '개발자 포트폴리오 화면', '구현'],
    ['NOTI-01', '실시간 소통/알림', 'SSE 실시간 개발자 톡 & 브라우저 푸시', 'Server-Sent Events로 접속자 수·실시간 채팅·댓글 알림을 수신하고 브라우저 푸시를 발송한다.', '역할 태그, 채팅 메시지, 알림 켜기 버튼', '브라우저 Notification 권한 허용(푸시)', 'SSE 연결 끊김 시 자동 재연결 및 권한 거부 시 인앱 토스트 대체', '메인 헤더 / 실시간 톡', '구현'],
    ['SEO-01', 'SEO 및 SNS 공유', '동적 OG 공유 카드(/devlog/:id) & 사이트맵', '카톡/디스코드 공유 시 글별 썸네일·제목을 반환하고 빌드 시 26+ URL 사이트맵을 자동 생성한다.', '공유 URL(/devlog/:id), robots.txt, sitemap.xml', 'Vercel 서버리스 함수(/api/share) 및 inject-seo.js 실행', 'API 타임아웃(4.5초) 시 기본 DevGround OG 메타 폴백', '전체 웹 페이지', '구현'],
  ];

  const colLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
  const allRows = [headers, ...rows];

  let sheetRowsXml = '';
  allRows.forEach((r, rIdx) => {
    const rowNum = rIdx + 1;
    const styleId = rIdx === 0 ? '1' : '2';
    const cellsXml = r
      .map((val, cIdx) => {
        const ref = `${colLetters[cIdx]}${rowNum}`;
        return `<c r="${ref}" t="inlineStr"><is><t>${escXml(val)}</t></is></c>`;
      })
      .join('');
    sheetRowsXml += `<row r="${rowNum}">${cellsXml}</row>`;
  });

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <dimension ref="A1:I${allRows.length}"/>
  <sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="22"/>
  <cols>
    <col min="1" max="1" width="12" customWidth="1"/>
    <col min="2" max="2" width="18" customWidth="1"/>
    <col min="3" max="3" width="26" customWidth="1"/>
    <col min="4" max="4" width="48" customWidth="1"/>
    <col min="5" max="5" width="26" customWidth="1"/>
    <col min="6" max="6" width="32" customWidth="1"/>
    <col min="7" max="7" width="34" customWidth="1"/>
    <col min="8" max="8" width="22" customWidth="1"/>
    <col min="9" max="9" width="12" customWidth="1"/>
  </cols>
  <sheetData>${sheetRowsXml}</sheetData>
</worksheet>`;

  fs.writeFileSync(path.join(workDir, 'xl', 'worksheets', 'sheet1.xml'), sheetXml, 'utf8');

  // Update sheet name in workbook.xml
  const wbPath = path.join(workDir, 'xl', 'workbook.xml');
  if (fs.existsSync(wbPath)) {
    let wbXml = fs.readFileSync(wbPath, 'utf8');
    wbXml = wbXml.replace(/name="[^"]*"/, 'name="DevGround 기능명세서"');
    fs.writeFileSync(wbPath, wbXml, 'utf8');
  }

  const outXlsx = path.join(baseDir, 'DevGround_기능명세서.xlsx');
  zipFolder(workDir, outXlsx);
  console.log('[OK] Created ' + outXlsx);
}

// =========================================================================
// 2. DevGround_화면설계서.pptx (preserves exact professor PPTX layout!)
// =========================================================================
function buildPptx() {
  const workDir = path.join(buildRoot, 'pptx');
  copyDir(path.join(tmpRoot, 'pptx'), workDir);

  function replaceSlideTableAndTitle(slideFile, pageId, pageName, rowsData) {
    const p = path.join(workDir, 'ppt', 'slides', slideFile);
    if (!fs.existsSync(p)) return;
    let xml = fs.readFileSync(p, 'utf8');

    // Replace table cells (col 2 of each <a:tr>) with DevGround descriptions
    let rowIdx = 0;
    xml = xml.replace(/<a:tr\b[\s\S]*?<\/a:tr>/g, (trBlock) => {
      const desc = rowsData[rowIdx];
      rowIdx++;
      if (!desc) return trBlock;
      let tcIdx = 0;
      return trBlock.replace(/<a:tc\b[\s\S]*?<\/a:tc>/g, (tcBlock) => {
        tcIdx++;
        if (tcIdx === 2) {
          return tcBlock.replace(
            /<a:txBody>[\s\S]*?<\/a:txBody>/,
            `<a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="ko-KR" altLang="en-US" sz="1000" dirty="0"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:rPr><a:t>${escXml(desc)}</a:t></a:r></a:p></a:txBody>`
          );
        }
        return tcBlock;
      });
    });

    // Replace Page ID placeholder (<p:ph type="body" idx="1"/>) — uses <p:txBody> in PPTX!
    xml = xml.replace(
      /(<p:sp>[\s\S]*?<p:ph[^>]*idx="1"[^>]*\/>[\s\S]*?<p:txBody>)[\s\S]*?(<\/p:txBody>)/,
      `$1<a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" altLang="ko-KR" sz="1200" b="1" dirty="0"/><a:t>${escXml(pageId)}</a:t></a:r></a:p>$2`
    );

    // Replace Page Name placeholder (<p:ph type="title"/>) — uses <p:txBody> in PPTX!
    xml = xml.replace(
      /(<p:sp>[\s\S]*?<p:ph[^>]*type="title"[^>]*\/>[\s\S]*?<p:txBody>)[\s\S]*?(<\/p:txBody>)/,
      `$1<a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="ko-KR" altLang="en-US" sz="1400" b="1" dirty="0"/><a:t>${escXml(pageName)}</a:t></a:r></a:p>$2`
    );

    fs.writeFileSync(p, xml, 'utf8');
  }

  replaceSlideTableAndTitle('slide1.xml', 'DG_MAIN_01', 'DevGround v3.0 메인 대시보드 & 주간 쇼케이스', [
    'v3.0 LIVE 배지 및 DevGround // 도트·인디공방 타이틀(<h1>) + 실시간 서버 상태(ONLINE ms) 표시',
    '주간 인기 쇼케이스 TOP 3 카드(🥇/🥈/🥉) — 게임 열기 & QA 모달 진입 및 외부 웹 데모 새 창 열기',
    'PlayLoop Micro BaaS 실시간 DB 리더보드 TOP 3 조회, X-API-Key 원클릭 복사 및 SDK 코드 모달 호출',
    'AI Script Code Auditor — Unity C#/Godot 4 코드 직접 입력, 실시간 60FPS 점수 채점 및 리팩토링 복사',
  ]);

  replaceSlideTableAndTitle('slide2.xml', 'DG_TOPBAR_02', '상단바 & 공통 내비게이션 (DevGround 공통)', [
    '☁️ PlayLoop BaaS 버튼: 클릭 시 클라우드 리더보드·QA·SDK 콘솔 모달 표시',
    '💌 쪽지함 & 🔔 알림 켜기 버튼: 1:1 DM 모달 열기 및 브라우저 실시간 푸시 알림 권한 토글',
    '🎨 도트 스튜디오 버튼: 인앱 통합 공방 모달(도트·BGM·SFX·던전·파티클 5종 스위처) 실행',
    '+ 개발일지 쓰기 버튼: 로그인 상태 시 글쓰기 화면 이동, 비로그인 시 로그인 화면 유도',
    '섹션 탭 전환: [🔥 개발일지 / 🕹️ 쇼케이스 / 🏆 48H 게임잼 / 🧰 개발 도구] 즉시 전환 및 동적 SEO 갱신',
    '실시간 검색창: 키워드 입력 시 개발일지 제목·본문 실시간 필터링 및 태그 칩 다중 필터',
    '☀️/🌙 테마 토글 & 공유 버튼: WCAG AA+ 다크/라이트 모드 전환 및 플랫폼 공유 링크 복사',
    '하단 48px 탭바: [피드 / + 글쓰기 / 무료 에셋 창고 / 내 프로필] 모바일 원핸드 내비게이션',
  ]);

  replaceSlideTableAndTitle('slide3.xml', 'DG_DETAIL_03', '개발일지 상세 & 개발자 포트폴리오(/?dev=)', [
    '개발일지 본문·유튜브 영상 재생·코드 블록 원클릭 복사 및 /devlog/:id 동적 OG 공유 카드 링크 복사',
    '좋아요·북마크(찜하기)·댓글 작성 및 작성자 닉네임 클릭 시 전용 포트폴리오(/?dev=닉네임) 이동',
    'UGC 안전 장치: 부적절한 게시물 신고(🚨) 및 작성자 차단(🚫) 처리(원스토어/구글플레이 심사 기준)',
    '48H 게임잼 아레나: 실시간 타이머, 4축 평점(참신성·타격감·아트·사운드) 투표 및 원클릭 스쿼드 합류',
  ]);

  // Replace ALL template example images in ppt/media/ with real DevGround screenshots (100% pure Node.js, no PowerShell!)
  const mediaDir = path.join(workDir, 'ppt', 'media');
  const slideRelsDir = path.join(workDir, 'ppt', 'slides', '_rels');
  if (fs.existsSync(mediaDir) && fs.existsSync(slideRelsDir)) {
    const brainDir = 'C:\\Users\\youmi\\.gemini\\antigravity\\brain\\88297126-1625-41a1-9f32-ec297c1068b7';
    const devgroundImages = [
      path.join(brainDir, 'screenshot_1_showcase_1797275727493.jpg'),
      path.join(brainDir, 'screenshot_2_tools_1797275727206.jpg'),
      path.join(brainDir, 'devground_gamejam_screenshot_v2_1797402050587.jpg'),
      path.join(brainDir, 'devground_pixel_workshop_store_screenshot_1797402023921.jpg'),
      path.join(brainDir, 'store_banner_1797275716944.jpg'),
    ].filter((f) => fs.existsSync(f));

    if (devgroundImages.length > 0) {
      // 1. Copy DevGround JPGs into ppt/media/
      const newMediaNames = devgroundImages.map((src, i) => {
        const name = `devground_screen_${i + 1}.jpg`;
        fs.copyFileSync(src, path.join(mediaDir, name));
        return name;
      });

      // 2. Ensure [Content_Types].xml declares jpg -> image/jpeg
      const ctPath = path.join(workDir, '[Content_Types].xml');
      if (fs.existsSync(ctPath)) {
        let ctXml = fs.readFileSync(ctPath, 'utf8');
        if (!/Extension="jpg"/i.test(ctXml)) {
          ctXml = ctXml.replace(
            /<Types([^>]*)>/,
            '<Types$1><Default Extension="jpg" ContentType="image/jpeg"/>'
          );
          fs.writeFileSync(ctPath, ctXml, 'utf8');
        }
      }

      // 3. Inject 2 side-by-side DevGround screenshots into Slide 1's empty left canvas!
      const s1Path = path.join(workDir, 'ppt', 'slides', 'slide1.xml');
      const s1RelPath = path.join(slideRelsDir, 'slide1.xml.rels');
      if (fs.existsSync(s1Path) && fs.existsSync(s1RelPath) && newMediaNames.length >= 2) {
        let s1Rel = fs.readFileSync(s1RelPath, 'utf8');
        if (!s1Rel.includes('Id="rId10"')) {
          s1Rel = s1Rel.replace(
            '</Relationships>',
            `<Relationship Id="rId10" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${newMediaNames[0]}"/><Relationship Id="rId11" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${newMediaNames[1]}"/></Relationships>`
          );
          fs.writeFileSync(s1RelPath, s1Rel, 'utf8');
        }
        const makePicXml = (id, name, rId, x, y, cx, cy) =>
          `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;

        let s1Xml = fs.readFileSync(s1Path, 'utf8');
        if (!s1Xml.includes('r:embed="rId10"')) {
          const picsXml =
            makePicXml(101, 'DevGround Showcase', 'rId10', 200000, 540000, 3058853, 5440680) +
            makePicXml(102, 'DevGround BaaS Auditor', 'rId11', 3560000, 540000, 3058853, 5440680);
          s1Xml = s1Xml.replace('</p:spTree>', `${picsXml}</p:spTree>`);
          fs.writeFileSync(s1Path, s1Xml, 'utf8');
        }
      }

      // 4. Point every slide image relationship (../media/image*) to our DevGround JPGs
      let imgCounter = 0;
      const relFiles = fs.readdirSync(slideRelsDir).filter((f) => f.endsWith('.rels')).sort();
      for (const rf of relFiles) {
        const rp = path.join(slideRelsDir, rf);
        let rXml = fs.readFileSync(rp, 'utf8');
        let changed = false;
        rXml = rXml.replace(/Target="\.\.\/media\/([^"]+)"/g, (full, oldName) => {
          if (oldName.startsWith('devground_screen_')) return full;
          const nextName = newMediaNames[imgCounter % newMediaNames.length];
          imgCounter++;
          changed = true;
          return `Target="../media/${nextName}"`;
        });
        if (changed) fs.writeFileSync(rp, rXml, 'utf8');
      }

      // 5. Remove old template media files so they cannot appear anywhere
      for (const f of fs.readdirSync(mediaDir)) {
        if (!f.startsWith('devground_screen_')) {
          try { fs.unlinkSync(path.join(mediaDir, f)); } catch {}
        }
      }
      console.log(`[OK] Injected 2 screenshots into Slide 1 & replaced ${imgCounter} slide image reference(s)!`);
    }
  }

  const outPptx = path.join(baseDir, 'DevGround_화면설계서.pptx');
  zipFolder(workDir, outPptx);
  fs.copyFileSync(outPptx, path.join(baseDir, 'DevGround_화면설계서_최종.pptx'));
  console.log('[OK] Created ' + outPptx + ' (+ DevGround_화면설계서_최종.pptx)');
}

// =========================================================================
// 3. DevGround_기말프로젝트_개인보고서.docx (preserves exact Word template!)
// =========================================================================
function buildDocx() {
  const workDir = path.join(buildRoot, 'docx');
  copyDir(path.join(tmpRoot, 'docx'), workDir);

  const docPath = path.join(workDir, 'word', 'document.xml');
  let xml = fs.readFileSync(docPath, 'utf8');

  const sectionBodies = [
    // I. 서론 (2 paragraphs)
    '최근 1인 게임 개발자와 소규모 인디 게임 팀이 빠르게 증가하고 있으나, 개발일지(DevLog) 공유, 무료 2D 도트·사운드 에셋 탐색, 웹 데모 테스트 및 QA 수집, 게임잼 팀원 모집, 리더보드 백엔드 연동이 서로 다른 해외 플랫폼에 파편화되어 있어 초기 개발자들의 진입 장벽이 높다. 특히 Unity·Godot·Unreal Engine 등 다양한 엔진을 사용하는 한국어 기반 인디 창작자들이 한곳에서 게임을 제작하고 피드백을 주고받을 통합 스테이션이 부족한 실정이다.',
    '본 프로젝트에서는 이러한 문제를 해결하기 위해 웹(Vercel)과 모바일(Android/iOS Expo React Native)을 동시 지원하는 크로스플랫폼 인디 게임 창작자 플랫폼 "DevGround // 도트·인디공방(gamedev-platform)"을 설계 및 구현하였다. 사용자는 별도 설치나 로그인 없이도 개발일지 열람, 주간 쇼케이스 웹 데모 플레이, 도트·BGM·SFX 인앱 공방, PlayLoop Micro BaaS, AI 스크립트 코드 감사 기능을 통합적으로 이용할 수 있다.',

    // II. 요구사항 분석 (2 paragraphs)
    '기능적 요구사항으로 (1) 이메일·소셜 로그인 및 앱 내 즉시 회원 탈퇴 기능, (2) 개발일지 작성·검색·태그 필터·좋아요·댓글·신고/차단(UGC 안전 정책), (3) 주간 TOP 3 인디 게임 쇼케이스 및 실시간 QA 평가, (4) 48시간 실시간 게임잼 카운트다운·4축 평점 투표·원클릭 스쿼드 모집, (5) PlayLoop Micro BaaS API 키 발급 및 클라우드 리더보드, (6) Unity C# 및 Godot 4 스크립트 실시간 60FPS 정적 코드 분석기, (7) 도트·BGM·SFX·던전·파티클 인앱 통합 공방 및 무료 에셋 창고, (8) 개발자 전용 포트폴리오(/?dev=닉네임) 페이지를 도출하였다.',
    '비기능적 요구사항으로는 단일 TypeScript 코드베이스로 Web과 Android/iOS 앱을 동시에 지원하는 크로스플랫폼 호환성, ui-ux-pro-max-skill 기반의 WCAG AA+ 명암비(다크·라이트 모드) 및 44px 이상 모바일 터치 타겟 확보, 구글(Googlebot) 및 네이버(Yeti) 검색 엔진 노출을 위한 SEO(메타 태그, JSON-LD, 동적 사이트맵, 동적 OG 공유 카드), 그리고 Google Play 및 원스토어 출시 심사 기준 충족을 정의하였다.',

    // III. 시스템 및 기능 설계 (2 paragraphs)
    '전체 시스템은 클라이언트-서버 분리형 아키텍처로 설계하였다. 프론트엔드는 Expo SDK 57 + React Native Web(TypeScript)으로 구성하여 Vercel에 정적 번들 및 서버리스 함수(/api/share) 형태로 배포하였으며, 백엔드는 Node.js + Express + SQLite(WAL 모드)/Prisma 기반의 REST API 및 Server-Sent Events(SSE) 실시간 스트림 서버를 Render 클라우드에 배포하였다. 클라이언트 통신 계층(ApiClient.ts)에는 502/503/504 재시도 로직(fetchWithRetry)과 타임아웃 방어를 적용해 무료 클라우드 슬립 환경에서도 안정적인 응답성을 확보하였다.',
    'UI/UX 설계 단계에서는 시맨틱 디자인 토큰(theme.ts: SPACING 4/8px 그리드, RADIUS, TYPOGRAPHY, WCAG AA+ 컬러 팔레트)을 수립하고, 메인 화면 최상단에 v3.0 대시보드(V3StationDashboard)를 배치해 주간 TOP 3 쇼케이스, PlayLoop BaaS 콘솔, AI 코드 감사 패널, 최신 개발일지 마일스톤 카드를 2단 반응형 그리드로 구성하였다. 또한 Expo Web(CSR)의 검색 엔진 크롤링 한계를 보완하기 위해 빌드 후처리 파이프라인(inject-seo.js)을 설계하여 6개의 정적 HTML5 랜딩 페이지와 실시간 DB 연동 동적 sitemap.xml을 자동 생성하도록 구성하였다.',

    // IV. 구현 (2 paragraphs)
    '핵심 화면인 MainFeedScreen.tsx와 V3StationDashboard.tsx는 백엔드 실데이터(ApiClient.getDevLogs, getBaasGames, getBaasGameLeaderboard)와 실시간 연동되어 라이브 개발일지와 클라우드 리더보드를 즉시 반영한다. codeAuditor.ts 모듈은 Unity C#의 Update() 내 GameObject.Find, GetComponent, Camera.main, Instantiate, Debug.Log, Time.deltaTime 누락, Unity 6 구버전 API(rb.velocity) 및 Godot 4의 get_node·move_and_slide 인자 오류를 실시간 탐지해 0~100점 최적화 점수와 60FPS 리팩토링 코드를 자동 생성한다.',
    '추가로 StudioEmbedModal.tsx를 구현해 웹과 모바일 환경 모두에서 도트·BGM·SFX·던전·파티클 5종 공방을 전환하며 사용할 수 있게 하였고, DeveloperPortfolioScreen.tsx로 /?dev=닉네임 전용 포트폴리오 페이지를 구현하였다. 카카오톡·디스코드 등 SNS 공유 시 글별 제목과 스크린샷이 미리보기로 노출되도록 Vercel 서버리스 함수(api/share.js)를 구축하였으며, notifications.ts를 통해 SSE 실시간 알림과 브라우저 OS 푸시 알림을 연동하였다.',

    // V. 테스트 및 결과 (2 paragraphs)
    '웹 배포 검증 결과, npx expo export -p web && node inject-seo.js 파이프라인을 통해 dist/ 번들, 6개 정적 SEO 랜딩 페이지, 정적 16개 + 실시간 개발일지 10개(총 26개 URL)로 구성된 동적 sitemap.xml이 오류 없이 생성되었으며 Vercel(https://gamedev-platform-expo-client.vercel.app/)에 정상 배포되었다. Google Search Console에 sitemap.xml을 제출해 26개 페이지 정상 수집(성공) 및 HTTPS·모바일 사용성 통과를 확인하였다.',
    '모바일 앱 출시 검증에서는 Windows 환경에서 Expo EAS 클라우드 빌드를 활용하여 Android 출시용 .aab(Google Play용, 3.0.0)와 .apk(원스토어·갤럭시 스토어용, 3.0.0) 빌드에 모두 성공하였다. 빌드 과정에서 발생한 slug 불일치 및 AAPT2 가짜 PNG(JPG 확장자 위장) 컴파일 오류를 fix_pngs.ps1 자동 변환 스크립트로 해결하였으며, 원스토어 규격(512x512 아이콘, 1024x578 그래픽, 720x1280 스크린샷)에 맞춘 리소스를 제작해 원스토어 정식 출시 심사(OA01015060) 제출을 완료하였다.',

    // VI. 고찰 (2 paragraphs)
    '본 프로젝트를 수행하며 가장 크게 배운 점은 웹과 네이티브 모바일 환경의 플랫폼 차이를 실전 배포 단계에서 해결한 경험이다. 웹 브라우저에서는 문제없이 렌더링되던 이미지 파일이 Android Gradle AAPT2 컴파일러에서는 엄격한 PNG 매직 헤더 검증으로 실패하는 현상을 분석하고 자동 변환 스크립트를 배포 파이프라인에 통합함으로써 재발을 원천 차단하였다. 또한 순수 CSR 기반 Expo Web의 SEO 한계를 정적 랜딩 페이지 자동 생성과 서버리스 동적 OG 라우트(/devlog/:id)로 보완하며 실무적인 검색 최적화 역량을 키울 수 있었다.',
    '아쉬운 점으로는 무료 클라우드 백엔드(Render)의 콜드 스타트 지연 시간과, 모바일 네이티브 앱 내부에서 HTML5 스튜디오를 직접 렌더링하는 react-native-webview 완전 내장이 향후 과제로 남아 있다. 또한 개인 도메인 연결 및 네이버 서치어드바이저, 삼성 갤럭시 스토어와 Google Play 정식 출시를 순차적으로 마무리하여 실제 인디 게임 개발자 커뮤니티로 성장시킬 계획이다.',

    // VII. 결론 (2 paragraphs)
    '본 기말 프로젝트를 통해 1인 인디 게임 개발자들이 기획·제작·공유·QA·백엔드 연동을 한곳에서 해결할 수 있는 크로스플랫폼 서비스 "DevGround // 도트·인디공방"을 기획부터 설계, 구현, SEO 최적화, 웹 배포 및 모바일 앱 스토어 출시 신청까지 전 주기에 걸쳐 완수하였다.',
    '단순한 과제용 프로토타입에 그치지 않고 실제 접속 가능한 라이브 웹 플랫폼과 Google Search Console 색인, 원스토어 심사 제출(.apk) 및 Google Play용 번들(.aab) 빌드까지 완료함으로써 실서비스 수준의 소프트웨어 개발 및 배포 역량을 검증할 수 있었다. 향후 로드맵(ROADMAP.md)에 따라 갤럭시 스토어 출시, 커스텀 도메인 연동, 커뮤니티 기능 확장을 지속해 나갈 것이다.'
  ];

  // Replace each Lorem ipsum paragraph in order while preserving exact Word XML paragraph & run formatting!
  let bodyIdx = 0;
  xml = xml.replace(/<w:p\b[\s\S]*?<\/w:p>/g, (pBlock) => {
    const plain = [...pBlock.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join('');
    if (/Lorem ipsum|In eget arcu/i.test(plain) && bodyIdx < sectionBodies.length) {
      const replacementText = sectionBodies[bodyIdx++];
      // Keep <w:pPr> if present, replace runs with a single clean <w:r><w:t>
      const pPrMatch = pBlock.match(/<w:pPr>[\s\S]*?<\/w:pPr>/);
      const rPrMatch = pBlock.match(/<w:rPr>[\s\S]*?<\/w:rPr>/);
      const pPr = pPrMatch ? pPrMatch[0] : '';
      const rPr = rPrMatch ? rPrMatch[0] : '';
      return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${escXml(replacementText)}</w:t></w:r></w:p>`;
    }
    return pBlock;
  });

  // Also update report title line to include DevGround project name
  xml = xml.replace(
    '모바일SW프로젝트 기말 프로젝트 개인보고서',
    '모바일SW프로젝트 기말 프로젝트 개인보고서 — DevGround (도트·인디공방)'
  );

  fs.writeFileSync(docPath, xml, 'utf8');

  const outDocx = path.join(baseDir, 'DevGround_기말프로젝트_개인보고서.docx');
  zipFolder(workDir, outDocx);
  console.log('[OK] Created ' + outDocx);
}

buildXlsx();
buildPptx();
buildDocx();
console.log('');
console.log('ALL 3 OFFICE FILES GENERATED SUCCESSFULLY in ' + baseDir);

