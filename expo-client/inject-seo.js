const fs = require('fs');
const path = require('path');
const https = require('https');

const distDir = path.join(__dirname, 'dist');
const htmlPath = path.join(distDir, 'index.html');

// =========================================================================
// [배포 환경 설정] 커스텀 도메인 연결 시 Vercel 환경변수 SITE_URL 설정
// 예: SITE_URL=https://devground.kr
// =========================================================================
const SITE_URL = (
  process.env.SITE_URL ||
  process.env.EXPO_PUBLIC_SITE_URL ||
  'https://gamedev-platform-expo-client.vercel.app'
).replace(/\/$/, '');

const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || 'https://gamedev-platform.onrender.com/api'
).replace(/\/$/, '');

// =========================================================================
// [검색엔진 소유권 인증 태그]
// Vercel 환경변수 또는 아래 빈 문자열에 인증 content 값을 입력하세요.
// - 구글 서치 콘솔: GOOGLE_SITE_VERIFICATION
// - 네이버 서치어드바이저: NAVER_SITE_VERIFICATION
// =========================================================================
const GOOGLE_VERIFICATION = process.env.GOOGLE_SITE_VERIFICATION || '';
const NAVER_VERIFICATION = process.env.NAVER_SITE_VERIFICATION || '';

const TODAY = new Date().toISOString().slice(0, 10);

function fetchJson(url, timeoutMs = 5000) {
  return new Promise((resolve) => {
    try {
      const req = https.get(url, { timeout: timeoutMs }, (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          return resolve([]);
        }
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            resolve(Array.isArray(parsed) ? parsed : []);
          } catch {
            resolve([]);
          }
        });
      });
      req.on('timeout', () => {
        req.destroy();
        resolve([]);
      });
      req.on('error', () => resolve([]));
    } catch {
      resolve([]);
    }
  });
}

