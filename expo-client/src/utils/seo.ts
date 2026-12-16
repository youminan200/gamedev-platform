import { Platform } from 'react-native';

export const DEFAULT_SITE_URL =
  (process.env.EXPO_PUBLIC_SITE_URL || 'https://gamedev-platform-expo-client.vercel.app').replace(/\/$/, '');

export interface WebSeoMeta {
  title: string;
  description: string;
  path?: string;
  keywords?: string;
  image?: string;
}

const DEFAULT_IMAGE = `${DEFAULT_SITE_URL}/og-banner.png`;
const DEFAULT_KEYWORDS =
  'IndieDock, 인디독, 인디게임 개발, 도트 그래픽, 무료 게임 에셋, 게임잼, 인디게임 쇼케이스, 개발일지, 도트·인디공방, PlayLoop BaaS';

const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const upsertCanonical = (url: string) => {
  if (typeof document === 'undefined') return;
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
};

export const updateWebSeo = ({
  title,
  description,
  path = '/',
  keywords = DEFAULT_KEYWORDS,
  image = DEFAULT_IMAGE,
}: WebSeoMeta) => {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const fullUrl = `${DEFAULT_SITE_URL}${cleanPath}`;

  document.documentElement.lang = 'ko';
  document.title = title;

  upsertMeta('name', 'description', description);
  upsertMeta('name', 'keywords', keywords);
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:locale', 'ko_KR');
  upsertMeta('property', 'og:site_name', 'IndieDock (인디독)');
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', fullUrl);
  upsertMeta('property', 'og:image', image);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', image);
  upsertCanonical(fullUrl);
};

export const SECTION_SEO_MAP: Record<string, WebSeoMeta> = {
  feed: {
    title: 'IndieDock (인디독) · 인디게임 개발 플랫폼 · 개발일지 & 공방',
    description:
      'IndieDock(인디독) — 인디게임 개발, 도트 그래픽, 무료 게임 에셋, 48H 게임잼, 인디게임 쇼케이스, 개발일지(DevLog) 및 PlayLoop BaaS를 한곳에서 즐기는 창작자 스테이션.',
    path: '/',
  },
  showcase: {
    title: '인디게임 쇼케이스 TOP 3 · 웹 데모 플레이 | IndieDock (인디독)',
    description:
      'IndieDock(인디독) 인디게임 개발자들이 만든 최신 웹 데모와 주간 TOP 3 쇼케이스 작품을 브라우저에서 바로 플레이하고 실시간 QA 피드백을 남겨보세요.',
    path: '/?view=showcase',
  },
  jam: {
    title: '48H 인디게임 게임잼 아레나 & 스쿼드 모집 | IndieDock (인디독)',
    description:
      'IndieDock(인디독) 48시간 실시간 게임잼 테마에 도전하고 프로토타입 출품, 4축 평점 투표, 원클릭 팀원 스쿼드 합류에 참여하세요.',
    path: '/?view=jam',
  },
  tools: {
    title: '인디게임 개발 도구 · 도트·BGM·SFX 공방 & PlayLoop BaaS | IndieDock (인디독)',
    description:
      '브라우저에서 바로 쓰는 도트 그래픽 스튜디오, 8비트 BGM/SFX 합성기, AI 스크립트 코드 감사, PlayLoop BaaS 클라우드 리더보드를 무료로 사용하세요.',
    path: '/?view=tools',
  },
  assets: {
    title: '무료 게임 에셋 창고 (2D 도트 · 3D · 오디오 · C# 코드) | IndieDock (인디독)',
    description:
      'Unity, Unreal Engine, Godot 인디게임 개발에 바로 활용할 수 있는 무료 2D 도트 그래픽, 3D 모델, 효과음(SFX), C# 스크립트 에셋을 다운로드하세요.',
    path: '/?view=assets',
  },
  baas: {
    title: 'PlayLoop Micro BaaS 콘솔 · 인디게임 클라우드 리더보드 | IndieDock (인디독)',
    description:
      'Unity C# 및 Godot 4 인디게임에 1분 만에 연동하는 무료 클라우드 리더보드와 인게임 QA 버그 리포트 수집 BaaS 콘솔.',
    path: '/playloop-baas.html',
  },
};

