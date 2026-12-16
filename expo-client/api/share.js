// Vercel Serverless Function: Dynamic OG Meta Card for KakaoTalk / Discord / X link previews
// Route: /devlog/:id -> /api/share?id=:id

const SITE_URL = (
  process.env.SITE_URL ||
  process.env.EXPO_PUBLIC_SITE_URL ||
  'https://gamedev-platform-expo-client.vercel.app'
).replace(/\/$/, '');

const API_BASE = (
  process.env.EXPO_PUBLIC_API_URL || 'https://gamedev-platform.onrender.com/api'
).replace(/\/$/, '');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || '').trim();
  const redirectTarget = id ? `${SITE_URL}/?devlog=${encodeURIComponent(id)}` : `${SITE_URL}/`;

  let title = 'IndieDock (인디독) · 인디게임 개발일지';
  let description =
    'IndieDock(인디독) — 인디게임 개발, 도트 그래픽, 무료 게임 에셋, 48H 게임잼, 주간 TOP 3 쇼케이스를 함께 나누는 인디 게임 창작자 스테이션.';
  let image = `${SITE_URL}/og-banner.png`;
  let author = 'IndieDock';

  if (id) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const apiRes = await fetch(`${API_BASE}/devlogs/${encodeURIComponent(id)}`, {
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (apiRes.ok) {
        const data = await apiRes.json();
        if (data && data.title) {
          author = data.author || data.username || 'IndieDev';
          title = `${data.title} · @${author} | IndieDock (인디독)`;
          const plain = String(data.content || '')
            .replace(/[#*`>\n\r]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (plain) {
            description = plain.slice(0, 150) + (plain.length > 150 ? '...' : '');
          }
          const rawImg = data.image_url || data.imageUrl || data.thumbnail;
          if (rawImg && /^https?:\/\//i.test(String(rawImg))) {
            image = String(rawImg);
          } else if (rawImg && String(rawImg).startsWith('/uploads/')) {
            image = `https://gamedev-platform.onrender.com${rawImg}`;
          }
        }
      }
    } catch {
      // Fallback to default DevGround OG metadata
    }
  }

  const shareUrl = id ? `${SITE_URL}/devlog/${encodeURIComponent(id)}` : `${SITE_URL}/`;
  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="author" content="${escapeHtml(author)}" />
  <link rel="canonical" href="${escapeHtml(redirectTarget)}" />
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:site_name" content="IndieDock (인디독)" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(shareUrl)}" />
  <meta property="og:image" content="${escapeHtml(image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(image)}" />
  <meta http-equiv="refresh" content="0;url=${escapeHtml(redirectTarget)}" />
</head>
<body style="background:#090B10;color:#F8FAFC;font-family:sans-serif;padding:32px;text-align:center;">
  <p>DevGround // 도트·인디공방으로 이동 중입니다...</p>
  <p><a style="color:#22D3EE" href="${escapeHtml(redirectTarget)}">여기를 눌러 바로 열기 →</a></p>
  <script>window.location.replace(${JSON.stringify(redirectTarget)});</script>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  res.status(200).send(html);
};