async function run() {
  if (!fs.existsSync(htmlPath)) {
    console.log('dist/index.html not found; skipping SEO injection.');
    return;
  }

  let html = fs.readFileSync(htmlPath, 'utf8');

  const verificationMeta = [
    GOOGLE_VERIFICATION
      ? `  <meta name="google-site-verification" content="${GOOGLE_VERIFICATION}" />`
      : '  <!-- Google Search Console: <meta name="google-site-verification" content="여기에_구글_인증코드" /> -->',
    NAVER_VERIFICATION
      ? `  <meta name="naver-site-verification" content="${NAVER_VERIFICATION}" />`
      : '  <!-- Naver Search Advisor: <meta name="naver-site-verification" content="여기에_네이버_인증코드" /> -->',
  ].join('\n');

  const seoTags = `
  <style>
    @font-face {
      font-family: 'DungGeunMo';
      src: url('https://fastly.jsdelivr.net/gh/projectnoonnu/noonfonts_six@1.2/DungGeunMo.woff') format('woff');
      font-weight: normal;
      font-style: normal;
    }
    * { box-sizing: border-box; }
    body { background-color: #090B10; }
  </style>
${verificationMeta}
  <meta name="application-name" content="IndieDock (인디독)" />
  <meta name="author" content="IndieDock (인디독)" />
  <meta name="keywords" content="IndieDock, 인디독, 인디게임 개발, 도트 그래픽, 무료 게임 에셋, 게임잼, 인디게임 쇼케이스, 개발일지, 도트·인디공방, PlayLoop BaaS, Unity, Unreal Engine, Godot" />
  <meta name="description" content="IndieDock(인디독) // 도트·인디공방 — 인디게임 개발자를 위한 창작 스테이션. 개발일지(DevLog), 도트 그래픽 스튜디오, 무료 게임 에셋 창고, 48H 게임잼, 인디게임 쇼케이스, PlayLoop BaaS를 설치 없이 무료로 이용하세요." />
  <link rel="icon" type="image/png" sizes="192x192" href="/favicon.png" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="manifest" href="/manifest.json" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="DevGround" />
  <link rel="alternate" hreflang="ko" href="${SITE_URL}/" />
  <link rel="alternate" hreflang="x-default" href="${SITE_URL}/" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:site_name" content="IndieDock (인디독)" />
  <meta property="og:title" content="IndieDock (인디독) · 인디게임 개발 플랫폼 · 개발일지 · 무료 에셋 · 쇼케이스" />
  <meta property="og:description" content="IndieDock(인디독) — 인디게임 개발, 도트 그래픽 공방, 무료 게임 에셋, 48H 게임잼, 주간 TOP 3 인디게임 쇼케이스, PlayLoop BaaS를 한곳에서!" />
  <meta property="og:url" content="${SITE_URL}/" />
  <meta property="og:image" content="${SITE_URL}/og-banner.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="IndieDock (인디독) 인디게임 개발 플랫폼" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="IndieDock (인디독) · 인디게임 개발 플랫폼" />
  <meta name="twitter:description" content="IndieDock(인디독) — 개발일지, 도트 그래픽 스튜디오, 무료 게임 에셋, 48H 게임잼, 인디게임 쇼케이스, PlayLoop BaaS." />
  <meta name="twitter:image" content="${SITE_URL}/og-banner.png" />
  <link rel="canonical" href="${SITE_URL}/" />
  <link rel="alternate" type="application/rss+xml" title="DevGround RSS Feed" href="${SITE_URL}/rss.xml" />
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "name": "IndieDock (인디독)",
        "alternateName": ["IndieDock", "인디독", "인디독 공방", "도트·인디공방", "인디게임 공방 플랫폼", "DevGround"],
        "url": "${SITE_URL}/",
        "inLanguage": "ko",
        "description": "IndieDock(인디독)은 인디게임 개발, 도트 그래픽 스튜디오, 무료 게임 에셋, 48H 게임잼, 인디게임 쇼케이스, 개발일지(DevLog) 및 PlayLoop BaaS를 제공하는 창작자 플랫폼입니다.",
        "potentialAction": {
          "@type": "SearchAction",
          "target": "${SITE_URL}/?q={search_term_string}",
          "query-input": "required name=search_term_string"
        }
      },
      {
        "@type": "Organization",
        "name": "IndieDock (인디독)",
        "url": "${SITE_URL}/",
        "logo": "${SITE_URL}/favicon.png"
      },
      {
        "@type": "WebApplication",
        "name": "IndieDock (인디독)",
        "url": "${SITE_URL}/",
        "applicationCategory": "DeveloperApplication",
        "operatingSystem": "Web, Android, iOS, Windows, macOS",
        "browserRequirements": "Requires JavaScript. Modern HTML5 browser.",
        "inLanguage": "ko",
        "featureList": [
          "인디게임 개발일지(DevLog) 및 마일스톤 시리즈",
          "주간 TOP 3 인디게임 쇼케이스 및 실시간 QA 평가",
          "48H 실시간 게임잼 아레나 및 팀원 스쿼드 모집",
          "웹 도트 그래픽 스튜디오 및 8비트 BGM/SFX 공방",
          "무료 2D·3D·오디오·C# 게임 에셋 창고",
          "PlayLoop Micro BaaS 클라우드 리더보드 및 AI 스크립트 코드 감사"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "KRW"
        }
      }
    ]
  }
  </script>
  <script>
    window.__deferredInstallPrompt = null;
    window.addEventListener('beforeinstallprompt', function(e) {
      e.preventDefault();
      window.__deferredInstallPrompt = e;
    });
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function() {
        navigator.serviceWorker.register('/sw.js').catch(function(){});
      });
    }
  </script>`;

  const fallback = `<noscript>
    <header style="max-width:820px;margin:24px auto 0;padding:16px;color:#f8fafc">
      <h1>IndieDock (인디독) // 도트·인디공방 — 인디게임 개발 &amp; 창작 플랫폼</h1>
      <p>인디게임 개발, 도트 그래픽, 무료 게임 에셋, 48H 게임잼, 인디게임 쇼케이스, 개발일지(DevLog) 및 PlayLoop BaaS를 한곳에서 이용하세요.</p>
    </header>
    <main style="max-width:820px;margin:0 auto 24px;padding:16px;color:#cbd5e1">
      <section>
        <h2>주요 서비스 바로가기</h2>
        <nav aria-label="DevGround 주요 페이지">
          <ul>
            <li><a style="color:#38bdf8" href="/indie-game-workshop-platform.html">DevGround // 도트·인디공방 플랫폼 안내</a></li>
            <li><a style="color:#38bdf8" href="/indie-game-community.html">인디게임 개발일지(DevLog) &amp; 팀원 모집</a></li>
            <li><a style="color:#38bdf8" href="/game-devlog-showcase.html">인디게임 쇼케이스 TOP 3 &amp; 웹 데모</a></li>
            <li><a style="color:#38bdf8" href="/game-jam-48h.html">48H 실시간 게임잼 아레나</a></li>
            <li><a style="color:#38bdf8" href="/pixel-studio.html">도트 그래픽 스튜디오 (웹 픽셀아트 공방)</a></li>
            <li><a style="color:#38bdf8" href="/free-game-assets.html">무료 게임 에셋 창고 (2D 도트·3D·사운드·코드)</a></li>
            <li><a style="color:#38bdf8" href="/playloop-baas.html">PlayLoop Micro BaaS 클라우드 리더보드</a></li>
          </ul>
        </nav>
      </section>
    </main>
  </noscript>`;

  if (!html.includes('og:title')) {
    html = html.replace('</head>', `${seoTags}\n</head>`);
    html = html.replace(/<html lang="[^"]*">/, '<html lang="ko">');
    html = html.replace(
      /<title>[\s\S]*?<\/title>/,
      '<title>IndieDock (인디독) · 인디게임 개발 플랫폼 · 개발일지 · 무료 게임 에셋</title>'
    );
    html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, fallback);
    fs.writeFileSync(htmlPath, html, 'utf8');
    console.log('Injected SEO meta tags, WebApplication JSON-LD & semantic HTML into dist/index.html');
  }

  // Generate 6 keyword-focused static HTML5 SEO landing pages for Google & Naver bots
  const seoPages = [
    {
      file: 'indie-game-workshop-platform.html',
      title: 'IndieDock (인디독) · 인디게임 개발 공방 플랫폼',
      h1: 'IndieDock (인디독) — 인디게임 개발 & 창작 공방 플랫폼',
      keywords: 'IndieDock, 인디독, 인디게임 개발, 도트 그래픽, 무료 게임 에셋, 게임잼, 인디게임 쇼케이스, 개발일지, 도트·인디공방',
      desc: '인디게임 개발자와 1인 창작자를 위한 도트·인디공방. 개발일지(DevLog), 도트 그래픽 스튜디오, 48H 게임잼, 주간 쇼케이스, PlayLoop BaaS, 무료 게임 에셋을 한곳에서 이용하세요.',
      heading: 'DevGround // 도트·인디공방 핵심 기능',
      steps: [
        '도트 스튜디오, 8비트 BGM 시퀀서, SFX 합성기로 게임용 도트 그래픽과 사운드를 브라우저에서 즉시 제작하세요.',
        '주간 TOP 3 인디게임 쇼케이스에 웹 데모를 등록하고 실시간 QA 피드백을 받아보세요.',
        'PlayLoop BaaS 콘솔로 Unity C# / Godot 4 클라우드 리더보드를 1분 만에 연동하고 AI 스크립트 코드 감사로 60FPS를 방어하세요.',
        '개발일지(DevLog) 시리즈로 마일스톤을 기록하고 무료 2D·3D·오디오 에셋을 공유하세요.'
      ],
      href: '/',
      label: 'DevGround 메인 플랫폼 열기'
    },
    {
      file: 'indie-game-community.html',
      title: '인디게임 개발일지(DevLog) & 팀원 모집 | DevGround // 도트·인디공방',
      h1: '인디게임 개발일지(DevLog) & 인디게임 팀원 모집',
      keywords: '개발일지, DevLog, 인디게임 개발, 팀원 모집, Unity, Godot, Unreal, DevGround',
      desc: '1인 게임 개발자와 인디팀을 위한 개발일지(DevLog) 공유 및 프로그래머·도트 그래픽 아티스트·3D 모델러·사운드 디자이너 팀원 모집 커뮤니티입니다.',
      heading: '첫 개발일지에 무엇을 쓰면 좋을까요?',
      steps: [
        '게임을 한 문장으로 소개하고, 현재 플레이하거나 볼 수 있는 핵심 장면을 공유하세요.',
        '작업 스크린샷이나 GIF를 올리고, 조작감·밸런스처럼 피드백 받고 싶은 질문을 덧붙이세요.',
        '팀원이 필요하다면 엔진, 필요한 포지션, 예상 작업량, 연락 수단을 명확히 남겨보세요.'
      ],
      href: '/',
      label: '개발일지 피드 바로가기'
    },
    {
      file: 'game-devlog-showcase.html',
      title: '인디게임 쇼케이스 TOP 3 & Unity WebGL 가이드 | DevGround // 도트·인디공방',
      h1: '인디게임 쇼케이스 & Unity WebGL 데모 배포 가이드',
      keywords: '인디게임 쇼케이스, 웹 데모, Unity WebGL, 인디게임 개발, QA 테스트, DevGround',
      desc: '주간 인기 인디게임 쇼케이스 TOP 3 작품을 브라우저에서 바로 플레이하고, Unity WebGL 데모 빌드 및 404 해결 방법을 확인하세요.',
      heading: 'Unity WebGL 데모를 쇼케이스에 공유하기 전 체크리스트',
      steps: [
        'Unity Hub에서 현재 에디터 버전의 Web Build Support 모듈이 정상 설치되었는지 확인하세요.',
        '빌드 폴더에 index.html과 Build 폴더가 함께 있는지 확인하고, 로컬 서버(python -m http.server 8081)로 먼저 실행해 보세요.',
        '개발자 도구 Network 탭에서 .data, .wasm 파일이 200 OK로 로드되는지 점검하세요.',
        'HTTPS 주소로 호스팅한 뒤 DevGround 인디게임 쇼케이스에 데모 URL을 등록하고 QA 평가를 받아보세요.'
      ],
      href: '/?view=showcase',
      label: '인디게임 쇼케이스 열기'
    },
    {
      file: 'game-jam-48h.html',
      title: '48H 인디게임 게임잼 아레나 & 스쿼드 모집 | DevGround // 도트·인디공방',
      h1: '48H 실시간 인디게임 게임잼 아레나',
      keywords: '게임잼, 48시간 게임잼, 인디게임 개발, 스쿼드 모집, 프로토타입, DevGround',
      desc: '매주 열리는 48시간 인디게임 게임잼에 참가해 랜덤 테마로 프로토타입을 출품하고, 4축 평가(참신성·타격감·아트·사운드)와 원클릭 스쿼드 합류를 경험하세요.',
      heading: '48H 게임잼 참여 방법',
      steps: [
        '이번 주 공식 테마를 확인하고 48시간 안에 플레이 가능한 미니 프로토타입을 제작하세요.',
        '팀원이 필요하면 게임잼 스쿼드 룸에서 [프로그래머 / 도트 / 사운드 / 기획] 빈자리에 원클릭으로 합류하세요.',
        '웹 데모 URL과 함께 출품작을 등록하고, 다른 참가자들과 4축 평점 투표를 주고받으세요.'
      ],
      href: '/?view=jam',
      label: '48H 게임잼 아레나 입장'
    },
    {
      file: 'free-game-assets.html',
      title: '무료 게임 에셋 창고 (2D 도트 그래픽 · 3D · 효과음 · C# 코드) | DevGround',
      h1: '무료 게임 에셋 창고 (2D 도트 · 3D · Audio · Code)',
      keywords: '무료 게임 에셋, 도트 그래픽, 픽셀아트 타일셋, 효과음, Unity C# 코드, 인디게임 개발, DevGround',
      desc: 'Unity, Unreal Engine, Godot 인디게임 개발에 바로 쓸 수 있는 무료 2D 도트 그래픽 타일셋, 3D 로우폴리 모델, 8비트 효과음(SFX), C# 스크립트를 다운로드하세요.',
      heading: '프로젝트에 무료 게임 에셋을 적용하기 전에',
      steps: [
        '2D 도트 그래픽, 3D, 오디오, C# 코드 중 필요한 카테고리를 선택해 검색하세요.',
        '제작자가 명시한 라이선스(상업적 이용, 수정, 출처 표기 여부)를 먼저 확인하세요.',
        '도트 스튜디오나 BGM/SFX 공방에서 직접 리믹스한 뒤 본 프로젝트에 적용해 보세요.'
      ],
      href: '/?view=assets',
      label: '무료 게임 에셋 창고 열기'
    },
    {
      file: 'playloop-baas.html',
      title: 'PlayLoop Micro BaaS · 인디게임 클라우드 리더보드 & QA | DevGround',
      h1: 'PlayLoop Micro BaaS 콘솔 (인디게임 백엔드 SDK)',
      keywords: 'PlayLoop BaaS, 인디게임 리더보드, Unity C# SDK, Godot 4 SDK, 인디게임 개발, DevGround',
      desc: '별도 서버 구축 없이 1분 만에 Unity C# 및 Godot 4 인디게임에 글로벌 리더보드와 인게임 QA 버그 리포트를 연동할 수 있는 무료 Micro BaaS 콘솔입니다.',
      heading: 'PlayLoop BaaS 1분 연동 가이드',
      steps: [
        'DevGround 상단의 [PlayLoop BaaS] 콘솔에서 프로젝트 전용 X-API-Key를 발급받으세요.',
        '자동 생성된 Unity C# 또는 Godot 4 SDK 스크립트를 복사해 게임 프로젝트에 붙여넣으세요.',
        '점수 제출 API를 호출하면 실시간 글로벌 리더보드 TOP 랭킹과 QA 리포트가 자동 집계됩니다.'
      ],
      href: '/',
      label: 'PlayLoop BaaS 콘솔 열기'
    }
  ];

  for (const p of seoPages) {
    const pageUrl = `${SITE_URL}/${p.file}`;
    const pageHtml = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${p.title}</title>
  <meta name="description" content="${p.desc}" />
  <meta name="keywords" content="${p.keywords}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${pageUrl}" />
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:site_name" content="DevGround // 도트·인디공방" />
  <meta property="og:title" content="${p.title}" />
  <meta property="og:description" content="${p.desc}" />
  <meta property="og:url" content="${pageUrl}" />
  <meta property="og:image" content="${SITE_URL}/og-banner.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${p.title}" />
  <meta name="twitter:description" content="${p.desc}" />
  <meta name="twitter:image" content="${SITE_URL}/og-banner.png" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #090B10; color: #f8fafc; margin: 0; padding: 36px 16px; line-height: 1.7; }
    .box { max-width: 820px; margin: 0 auto; background: #111420; border: 1.5px solid #2A3047; border-radius: 14px; padding: 28px; }
    header h1 { color: #00E5FF; font-size: 24px; margin: 0 0 10px; }
    h2 { color: #FFD166; font-size: 18px; margin-top: 24px; }
    p, li { color: #cbd5e1; font-size: 15px; }
    nav { margin-top: 24px; padding-top: 16px; border-top: 1px solid #2A3047; font-size: 13.5px; line-height: 2; }
    nav a { color: #7dd3fc; text-decoration: none; }
    nav a:hover { text-decoration: underline; }
    .btn { display: inline-block; background: #00E5FF; color: #090B10; padding: 12px 22px; border-radius: 10px; font-weight: 800; text-decoration: none; margin-top: 16px; font-size: 15px; }
  </style>
</head>
<body>
  <article class="box">
    <header>
      <h1>🎮 ${p.h1}</h1>
      <p>${p.desc}</p>
    </header>
    <main>
      <section>
        <h2>${p.heading}</h2>
        <ol>
          ${p.steps.map((step) => `<li>${step}</li>`).join('\n          ')}
        </ol>
        <a class="btn" href="${p.href}">${p.label} →</a>
      </section>
    </main>
    <nav aria-label="DevGround 둘러보기">
      ${seoPages
        .filter((other) => other.file !== p.file)
        .map((other) => `<a href="/${other.file}">${other.label}</a>`)
        .join(' · ')}
      · <a href="/pixel-studio.html">도트 스튜디오</a>
      · <a href="/bgm-studio.html">8비트 BGM 스튜디오</a>
    </nav>
  </article>
</body>
</html>`;
    fs.writeFileSync(path.join(distDir, p.file), pageHtml, 'utf8');
  }
  console.log(`Generated ${seoPages.length} static SEO landing pages in dist/`);

  // Dynamically generate dist/sitemap.xml (static pages + live DevLogs from API)
  const staticUrls = [
    { loc: `${SITE_URL}/`, changefreq: 'daily', priority: '1.0' },
    ...seoPages.map((p) => ({
      loc: `${SITE_URL}/${p.file}`,
      changefreq: 'weekly',
      priority: p.file === 'indie-game-workshop-platform.html' ? '1.0' : '0.9',
    })),
    { loc: `${SITE_URL}/pixel-studio.html`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${SITE_URL}/bgm-studio.html`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${SITE_URL}/sfx-studio.html`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${SITE_URL}/v3-preview.html`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${SITE_URL}/arcade.html`, changefreq: 'weekly', priority: '0.6' },
    { loc: `${SITE_URL}/demo-showcase.html`, changefreq: 'weekly', priority: '0.6' },
    { loc: `${SITE_URL}/dungeon-gen.html`, changefreq: 'weekly', priority: '0.6' },
    { loc: `${SITE_URL}/particle-lab.html`, changefreq: 'weekly', priority: '0.6' },
    { loc: `${SITE_URL}/privacy.html`, changefreq: 'monthly', priority: '0.3' },
  ];

  const liveDevlogs = await fetchJson(`${API_BASE_URL}/devlogs`);
  const dynamicDevlogUrls = liveDevlogs.slice(0, 50).map((log) => ({
    loc: `${SITE_URL}/?devlog=${encodeURIComponent(String(log.id))}`,
    changefreq: 'weekly',
    priority: '0.7',
    lastmod: log.created_at ? String(log.created_at).slice(0, 10) : TODAY,
  }));

  const allUrls = [...staticUrls, ...dynamicDevlogUrls];
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod || TODAY}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
  console.log(
    `Generated dynamic dist/sitemap.xml (${staticUrls.length} static + ${dynamicDevlogUrls.length} dynamic DevLog URLs)`
  );

  // Sync robots.txt into dist/ with configured SITE_URL
  const robotsTxt = `User-agent: *
Allow: /

# Google Search
User-agent: Googlebot
Allow: /

# Naver Search Advisor (Yeti)
User-agent: Yeti
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
  fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt, 'utf8');
  console.log('Synced dist/robots.txt with Sitemap URL');
}

run();
