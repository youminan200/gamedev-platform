import express from 'express';
import Database from 'better-sqlite3';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import axios from 'axios';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import baasRouter, { prisma } from './baas/router';
import { createZipBuffer } from './utils/simpleZip';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'devground_super_secret';

const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
try { fs.mkdirSync(UPLOAD_DIR, { recursive: true }); } catch { }

app.use(cors());
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

// Initialize SQLite Database (WAL mode + busy timeout for 24/7 concurrency)
const db = new Database('database.sqlite', {
  verbose: process.env.NODE_ENV !== 'production' ? console.log : undefined,
});
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('busy_timeout = 5000');

const handleHealthCheck = (_req: express.Request, res: express.Response) => {
  try {
    db.prepare('SELECT 1 AS ok').get();
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      status: 'up',
      service: 'devground-api',
      uptimeSec: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      serverTime: Date.now(),
    });
  } catch (err: any) {
    res.status(503).json({
      ok: false,
      status: 'degraded',
      service: 'devground-api',
      error: err?.message || 'database unavailable',
    });
  }
};

app.get('/health', handleHealthCheck);
app.get('/api/health', handleHealthCheck);
app.get('/', handleHealthCheck);

// Create Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    username TEXT UNIQUE NOT NULL,
    password TEXT,
    profile_image TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS oauth_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    provider TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    access_token TEXT,
    refresh_token TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(provider, provider_id)
  );

  CREATE TABLE IF NOT EXISTS devlogs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT NOT NULL,
    content TEXT,
    likes INTEGER DEFAULT 0,
    tags TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS devlog_likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    devlog_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (devlog_id) REFERENCES devlogs(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(devlog_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    devlog_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (devlog_id) REFERENCES devlogs(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT DEFAULT '2D',
    file_url TEXT,
    tags TEXT,
    likes INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS asset_feedbacks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    rating INTEGER DEFAULT 5,
    feedback_type TEXT DEFAULT 'General',
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (asset_id) REFERENCES assets(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

// Schema migration for image_url
try {
  db.exec(`ALTER TABLE devlogs ADD COLUMN image_url TEXT;`);
} catch { }
try {
  db.exec(`ALTER TABLE assets ADD COLUMN image_url TEXT;`);
} catch { }
try { db.exec(`ALTER TABLE assets ADD COLUMN downloads INTEGER DEFAULT 0;`); } catch { }
try { db.exec(`ALTER TABLE users ADD COLUMN bio TEXT;`); } catch { }
try { db.exec(`ALTER TABLE users ADD COLUMN engine TEXT;`); } catch { }
try { db.exec(`ALTER TABLE users ADD COLUMN github_url TEXT;`); } catch { }
try { db.exec(`ALTER TABLE users ADD COLUMN steam_url TEXT;`); } catch { }
try { db.exec(`ALTER TABLE users ADD COLUMN itch_url TEXT;`); } catch { }
try { db.exec(`ALTER TABLE devlogs ADD COLUMN views INTEGER DEFAULT 0;`); } catch { }
try { db.exec(`ALTER TABLE devlogs ADD COLUMN demo_url TEXT;`); } catch { }
try { db.exec(`ALTER TABLE devlogs ADD COLUMN is_pinned INTEGER DEFAULT 0;`); } catch { }
try { db.exec(`ALTER TABLE devlogs ADD COLUMN poll_question TEXT;`); } catch { }
try { db.exec(`ALTER TABLE devlogs ADD COLUMN poll_option_a TEXT;`); } catch { }
try { db.exec(`ALTER TABLE devlogs ADD COLUMN poll_option_b TEXT;`); } catch { }
try { db.exec(`ALTER TABLE devlogs ADD COLUMN poll_votes_a INTEGER DEFAULT 0;`); } catch { }
try { db.exec(`ALTER TABLE devlogs ADD COLUMN poll_votes_b INTEGER DEFAULT 0;`); } catch { }
try { db.exec(`ALTER TABLE devlogs ADD COLUMN before_image_url TEXT;`); } catch { }
try {
  db.prepare("UPDATE devlogs SET poll_question = '보스전 히트스톱(타격 경직) 길이 어느 쪽이 더 손맛이 좋을까요?', poll_option_a = 'A안: 0.06초 (빠르고 경쾌한 템포)', poll_option_b = 'B안: 0.10초 (묵직하고 강한 타격감)' WHERE id = 1 AND (poll_question IS NULL OR poll_question = '')").run();
} catch { }
try {
  db.prepare("UPDATE devlogs SET demo_url = 'https://itch.io/games/tag-roguelike' WHERE id IN (1, 3) AND (demo_url IS NULL OR demo_url = '')").run();
  db.prepare("UPDATE users SET bio = '2D 액션 로그라이크 & 픽셀아트 1인 개발자입니다.', engine = 'Unity', github_url = 'https://github.com', itch_url = 'https://itch.io' WHERE username = 'PixelKnight' AND (bio IS NULL OR bio = '')").run();
  db.prepare("UPDATE users SET bio = '언리얼 엔진 카툰 셰이더 & 그래픽스 테크니컬 아티스트', engine = 'Unreal', github_url = 'https://github.com' WHERE username = 'ShaderWizard' AND (bio IS NULL OR bio = '')").run();
  db.prepare("UPDATE users SET bio = 'Godot 엔진으로 힐링 시뮬레이션 게임을 만듭니다.', engine = 'Godot', itch_url = 'https://itch.io' WHERE username = 'GodotCrafter' AND (bio IS NULL OR bio = '')").run();
} catch { }

db.exec(`
  CREATE TABLE IF NOT EXISTS asset_likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(asset_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    message TEXT NOT NULL,
    ref_type TEXT,
    ref_id INTEGER,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

const userNotifSseClients = new Map<number, Set<express.Response>>();

const pushUserNotificationSse = (userId: number, payload: any) => {
  const clients = userNotifSseClients.get(userId);
  if (!clients || clients.size === 0) return;
  const frame = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of Array.from(clients)) {
    try {
      client.write(frame);
    } catch {
      clients.delete(client);
    }
  }
};

const createNotification = (userId: any, actorId: any, type: string, message: string, refType: string, refId: any) => {
  if (!userId || Number(userId) === Number(actorId)) return;
  try {
    const info = db.prepare('INSERT INTO notifications (user_id, type, message, ref_type, ref_id) VALUES (?, ?, ?, ?, ?)')
      .run(userId, type, message, refType, Number(refId));
    pushUserNotificationSse(Number(userId), {
      type: 'notification',
      item: {
        id: String(info.lastInsertRowid),
        user_id: Number(userId),
        type,
        message,
        ref_type: refType,
        ref_id: refId != null ? String(refId) : null,
        is_read: false,
        created_at: new Date().toISOString(),
      },
    });
  } catch (e) {
    console.error('notification error', e);
  }
};

interface SteamUpcomingGame {
  appId: number;
  title: string;
  releaseDate: string;
  headerImage: string;
  screenshotUrl: string;
  genres: string[];
  steamUrl: string;
}

const VERIFIED_UPCOMING_STEAM_GAMES: SteamUpcomingGame[] = [
  {
    appId: 4814120,
    title: '무한대 (ANANTA)',
    releaseDate: '2027년 1월 14일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4814120/e556c185c9bb66058c7e84a1bdaa710623dfa9dd/header_koreana.jpg?t=1796826326',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4814120/372a7277b44fbcd1697d048b9630f57e6fa1a22b/ss_372a7277b44fbcd1697d048b9630f57e6fa1a22b.600x338.jpg?t=1796826326',
    genres: ['액션', '어드벤처', 'RPG'],
    steamUrl: 'https://store.steampowered.com/app/4814120/',
  },
  {
    appId: 3384600,
    title: '레이튼 교수와 증기의 신세계',
    releaseDate: '2026년 12월 9일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3384600/8f69a6db79db0453dbd51dbca202edbac7a1279b/header_koreana.jpg?t=1796829310',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3384600/4d875cc9a5a5c3587df638025f5e235ba9043e06/ss_4d875cc9a5a5c3587df638025f5e235ba9043e06.600x338.jpg?t=1796829310',
    genres: ['어드벤처'],
    steamUrl: 'https://store.steampowered.com/app/3384600/',
  },
  {
    appId: 2828020,
    title: 'Citystate Metropolis',
    releaseDate: '2026년 12월 10일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2828020/202d4765edcc3372f2a406cee58d38cc63139d5a/header.jpg?t=1796869111',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2828020/e255b7abc67d7d9e5b6af3c262409f062b768161/ss_e255b7abc67d7d9e5b6af3c262409f062b768161.600x338.jpg?t=1796869111',
    genres: ['인디', '시뮬레이션', '전략'],
    steamUrl: 'https://store.steampowered.com/app/2828020/',
  },
  {
    appId: 4824220,
    title: 'Meltdown Crew',
    releaseDate: '2026년 12월 10일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4824220/be20def0e7a94da0b6b512ed76841153554de996/header.jpg?t=1796826891',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4824220/5c3b1d404e462d72eaefdec0318064e11cde47fa/ss_5c3b1d404e462d72eaefdec0318064e11cde47fa.600x338.jpg?t=1796826891',
    genres: ['액션', '시뮬레이션', '전략'],
    steamUrl: 'https://store.steampowered.com/app/4824220/',
  },
  {
    appId: 5246700,
    title: 'Defilade',
    releaseDate: '2026년 12월 15일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5246700/318c61bb0156ded3e25429d95f92d09a50b56f8c/header.jpg?t=1795706388',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5246700/dcdf6374da09a4a4caab50d65a958af6ec5d3d08/ss_dcdf6374da09a4a4caab50d65a958af6ec5d3d08.600x338.jpg?t=1795706388',
    genres: ['전략', '앞서 해보기'],
    steamUrl: 'https://store.steampowered.com/app/5246700/',
  },
  {
    appId: 2799050,
    title: 'Mourning Tide',
    releaseDate: '2026년 12월 11일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2799050/16caf793c69b41fb6221589c99f20647af01fa3a/header.jpg?t=1796846736',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2799050/d5a037f6dbb0f1310ed9dc4b441db8636d218be2/ss_d5a037f6dbb0f1310ed9dc4b441db8636d218be2.600x338.jpg?t=1796846736',
    genres: ['어드벤처'],
    steamUrl: 'https://store.steampowered.com/app/2799050/',
  },
  {
    appId: 3797790,
    title: '심연의 세공사 (Abyssal Lapidary)',
    releaseDate: '2026년 12월 9일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3797790/0317f192a4788b0e304605f2c5eae13b04deb011/header.jpg?t=1796728665',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3797790/a7e43b11743b6da9ec901dcb9795ab317e204bbb/ss_a7e43b11743b6da9ec901dcb9795ab317e204bbb.600x338.jpg?t=1796728665',
    genres: ['인디', 'RPG', '시뮬레이션'],
    steamUrl: 'https://store.steampowered.com/app/3797790/',
  },
  {
    appId: 3216520,
    title: 'Sandcastle',
    releaseDate: '2026년 12월 15일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3216520/32a096d34be1472a135bf1cf2dfd60d1660f8f4a/header.jpg?t=1796490461',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3216520/405c05941c64dc93e574064e2dae1c061f9c51ef/ss_405c05941c64dc93e574064e2dae1c061f9c51ef.600x338.jpg?t=1796490461',
    genres: ['캐주얼', '인디', '시뮬레이션'],
    steamUrl: 'https://store.steampowered.com/app/3216520/',
  },
  {
    appId: 2262630,
    title: 'Wish Upon A Llama',
    releaseDate: '2026년 12월 9일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2262630/b5c24badf75380c16ae29ff8e5181dfcf256f6b4/header.jpg?t=1796863277',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2262630/ss_c77428d0045d09a0363a75cf73296eba0d4c8f92.600x338.jpg?t=1796863277',
    genres: ['캐주얼', '인디', 'RPG'],
    steamUrl: 'https://store.steampowered.com/app/2262630/',
  },
  {
    appId: 4452700,
    title: 'STAGE TOUR',
    releaseDate: '2026년 12월 10일',
    headerImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4452700/7074777401ca32c928e7702567ee08c282ff7393/header.jpg?t=1796740266',
    screenshotUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4452700/c79468e2e515bcd2c90ee57f962ba4a1ee8394b4/ss_c79468e2e515bcd2c90ee57f962ba4a1ee8394b4.600x338.jpg?t=1796740266',
    genres: ['액션'],
    steamUrl: 'https://store.steampowered.com/app/4452700/',
  },
];

// Seed Initial Community Data for Official Launch (with real Steam game screenshots)
const initializeSeedData = () => {
  try {
    db.prepare(`DELETE FROM devlogs WHERE title = '하' AND content = '하'`).run();

    const steamThumb = (idx: number) =>
      VERIFIED_UPCOMING_STEAM_GAMES[idx % VERIFIED_UPCOMING_STEAM_GAMES.length].screenshotUrl;

    const ensureUser = (username: string, email: string): number => {
      const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username) as any;
      if (existing) return existing.id;
      const res = db.prepare('INSERT INTO users (username, email, password) VALUES (?, ?, ?)').run(username, email, 'devground_seed');
      return Number(res.lastInsertRowid);
    };

    const devlogCount = (db.prepare('SELECT COUNT(*) as count FROM devlogs').get() as any).count;
    if (devlogCount === 0) {
      const u1 = ensureUser('PixelKnight', 'pixel@devground.io');
      const u2 = ensureUser('ShaderWizard', 'shader@devground.io');
      const u3 = ensureUser('IndieSoundLab', 'sound@devground.io');
      const u4 = ensureUser('GodotCrafter', 'godot@devground.io');

      const insertDevlog = db.prepare(
        'INSERT INTO devlogs (user_id, title, content, likes, tags, image_url) VALUES (?, ?, ?, ?, ?, ?)'
      );

      const d1 = insertDevlog.run(
        u1,
        '[DevLog #12] 2D 로그라이크 던전 보스 패턴 & 타격감 개선기',
        '이번 주에는 보스 페이즈 전환 시 카메라 쉐이크(Camera Shake)와 히트스톱(Hit-stop) 프레임을 0.06초로 조정해 타격감을 대폭 끌어올렸습니다.\n\n특히 패링 성공 시 파티클 이펙트와 사운드 싱크를 맞추니 손맛이 훨씬 좋아졌네요! 모바일 조작감 피드백 환영합니다.',
        24,
        JSON.stringify(['Unity', 'C#', 'Action', 'Roguelike']),
        steamThumb(6)
      );

      const d2 = insertDevlog.run(
        u2,
        '언리얼 엔진 5 카툰 렌더링(Cel Shader) 외곽선 최적화 공유',
        '모바일/저사양 환경에서도 프레임 드랍 없이 깔끔한 애니메이션풍 외곽선을 표현하기 위해 Post-Process 머티리얼 대신 Inverted Hull 방식과 노멀 맵 보정을 결합했습니다.\n\n드로우콜은 늘어나지만 셰이더 복잡도가 낮아져 평균 60FPS 방어에 성공했습니다!',
        19,
        JSON.stringify(['Unreal', 'Graphics', 'Shader']),
        steamThumb(0)
      );

      const d3 = insertDevlog.run(
        u4,
        'Godot 4.3으로 1인 개발 중인 픽셀 농장 시뮬레이션 첫 공개!',
        '퇴근 후 2시간씩 반년 동안 만든 힐링 농장 시뮬레이션입니다. 타일맵 오토타일링 시스템과 계절별 날씨 변화(비, 눈, 반딧불이)까지 구현 완료했습니다.\n\n다음 주 데모 빌드 배포 전 UI 배치에 대한 의견을 듣고 싶습니다!',
        31,
        JSON.stringify(['Godot', 'PixelArt', 'Release']),
        steamThumb(8)
      );

      const d4 = insertDevlog.run(
        u3,
        '인디 게임에서 무료로 쓸 수 있는 효과음(SFX) 레이어링 팁 3가지',
        '1. 검 베기 소리는 금속성 마찰음 + 짧은 바람 소리(White Noise Fade)를 겹치면 묵직해집니다.\n2. UI 버튼 클릭음은 피치(Pitch)를 ±5% 랜덤화하면 반복 피로도가 확 줄어듭니다.\n3. Asset Hub에 제가 직접 만든 8비트 효과음 팩도 공유해 두었으니 자유롭게 쓰세요!',
        15,
        JSON.stringify(['Audio', 'Tip', 'IndieDev']),
        steamThumb(9)
      );

      const insertComment = db.prepare(
        'INSERT INTO comments (devlog_id, user_id, content) VALUES (?, ?, ?)'
      );
      insertComment.run(d1.lastInsertRowid, u2, '히트스톱 0.06초 디테일 너무 좋네요! 기대됩니다 🔥');
      insertComment.run(d1.lastInsertRowid, u4, '패링 타이밍 판정 프레임은 몇 프레임 정도로 잡으셨나요?');
      insertComment.run(d3.lastInsertRowid, u1, '색감이 진짜 따뜻하네요. 데모 나오면 꼭 플레이해보겠습니다!');
    }

    const devlogThumbMigrations: Array<[string, string]> = [
      ['[DevLog #12]%', steamThumb(6)],
      ['언리얼 엔진 5%', steamThumb(0)],
      ['Godot 4.3으로 1인 개발%', steamThumb(8)],
      ['인디 게임에서 무료로%', steamThumb(9)],
      ['[필독 가이드]%', steamThumb(2)],
      ['Unity 6 오브젝트 풀링%', steamThumb(3)],
      ['Unreal Engine 5 루멘%', steamThumb(5)],
      ['Godot 4.3 멀티플레이어%', steamThumb(4)],
    ];
    for (const [titlePattern, realThumb] of devlogThumbMigrations) {
      db.prepare(
        `UPDATE devlogs SET image_url = ? WHERE title LIKE ? AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%images.unsplash.com%')`
      ).run(realThumb, titlePattern);
    }

    const assetCount = (db.prepare('SELECT COUNT(*) as count FROM assets').get() as any).count;
    if (assetCount === 0) {
      const u1 = ensureUser('PixelKnight', 'pixel@devground.io');
      const u2 = ensureUser('ShaderWizard', 'shader@devground.io');
      const u3 = ensureUser('IndieSoundLab', 'sound@devground.io');
      const u4 = ensureUser('GodotCrafter', 'godot@devground.io');

      const insertAsset = db.prepare(
        'INSERT INTO assets (user_id, title, description, category, file_url, tags, likes, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      );

      insertAsset.run(
        u1,
        '16x16 다크 판타지 던전 타일셋 & 캐릭터 스프라이트 팩',
        '벽면, 바닥, 함정, 보물상자 및 기본 기사 캐릭터 4방향 애니메이션이 포함된 픽셀아트 에셋 팩입니다. 상업/비상업 프로젝트 모두 무료 사용 가능합니다.',
        '2D',
        'https://gamedev-platform-expo-client.vercel.app',
        JSON.stringify(['2D', 'PixelArt', 'Tileset']),
        28,
        steamThumb(6)
      );

      insertAsset.run(
        u2,
        '로우폴리(Low-Poly) 판타지 무기 & 포션 3D 모델 20종 (FBX)',
        '모바일 RPG에 최적화된 평균 300 폴리곤 이하의 검, 방패, 지팡이, 포션 3D 에셋 모음입니다. 단일 컬러 팔레트 텍스처를 사용해 배칭 효율이 뛰어납니다.',
        '3D',
        'https://gamedev-platform-expo-client.vercel.app',
        JSON.stringify(['3D', 'LowPoly', 'RPG']),
        22,
        steamThumb(7)
      );

      insertAsset.run(
        u3,
        '레트로 8비트 & 신스웨이브 BGM / 효과음 스타터 팩 (WAV/OGG)',
        '타이틀 화면, 보스전 루프 BGM 4곡과 점프/공격/코인/클릭 효과음 30종이 포함된 오디오 팩입니다. 끊김 없는 루프(Seamless Loop) 처리가 완료되어 있습니다.',
        'Audio',
        'https://gamedev-platform-expo-client.vercel.app',
        JSON.stringify(['Audio', 'BGM', 'SFX']),
        35,
        steamThumb(9)
      );

      insertAsset.run(
        u4,
        '모바일 게임용 뉴모피즘 & 픽셀 UI 프레임 키트 (PNG/SVG)',
        '체력바, 인벤토리 슬롯, 대화창, 스킬 쿨타임 아이콘 등 모바일 화면 비율에 맞춘 고해상도 UI 컴포넌트 세트입니다.',
        'UI',
        'https://gamedev-platform-expo-client.vercel.app',
        JSON.stringify(['UI', 'HUD', 'Mobile']),
        17,
        steamThumb(1)
      );

      insertAsset.run(
        u1,
        'Unity 2D 플랫포머 코요테 타임 & 점프 버퍼 컨트롤러 스크립트',
        '셀레스트(Celeste) 스타일의 쫀득한 점프 조작감을 구현하는 C# 캐릭터 컨트롤러입니다. 코요테 타임, 점프 버퍼링, 대시 잔상 로직이 포함되어 있습니다.',
        'Code',
        'https://gamedev-platform-expo-client.vercel.app',
        JSON.stringify(['Code', 'Unity', 'C#']),
        41,
        steamThumb(4)
      );
    }

    const currentDevlogs = (db.prepare('SELECT COUNT(*) as count FROM devlogs').get() as any).count;
    if (currentDevlogs < 8) {
      const u1 = ensureUser('PixelKnight', 'pixel@devground.io');
      const u2 = ensureUser('ShaderWizard', 'shader@devground.io');
      const u4 = ensureUser('GodotCrafter', 'godot@devground.io');
      const insD = db.prepare('INSERT INTO devlogs (user_id, title, content, likes, tags, image_url) VALUES (?, ?, ?, ?, ?, ?)');
      insD.run(
        u1,
        '[필독 가이드] 인디게임 스팀(Steam) 상점 페이지 오픈 & 위시리스트 1,000개 달성 실전 전략',
        '1인 개발자 및 소규모 인디팀이 스팀(Steam) 출시 전 반드시 챙겨야 할 체크리스트입니다.\n\n1. 캡슐 이미지(Header Capsule) 가독성 극대화\n2. 상점 설명란 최상단에 5초 이내 전투/핵심 루프 GIF 배치\n3. Steam Next Fest 참가 전 Itch.io 및 DevGround 웹데모 홍보관으로 초기 테스터 피드백 확보하기!',
        38,
        JSON.stringify(['쇼케이스', 'IndieDev', 'Release', 'Steam']),
        steamThumb(2)
      );
      insD.run(
        u2,
        'Unity 6 오브젝트 풀링(Object Pooling) & 모바일 발열·가비지 컬렉션(GC) 완벽 최적화',
        '탄막 슈팅이나 뱀서라이크(Vampire Survivors류) 게임에서 수백 개의 투사체와 몬스터를 생성할 때 Instantiate/Destroy 대신 UnityEngine.Pool.ObjectPool을 활용해 프레임 드랍을 0으로 만든 실전 최적화 과정입니다.\n\nAsset Hub의 Code 탭에 전체 C# 스크립트도 무료 공유해 두었습니다!',
        29,
        JSON.stringify(['Unity', 'C#', 'Optimization', 'Tip']),
        steamThumb(3)
      );
      insD.run(
        u2,
        'Unreal Engine 5 루멘(Lumen) & 나나이트(Nanite) 인디게임 60FPS 방어 세팅 가이드',
        '언리얼 엔진 5로 3D 인디게임을 개발할 때 중저사양 그래픽카드(GTX 1660 / RTX 3050급)에서도 평균 60FPS를 유지하기 위한 TSR 업스케일링 및 루멘 글로벌 일루미네이션 품질 타협 옵션을 정리했습니다.',
        27,
        JSON.stringify(['Unreal', 'Graphics', 'Optimization']),
        steamThumb(5)
      );
      insD.run(
        u4,
        'Godot 4.3 멀티플레이어 동기화(MultiplayerSynchronizer)로 2인 협동 인디게임 만들기',
        '복잡한 네트워크 서버 코딩 없이 Godot 4 내장 ENetMultiplayerPeer와 MultiplayerSpawner, MultiplayerSynchronizer 노드만으로 스팀 P2P 멀티플레이를 구현한 개발일지입니다.',
        33,
        JSON.stringify(['Godot', 'Multiplayer', 'Tutorial']),
        steamThumb(4)
      );
    }

    const currentAssets = (db.prepare('SELECT COUNT(*) as count FROM assets').get() as any).count;
    if (currentAssets < 8) {
      const u1 = ensureUser('PixelKnight', 'pixel@devground.io');
      const u2 = ensureUser('ShaderWizard', 'shader@devground.io');
      const insA = db.prepare('INSERT INTO assets (user_id, title, description, category, file_url, tags, likes, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      insA.run(
        u1,
        '2D 도트 보스 몬스터 & 검기/폭발 픽셀 이펙트 스프라이트 시트 (PNG)',
        '액션 플랫포머와 로그라이크에 바로 적용 가능한 64x64 보스 몬스터 대기/공격/피격 애니메이션 및 타격 이펙트 시트입니다. CC0 무료 라이선스.',
        '2D',
        'https://gamedev-platform-expo-client.vercel.app',
        JSON.stringify(['2D', 'PixelArt', 'Boss', 'VFX']),
        34,
        steamThumb(6)
      );
      insA.run(
        u2,
        'Unity 범용 오브젝트 풀 매니저 & 사운드 매니저 싱글톤 C# 스크립트',
        '총알, 데미지 텍스트, 파티클 이펙트를 GC 할당 없이 재사용하는 제네릭 ObjectPoolManager.cs 스크립트입니다.',
        'Code',
        'https://gamedev-platform-expo-client.vercel.app',
        JSON.stringify(['Code', 'Unity', 'C#', 'Optimization']),
        46,
        steamThumb(3)
      );
    }

    const assetThumbMigrations: Array<[string, string]> = [
      ['16x16 다크 판타지%', steamThumb(6)],
      ['로우폴리(Low-Poly)%', steamThumb(7)],
      ['레트로 8비트%', steamThumb(9)],
      ['모바일 게임용 뉴모피즘%', steamThumb(1)],
      ['Unity 2D 플랫포머%', steamThumb(4)],
      ['2D 도트 보스%', steamThumb(6)],
      ['Unity 범용 오브젝트 풀%', steamThumb(3)],
    ];
    for (const [titlePattern, realThumb] of assetThumbMigrations) {
      db.prepare(
        `UPDATE assets SET image_url = ? WHERE title LIKE ? AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%images.unsplash.com%')`
      ).run(realThumb, titlePattern);
    }

  } catch (err) {
    console.error('Seed data initialization error:', err);
  }
};

initializeSeedData();

app.get('/', (_req, res) => {
  res.json({
    status: 'online',
    service: 'DevGround Official API',
    web_url: 'https://gamedev-platform-expo-client.vercel.app',
    admin_dashboard: 'https://gamedev-platform.onrender.com/admin',
    endpoints: ['/api/stats', '/api/devlogs', '/api/assets']
  });
});

app.get('/api/stats', (_req, res) => {
  const totalUsers = (db.prepare('SELECT COUNT(*) as count FROM users').get() as any).count;
  const totalDevlogs = (db.prepare('SELECT COUNT(*) as count FROM devlogs').get() as any).count;
  const totalAssets = (db.prepare('SELECT COUNT(*) as count FROM assets').get() as any).count;
  const totalComments = (db.prepare('SELECT COUNT(*) as count FROM comments').get() as any).count;

  const users = db.prepare(`
    SELECT u.id, u.username, u.email, u.created_at,
      o.provider as login_type,
      (SELECT COUNT(*) FROM devlogs d WHERE d.user_id = u.id) as devlog_count,
      (SELECT COUNT(*) FROM assets a WHERE a.user_id = u.id) as asset_count
    FROM users u
    LEFT JOIN oauth_accounts o ON o.user_id = u.id
    ORDER BY u.id DESC
  `).all();

  res.json({
    summary: {
      total_users: totalUsers,
      total_devlogs: totalDevlogs,
      total_assets: totalAssets,
      total_comments: totalComments,
    },
    users,
  });
});

let steamUpcomingCache: { ts: number; games: SteamUpcomingGame[] } = { ts: 0, games: [] };
const STEAM_CACHE_TTL_MS = 30 * 60 * 1000;
const BLOCKED_TITLE_RE = /(hitler|nazi|lusty|음란|nsfw|hentai|porn|erotic|sexy|sex)/i;

app.get('/api/steam/upcoming', async (_req, res) => {
  try {
    if (steamUpcomingCache.games.length > 0 && Date.now() - steamUpcomingCache.ts < STEAM_CACHE_TTL_MS) {
      return res.json({ source: 'cache', games: steamUpcomingCache.games });
    }
    const searchRes = await axios.get(
      'https://store.steampowered.com/search/results/?query&start=0&count=18&dynamic_data=&sort_by=_ASC&filter=popularcomingsoon&category1=998&json=1',
      { timeout: 5000 }
    );
    const items: Array<{ name?: string; logo?: string }> = Array.isArray(searchRes.data?.items)
      ? searchRes.data.items
      : [];
    const candidateIds: number[] = [];
    for (const item of items) {
      const title = String(item?.name || '').trim();
      if (!title || BLOCKED_TITLE_RE.test(title)) continue;
      const m = String(item?.logo || '').match(/\/steam\/apps\/(\d+)\//);
      if (m && m[1]) {
        const appId = Number(m[1]);
        if (!candidateIds.includes(appId)) candidateIds.push(appId);
      }
      if (candidateIds.length >= 8) break;
    }

    const fetched = await Promise.all(
      candidateIds.map(async (appId): Promise<SteamUpcomingGame | null> => {
        try {
          const detailRes = await axios.get(
            `https://store.steampowered.com/api/appdetails?appids=${appId}&l=koreana`,
            { timeout: 3500 }
          );
          const data = detailRes.data?.[String(appId)]?.data;
          if (!data || !data.name || BLOCKED_TITLE_RE.test(String(data.name))) return null;
          const shot = data.screenshots?.[0]?.path_thumbnail || data.screenshots?.[0]?.path_full || data.header_image;
          if (!shot) return null;
          return {
            appId,
            title: String(data.name),
            releaseDate: String(data.release_date?.date || '출시 예정'),
            headerImage: String(data.header_image || shot),
            screenshotUrl: String(shot),
            genres: Array.isArray(data.genres) ? data.genres.slice(0, 3).map((g: any) => String(g.description)) : ['인디'],
            steamUrl: `https://store.steampowered.com/app/${appId}/`,
          };
        } catch {
          return null;
        }
      })
    );

    const liveGames = fetched.filter((g): g is SteamUpcomingGame => Boolean(g));
    const seenIds = new Set(liveGames.map((g) => g.appId));
    const merged = [
      ...liveGames,
      ...VERIFIED_UPCOMING_STEAM_GAMES.filter((g) => !seenIds.has(g.appId)),
    ].slice(0, 10);

    steamUpcomingCache = { ts: Date.now(), games: merged };
    return res.json({ source: liveGames.length > 0 ? 'steam_live' : 'verified_fallback', games: merged });
  } catch {
    return res.json({ source: 'verified_fallback', games: VERIFIED_UPCOMING_STEAM_GAMES });
  }
});

db.exec(`
  CREATE TABLE IF NOT EXISTS game_showcases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    developer TEXT NOT NULL,
    engine TEXT DEFAULT 'Unity',
    homepage_url TEXT NOT NULL,
    thumbnail_url TEXT,
    description TEXT,
    plays INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS shoutbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nickname TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );


  CREATE TABLE IF NOT EXISTS arcade_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    score INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS team_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_title TEXT NOT NULL,
    role_needed TEXT NOT NULL,
    engine TEXT DEFAULT 'Unity',
    author TEXT NOT NULL,
    contact_url TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );


  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    target_author TEXT,
    reason TEXT NOT NULL,
    reporter TEXT DEFAULT 'Anonymous',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );


  CREATE TABLE IF NOT EXISTS error_wiki (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    engine TEXT DEFAULT 'Unity',
    error_title TEXT NOT NULL,
    cause TEXT NOT NULL,
    solution TEXT NOT NULL,
    code_fix TEXT,
    author TEXT DEFAULT 'DevGround Wiki',
    helpful_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
`);

const getSetting = (key: string, fallback = ''): string => {
  const row = db.prepare('SELECT value FROM site_settings WHERE key = ?').get(key) as any;
  return row ? String(row.value) : fallback;
};

try {
  const shoutCount = (db.prepare('SELECT COUNT(*) as c FROM shoutbox').get() as any).c;
  if (shoutCount === 0) {
    db.prepare('INSERT INTO shoutbox (nickname, message) VALUES (?, ?)').run('PixelKnight', '오늘 보스 페이즈2 패턴 구현 완료! 다들 개발 화이팅하세요 🔥');
    db.prepare('INSERT INTO shoutbox (nickname, message) VALUES (?, ?)').run('GodotCrafter', 'DevGround 오픈 축하합니다! 인디 개발자분들 자주 소통해요 🙌');
  }
} catch { }

try {
  const scCount = (db.prepare('SELECT COUNT(*) as c FROM game_showcases').get() as any).c;
  if (scCount === 0) {
    const ins = db.prepare('INSERT INTO game_showcases (title, developer, engine, homepage_url, thumbnail_url, description) VALUES (?, ?, ?, ?, ?, ?)');
    ins.run(
      'Shadow Dungeon: Roguelike Web Demo',
      'PixelKnight',
      'Unity WebGL',
      'https://itch.io/games/html5',
      VERIFIED_UPCOMING_STEAM_GAMES[6].screenshotUrl,
      '설치 없이 브라우저에서 바로 즐길 수 있는 2D 도트 액션 로그라이크 데모 홈페이지입니다.'
    );
    ins.run(
      'Cozy Pixel Valley (Official Homepage)',
      'GodotCrafter',
      'Godot 4.3',
      'https://godotengine.org/showcase/',
      VERIFIED_UPCOMING_STEAM_GAMES[8].screenshotUrl,
      '1인 개발 힐링 농장 시뮬레이션 공식 홈페이지 및 개발 로드맵 소개 페이지입니다.'
    );
    ins.run(
      'Cel-Shader Arena (Steam & Web Showcase)',
      'ShaderWizard',
      'Unreal 5',
      'https://store.steampowered.com/indie',
      VERIFIED_UPCOMING_STEAM_GAMES[0].screenshotUrl,
      '카툰 렌더링 스타일리시 액션 신작 공식 스토어 및 트레일러 홈페이지입니다.'
    );
  }
  const showcaseMigrations: Array<[string, string]> = [
    ['Shadow Dungeon%', VERIFIED_UPCOMING_STEAM_GAMES[6].screenshotUrl],
    ['Cozy Pixel Valley%', VERIFIED_UPCOMING_STEAM_GAMES[8].screenshotUrl],
    ['Cel-Shader Arena%', VERIFIED_UPCOMING_STEAM_GAMES[0].screenshotUrl],
  ];
  for (const [titlePattern, realThumb] of showcaseMigrations) {
    db.prepare(
      `UPDATE game_showcases SET thumbnail_url = ? WHERE title LIKE ? AND (thumbnail_url IS NULL OR thumbnail_url = '' OR thumbnail_url LIKE '%images.unsplash.com%')`
    ).run(realThumb, titlePattern);
  }
} catch { }


try { db.exec('ALTER TABLE assets ADD COLUMN code_snippet TEXT;'); } catch { }
try {
  const sampleSnippet = `using UnityEngine;

public class PlatformerController : MonoBehaviour {
    public float jumpForce = 14f;
    public float coyoteTime = 0.12f;
    private float coyoteCounter;
    private Rigidbody2D rb;

    void Update() {
        if (IsGrounded()) coyoteCounter = coyoteTime;
        else coyoteCounter -= Time.deltaTime;

        if (Input.GetButtonDown("Jump") && coyoteCounter > 0f) {
            rb.velocity = new Vector2(rb.velocity.x, jumpForce);
            coyoteCounter = 0f;
        }
    }
}`;
  db.prepare("UPDATE assets SET code_snippet = ? WHERE category = 'Code' AND (code_snippet IS NULL OR code_snippet = '')").run(sampleSnippet);
} catch { }

try {
  const arcCount = (db.prepare('SELECT COUNT(*) as c FROM arcade_scores').get() as any).c;
  if (arcCount === 0) {
    const insArc = db.prepare('INSERT INTO arcade_scores (username, score) VALUES (?, ?)');
    insArc.run('PixelKnight', 420);
    insArc.run('GodotCrafter', 310);
    insArc.run('ShaderWizard', 250);
  }
} catch { }

try {
  const teamCount = (db.prepare('SELECT COUNT(*) as c FROM team_posts').get() as any).c;
  if (teamCount === 0) {
    const insTeam = db.prepare('INSERT INTO team_posts (project_title, role_needed, engine, author, contact_url, description) VALUES (?, ?, ?, ?, ?, ?)');
    insTeam.run(
      '2D 도트 로그라이크 신작 <Shadow Dungeon> 스팀 출시 프로젝트',
      '🎨 2D 픽셀 아티스트',
      'Unity',
      'PixelKnight',
      'https://discord.com',
      '전투/보스 프로토타입은 80% 완성되었습니다! 캐릭터 스킨 및 보스 이펙트 도트를 함께 작업하실 아티스트분을 찾습니다. (수익 5:5 쉐어)'
    );
    insTeam.run(
      '힐링 농장 시뮬레이션 <Cozy Pixel Valley> 사운드 협업',
      '🎵 BGM / 효과음 작곡가',
      'Godot 4',
      'GodotCrafter',
      'https://open.kakao.com',
      '계절별 잔잔한 어쿠스틱/칩튠 BGM 4곡과 환경음(빗소리, 발소리) 제작에 관심 있으신 사운드 디자이너분 연락 주세요!'
    );
    insTeam.run(
      '언리얼5 카툰풍 3D 액션 멀티플레이 데모 팀원 모집',
      '💻 클라이언트 프로그래머',
      'Unreal 5',
      'ShaderWizard',
      'https://discord.com',
      '카툰 셰이더 및 기본 전투 에셋은 준비되어 있습니다. 네트워크 동기화 및 보스 AI 패턴을 함께 구현할 개발자분 환영합니다!'
    );
  }
} catch { }

app.get('/api/arcade/scores', (_req, res) => {
  const rows = db.prepare('SELECT username, MAX(score) as score, MAX(created_at) as created_at FROM arcade_scores GROUP BY username ORDER BY score DESC LIMIT 10').all();
  res.json(rows);
});

app.post('/api/arcade/scores', (req, res) => {
  const username = String(req.body?.username || 'IndieDev').trim().slice(0, 24) || 'IndieDev';
  const score = Math.max(0, Math.min(999999, Number(req.body?.score) || 0));
  if (score > 0) {
    db.prepare('INSERT INTO arcade_scores (username, score) VALUES (?, ?)').run(username, score);
  }
  const rows = db.prepare('SELECT username, MAX(score) as score, MAX(created_at) as created_at FROM arcade_scores GROUP BY username ORDER BY score DESC LIMIT 10').all();
  res.status(201).json(rows);
});

app.get('/api/teams', (_req, res) => {
  const rows = db.prepare('SELECT * FROM team_posts ORDER BY id DESC LIMIT 30').all();
  res.json(rows);
});

app.post('/api/teams', (req, res) => {
  const { project_title, role_needed, engine, author, contact_url, description } = req.body || {};
  if (!project_title || !role_needed) return res.status(400).json({ error: 'project_title and role_needed required' });
  db.prepare(
    'INSERT INTO team_posts (project_title, role_needed, engine, author, contact_url, description) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    String(project_title).trim(),
    String(role_needed).trim(),
    String(engine || 'Unity').trim(),
    String(author || 'IndieDev').trim(),
    String(contact_url || 'https://discord.com').trim(),
    String(description || '').trim()
  );
  pingIndexNow().catch(() => { });
  const rows = db.prepare('SELECT * FROM team_posts ORDER BY id DESC LIMIT 30').all();
  res.status(201).json(rows);
});

app.post('/admin/delete-team/:id', (req, res) => {
  db.prepare('DELETE FROM team_posts WHERE id = ?').run(req.params.id);
  res.redirect('/admin');
});

app.get('/admin/export.json', (_req, res) => {
  const users = db.prepare('SELECT id, username, email, engine, bio, created_at FROM users ORDER BY id DESC').all();
  const devlogs = db.prepare('SELECT id, user_id, title, likes, views, created_at FROM devlogs ORDER BY id DESC').all();
  const assets = db.prepare('SELECT id, user_id, title, category, likes, downloads, created_at FROM assets ORDER BY id DESC').all();
  const showcases = db.prepare('SELECT * FROM game_showcases ORDER BY id DESC').all();
  const teams = db.prepare('SELECT * FROM team_posts ORDER BY id DESC').all();
  res.setHeader('Content-Disposition', 'attachment; filename="devground_export.json"');
  res.json({ exported_at: new Date().toISOString(), users, devlogs, assets, showcases, teams });
});

app.get('/admin/export.csv', (_req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.username, u.email, COALESCE(u.engine, 'Unity') as engine, u.created_at,
      (SELECT COUNT(*) FROM devlogs d WHERE d.user_id = u.id) as devlog_count,
      (SELECT COUNT(*) FROM assets a WHERE a.user_id = u.id) as asset_count
    FROM users u ORDER BY u.id DESC
  `).all() as any[];
  const escCsv = (v: any) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const header = ['ID', 'Username', 'Email', 'Engine', 'DevLogs', 'Assets', 'CreatedAt'].join(',');
  const lines = users.map(u => [u.id, escCsv(u.username), escCsv(u.email), escCsv(u.engine), u.devlog_count, u.asset_count, escCsv(u.created_at)].join(','));
  const csv = '\uFEFF' + [header, ...lines].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="devground_users_stats.csv"');
  res.send(csv);
});


app.post('/api/reports', (req, res) => {
  const { target_type, target_id, target_author, reason, reporter } = req.body || {};
  if (!target_type || !target_id) return res.status(400).json({ error: 'target required' });
  db.prepare(
    'INSERT INTO reports (target_type, target_id, target_author, reason, reporter) VALUES (?, ?, ?, ?, ?)'
  ).run(
    String(target_type),
    String(target_id),
    String(target_author || ''),
    String(reason || '부적절한 게시물/스팸 신고'),
    String(reporter || 'Anonymous')
  );
  res.status(201).json({ success: true });
});

app.post('/admin/delete-report/:id', (req, res) => {
  db.prepare('DELETE FROM reports WHERE id = ?').run(req.params.id);
  res.redirect('/admin');
});


try { db.exec('ALTER TABLE users ADD COLUMN support_url TEXT;'); } catch { }
try { db.exec('ALTER TABLE devlogs ADD COLUMN support_url TEXT;'); } catch { }
try {
  db.prepare("UPDATE devlogs SET support_url = 'https://store.steampowered.com/genre/Indie/' WHERE support_url IS NULL OR support_url = ''").run();
  db.prepare("UPDATE users SET support_url = 'https://store.steampowered.com/genre/Indie/' WHERE support_url IS NULL OR support_url = ''").run();
} catch { }

try {
  const errCount = (db.prepare('SELECT COUNT(*) as c FROM error_wiki').get() as any).c;
  if (errCount === 0) {
    const insErr = db.prepare('INSERT INTO error_wiki (engine, error_title, cause, solution, code_fix, author, helpful_count) VALUES (?, ?, ?, ?, ?, ?, ?)');
    insErr.run(
      'Unity',
      'NullReferenceException: Object reference not set to an instance of an object',
      'Inspector에서 컴포넌트 참조가 비어 있거나, Awake() 이전에 다른 스크립트의 변수를 참조할 때 발생합니다.',
      'GetComponent<T>()를 Awake()에서 먼저 캐싱하거나, null 조건 연산자(?.) 및 TryGetComponent를 사용해 안전하게 방어하세요.',
      'if (TryGetComponent<Rigidbody2D>(out var rb)) { rb.velocity = Vector2.up * 10f; }',
      'PixelKnight',
      42
    );
    insErr.run(
      'Unity',
      '셰이더/머티리얼이 분홍색(Magenta / Pink)으로 깨져서 보이는 현상',
      'Built-in 렌더 파이프라인용 에셋을 URP(Universal Render Pipeline) 프로젝트로 가져왔을 때 셰이더 호환이 깨져서 발생합니다.',
      '상단 메뉴 Window → Rendering → Render Pipeline Converter를 열고 [Built-in to URP → Material Upgrade]를 체크한 뒤 Convert Assets를 클릭하면 1초 만에 해결됩니다.',
      '// 메뉴 경로: Edit > Rendering > Materials > Convert Selected Built-in Materials to URP',
      'ShaderWizard',
      37
    );
    insErr.run(
      'Unity',
      'Android IL2CPP 빌드 실패 (Gradle build failed / NDK not found)',
      'Unity Hub에서 설치된 Android NDK 버전과 External Tools 경로가 일치하지 않거나 프로젝트 경로에 한글/공백이 포함될 때 발생합니다.',
      '1) 프로젝트 폴더 경로를 영문으로 변경 2) Edit → Preferences → External Tools에서 Android SDK/NDK/JDK 체크박스를 껐다가 다시 켜서 경로를 리셋하세요.',
      '// Player Settings > Publishing Settings > Custom Main Gradle Template 체크 해제 후 재시도',
      'PixelKnight',
      29
    );
    insErr.run(
      'Unreal 5',
      'PackagingResults: Error: Unknown Cook Failure (ExitCode=25)',
      '삭제된 에셋을 참조하는 블루프린트 Redirector가 남아 있거나 구조체(Struct) 변경 후 컴파일되지 않은 노드가 있을 때 발생합니다.',
      'Content 폴더 우클릭 → [Fix Up Redirectors in Folder] 실행 후, Saved 및 Intermediate 폴더를 삭제하고 프로젝트를 다시 열어 패키징하세요.',
      '// Output Log에서 Ctrl+F로 "Error:" 또는 "Warning: Unable to find package"를 검색해 깨진 블루프린트 확인',
      'ShaderWizard',
      31
    );
    insErr.run(
      'Godot 4',
      '한글 텍스트가 네모 박스(□□□)로 깨지거나 HTML5 웹 빌드 시 멈추는 현상',
      '기본 시스템 폰트에 한글 글리프가 없거나, Godot 4.0~4.2 웹 내보내기 시 SharedArrayBuffer(멀티스레드) 헤더가 서버에 없을 때 발생합니다.',
      '1) Pretendard 또는 갈무리(Galmuri) .ttf 폰트를 Project Settings → GUI → Theme → Custom Font에 등록 2) Godot 4.3 이상에서 Web Export 시 [Thread Support] 옵션을 끄고(Single-thread) 내보내면 모든 웹 호스팅에서 즉시 작동합니다.',
      '# Godot 4.3 Web Export: Export -> Web -> Variant -> Thread Support: OFF (체크 해제)',
      'GodotCrafter',
      35
    );
  }
} catch { }


try {
  const existingErrors = (db.prepare('SELECT COUNT(*) as c FROM error_wiki').get() as any).c;
  if (existingErrors < 15) {
    db.prepare('DELETE FROM error_wiki').run();
    const insErr = db.prepare('INSERT INTO error_wiki (engine, error_title, cause, solution, code_fix, author, helpful_count) VALUES (?, ?, ?, ?, ?, ?, ?)');
    const allSeeds = [{ "engine": "Unity (C# CS코드)", "error_title": "CS0103: The name \"...\" does not exist in the current context", "cause": "선언하지 않은 변수명/함수명을 사용했거나 대소문자 오타(예: transform vs Transform, gameobject vs gameObject), 또는 중괄호 { } 지역변수 범위를 벗어났을 때 발생합니다.", "solution": "1) 변수/함수 이름의 대소문자 철자를 확인하세요. 2) 특정 함수 안에서 선언한 지역변수를 다른 함수에서 쓰려면 클래스 상단 멤버 변수로 빼주세요.", "code_fix": "// 클래스 상단에 멤버 변수로 선언해야 모든 함수(Start, Update)에서 접근 가능:\nprivate float moveSpeed = 5f;", "author": "Unity Doctor", "helpful_count": 68 }, { "engine": "Unity (C# CS코드)", "error_title": "CS0246: The type or namespace name \"...\" could not be found (are you missing a using directive?)", "cause": "UI(Image, Text, Button), TextMeshPro, SceneManager 등을 사용할 때 상단 네임스페이스(using) 선언이 빠졌거나 Assembly Definition(.asmdef) 참조가 누락되었을 때 발생합니다.", "solution": "스크립트 최상단에 필요한 using 구문을 추가하세요. 패키지(TMPro, InputSystem 등)를 쓰는 경우 .asmdef 파일의 References에 해당 모듈을 추가하세요.", "code_fix": "using UnityEngine;\nusing UnityEngine.UI; // Image, Button, Slider 사용 시 필수\nusing UnityEngine.SceneManagement; // SceneManager 사용 시 필수\nusing TMPro; // TextMeshProUGUI 사용 시 필수", "author": "Unity Doctor", "helpful_count": 64 }, { "engine": "Unity (C# CS코드)", "error_title": "CS1061: \"...\" does not contain a definition for \"...\" and no accessible extension method", "cause": "해당 컴포넌트나 클래스에 존재하지 않는 함수/속성을 호출했거나(예: Transform에 velocity 호출), 내 스크립트 이름을 Unity 내장 컴포넌트 이름(예: Camera.cs, Light.cs)과 똑같이 지어 충돌났을 때 발생합니다.", "solution": "1) 호출 대상 타입이 맞는지 확인하세요(속도는 Transform이 아니라 Rigidbody에 있음). 2) 본인이 만든 C# 파일 이름이 Unity 내장 클래스명과 겹치면 파일명을 변경하세요.", "code_fix": "// 잘못된 예: transform.velocity = Vector3.zero;\n// 올바른 예:\nGetComponent<Rigidbody>().linearVelocity = Vector3.zero;", "author": "Unity Doctor", "helpful_count": 59 }, { "engine": "Unity (C# CS코드)", "error_title": "CS0029: Cannot implicitly convert type \"double\" to \"float\" (또는 \"float\" to \"int\")", "cause": "C#에서 소수점 숫자 뒤에 f를 붙이지 않으면 기본적으로 double 타입으로 인식되어 float 변수에 넣을 때 에러가 발생합니다.", "solution": "모든 소수점 숫자 뒤에 알파벳 f를 붙이거나(예: 3.5f), 정수형(int) 변수에 넣을 때는 Mathf.RoundToInt() 또는 (int) 캐스팅을 사용하세요.", "code_fix": "float speed = 5.5f; // 소수점 뒤에 반드시 f 붙이기!\nint damage = Mathf.RoundToInt(speed * 2.3f);", "author": "Unity Doctor", "helpful_count": 55 }, { "engine": "Unity (C# CS코드)", "error_title": "CS1612: Cannot modify the return value of \"Transform.position\" because it is not a variable", "cause": "transform.position.x = 5f; 처럼 구조체(Vector3) 프로퍼티의 개별 값(x, y, z)을 직접 수정하려고 할 때 발생합니다.", "solution": "Vector3 임시 변수에 먼저 담아서 값을 수정한 뒤 transform.position에 통째로 다시 대입하거나 new Vector3()를 사용하세요.", "code_fix": "// transform.position.x = 5f; (에러 발생!)\nVector3 pos = transform.position;\npos.x = 5f;\ntransform.position = pos;", "author": "Unity Doctor", "helpful_count": 61 }, { "engine": "Unity (C# CS코드)", "error_title": "CS0120: An object reference is required for the non-static field, method, or property", "cause": "실제 생성된 오브젝트(인스턴스)가 아니라 클래스 이름 자체(예: PlayerController.Jump())로 일반 함수나 변수를 호출했을 때 발생합니다.", "solution": "GetComponent<T>() 또는 FindFirstObjectByType<T>()로 실제 오브젝트 참조를 가져오거나, 싱글톤(Instance) 패턴을 사용하세요.", "code_fix": "// 클래스명이 아니라 실제 인스턴스 변수를 통해 호출해야 합니다:\nPlayerController player = FindFirstObjectByType<PlayerController>();\nplayer.Jump();", "author": "Unity Doctor", "helpful_count": 48 }, { "engine": "Unity (C# CS코드)", "error_title": "CS0161: Not all code paths return a value", "cause": "반환형(int, bool, float 등)이 있는 함수에서 if문 안에만 return이 있고 else나 함수 끝부분에 return이 빠졌을 때 발생합니다.", "solution": "함수의 맨 마지막 줄(모든 조건문이 끝난 뒤)에 기본 반환값(return false; 또는 return 0;)을 반드시 추가하세요.", "code_fix": "bool CanAttack(int mp) {\n    if (mp >= 10) return true;\n    return false; // 모든 경로에서 반환 보장\n}", "author": "Unity Doctor", "helpful_count": 43 }, { "engine": "Unity (C# CS코드)", "error_title": "CS0618 / CS0619: \"...\" is obsolete (Unity 6 구버전 API 경고/에러)", "cause": "Unity 2023 / Unity 6로 업데이트하면서 구버전 API(예: rb.velocity, FindObjectOfType, Application.LoadLevel)가 신버전 API로 대체되었을 때 발생합니다.", "solution": "rb.velocity는 rb.linearVelocity로, FindObjectOfType<T>()는 FindFirstObjectByType<T>()로, Application.LoadLevel은 SceneManager.LoadScene으로 교체하세요.", "code_fix": "// Unity 6 최신 표준 API:\nrb.linearVelocity = new Vector2(moveX, rb.linearVelocity.y);\nvar manager = Object.FindFirstObjectByType<GameManager>();", "author": "Unity Doctor", "helpful_count": 52 }, { "engine": "Unity (런타임 예외)", "error_title": "NullReferenceException: Object reference not set to an instance of an object", "cause": "Inspector에서 슬롯 연결을 깜빡했거나, GetComponent<T>()가 실패해 null인 변수의 함수/속성을 호출할 때 발생합니다.", "solution": "1) 콘솔 에러를 더블클릭해 해당 줄의 변수 중 어떤 것이 비어있는지 확인하세요. 2) Inspector 슬롯에 프리팹/오브젝트를 드래그해 넣거나 Awake()에서 GetComponent로 초기화하세요.", "code_fix": "void Awake() {\n    if (rb == null) rb = GetComponent<Rigidbody2D>();\n}\n// 사용 시 null 방어:\nrb?.AddForce(Vector2.up * 5f, ForceMode2D.Impulse);", "author": "PixelKnight", "helpful_count": 95 }, { "engine": "Unity (런타임 예외)", "error_title": "MissingReferenceException: The object of type \"...\" has been destroyed but you are still trying to access it", "cause": "Destroy(gameObject)로 이미 파괴된 오브젝트를 코루틴(Coroutine), 이벤트 리스너, 또는 리스트에서 계속 참조해 움직이려 할 때 발생합니다.", "solution": "오브젝트 파괴 전 OnDisable()/OnDestroy()에서 코루틴과 이벤트를 해제하고, 접근 전 if (target != null && target.gameObject != null) 체크를 추가하세요.", "code_fix": "void OnDestroy() {\n    StopAllCoroutines(); // 파괴 시 실행 중인 코루틴 종료\n}\n// 타겟 접근 전 체크:\nif (enemy != null) enemy.transform.LookAt(transform);", "author": "PixelKnight", "helpful_count": 57 }, { "engine": "Unity (런타임 예외)", "error_title": "UnassignedReferenceException: The variable \"...\" of \"...\" has not been assigned", "cause": "public 또는 [SerializeField]로 선언한 변수 슬롯에 Inspector 창에서 아무 오브젝트도 연결(드래그 앤 드롭)하지 않고 플레이했을 때 발생합니다.", "solution": "Hierarchy 창에서 해당 스크립트가 붙은 오브젝트를 클릭한 뒤, Inspector 창의 빈 슬롯(None)에 알맞은 오브젝트나 프리팹을 끌어다 놓으세요.", "code_fix": "[SerializeField] private GameObject bulletPrefab; // Inspector에서 프리팹 연결 필수!", "author": "Unity Doctor", "helpful_count": 63 }, { "engine": "Unity (런타임 예외)", "error_title": "IndexOutOfRangeException: Index was outside the bounds of the array (또는 ArgumentOutOfRangeException)", "cause": "배열이나 List의 크기보다 큰 인덱스(예: 길이 3인 배열에서 array[3] 또는 array[-1])에 접근했을 때 발생합니다.", "solution": "배열 인덱스는 0부터 (Length - 1)까지입니다. 접근 전에 if (index >= 0 && index < list.Count) 조건으로 범위를 먼저 검사하세요.", "code_fix": "if (index >= 0 && index < items.Count) {\n    var item = items[index];\n}", "author": "Unity Doctor", "helpful_count": 54 }, { "engine": "Unity (런타임 예외)", "error_title": "InvalidOperationException: You are trying to read Input using the UnityEngine.Input class, but you have switched active Input handling to Input System package", "cause": "새로운 Input System 패키지를 설치해 놓고 코드에서는 옛날 방식인 Input.GetKeyDown()이나 Input.GetAxis()를 사용했을 때 발생합니다.", "solution": "Edit → Project Settings → Player → Other Settings → [Active Input Handling] 옵션을 \"Both (둘 다 사용)\"으로 변경하고 에디터를 재시작하면 구버전/신버전 입력 코드가 모두 정상 작동합니다!", "code_fix": "// Project Settings > Player > Active Input Handling -> \"Both\" 선택 시 즉시 해결!", "author": "Unity Doctor", "helpful_count": 82 }, { "engine": "Unity (런타임 예외)", "error_title": "InvalidOperationException: Collection was modified; enumeration operation may not execute", "cause": "foreach 반복문으로 List나 Dictionary를 순회하는 도중에 list.Remove()나 list.Add()로 요소를 삭제/추가했을 때 발생합니다.", "solution": "요소를 삭제할 때는 foreach 대신 역방향 for문(for int i = list.Count - 1; i >= 0; i--)을 사용하세요.", "code_fix": "for (int i = enemies.Count - 1; i >= 0; i--) {\n    if (enemies[i].hp <= 0) enemies.RemoveAt(i);\n}", "author": "Unity Doctor", "helpful_count": 49 }, { "engine": "Unity (물리/UI/셰이더)", "error_title": "OnTriggerEnter2D / OnCollisionEnter 충돌 함수가 전혀 실행되지 않는 현상", "cause": "1) 두 오브젝트 중 최소 하나에 Rigidbody(2D)가 없거나 2) 2D 프로젝트에서 2D가 빠진 OnTriggerEnter(3D용)를 썼거나 3) 함수명 대소문자 오타가 있을 때 발생합니다.", "solution": "충돌하는 두 오브젝트 모두 Collider를 붙이고, 움직이는 쪽에 반드시 Rigidbody2D를 추가하세요. 2D 게임은 BoxCollider2D + Rigidbody2D + OnTriggerEnter2D(Collider2D other) 세트를 정확히 맞춰야 합니다.", "code_fix": "// 2D 게임에서는 반드시 끝에 2D가 붙어야 합니다!\nprivate void OnTriggerEnter2D(Collider2D other) {\n    if (other.CompareTag(\"Player\")) Debug.Log(\"충돌 감지 성공!\");\n}", "author": "PixelKnight", "helpful_count": 88 }, { "engine": "Unity (물리/UI/셰이더)", "error_title": "UI 버튼(Button)이 마우스로 클릭해도 전혀 눌리지 않는 현상", "cause": "1) 씬에 EventSystem 오브젝트가 삭제되었거나 2) 버튼 위에 투명한 다른 UI Image/Panel(Raycast Target 체크됨)이 덮고 있어서 클릭을 가로챌 때 발생합니다.", "solution": "Hierarchy에 EventSystem이 있는지 확인하고, 버튼 앞을 가리는 배경/장식용 Image나 Text의 Inspector에서 [Raycast Target] 체크를 해제하세요.", "code_fix": "// 장식용 텍스트/이미지는 Inspector에서 Raycast Target 체크 해제!", "author": "Unity Doctor", "helpful_count": 73 }, { "engine": "Unity (물리/UI/셰이더)", "error_title": "셰이더/머티리얼이 분홍색(Magenta / Pink)으로 깨져서 보이는 현상", "cause": "Built-in 렌더 파이프라인용 에셋을 URP(Universal Render Pipeline) 프로젝트로 가져왔을 때 셰이더 호환이 깨져서 발생합니다.", "solution": "상단 메뉴 Window → Rendering → Render Pipeline Converter를 열고 [Built-in to URP → Material Upgrade]를 체크한 뒤 Initialize And Convert를 클릭하면 1초 만에 해결됩니다.", "code_fix": "// Window > Rendering > Render Pipeline Converter > Material Upgrade 실행", "author": "ShaderWizard", "helpful_count": 79 }, { "engine": "Unity (물리/UI/셰이더)", "error_title": "캐릭터 이동 시 화면이나 카메라가 미세하게 덜덜 떨리는 현상 (Camera Jitter)", "cause": "Rigidbody 물리 이동은 FixedUpdate에서 처리되는데 카메라가 일반 Update에서 따라가거나 Rigidbody Interpolation 설정이 꺼져 있을 때 발생합니다.", "solution": "1) 캐릭터 Rigidbody(2D)의 Interpolate 옵션을 [Interpolate]로 변경하고 2) 카메라 추적 코드는 Update() 대신 LateUpdate() 안에 작성하세요.", "code_fix": "void LateUpdate() {\n    transform.position = Vector3.Lerp(transform.position, target.position + offset, Time.deltaTime * 10f);\n}", "author": "PixelKnight", "helpful_count": 62 }, { "engine": "Unity (빌드/배포)", "error_title": "Android IL2CPP 빌드 실패 (Gradle build failed / NDK not found / CommandInvokationFailure)", "cause": "프로젝트 폴더 경로에 한글이나 공백이 들어있거나, Unity Hub의 Android SDK/NDK/JDK 경로가 꼬였을 때 발생합니다.", "solution": "1) 프로젝트 폴더 경로를 순수 영문(예: C:/Games/MyProject)으로 변경 2) Edit → Preferences → External Tools에서 Android SDK/NDK/JDK 체크를 껐다 켜서 리셋 3) Library/Bee 폴더 삭제 후 재빌드하세요.", "code_fix": "// 1순위 해결책: 프로젝트 상위 폴더 이름에 한글(예: 바탕화면, 새 폴더)이 있으면 영문 폴더로 이동!", "author": "PixelKnight", "helpful_count": 76 }, { "engine": "Unity (빌드/배포)", "error_title": "WebGL 빌드 후 브라우저에서 90%에서 멈추거나 Decompression Fallback 에러 발생", "cause": "웹 호스팅 서버가 Brotli/Gzip 압축 헤더를 지원하지 않는데 압축 설정이 켜져 있을 때 발생합니다.", "solution": "File → Build Settings → Player Settings → Publishing Settings에서 [Decompression Fallback]을 체크하거나, [Compression Format]을 Disabled로 변경 후 빌드하면 모든 웹 서버(Itch.io, Vercel, GitHub Pages)에서 100% 실행됩니다.", "code_fix": "// Player Settings > WebGL > Publishing Settings > Compression Format: Disabled 또는 Decompression Fallback 체크", "author": "Unity Doctor", "helpful_count": 67 }, { "engine": "Unreal 5", "error_title": "PackagingResults: Error: Unknown Cook Failure (ExitCode=25)", "cause": "삭제된 에셋을 참조하는 블루프린트 Redirector가 남아 있거나 컴파일 에러가 있는 노드가 남아 있을 때 발생합니다.", "solution": "Content 폴더 우클릭 → [Fix Up Redirectors] 실행 후 프로젝트 폴더의 Saved, Intermediate, DerivedDataCache 폴더를 지우고 다시 패키징하세요.", "code_fix": "// Output Log에서 빨간색 Error: 줄을 찾아 해당 블루프린트 재컴파일 및 저장", "author": "ShaderWizard", "helpful_count": 45 }, { "engine": "Godot 4", "error_title": "Invalid get index \"...\" (on base: \"Nil\" / \"null instance\") 및 한글 깨짐", "cause": "$NodePath 경로가 잘못되어 노드를 못 찾았거나(@onready 이전에 호출), 기본 폰트에 한글이 없을 때 발생합니다.", "solution": "노드를 참조할 때는 변수 앞에 @onready를 붙이거나 Scene Tree에서 노드를 Ctrl+드래그하여 정확한 %UniqueName 경로를 사용하세요.", "code_fix": "@onready var player_sprite: Sprite2D = $Sprite2D\n# _ready() 이후에 안전하게 접근 가능", "author": "GodotCrafter", "helpful_count": 44 }];
    for (const item of allSeeds) {
      insErr.run(item.engine, item.error_title, item.cause, item.solution, item.code_fix, item.author, item.helpful_count);
    }
  }
} catch (e) { console.error('error_wiki seed error', e); }

app.post('/api/errors/diagnose', async (req, res) => {
  const raw = String(req.body?.error_text || '').trim();
  if (!raw) return res.status(400).json({ error: 'error_text required' });
  const lower = raw.toLowerCase();

  // Extract script file and line number if present: e.g. Assets/Scripts/Player.cs(42,15)
  const fileMatch = raw.match(/([A-Za-z0-9_\/\\.-]+\.cs)\((\d+),\s*(\d+)\)/i);
  const fileInfo = fileMatch ? `📍 발생 위치: ${fileMatch[1]} 파일의 ${fileMatch[2]}번째 줄 (${fileMatch[3]}번째 글자 부근)\n` : '';

  // Match against our database first
  const allRows = db.prepare('SELECT * FROM error_wiki').all() as any[];
  for (const row of allRows) {
    const codeToken = row.error_title.split(':')[0].trim().toLowerCase();
    if (lower.includes(codeToken) || (codeToken.length > 4 && lower.includes(codeToken.slice(0, 8)))) {
      return res.json({
        matched: true,
        engine: row.engine,
        title: row.error_title,
        location: fileInfo,
        cause: row.cause,
        solution: row.solution,
        code_fix: row.code_fix
      });
    }
  }

  // Pattern-based universal Unity/C# diagnostic rules for ANY other error
  let cause = '스크립트 문법 오류, 컴포넌트 참조 누락, 또는 엔진 패키지/버전 호환성 충돌로 인해 발생한 오류입니다.';
  let solution = '1) 에러 메시지에 표시된 스크립트 파일과 줄 번호를 더블클릭해 오타나 null 참조를 확인하세요. 2) 패키지 업데이트 직후라면 Edit > Preferences > External Tools에서 프로젝트 파일(Regenerate project files)을 재생성하세요.';
  let code_fix = '// 콘솔창의 에러 줄을 더블클릭하면 정확한 문제 코드 위치로 이동합니다.';

  if (lower.includes('cs1002') || lower.includes('; expected')) {
    cause = 'C# 코드 줄 끝에 세미콜론(;)이 빠졌거나 괄호가 제대로 닫히지 않았습니다.';
    solution = '지적된 줄 번호(또는 바로 윗줄)의 맨 끝에 세미콜론(;)을 붙여주세요.';
    code_fix = 'int score = 100; // 줄 끝에 세미콜론(;) 필수!';
  } else if (lower.includes('cs1513') || lower.includes('} expected') || lower.includes('cs1525')) {
    cause = '중괄호 { } 또는 소괄호 ( )의 짝이 맞지 않아 문법 분석이 깨졌습니다.';
    solution = '함수나 if문, 클래스 맨 아래에 닫는 중괄호 } 가 빠지지 않았는지 확인하세요.';
    code_fix = 'void Update() { if (isReady) { Move(); } } // 중괄호 개수 확인!';
  } else if (lower.includes('sendmessage cannot be called') || lower.includes('onvalidate')) {
    cause = 'OnValidate()나 Awake() 도중에 오브젝트 활성화/파괴 또는 SendMessage를 호출해 Unity 내부 라이프사이클과 충돌했습니다.';
    solution = '해당 로직을 Start() 함수로 옮기거나 코루틴으로 1프레임 뒤에 실행하도록 변경하세요.';
    code_fix = 'void Start() { /* Awake/OnValidate 대신 Start에서 안전하게 초기화 */ }';
  } else if (lower.includes('tag:') && lower.includes('not defined')) {
    cause = 'CompareTag("...")에 적은 태그 이름이 Unity 에디터의 Tags & Layers 목록에 등록되어 있지 않습니다.';
    solution = 'Inspector 최상단 Tag 드롭다운 → [Add Tag...]를 눌러 해당 태그 이름을 대소문자까지 똑같이 등록하세요.';
    code_fix = '// Inspector > Tag > Add Tag에서 태그 먼저 생성 후 CompareTag 사용';
  } else if (lower.includes('missingcomponentexception')) {
    cause = '오브젝트에 해당 컴포넌트(Rigidbody, Animator, AudioSource 등)가 부착되어 있지 않은데 스크립트에서 접근했습니다.';
    solution = 'Inspector 하단 [Add Component] 버튼을 눌러 필요한 컴포넌트를 부착하거나 스크립트 상단에 [RequireComponent]를 추가하세요.';
    code_fix = '[RequireComponent(typeof(Rigidbody2D))] public class Player : MonoBehaviour { }';
  } else if (lower.includes('stackoverflow')) {
    cause = '함수가 자기 자신을 끝없이 호출(무한 재귀)하여 메모리가 초과되었습니다.';
    solution = '프로퍼티 getter/setter 안에서 자기 자신의 이름을 다시 호출하지 않았는지 확인하고 종료 조건을 추가하세요.';
    code_fix = 'private int _hp; public int Hp { get => _hp; set => _hp = value; }';
  } else if (lower.includes('keynotfound')) {
    cause = 'Dictionary에 존재하지 않는 키(Key)로 값을 꺼내려고 시도했습니다.';
    solution = 'dict[key] 대신 dict.TryGetValue(key, out var val)를 사용하면 에러 없이 안전하게 값을 꺼낼 수 있습니다.';
    code_fix = 'if (myDict.TryGetValue("sword", out var item)) { item.Use(); }';
  } else if (lower.includes('gradle') || lower.includes('duplicate class') || lower.includes('dex')) {
    cause = '안드로이드 플러그인(AdMob, Firebase 등) 간의 라이브러리 버전이 중복되거나 충돌했습니다.';
    solution = 'Assets → External Dependency Manager → Android Resolver → [Force Resolve]를 실행해 중복 라이브러리를 정리하세요.';
    code_fix = '// Android Resolver > Force Resolve 실행 또는 Custom Gradle Template 재설정';
  }

  res.json({
    matched: false,
    engine: 'Unity / C# 자동 진단',
    title: raw.slice(0, 140),
    location: fileInfo,
    cause,
    solution,
    code_fix
  });
});

app.get('/api/errors', (_req, res) => {
  const rows = db.prepare('SELECT * FROM error_wiki ORDER BY helpful_count DESC, id DESC LIMIT 100').all();
  res.json(rows);
});

app.get('/api/errors_legacy', (_req, res) => {
  const rows = db.prepare('SELECT * FROM error_wiki ORDER BY helpful_count DESC, id DESC LIMIT 40').all();
  res.json(rows);
});

app.post('/api/errors', (req, res) => {
  const { engine, error_title, cause, solution, code_fix, author } = req.body || {};
  if (!error_title || !solution) return res.status(400).json({ error: 'error_title and solution required' });
  db.prepare(
    'INSERT INTO error_wiki (engine, error_title, cause, solution, code_fix, author) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    String(engine || 'Unity').trim(),
    String(error_title).trim(),
    String(cause || '개발 중 자주 발생하는 설정/참조 오류').trim(),
    String(solution).trim(),
    code_fix ? String(code_fix).trim() : null,
    String(author || 'IndieDev').trim()
  );
  const rows = db.prepare('SELECT * FROM error_wiki ORDER BY helpful_count DESC, id DESC LIMIT 40').all();
  res.status(201).json(rows);
});

app.post('/api/errors/:id/helpful', (req, res) => {
  db.prepare('UPDATE error_wiki SET helpful_count = COALESCE(helpful_count, 0) + 1 WHERE id = ?').run(req.params.id);
  const row = db.prepare('SELECT helpful_count FROM error_wiki WHERE id = ?').get(req.params.id) as any;
  res.json({ helpful_count: row?.helpful_count || 1 });
});

app.get('/api/showcases', (_req, res) => {
  const rows = db.prepare('SELECT * FROM game_showcases ORDER BY id DESC LIMIT 30').all();
  res.json(rows);
});

app.post('/api/showcases', (req, res) => {
  const { title, developer, engine, homepage_url, thumbnail_url, description } = req.body || {};
  if (!title || !homepage_url) return res.status(400).json({ error: 'title and homepage_url required' });
  db.prepare(
    'INSERT INTO game_showcases (title, developer, engine, homepage_url, thumbnail_url, description) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    String(title).trim(),
    String(developer || 'Indie Creator').trim(),
    String(engine || 'Unity').trim(),
    String(homepage_url).trim(),
    thumbnail_url ? String(thumbnail_url).trim() : '',
    String(description || '').trim()
  );
  pingIndexNow().catch(() => { });
  const rows = db.prepare('SELECT * FROM game_showcases ORDER BY id DESC LIMIT 30').all();
  res.status(201).json(rows);
});

app.post('/api/showcases/:id/visit', (req, res) => {
  db.prepare('UPDATE game_showcases SET plays = COALESCE(plays, 0) + 1 WHERE id = ?').run(req.params.id);
  const row = db.prepare('SELECT plays FROM game_showcases WHERE id = ?').get(req.params.id) as any;
  res.json({ plays: row?.plays || 1 });
});

app.post('/admin/delete-showcase/:id', (req, res) => {
  db.prepare('DELETE FROM game_showcases WHERE id = ?').run(req.params.id);
  res.redirect('/admin');
});

try { db.exec("ALTER TABLE shoutbox ADD COLUMN role TEXT DEFAULT 'DEV';"); } catch { }

const shoutboxSseClients = new Set<express.Response>();
const ALLOWED_CHAT_ROLES = new Set(['Unity', 'Unreal', 'Godot', 'C#', 'VFX', 'ART', 'SFX', 'DEV']);

const getLatestShoutboxItems = () =>
  db.prepare("SELECT id, nickname, message, COALESCE(role, 'DEV') as role, created_at FROM shoutbox ORDER BY id DESC LIMIT 20").all();

const broadcastShoutboxEvent = (payload: any) => {
  const frame = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of Array.from(shoutboxSseClients)) {
    try {
      client.write(frame);
    } catch {
      shoutboxSseClients.delete(client);
    }
  }
};

app.get('/api/shoutbox/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  (res as any).flushHeaders?.();

  shoutboxSseClients.add(res);
  const items = getLatestShoutboxItems();
  try {
    res.write(`data: ${JSON.stringify({ type: 'init', onlineCount: shoutboxSseClients.size, items })}\n\n`);
  } catch { }

  broadcastShoutboxEvent({ type: 'presence', onlineCount: shoutboxSseClients.size });

  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(heartbeat);
      shoutboxSseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    shoutboxSseClients.delete(res);
    broadcastShoutboxEvent({ type: 'presence', onlineCount: Math.max(1, shoutboxSseClients.size) });
  });
});

app.get('/api/shoutbox', (_req, res) => {
  res.json(getLatestShoutboxItems());
});

app.post('/api/shoutbox', (req, res) => {
  const nickname = String(req.body?.nickname || '익명 개발자').trim().slice(0, 24) || '익명 개발자';
  const message = String(req.body?.message || '').trim().slice(0, 140);
  const rawRole = String(req.body?.role || 'DEV').trim();
  const role = ALLOWED_CHAT_ROLES.has(rawRole) ? rawRole : 'DEV';
  if (!message) return res.status(400).json({ error: 'message required' });
  db.prepare('INSERT INTO shoutbox (nickname, message, role) VALUES (?, ?, ?)').run(nickname, message, role);
  const items = getLatestShoutboxItems();
  broadcastShoutboxEvent({ type: 'message', onlineCount: Math.max(1, shoutboxSseClients.size), items });
  res.status(201).json(items);
});

const setSetting = (key: string, value: string) => {
  db.prepare('INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)').run(key, value);
};

app.get('/rss.xml', (_req, res) => {
  const posts = db.prepare('SELECT id, title, content, created_at FROM devlogs ORDER BY id DESC LIMIT 30').all() as any[];
  const esc = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const itemsXml = posts.map(p => `
    <item>
      <title>${esc(p.title)}</title>
      <link>https://gamedev-platform-expo-client.vercel.app/?devlog=${p.id}</link>
      <guid>https://gamedev-platform-expo-client.vercel.app/?devlog=${p.id}</guid>
      <description>${esc((p.content || '').slice(0, 200))}</description>
    </item>`).join('');
  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
  res.send(`<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0">
<channel>
  <title>DevGround - 인디 게임 개발자 개발일지 &amp; 무료 에셋 허브</title>
  <link>https://gamedev-platform-expo-client.vercel.app/</link>
  <description>인디 게임 개발자들의 실시간 개발일지(DevLog) 및 에셋 공유 플랫폼</description>
  <language>ko</language>${itemsXml}
</channel>
</rss>`);
});

app.get('/sitemap.xml', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const posts = db.prepare('SELECT id FROM devlogs ORDER BY id DESC LIMIT 100').all() as any[];
  const assets = db.prepare('SELECT id FROM assets ORDER BY id DESC LIMIT 100').all() as any[];
  const urls = [
    `<url><loc>https://gamedev-platform-expo-client.vercel.app/</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    `<url><loc>https://gamedev-platform-expo-client.vercel.app/indie-game-community.html</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.95</priority></url>`,
    `<url><loc>https://gamedev-platform-expo-client.vercel.app/free-game-assets.html</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.95</priority></url>`,
    `<url><loc>https://gamedev-platform-expo-client.vercel.app/game-devlog-showcase.html</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.95</priority></url>`,
    `<url><loc>https://gamedev-platform-expo-client.vercel.app/arcade.html</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>`,
    ...posts.map(p => `<url><loc>https://gamedev-platform-expo-client.vercel.app/?devlog=${p.id}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.85</priority></url>`),
    ...assets.map(a => `<url><loc>https://gamedev-platform-expo-client.vercel.app/?asset=${a.id}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.85</priority></url>`)
  ].join('');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
});

app.get('/api/leaderboard', (_req, res) => {
  const creators = db.prepare(`
    SELECT u.username, COALESCE(u.engine, 'Unity') as engine, COALESCE(u.bio, '') as bio,
      (SELECT COUNT(*) FROM devlogs d WHERE d.user_id = u.id) as devlog_count,
      (SELECT COUNT(*) FROM assets a WHERE a.user_id = u.id) as asset_count,
      COALESCE((SELECT SUM(likes) FROM devlogs d WHERE d.user_id = u.id), 0) +
      COALESCE((SELECT SUM(likes) FROM assets a WHERE a.user_id = u.id), 0) as total_likes
    FROM users u
    ORDER BY total_likes DESC, devlog_count DESC
    LIMIT 10
  `).all();
  res.json(creators);
});

app.get('/api/system-status', (req, res) => {
  const todayKey = 'visits_' + new Date().toISOString().slice(0, 10);
  const countVisit = req.query.track !== '0';
  const prevTotal = Number(getSetting('total_visits', '0')) || 0;
  const prevToday = Number(getSetting(todayKey, '0')) || 0;
  const total_visits = countVisit ? prevTotal + 1 : prevTotal;
  const today_visits = countVisit ? prevToday + 1 : prevToday;
  if (countVisit) {
    setSetting('total_visits', String(total_visits));
    setSetting(todayKey, String(today_visits));
  }
  const maintenance = getSetting('maintenance_mode', '0') === '1';
  const message = getSetting('maintenance_message', '🚧 현재 서버 점검 및 업데이트가 진행 중입니다. 잠시 후 다시 접속해 주세요.');
  const notice_active = getSetting('notice_active', '1') === '1';
  const notice_message = getSetting('notice_message', '📢 [공지] 인디게임 데모 플레이 링크 공유 및 팀원 모집 기능이 업데이트되었습니다!');
  const popup_active = getSetting('popup_active', '1') === '1';
  const popup_title = getSetting('popup_title', "🎉 오늘의 업데이트 안내 (v1.3.0 대규모 업데이트)");
  const popup_content = getSetting('popup_content', "🎮 개발일지 [데모 게임 플레이하기] 직통 버튼 & 🤝 #팀원모집 전용 필터 추가\n👤 작성자 닉네임 클릭 시 개발자 포트폴리오(Steam · GitHub · Itch.io) 팝업 열람\n▶️ 개발일지 본문 유튜브(YouTube) 영상 바로 재생 & 💻 코드 블록 복사 기능 추가\n🔥 인기 개발일지 TOP 3 배너 및 👁️ 실시간 조회수 · 📥 에셋 다운로드 수 집계 적용\n⭐ 관심있는 개발일지/에셋 찜하기(북마크) 및 🔗 카카오톡/디스코드 공유 카드 지원");
  res.json({ maintenance, message, notice_active, notice_message, popup_active, popup_title, popup_content, today_visits, total_visits });
});

app.post('/admin/popup', express.urlencoded({ extended: true }), (req, res) => {
  const active = req.body?.active === '1' ? '1' : '0';
  const title = (req.body?.title || "🎉 오늘의 업데이트 안내 (v1.3.0 대규모 업데이트)").trim();
  const content = (req.body?.content || "🎮 개발일지 [데모 게임 플레이하기] 직통 버튼 & 🤝 #팀원모집 전용 필터 추가\n👤 작성자 닉네임 클릭 시 개발자 포트폴리오(Steam · GitHub · Itch.io) 팝업 열람\n▶️ 개발일지 본문 유튜브(YouTube) 영상 바로 재생 & 💻 코드 블록 복사 기능 추가\n🔥 인기 개발일지 TOP 3 배너 및 👁️ 실시간 조회수 · 📥 에셋 다운로드 수 집계 적용\n⭐ 관심있는 개발일지/에셋 찜하기(북마크) 및 🔗 카카오톡/디스코드 공유 카드 지원").trim();
  setSetting('popup_active', active);
  setSetting('popup_title', title);
  setSetting('popup_content', content);
  res.redirect('/admin');
});

app.post('/admin/notice', express.urlencoded({ extended: true }), (req, res) => {
  const active = req.body?.active === '1' ? '1' : '0';
  const message = (req.body?.message || '📢 [공지] 인디게임 데모 플레이 링크 공유 및 팀원 모집 기능이 업데이트되었습니다!').trim();
  setSetting('notice_active', active);
  setSetting('notice_message', message);
  res.redirect('/admin');
});

app.post('/admin/maintenance', express.urlencoded({ extended: true }), (req, res) => {
  const mode = req.body?.mode === '1' ? '1' : '0';
  const message = (req.body?.message || '🚧 현재 서버 점검 및 업데이트가 진행 중입니다. 잠시 후 다시 접속해 주세요.').trim();
  setSetting('maintenance_mode', mode);
  setSetting('maintenance_message', message);
  res.redirect('/admin');
});

app.post('/admin/pin-devlog/:id', (req, res) => {
  const id = req.params.id;
  const row = db.prepare('SELECT is_pinned FROM devlogs WHERE id = ?').get(id) as any;
  const next = row && row.is_pinned ? 0 : 1;
  db.prepare('UPDATE devlogs SET is_pinned = ? WHERE id = ?').run(next, id);
  res.redirect('/admin');
});

app.post('/admin/delete-devlog/:id', (req, res) => {
  const id = req.params.id;
  db.prepare('DELETE FROM comments WHERE devlog_id = ?').run(id);
  db.prepare('DELETE FROM devlog_likes WHERE devlog_id = ?').run(id);
  db.prepare('DELETE FROM devlogs WHERE id = ?').run(id);
  res.redirect('/admin');
});

app.post('/admin/delete-asset/:id', (req, res) => {
  const id = req.params.id;
  db.prepare('DELETE FROM asset_feedbacks WHERE asset_id = ?').run(id);
  db.prepare('DELETE FROM asset_likes WHERE asset_id = ?').run(id);
  db.prepare('DELETE FROM assets WHERE id = ?').run(id);
  res.redirect('/admin');
});

app.post('/admin/delete-comment/:id', (req, res) => {
  db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
  res.redirect('/admin');
});

app.post('/admin/delete-feedback/:id', (req, res) => {
  db.prepare('DELETE FROM asset_feedbacks WHERE id = ?').run(req.params.id);
  res.redirect('/admin');
});

app.post('/admin/delete-shout/:id', (req, res) => {
  db.prepare('DELETE FROM shoutbox WHERE id = ?').run(req.params.id);
  res.redirect('/admin');
});


const pingIndexNow = async () => {
  try {
    await axios.post('https://api.indexnow.org/indexnow', {
      host: 'gamedev-platform-expo-client.vercel.app',
      key: '4d8f9a2b7c1e6f3a9d0b5e8c2a4f7d1e',
      keyLocation: 'https://gamedev-platform-expo-client.vercel.app/4d8f9a2b7c1e6f3a9d0b5e8c2a4f7d1e.txt',
      urlList: [
        'https://gamedev-platform-expo-client.vercel.app/',
        'https://gamedev-platform-expo-client.vercel.app/?devlog=1',
        'https://gamedev-platform-expo-client.vercel.app/?devlog=2',
        'https://gamedev-platform-expo-client.vercel.app/?devlog=3',
        'https://gamedev-platform-expo-client.vercel.app/?asset=1'
      ]
    });
  } catch { }
};

app.post('/admin/ping-global-seo', async (_req, res) => {
  await pingIndexNow();
  res.redirect('/admin');
});

app.post('/admin/reset-visits', (_req, res) => {
  db.prepare('UPDATE devlogs SET views = 0 WHERE views >= 40').run();
  db.prepare('UPDATE assets SET downloads = 0 WHERE downloads >= 12').run();
  const todayKey = 'visits_' + new Date().toISOString().slice(0, 10);
  setSetting('total_visits', '0');
  setSetting(todayKey, '0');
  res.redirect('/admin');
});

app.get('/admin/backup.sqlite', (_req, res) => {
  res.download('database.sqlite', 'database.sqlite');
});

app.get('/admin', (_req, res) => {
  const totalDevlogs = (db.prepare('SELECT COUNT(*) as count FROM devlogs').get() as any).count;
  const totalAssets = (db.prepare('SELECT COUNT(*) as count FROM assets').get() as any).count;
  const totalComments = (db.prepare('SELECT COUNT(*) as count FROM comments').get() as any).count;
  const todayKey = 'visits_' + new Date().toISOString().slice(0, 10);
  const todayVisits = Number(getSetting(todayKey, '0')) || 0;
  const totalVisits = Number(getSetting('total_visits', '0')) || 0;
  const isMaintenance = getSetting('maintenance_mode', '0') === '1';
  const isPopupActive = getSetting('popup_active', '1') === '1';
  const popupTitle = getSetting('popup_title', "🎉 오늘의 업데이트 안내 (v1.3.0 대규모 업데이트)");
  const popupContent = getSetting('popup_content', "🎮 개발일지 [데모 게임 플레이하기] 직통 버튼 & 🤝 #팀원모집 전용 필터 추가\n👤 작성자 닉네임 클릭 시 개발자 포트폴리오(Steam · GitHub · Itch.io) 팝업 열람\n▶️ 개발일지 본문 유튜브(YouTube) 영상 바로 재생 & 💻 코드 블록 복사 기능 추가\n🔥 인기 개발일지 TOP 3 배너 및 👁️ 실시간 조회수 · 📥 에셋 다운로드 수 집계 적용\n⭐ 관심있는 개발일지/에셋 찜하기(북마크) 및 🔗 카카오톡/디스코드 공유 카드 지원");
  const isNoticeActive = getSetting('notice_active', '1') === '1';
  const noticeMsg = getSetting('notice_message', '📢 [공지] 인디게임 데모 플레이 링크 공유 및 팀원 모집 기능이 업데이트되었습니다!');
  const maintenanceMsg = getSetting('maintenance_message', '🚧 현재 서버 점검 및 업데이트가 진행 중입니다. 잠시 후 다시 접속해 주세요.');

  const users = db.prepare(`
    SELECT u.id, u.username, u.email, u.created_at, u.password,
      COALESCE(o.provider, CASE WHEN u.password = 'devground_seed' THEN 'sample' ELSE 'local' END) as login_type,
      (SELECT COUNT(*) FROM devlogs d WHERE d.user_id = u.id) as devlog_count,
      (SELECT COUNT(*) FROM assets a WHERE a.user_id = u.id) as asset_count
    FROM users u
    LEFT JOIN oauth_accounts o ON o.user_id = u.id
    ORDER BY u.id DESC
  `).all() as any[];

  const realUsersCount = users.filter(u => u.login_type !== 'sample').length;
  const adminDevlogs = db.prepare('SELECT d.id, d.title, d.likes, d.is_pinned, d.created_at, u.username as author FROM devlogs d LEFT JOIN users u ON d.user_id = u.id ORDER BY COALESCE(d.is_pinned, 0) DESC, d.id DESC LIMIT 30').all() as any[];
  const adminAssets = db.prepare('SELECT a.id, a.title, a.category, a.likes, a.created_at, u.username as author FROM assets a LEFT JOIN users u ON a.user_id = u.id ORDER BY a.id DESC LIMIT 30').all() as any[];
  const adminComments = db.prepare('SELECT c.id, c.content, c.devlog_id, c.created_at, u.username as author FROM comments c LEFT JOIN users u ON c.user_id = u.id ORDER BY c.id DESC LIMIT 20').all() as any[];
  const adminShouts = db.prepare('SELECT id, nickname, message, created_at FROM shoutbox ORDER BY id DESC LIMIT 15').all() as any[];
  const adminShowcases = db.prepare('SELECT id, title, developer, engine, homepage_url, plays FROM game_showcases ORDER BY id DESC LIMIT 30').all() as any[];
  const adminReports = db.prepare('SELECT * FROM reports ORDER BY id DESC LIMIT 20').all() as any[];
  const reportsRowsHtml = adminReports.map(r => `
    <tr>
      <td>#${r.id}</td>
      <td><span class="badge local">${r.target_type} #${r.target_id}</span></td>
      <td>${r.target_author || '-'}</td>
      <td>${r.reason}</td>
      <td>${r.reporter}</td>
      <td>
        <form method="POST" action="/admin/delete-report/${r.id}" style="margin:0;">
          <button type="submit" class="btn btn-danger" style="padding:5px 10px;font-size:11px;">✅ 처리완료(삭제)</button>
        </form>
      </td>
    </tr>
  `).join('');

  const showcasesRowsHtml = adminShowcases.map(g => `
    <tr>
      <td>#${g.id}</td>
      <td><span class="badge local">${g.engine}</span></td>
      <td><a href="${g.homepage_url}" target="_blank"><strong>${g.title}</strong> ↗</a></td>
      <td>${g.developer}</td>
      <td>👁️ ${g.plays || 0}회</td>
      <td>
        <form method="POST" action="/admin/delete-showcase/${g.id}" style="margin:0;">
          <button type="submit" class="btn btn-danger" style="padding:5px 10px;font-size:11px;">🗑️ 삭제</button>
        </form>
      </td>
    </tr>
  `).join('');

  const commentsRowsHtml = adminComments.map(c => `
    <tr>
      <td>#${c.id}</td>
      <td>${c.author || 'Anonymous'}</td>
      <td><a href="https://gamedev-platform-expo-client.vercel.app/?devlog=${c.devlog_id}" target="_blank">${c.content} ↗</a></td>
      <td>
        <form method="POST" action="/admin/delete-comment/${c.id}" style="margin:0;">
          <button type="submit" class="btn btn-danger" style="padding:5px 10px;font-size:11px;">🗑️ 삭제</button>
        </form>
      </td>
    </tr>
  `).join('');

  const shoutsRowsHtml = adminShouts.map(s => `
    <tr>
      <td>#${s.id}</td>
      <td><strong>${s.nickname}</strong></td>
      <td>${s.message}</td>
      <td>
        <form method="POST" action="/admin/delete-shout/${s.id}" style="margin:0;">
          <button type="submit" class="btn btn-danger" style="padding:5px 10px;font-size:11px;">🗑️ 삭제</button>
        </form>
      </td>
    </tr>
  `).join('');

  const devlogsRowsHtml = adminDevlogs.map(d => `
    <tr>
      <td>#${d.id}</td>
      <td><a href="https://gamedev-platform-expo-client.vercel.app/?devlog=${d.id}" target="_blank"><strong>${d.title}</strong> ↗</a></td>
      <td>${d.author || 'Anonymous'}</td>
      <td>❤️ ${d.likes || 0}</td>
      <td style="display:flex;gap:6px;">
        <form method="POST" action="/admin/pin-devlog/${d.id}" style="margin:0;">
          <button type="submit" class="btn ${d.is_pinned ? 'btn-success' : 'btn-outline'}" style="padding:5px 10px;font-size:11px;">${d.is_pinned ? '📌 고정중(해제)' : '📌 상단고정'}</button>
        </form>
        <form method="POST" action="/admin/delete-devlog/${d.id}" style="margin:0;">
          <button type="submit" class="btn btn-danger" style="padding:5px 10px;font-size:11px;">🗑️ 삭제</button>
        </form>
      </td>
    </tr>
  `).join('');

  const assetsRowsHtml = adminAssets.map(a => `
    <tr>
      <td>#${a.id}</td>
      <td><span class="badge local">${a.category}</span></td>
      <td><a href="https://gamedev-platform-expo-client.vercel.app/?asset=${a.id}" target="_blank"><strong>${a.title}</strong> ↗</a></td>
      <td>${a.author || 'Anonymous'}</td>
      <td>❤️ ${a.likes || 0}</td>
      <td>
        <form method="POST" action="/admin/delete-asset/${a.id}" style="margin:0;">
          <button type="submit" class="btn btn-danger" style="padding:5px 10px;font-size:11px;">🗑️ 삭제</button>
        </form>
      </td>
    </tr>
  `).join('');

  const rowsHtml = users.map(u => `
    <tr>
      <td>#${u.id}</td>
      <td><strong>${u.username}</strong></td>
      <td><span class="badge ${u.login_type}">${u.login_type === 'sample' ? 'SAMPLE (예시)' : u.login_type.toUpperCase()}</span></td>
      <td>${u.devlog_count}개</td>
      <td>${u.asset_count}개</td>
      <td>${u.created_at || '-'}</td>
    </tr>
  `).join('');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>DevGround 관리자 대시보드 (이용자 현황 & 서버 관리)</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 32px; }
    .container { max-width: 960px; margin: 0 auto; }
    .top-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 8px; }
    h1 { font-size: 26px; margin: 0; }
    .sub { color: #94a3b8; margin-bottom: 24px; font-size: 14px; }
    .btn { background: #38bdf8; color: #0f172a; padding: 10px 16px; border-radius: 10px; font-weight: 800; font-size: 13px; text-decoration: none; border: none; cursor: pointer; display: inline-block; }
    .btn-danger { background: #ef4444; color: #fff; }
    .btn-success { background: #10b981; color: #0f172a; }
    .btn-outline { background: #1e293b; color: #f8fafc; border: 1px solid #334155; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 20px; }
    .card-label { color: #94a3b8; font-size: 13px; font-weight: 600; }
    .card-val { font-size: 32px; font-weight: 800; color: #38bdf8; margin-top: 6px; }
    .panel { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 20px; margin-bottom: 24px; }
    .panel h2 { margin-top: 0; font-size: 18px; margin-bottom: 12px; }
    .links-grid { display: flex; flex-wrap: wrap; gap: 10px; }
    .input-text { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; font-size: 14px; margin: 10px 0; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 14px; overflow: hidden; border: 1px solid #334155; }
    th, td { padding: 14px 16px; text-align: left; border-bottom: 1px solid #334155; font-size: 14px; }
    th { background: #0f172a; color: #94a3b8; font-weight: 700; }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .badge.kakao { background: #FEE500; color: #000; }
    .badge.naver { background: #03C75A; color: #fff; }
    .badge.local { background: #38bdf8; color: #0f172a; }
    .badge.sample { background: #334155; color: #94a3b8; }
    a { color: #38bdf8; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="top-row">
      <h1>📊 DevGround 실시간 이용자 현황 & 서버 관리</h1>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a class="btn btn-success" href="/admin/export.csv">📊 회원·통계 엑셀(CSV) 다운로드</a>
        <a class="btn btn-outline" href="/admin/export.json">📄 전체 데이터 JSON 다운로드</a>
        <a class="btn" href="/admin/backup.sqlite">📥 DB 원본 백업 (.sqlite)</a>
      </div>
    </div>
    <div class="sub">새로고침(F5)하면 실시간 가입자 및 게시글 통계를 확인할 수 있습니다. | <a href="https://gamedev-platform-expo-client.vercel.app" target="_blank">서비스 바로가기 ↗</a></div>

    <div class="panel">
      <h2>🛠️ 홈페이지 점검 모드 (Maintenance Mode) 제어 — 현재 상태: <span style="color:${isMaintenance ? '#ef4444' : '#10b981'}">${isMaintenance ? '🚧 점검 중 (ON)' : '✅ 정상 운영 중 (OFF)'}</span></h2>
      <form method="POST" action="/admin/maintenance">
        <input type="hidden" name="mode" value="${isMaintenance ? '0' : '1'}" />
        <label style="font-size:13px;color:#94a3b8;">점검 시 홈페이지 상단에 표시할 안내 문구:</label>
        <input class="input-text" type="text" name="message" value="${maintenanceMsg.replace(/"/g, '&quot;')}" />
        <button type="submit" class="btn ${isMaintenance ? 'btn-success' : 'btn-danger'}">
          ${isMaintenance ? '✅ 점검 해제하고 정상 운영으로 전환' : '🚧 서버 점검 모드 켜기 (홈페이지에 점검 배너 표시)'}
        </button>
      </form>
    </div>

    <div class="panel">
      <h2>🎉 홈페이지 '오늘의 업데이트' 팝업 제어 — 현재 상태: <span style="color:${isPopupActive ? '#10b981' : '#94a3b8'}">${isPopupActive ? '✅ 팝업 노출 중 (ON)' : '🔕 숨김 (OFF)'}</span></h2>
      <form method="POST" action="/admin/popup">
        <input type="hidden" name="active" value="${isPopupActive ? '0' : '1'}" />
        <label style="font-size:13px;color:#94a3b8;">팝업 제목:</label>
        <input class="input-text" type="text" name="title" value="${popupTitle.replace(/"/g, '&quot;')}" />
        <label style="font-size:13px;color:#94a3b8;">업데이트 항목 (줄바꿈으로 구분):</label>
        <textarea class="input-text" name="content" rows="5">${popupContent.replace(/</g, '&lt;')}</textarea>
        <button type="submit" class="btn ${isPopupActive ? 'btn-outline' : 'btn-success'}">
          ${isPopupActive ? '🔕 업데이트 팝업 끄기 (OFF)' : '🎉 업데이트 팝업 띄우기 (ON)'}
        </button>
        <button type="submit" name="active" value="1" class="btn" style="margin-left:8px;">💾 내용 저장 & 팝업 유지</button>
      </form>
    </div>

    <div class="panel">
      <h2>📢 홈페이지 상단 전체 공지사항 (Notice) 배너 제어 — 현재 상태: <span style="color:${isNoticeActive ? '#38bdf8' : '#94a3b8'}">${isNoticeActive ? '🔔 공지 노출 중 (ON)' : '🔕 숨김 (OFF)'}</span></h2>
      <form method="POST" action="/admin/notice">
        <input type="hidden" name="active" value="${isNoticeActive ? '0' : '1'}" />
        <label style="font-size:13px;color:#94a3b8;">홈페이지 상단에 띄울 전체 공지 문구:</label>
        <input class="input-text" type="text" name="message" value="${noticeMsg.replace(/"/g, '&quot;')}" />
        <button type="submit" class="btn ${isNoticeActive ? 'btn-outline' : 'btn-success'}">
          ${isNoticeActive ? '🔕 공지사항 배너 내리기 (OFF)' : '🔔 공지사항 배너 띄우기 (ON)'}
        </button>
      </form>
    </div>

    <div class="panel">
      <h2>📢 원클릭 홍보 문구 복사 & 구글 검색 노출 실시간 확인</h2>
      <textarea id="promoBox" class="input-text" rows="5" readonly>🎮 인디 게임 개발자 개발일지 & 무료 에셋 공유 커뮤니티 [DevGround] 오픈!
설치·로그인 없이 Unity / Unreal / Godot 개발일지(DevLog)와 2D·3D·Audio 무료 에셋을 바로 구경하고 피드백을 나눠보세요!
👉 바로가기: https://gamedev-platform-expo-client.vercel.app/</textarea>
      <textarea id="promoBoxEn" class="input-text" rows="4" readonly>🎮 [DevGround] Free Indie Game DevLog & Asset Sharing Hub is Live!
Share your Unity / Unreal / Godot DevLogs, playable web demos, and free 2D/3D/Audio assets — no login required to browse!
👉 Try it now: https://gamedev-platform-expo-client.vercel.app/</textarea>
      <div class="links-grid">
        <button type="button" class="btn" onclick="navigator.clipboard.writeText(document.getElementById('promoBox').value); this.innerText='✅ 한국어 홍보 문구 복사됨!'; setTimeout(()=>this.innerText='🇰🇷 한국어 홍보 문구 복사', 2000);">🇰🇷 한국어 홍보 문구 복사</button>
        <button type="button" class="btn btn-success" onclick="navigator.clipboard.writeText(document.getElementById('promoBoxEn').value); this.innerText='✅ English Promo Copied!'; setTimeout(()=>this.innerText='🇺🇸 해외(영문) 홍보 문구 복사', 2000);">🇺🇸 해외(영문) 홍보 문구 복사</button>
        <form method="POST" action="/admin/ping-global-seo" style="margin:0;display:inline;">
          <button type="submit" class="btn btn-outline">🌍 해외 검색엔진(Bing·Yahoo·DuckDuckGo) 즉시 색인 전송</button>
        </form>
        <a class="btn btn-outline" href="https://www.google.com/search?q=site:gamedev-platform-expo-client.vercel.app" target="_blank">🔎 구글 도메인 등록(site:) 실시간 검색 ↗</a>
        <a class="btn btn-outline" href="https://www.google.com/search?q=DevGround+%EA%B2%8C%EC%9E%84+%EA%B0%9C%EB%B0%9C%EC%9E%90+%EC%BB%A4%EB%AE%A4%EB%8B%88%ED%8B%B0" target="_blank">🔎 구글 키워드 검색 결과 확인 ↗</a>
      </div>
    </div>

    <div class="panel">
      <h2>🌐 배포 · 검색엔진(SEO) · 클라우드 통합 관리 바로가기</h2>
      <div class="links-grid">
        <a class="btn btn-outline" href="https://gamedev-platform-expo-client.vercel.app" target="_blank">🌐 공식 웹앱 열기 ↗</a>
        <a class="btn btn-outline" href="https://search.google.com/search-console/inspect?resource_id=https%3A%2F%2Fgamedev-platform-expo-client.vercel.app%2F&id=PfCul0SZcMUaqlf7hVYiIQ&alt_id=Ds96KPGXgnE7o9nFk7hFyw" target="_blank">🔍 Google Search Console (색인/URL 검사) ↗</a>
        <a class="btn btn-outline" href="https://dashboard.render.com/web/srv-db8argvavr4c73arnk0g" target="_blank">⚡ Render 백엔드 서버 관리 ↗</a>
        <a class="btn btn-outline" href="https://github.com/youminan200/gamedev-platform/actions" target="_blank">🛡️ GitHub 24/7 자동 점검 리포트 ↗</a>
      </div>
    </div>

    <div class="cards">
      <div class="card"><div class="card-label">📈 오늘 방문 / 누적 방문</div><div class="card-val">${todayVisits} / ${totalVisits}</div></div>
      <div class="card"><div class="card-label">👥 실제 가입 회원</div><div class="card-val">${realUsersCount}명</div></div>
      <div class="card"><div class="card-label">📜 등록된 개발일지</div><div class="card-val">${totalDevlogs}개</div></div>
      <div class="card"><div class="card-label">🎨 공유된 에셋</div><div class="card-val">${totalAssets}개</div></div>
      <div class="card"><div class="card-label">💬 전체 피드백 댓글</div><div class="card-val">${totalComments}개</div></div>
    </div>
    <h2>전체 계정 목록 (실제 회원 ${realUsersCount}명 + 예시 계정 ${users.length - realUsersCount}명)</h2>
    <table>
      <thead>
        <tr><th>ID</th><th>닉네임(아이디)</th><th>구분</th><th>작성 개발일지</th><th>등록 에셋</th><th>가입 일시(UTC)</th></tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <h2 style="margin-top:32px;">🕹️ 인디게임 홈페이지 홍보관 관리 (${adminShowcases.length}개)</h2>
    <table>
      <thead>
        <tr><th>ID</th><th>엔진</th><th>게임 제목 (클릭 시 사이트 열기)</th><th>개발자</th><th>방문수</th><th>관리</th></tr>
      </thead>
      <tbody>${showcasesRowsHtml}</tbody>
    </table>

    <h2 style="margin-top:32px;">📜 등록된 개발일지 관리 (최근 ${adminDevlogs.length}개)</h2>
    <table>
      <thead>
        <tr><th>ID</th><th>제목 (클릭 시 열람)</th><th>작성자</th><th>좋아요</th><th>관리</th></tr>
      </thead>
      <tbody>${devlogsRowsHtml}</tbody>
    </table>

    <h2 style="margin-top:32px;">🎨 공유된 에셋 관리 (최근 ${adminAssets.length}개)</h2>
    <table>
      <thead>
        <tr><th>ID</th><th>분류</th><th>제목 (클릭 시 열람)</th><th>작성자</th><th>좋아요</th><th>관리</th></tr>
      </thead>
      <tbody>${assetsRowsHtml}</tbody>
    </table>

    <h2 style="margin-top:32px;">💬 최근 댓글 관리 (${adminComments.length}개)</h2>
    <table>
      <thead>
        <tr><th>ID</th><th>작성자</th><th>댓글 내용 (클릭 시 원문 이동)</th><th>관리</th></tr>
      </thead>
      <tbody>${commentsRowsHtml}</tbody>
    </table>

    <h2 style="margin-top:32px;">🚨 스토어 규정 준수: 신고 접수 내역 관리 (${adminReports.length}건)</h2>
    <table>
      <thead>
        <tr><th>ID</th><th>대상</th><th>작성자</th><th>신고 사유</th><th>신고자</th><th>관리</th></tr>
      </thead>
      <tbody>${reportsRowsHtml || '<tr><td colspan="6">접수된 신고가 없습니다.</td></tr>'}</tbody>
    </table>

    <h2 style="margin-top:32px;">⚡ 실시간 한줄 응원톡 관리 (${adminShouts.length}개)</h2>
    <table>
      <thead>
        <tr><th>ID</th><th>닉네임</th><th>메시지</th><th>관리</th></tr>
      </thead>
      <tbody>${shoutsRowsHtml}</tbody>
    </table>
  </div>
</body>
</html>`);
});

// Middleware
export const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token == null) return res.status(401).json({ error: 'Token required' });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

export const optionalAuthenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (!err) req.user = user;
      next();
    });
  } else {
    next();
  }
};

const generateToken = (user: any) => {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
};

const hashPassword = (raw: string): string => {
  const input = String(raw || '');
  if (input.startsWith('scrypt$')) return input;
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(input, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
};

const verifyPassword = (raw: string, stored: string): boolean => {
  const input = String(raw || '');
  const saved = String(stored || '');
  if (!saved) return false;
  if (saved.startsWith('scrypt$')) {
    const parts = saved.split('$');
    if (parts.length !== 3) return false;
    const [, salt, hexKey] = parts;
    const derived = crypto.scryptSync(input, salt, 32);
    const savedBuf = Buffer.from(hexKey, 'hex');
    if (derived.length !== savedBuf.length) return false;
    return crypto.timingSafeEqual(derived, savedBuf);
  }
  return input === saved;
};

const authRateStore = new Map<string, number[]>();
const checkAuthRateLimit = (ip: string): boolean => {
  const now = Date.now();
  const cutoff = now - 10 * 60 * 1000;
  const recent = (authRateStore.get(ip) || []).filter((ts) => ts > cutoff);
  if (recent.length >= 20) {
    authRateStore.set(ip, recent);
    return false;
  }
  recent.push(now);
  authRateStore.set(ip, recent);
  return true;
};

// Authentication Routes (Local)
app.post('/api/signup', (req, res) => {
  const clientIp = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  if (!checkAuthRateLimit(`signup:${clientIp}`)) {
    return res.status(429).json({ error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' });
  }
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  if (username.length < 2 || username.length > 40) {
    return res.status(400).json({ error: 'Username must be between 2 and 40 characters' });
  }
  if (password.length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters' });
  }

  try {
    const stmt = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)');
    const info = stmt.run(username, hashPassword(password));
    const token = generateToken({ id: info.lastInsertRowid, username });
    res.status(201).json({ user: { id: info.lastInsertRowid, username }, token });
  } catch (error: any) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: 'Username already exists' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

app.post('/api/login', (req, res) => {
  const clientIp = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  if (!checkAuthRateLimit(`login:${clientIp}`)) {
    return res.status(429).json({ error: '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.' });
  }
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const stmt = db.prepare('SELECT id, username, password FROM users WHERE username = ?');
  const user = stmt.get(username) as { id: number; username: string; password?: string } | undefined;

  if (user && verifyPassword(password, user.password || '')) {
    if (user.password && !user.password.startsWith('scrypt$')) {
      try {
        db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashPassword(password), user.id);
      } catch { }
    }
    const safeUser = { id: user.id, username: user.username };
    const token = generateToken(safeUser);
    res.status(200).json({ message: 'Login successful', user: safeUser, token });
  } else {
    res.status(401).json({ error: 'Invalid username or password' });
  }
});

// Social Login Routes
app.post('/api/auth/kakao', async (req, res) => {
  const { accessToken } = req.body;
  if (!accessToken) return res.status(400).json({ error: 'Access token is required' });

  try {
    // 1. Get user info from Kakao
    const response = await axios.get('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    const { id, kakao_account } = response.data;
    const providerId = id.toString();
    const email = kakao_account?.email || `kakao_${providerId}@devground.local`;
    const username = `kakao_${providerId}`;

    // 2. Find or Create User
    let stmt = db.prepare('SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_id = ?');
    let oauthAccount: any = stmt.get('kakao', providerId);
    let userId: any;

    if (!oauthAccount) {
      const insertUser = db.prepare('INSERT INTO users (username, email) VALUES (?, ?)');
      const userInfo = insertUser.run(username, email);
      userId = userInfo.lastInsertRowid;

      const insertOauth = db.prepare('INSERT INTO oauth_accounts (user_id, provider, provider_id, access_token) VALUES (?, ?, ?, ?)');
      insertOauth.run(userId, 'kakao', providerId, accessToken);
    } else {
      userId = oauthAccount.user_id;
    }

    const token = generateToken({ id: userId, username });
    res.status(200).json({ message: 'Kakao login successful', token });
  } catch (error) {
    res.status(401).json({ error: 'Invalid Kakao token' });
  }
});

app.post('/api/auth/naver', async (req, res) => {
  const { accessToken } = req.body;
  if (!accessToken) return res.status(400).json({ error: 'Access token is required' });

  try {
    const response = await axios.get('https://openapi.naver.com/v1/nid/me', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    const { id, email } = response.data.response;
    const providerId = id.toString();
    const username = `naver_${providerId}`;

    let stmt = db.prepare('SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_id = ?');
    let oauthAccount: any = stmt.get('naver', providerId);
    let userId: any;

    if (!oauthAccount) {
      const insertUser = db.prepare('INSERT INTO users (username, email) VALUES (?, ?)');
      const userInfo = insertUser.run(username, email || `naver_${providerId}@devground.local`);
      userId = userInfo.lastInsertRowid;

      const insertOauth = db.prepare('INSERT INTO oauth_accounts (user_id, provider, provider_id, access_token) VALUES (?, ?, ?, ?)');
      insertOauth.run(userId, 'naver', providerId, accessToken);
    } else {
      userId = oauthAccount.user_id;
    }

    const token = generateToken({ id: userId, username });
    res.status(200).json({ message: 'Naver login successful', token });
  } catch (error) {
    res.status(401).json({ error: 'Invalid Naver token' });
  }
});

app.post('/api/auth/apple', (req, res) => {
  // Apple ID token verification requires decoding the JWT from Apple and verifying signature.
  // Using 'apple-auth' or 'jsonwebtoken' with Apple's JWKS.
  res.status(501).json({ message: 'Apple login not implemented yet. Needs ID token verification.' });
});

app.post('/api/auth/facebook', (req, res) => {
  // Facebook requires a GET to graph API: /me?access_token=...
  res.status(501).json({ message: 'Facebook login not implemented yet.' });
});

// DevLogs Routes
app.get('/api/devlogs', optionalAuthenticateToken, (req: any, res: any) => {
  const { search, tag } = req.query;
  let query = `
    SELECT d.*, u.username as author,
      (SELECT COUNT(*) FROM comments c WHERE c.devlog_id = d.id) as comment_count
    FROM devlogs d 
    LEFT JOIN users u ON d.user_id = u.id 
    WHERE 1=1
  `;
  const params: any[] = [];

  if (search) {
    query += ` AND (d.title LIKE ? OR d.content LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }

  if (tag) {
    query += ` AND d.tags LIKE ?`;
    params.push(`%"${tag}"%`);
  }

  query += ` ORDER BY COALESCE(d.is_pinned, 0) DESC, d.id DESC`;

  const stmt = db.prepare(query);
  const logs = stmt.all(...params).map((log: any) => {
    let isLiked = false;
    if (req.user) {
      const likeStmt = db.prepare('SELECT 1 FROM devlog_likes WHERE devlog_id = ? AND user_id = ?');
      isLiked = !!likeStmt.get(log.id, req.user.id);
    }
    return {
      ...log,
      id: log.id.toString(),
      tags: log.tags ? JSON.parse(log.tags) : [],
      comment_count: log.comment_count || 0,
      is_liked: isLiked
    };
  });
  res.json(logs);
});

app.get('/api/devlogs/:id', optionalAuthenticateToken, (req: any, res: any) => {
  const devlogId = req.params.id;
  const stmt = db.prepare(`
    SELECT d.*, u.username as author,
      (SELECT COUNT(*) FROM comments c WHERE c.devlog_id = d.id) as comment_count
    FROM devlogs d 
    LEFT JOIN users u ON d.user_id = u.id 
    WHERE d.id = ?
  `);
  const devlog: any = stmt.get(devlogId);
  if (!devlog) return res.status(404).json({ error: 'DevLog not found' });

  devlog.id = devlog.id.toString();
  devlog.tags = devlog.tags ? JSON.parse(devlog.tags) : [];

  if (req.user) {
    const likeStmt = db.prepare('SELECT 1 FROM devlog_likes WHERE devlog_id = ? AND user_id = ?');
    devlog.is_liked = !!likeStmt.get(devlogId, req.user.id);
  } else {
    devlog.is_liked = false;
  }

  const commentsStmt = db.prepare(`
    SELECT c.*, u.username as author 
    FROM comments c 
    JOIN users u ON c.user_id = u.id 
    WHERE c.devlog_id = ? 
    ORDER BY c.created_at ASC
  `);
  const comments = commentsStmt.all(devlogId).map((c: any) => ({
    ...c,
    id: c.id.toString(),
    devlog_id: c.devlog_id.toString()
  }));

  devlog.comments = comments;
  if (devlog.series_title) {
    const epRows = db
      .prepare('SELECT id, title, progress_pct, created_at FROM devlogs WHERE series_title = ? ORDER BY id ASC LIMIT 50')
      .all(devlog.series_title) as any[];
    devlog.series_episodes = epRows.map((ep) => ({
      ...ep,
      id: ep.id.toString(),
    }));
  } else {
    devlog.series_episodes = [];
  }
  res.json(devlog);
});

app.get('/api/share/devlog/:id', (req, res) => {
  const devlog: any = db
    .prepare('SELECT d.*, u.username as author FROM devlogs d LEFT JOIN users u ON d.user_id = u.id WHERE d.id = ?')
    .get(req.params.id);
  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const idStr = encodeURIComponent(String(req.params.id));
  const targetUrl = `https://gamedev-platform-expo-client.vercel.app/?devlog=${idStr}`;
  const title = devlog ? `${devlog.title} — @${devlog.author || 'IndieDev'} | DevGround` : 'DevGround 인디 게임 개발일지';
  const rawDesc = devlog
    ? `[${devlog.post_category || '개발일지'}] ♥ ${devlog.likes || 0} · ▶ 데모 ${devlog.demo_plays || 0}회 | ${String(devlog.content || '').replace(/```[\s\S]*?```/g, '').replace(/\s+/g, ' ').slice(0, 120)}`
    : '인디 게임 개발자 커뮤니티 & 에셋 포지 DevGround';
  const ogImg =
    (devlog?.image_url && /^https?:\/\//i.test(String(devlog.image_url)) ? String(devlog.image_url) : '') ||
    VERIFIED_UPCOMING_STEAM_GAMES[0].headerImage;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>${esc(title)}</title>
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(rawDesc)}" />
  <meta property="og:image" content="${esc(ogImg)}" />
  <meta property="og:url" content="${esc(targetUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(rawDesc)}" />
  <meta name="twitter:image" content="${esc(ogImg)}" />
  <meta http-equiv="refresh" content="0;url=${esc(targetUrl)}" />
</head>
<body style="background:#0F131A;color:#F1F5F9;font-family:sans-serif;padding:32px;text-align:center;">
  <h2>DevGround 개발일지로 이동 중...</h2>
  <p><a href="${esc(targetUrl)}" style="color:#00E5FF;">여기를 클릭해 바로 열기</a></p>
</body>
</html>`);
});

app.post('/api/devlogs', authenticateToken, (req: any, res: any) => {
  const { title, content, tags, image_url, before_image_url, demo_url, poll_question, poll_option_a, poll_option_b, series_title, progress_pct, post_category, steam_app_id, project_is_private } = req.body;
  const userId = req.user.id;
  const normalizedCategory = String(post_category || '개발일지').trim().slice(0, 30) || '개발일지';
  const rawSteam = String(steam_app_id || '').trim();
  const steamMatch = rawSteam.match(/(?:store\.steampowered\.com\/app\/|^)(\d{4,10})/);
  const parsedSteamAppId = steamMatch ? steamMatch[1] : null;
  const stmt = db.prepare(`
    INSERT INTO devlogs (user_id, title, content, tags, image_url, before_image_url, demo_url, poll_question, poll_option_a, poll_option_b, series_title, progress_pct, post_category, steam_app_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const tagsString = JSON.stringify(tags || []);
  const info = stmt.run(
    userId,
    title || 'Untitled',
    content || '',
    tagsString,
    image_url || null,
    before_image_url || null,
    demo_url || null,
    poll_question || null,
    poll_option_a || null,
    poll_option_b || null,
    series_title || null,
    progress_pct != null ? Number(progress_pct) : null,
    normalizedCategory,
    parsedSteamAppId
  );

  const cleanSeries = String(series_title || '').trim();
  if (cleanSeries && typeof project_is_private === 'boolean') {
    try {
      db.prepare(`
        INSERT INTO project_settings (project_title, owner_username, is_private, access_code, updated_at)
        VALUES (?, ?, ?, '', CURRENT_TIMESTAMP)
        ON CONFLICT(project_title) DO UPDATE SET
          is_private = excluded.is_private,
          updated_at = CURRENT_TIMESTAMP
      `).run(cleanSeries, req.user.username, project_is_private ? 1 : 0);
    } catch { }
  }

  // 작성자가 Discord Webhook을 등록해 둔 경우 비동기 알림 전송
  try {
    const uRow = db.prepare('SELECT discord_webhook_url FROM users WHERE id = ?').get(userId) as { discord_webhook_url?: string } | undefined;
    const hookUrl = String(uRow?.discord_webhook_url || '').trim();
    if (/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//i.test(hookUrl)) {
      const embed: any = {
        title: `[${normalizedCategory}] ${String(title || '새 개발일지').slice(0, 120)}`,
        description: String(content || '').slice(0, 320),
        url: 'https://gamedev-platform-expo-client.vercel.app/',
        color: 5793266,
        author: { name: `@${req.user.username} · DevGround` },
        footer: { text: 'DevGround 인디 게임 개발 커뮤니티' },
        timestamp: new Date().toISOString(),
      };
      if (image_url && /^https?:\/\//i.test(String(image_url))) {
        embed.image = { url: String(image_url) };
      }
      axios.post(hookUrl, { username: 'DevGround Bot', embeds: [embed] }, { timeout: 4000 }).catch(() => { });
    }
  } catch { }

  // 팔로워들에게 실시간 SSE 알림 푸시
  try {
    const followers = db.prepare('SELECT follower_id FROM user_follows WHERE following_username = ?').all(req.user.username) as Array<{ follower_id: number }>;
    for (const f of followers) {
      createNotification(
        f.follower_id,
        userId,
        'follow_post',
        `⭐ @${req.user.username}님이 새 개발일지 "${String(title || 'Untitled').slice(0, 40)}"을(를) 올렸습니다!`,
        'devlog',
        info.lastInsertRowid
      );
    }
  } catch { }

  res.status(201).json({
    id: info.lastInsertRowid.toString(),
    title: title || 'Untitled',
    content: content || '',
    image_url: image_url || null,
    before_image_url: before_image_url || null,
    demo_url: demo_url || null,
    poll_question: poll_question || null,
    poll_option_a: poll_option_a || null,
    poll_option_b: poll_option_b || null,
    series_title: series_title || null,
    progress_pct: progress_pct != null ? Number(progress_pct) : null,
    post_category: normalizedCategory,
    steam_app_id: parsedSteamAppId,
    wishlist_clicks: 0,
    author: req.user.username,
    likes: 0,
    comment_count: 0,
    tags: tags || []
  });
});

app.post('/api/devlogs/:id/wishlist-click', (req, res) => {
  db.prepare('UPDATE devlogs SET wishlist_clicks = COALESCE(wishlist_clicks, 0) + 1 WHERE id = ?').run(req.params.id);
  const row = db.prepare('SELECT wishlist_clicks FROM devlogs WHERE id = ?').get(req.params.id) as { wishlist_clicks?: number } | undefined;
  res.json({ wishlist_clicks: row?.wishlist_clicks || 1 });
});

app.post('/api/devlogs/:id/demo-play', (req, res) => {
  const { seconds, isStart } = req.body || {};
  const addSec = Math.min(3600, Math.max(0, Math.round(Number(seconds) || 0)));
  const incPlay = isStart === true || addSec === 0 ? 1 : 0;
  db.prepare(
    'UPDATE devlogs SET demo_plays = COALESCE(demo_plays, 0) + ?, demo_play_seconds = COALESCE(demo_play_seconds, 0) + ? WHERE id = ?'
  ).run(incPlay, addSec, req.params.id);
  const row = db.prepare('SELECT demo_plays, demo_play_seconds FROM devlogs WHERE id = ?').get(req.params.id) as any;
  const plays = Number(row?.demo_plays || 1);
  const totalSec = Number(row?.demo_play_seconds || 0);
  res.json({
    id: String(req.params.id),
    demo_plays: plays,
    demo_play_seconds: totalSec,
    avg_seconds: plays > 0 ? Math.round(totalSec / plays) : 0,
  });
});

app.get('/api/steam/audit/:appId', async (req, res) => {
  const raw = String(req.params.appId || '').trim();
  const match = raw.match(/(\d{4,10})/);
  if (!match) {
    return res.status(400).json({ ok: false, error: '유효한 스팀 App ID(숫자)를 입력해 주세요.' });
  }
  const appId = match[1];
  try {
    const detailRes = await axios.get(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&l=koreana`,
      { timeout: 5500 }
    );
    const entry = detailRes.data?.[appId];
    if (!entry?.success || !entry?.data) {
      return res.status(404).json({ ok: false, error: `Steam App ID(${appId}) 정보를 찾을 수 없습니다.` });
    }
    const d = entry.data;
    const screenshotsCount = Array.isArray(d.screenshots) ? d.screenshots.length : 0;
    const moviesCount = Array.isArray(d.movies) ? d.movies.length : 0;
    const langs = String(d.supported_languages || '');
    const hasKorean = /한국어|korean/i.test(langs);
    const descLen = String(d.short_description || '').replace(/<[^>]+>/g, '').trim().length;
    const hasDemo = Array.isArray(d.demos) && d.demos.length > 0;
    const genres = Array.isArray(d.genres) ? d.genres.map((g: any) => String(g.description)) : [];
    const hasReleaseDate = Boolean(d.release_date?.date);
    const achievementsCount = Number(d.achievements?.total || 0);

    const checks = [
      {
        label: `스크린샷 수량 (${screenshotsCount}장)`,
        passed: screenshotsCount >= 5,
        points: screenshotsCount >= 5 ? 18 : screenshotsCount >= 3 ? 10 : 0,
        maxPoints: 18,
        tip: screenshotsCount >= 5 ? '상점 권장 5장 이상 충족!' : '핵심 전투·UI 스크린샷을 최소 5장 이상 등록하세요.',
      },
      {
        label: `공식 트레일러/영상 (${moviesCount}개)`,
        passed: moviesCount > 0,
        points: moviesCount > 0 ? 14 : 0,
        maxPoints: 14,
        tip: moviesCount > 0 ? '영상 자동 재생으로 이탈률 감소 기대!' : '15~45초 핵심 루프 게임플레이 트레일러를 꼭 추가하세요.',
      },
      {
        label: '한국어 인터페이스/자막 지원',
        passed: hasKorean,
        points: hasKorean ? 16 : 0,
        maxPoints: 16,
        tip: hasKorean ? '국내 위시리스트 전환 준비 완료!' : '언어 설정에 한국어를 추가하면 국내 커뮤니티 유입이 크게 증가합니다.',
      },
      {
        label: `짧은 소개문 충실도 (${descLen}자)`,
        passed: descLen >= 60,
        points: descLen >= 60 ? 12 : descLen >= 25 ? 6 : 0,
        maxPoints: 12,
        tip: descLen >= 60 ? '게임 핵심 매력 요약이 충분합니다.' : '짧은 소개문은 플레이어 훅(장르+핵심 재미) 포함 60자 이상을 권장합니다.',
      },
      {
        label: '무료 체험판(Demo) 제공',
        passed: hasDemo,
        points: hasDemo ? 16 : 0,
        maxPoints: 16,
        tip: hasDemo ? 'Next Fest 참가 및 즉시 체험 가능!' : '체험판 등록 시 평균 위시리스트 전환율이 2~3배 상승합니다.',
      },
      {
        label: `장르·태그 분류 (${genres.length}개)`,
        passed: genres.length >= 2,
        points: genres.length >= 2 ? 12 : genres.length === 1 ? 6 : 0,
        maxPoints: 12,
        tip: genres.length >= 2 ? '유사 게임 추천 알고리즘 노출 적합' : '세부 장르·태그를 2개 이상 지정하세요.',
      },
      {
        label: '출시일·도전과제 메타데이터',
        passed: hasReleaseDate && (achievementsCount > 0 || Boolean(d.release_date?.coming_soon)),
        points: (hasReleaseDate ? 7 : 0) + (achievementsCount > 0 || d.release_date?.coming_soon ? 5 : 0),
        maxPoints: 12,
        tip: hasReleaseDate ? '출시 일정/도전과제 메타 구성이 양호합니다.' : '출시 예정 분기/날짜와 도전과제를 설정하세요.',
      },
    ];
    const score = checks.reduce((sum, c) => sum + c.points, 0);
    const grade = score >= 85 ? 'S' : score >= 70 ? 'A' : score >= 55 ? 'B' : 'C';

    return res.json({
      ok: true,
      appId,
      name: String(d.name || `Steam App #${appId}`),
      headerImage: String(d.header_image || d.screenshots?.[0]?.path_thumbnail || ''),
      releaseDate: String(d.release_date?.date || '미정'),
      genres,
      score,
      grade,
      checks,
      steamUrl: `https://store.steampowered.com/app/${appId}/`,
    });
  } catch (err: any) {
    return res.status(502).json({ ok: false, error: err?.message || '스팀 스토어 데이터를 불러오지 못했습니다.' });
  }
});

// New Endpoints for Upgrades 3, 4, 5
try { db.exec('ALTER TABLE users ADD COLUMN discord_webhook_url TEXT;'); } catch { }
try { db.exec("ALTER TABLE devlogs ADD COLUMN post_category TEXT DEFAULT '개발일지';"); } catch { }
try { db.exec('ALTER TABLE devlogs ADD COLUMN steam_app_id TEXT;'); } catch { }
try { db.exec('ALTER TABLE devlogs ADD COLUMN wishlist_clicks INTEGER DEFAULT 0;'); } catch { }
try { db.exec('ALTER TABLE devlogs ADD COLUMN series_title TEXT;'); } catch { }
try { db.exec('ALTER TABLE devlogs ADD COLUMN progress_pct INTEGER DEFAULT 0;'); } catch { }
try { db.exec('ALTER TABLE devlogs ADD COLUMN demo_plays INTEGER DEFAULT 0;'); } catch { }
try { db.exec('ALTER TABLE devlogs ADD COLUMN demo_play_seconds INTEGER DEFAULT 0;'); } catch { }
try {
  db.prepare("UPDATE devlogs SET series_title = 'Shadow Dungeon 개발기', progress_pct = 75 WHERE id = 1 AND (series_title IS NULL OR series_title = '')").run();
  db.prepare("UPDATE devlogs SET series_title = 'Cozy Pixel Valley 일지', progress_pct = 60 WHERE id = 3 AND (series_title IS NULL OR series_title = '')").run();
  db.prepare("UPDATE devlogs SET steam_app_id = '2828020', post_category = '마케팅 팁' WHERE title LIKE '[필독 가이드]%' AND (steam_app_id IS NULL OR steam_app_id = '')").run();
  db.prepare("UPDATE devlogs SET steam_app_id = '3797790', post_category = '개발일지' WHERE title LIKE '[DevLog #12]%' AND (steam_app_id IS NULL OR steam_app_id = '')").run();
} catch { }

db.exec(`
  CREATE TABLE IF NOT EXISTS playtest_campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_title TEXT NOT NULL,
    developer TEXT NOT NULL,
    engine TEXT DEFAULT 'Unity',
    build_url TEXT NOT NULL,
    thumbnail_url TEXT,
    summary TEXT,
    reward_keys_json TEXT DEFAULT '[]',
    total_keys INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS playtest_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_id INTEGER NOT NULL,
    tester_name TEXT NOT NULL,
    fun_rating INTEGER DEFAULT 5,
    difficulty TEXT DEFAULT '적당함',
    dropoff_stage TEXT DEFAULT '없음 (클리어)',
    would_recommend INTEGER DEFAULT 1,
    feedback_text TEXT NOT NULL,
    granted_key TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

try {
  const ptCount = (db.prepare('SELECT COUNT(*) as c FROM playtest_campaigns').get() as any).c;
  if (ptCount === 0) {
    const insPt = db.prepare(
      'INSERT INTO playtest_campaigns (game_title, developer, engine, build_url, thumbnail_url, summary, reward_keys_json, total_keys) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insPt.run(
      'Shadow Dungeon: Abyss Playtest (v0.4.2)',
      'PixelKnight',
      'Unity',
      'https://itch.io/games/html5',
      VERIFIED_UPCOMING_STEAM_GAMES[6].screenshotUrl,
      '보스 2페이즈 패링 판정과 튜토리얼 난이도를 집중 테스트 중입니다. 1분 QA 설문 제출 즉시 베타 테스트 키를 드립니다!',
      JSON.stringify(['DEVG-SHAD-8491-KR01', 'DEVG-SHAD-8491-KR02', 'DEVG-SHAD-8491-KR03', 'DEVG-SHAD-8491-KR04', 'DEVG-SHAD-8491-KR05']),
      5
    );
    insPt.run(
      'Citystate Metropolis: 얼리 빌더 FGT',
      'ShaderWizard',
      'Godot 4',
      'https://store.steampowered.com/app/2828020/',
      VERIFIED_UPCOMING_STEAM_GAMES[2].screenshotUrl,
      '도시 교통·재정 UI 가독성과 초반 10분 온보딩 이탈 구간을 검증하는 비공개 포커스 테스트입니다.',
      JSON.stringify(['CITY-BETA-2026-A101', 'CITY-BETA-2026-A102', 'CITY-BETA-2026-A103', 'CITY-BETA-2026-A104']),
      4
    );
  }
} catch { }

app.get('/api/playtests', (_req, res) => {
  const rows = db.prepare(`
    SELECT c.id, c.game_title, c.developer, c.engine, c.build_url, c.thumbnail_url, c.summary, c.reward_keys_json, c.total_keys, c.created_at,
      (SELECT COUNT(*) FROM playtest_submissions s WHERE s.campaign_id = c.id) as submissions_count
    FROM playtest_campaigns c
    ORDER BY c.id DESC
    LIMIT 20
  `).all() as any[];

  res.json(rows.map((r) => {
    let remaining = 0;
    try {
      const parsed = JSON.parse(r.reward_keys_json || '[]');
      if (Array.isArray(parsed)) remaining = parsed.length;
    } catch { }
    return {
      id: r.id,
      game_title: r.game_title,
      developer: r.developer,
      engine: r.engine,
      build_url: r.build_url,
      thumbnail_url: r.thumbnail_url,
      summary: r.summary,
      total_keys: r.total_keys || remaining,
      remaining_keys: remaining,
      submissions_count: r.submissions_count || 0,
      created_at: r.created_at,
    };
  }));
});

app.post('/api/playtests', authenticateToken, (req: any, res: any) => {
  const { game_title, engine, build_url, thumbnail_url, summary, keys } = req.body || {};
  if (!game_title || !build_url) {
    return res.status(400).json({ error: 'game_title and build_url are required' });
  }
  const keyList = Array.isArray(keys)
    ? keys.map((k: any) => String(k).trim()).filter(Boolean)
    : String(keys || '')
      .split(/[\n,]+/)
      .map((k) => k.trim())
      .filter(Boolean);
  const finalKeys = keyList.slice(0, 100);
  const info = db.prepare(
    'INSERT INTO playtest_campaigns (game_title, developer, engine, build_url, thumbnail_url, summary, reward_keys_json, total_keys) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    String(game_title).trim().slice(0, 100),
    req.user.username,
    String(engine || 'Unity').trim().slice(0, 30),
    String(build_url).trim().slice(0, 300),
    thumbnail_url ? String(thumbnail_url).trim().slice(0, 400) : VERIFIED_UPCOMING_STEAM_GAMES[0].screenshotUrl,
    String(summary || '').trim().slice(0, 400),
    JSON.stringify(finalKeys),
    finalKeys.length
  );
  res.status(201).json({
    id: info.lastInsertRowid,
    game_title: String(game_title).trim(),
    developer: req.user.username,
    remaining_keys: finalKeys.length,
    total_keys: finalKeys.length,
  });
});

app.post('/api/playtests/:id/submit', (req, res) => {
  const campaignId = Number(req.params.id);
  const { tester_name, fun_rating, difficulty, dropoff_stage, would_recommend, feedback_text } = req.body || {};
  const tester = String(tester_name || 'GuestTester').trim().slice(0, 40) || 'GuestTester';
  const comment = String(feedback_text || '').trim().slice(0, 1000);
  if (comment.length < 5) {
    return res.status(400).json({ error: '구체적인 QA 피드백을 최소 5자 이상 작성해 주세요.' });
  }

  try {
    const result = db.transaction(() => {
      const campaign = db.prepare('SELECT * FROM playtest_campaigns WHERE id = ?').get(campaignId) as any;
      if (!campaign) return { notFound: true };

      const prevClaim = db.prepare(
        'SELECT granted_key FROM playtest_submissions WHERE campaign_id = ? AND tester_name = ? AND granted_key IS NOT NULL LIMIT 1'
      ).get(campaignId, tester) as { granted_key?: string } | undefined;

      let keyPool: string[] = [];
      try {
        const parsed = JSON.parse(campaign.reward_keys_json || '[]');
        if (Array.isArray(parsed)) keyPool = parsed.map((k: any) => String(k));
      } catch { }

      let grantedKey: string | null = prevClaim?.granted_key || null;
      if (!grantedKey && keyPool.length > 0) {
        grantedKey = keyPool.shift() || null;
        db.prepare('UPDATE playtest_campaigns SET reward_keys_json = ? WHERE id = ?').run(JSON.stringify(keyPool), campaignId);
      }

      db.prepare(
        'INSERT INTO playtest_submissions (campaign_id, tester_name, fun_rating, difficulty, dropoff_stage, would_recommend, feedback_text, granted_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        campaignId,
        tester,
        Math.min(5, Math.max(1, Number(fun_rating) || 5)),
        String(difficulty || '적당함').slice(0, 40),
        String(dropoff_stage || '없음').slice(0, 80),
        would_recommend === false ? 0 : 1,
        comment,
        grantedKey
      );

      return {
        notFound: false,
        grantedKey,
        alreadyClaimed: Boolean(prevClaim?.granted_key),
        remaining_keys: keyPool.length,
      };
    })();

    if (result.notFound) {
      return res.status(404).json({ error: 'Playtest campaign not found' });
    }
    return res.status(201).json({ success: true, ...result });
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || 'Failed to submit QA survey' });
  }
});

// ── Wave 4: Indie Press Kit Builder API ──
const escapeHtml = (raw: any): string =>
  String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const safeExternalHref = (raw: any): string => {
  const s = String(raw || '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
};

db.exec(`
  CREATE TABLE IF NOT EXISTS presskits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    game_title TEXT NOT NULL,
    studio_name TEXT NOT NULL,
    steam_app_id TEXT,
    release_date TEXT,
    price_usd TEXT,
    platforms TEXT DEFAULT 'PC (Steam)',
    short_pitch TEXT,
    description TEXT,
    trailer_url TEXT,
    website_url TEXT,
    contact_email TEXT,
    header_image TEXT,
    screenshots_json TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

try {
  const pkCount = (db.prepare('SELECT COUNT(*) as c FROM presskits').get() as any).c;
  if (pkCount === 0) {
    db.prepare(`
      INSERT INTO presskits (slug, game_title, studio_name, steam_app_id, release_date, price_usd, platforms, short_pitch, description, trailer_url, website_url, contact_email, header_image, screenshots_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'shadow-dungeon',
      'Shadow Dungeon: Abyss',
      'PixelKnight Studio',
      '3797790',
      '2027 Q1 예정',
      '$14.99',
      'PC (Steam), Steam Deck',
      '0.06초 히트스톱과 찰진 패링이 살아있는 2D 도트 액션 로그라이크',
      'Shadow Dungeon: Abyss는 어둠의 심연 던전에서 패링과 대시 콤보로 보스를 공략하는 1인 개발 인디 액션 로그라이크입니다. 스트리머·기자분들께 리뷰용 스팀 키와 고해상도 스크린샷 팩을 무료 제공합니다.',
      'https://store.steampowered.com/app/3797790/',
      'https://gamedev-platform-expo-client.vercel.app',
      'press@devground.io',
      VERIFIED_UPCOMING_STEAM_GAMES[6].headerImage,
      JSON.stringify([
        VERIFIED_UPCOMING_STEAM_GAMES[6].screenshotUrl,
        VERIFIED_UPCOMING_STEAM_GAMES[0].screenshotUrl,
        VERIFIED_UPCOMING_STEAM_GAMES[2].screenshotUrl,
      ])
    );
  }
} catch { }

app.get('/api/presskits', (_req, res) => {
  const rows = db.prepare('SELECT * FROM presskits ORDER BY id DESC LIMIT 20').all() as any[];
  res.json(
    rows.map((r) => ({
      ...r,
      screenshots: (() => {
        try { return JSON.parse(r.screenshots_json || '[]'); } catch { return []; }
      })(),
      publicUrl: `https://gamedev-platform.onrender.com/api/presskits/${encodeURIComponent(r.slug)}?format=html`,
    }))
  );
});

app.get('/api/presskits/:slug', (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const row = db.prepare('SELECT * FROM presskits WHERE slug = ?').get(slug) as any;
  if (!row) return res.status(404).json({ error: 'Press kit not found' });

  let screenshots: string[] = [];
  try {
    const parsed = JSON.parse(row.screenshots_json || '[]');
    if (Array.isArray(parsed)) screenshots = parsed.map((s: any) => safeExternalHref(s)).filter(Boolean);
  } catch { }

  if (req.query.format === 'html') {
    const headerImg = safeExternalHref(row.header_image);
    const webHref = safeExternalHref(row.website_url);
    const trailerHref = safeExternalHref(row.trailer_url);
    const steamHref = row.steam_app_id ? `https://store.steampowered.com/app/${encodeURIComponent(row.steam_app_id)}/` : '';
    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(row.game_title)} — Official Press Kit</title>
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0f172a; color: #f8fafc; line-height: 1.65; }
    .wrap { max-width: 920px; margin: 0 auto; padding: 32px 20px 64px; }
    .hero { border-radius: 14px; overflow: hidden; border: 1px solid #334155; background: #111827; margin-bottom: 24px; }
    .hero img { width: 100%; max-height: 360px; object-fit: cover; display: block; }
    .hero-body { padding: 24px; }
    h1 { margin: 0 0 8px; font-size: 30px; }
    .badge { display: inline-block; background: #1b2838; color: #66c0f4; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 700; margin-bottom: 10px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .box { background: #111827; border: 1px solid #334155; border-radius: 12px; padding: 18px; }
    .box h2 { margin-top: 0; font-size: 16px; color: #ffd166; }
    .shots { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
    .shots img { width: 100%; border-radius: 8px; border: 1px solid #334155; }
    a.btn { display: inline-block; background: #66c0f4; color: #0f172a; font-weight: 800; padding: 10px 16px; border-radius: 8px; text-decoration: none; margin-right: 8px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      ${headerImg ? `<img src="${escapeHtml(headerImg)}" alt="${escapeHtml(row.game_title)}" />` : ''}
      <div class="hero-body">
        <div class="badge">OFFICIAL INDIE PRESS KIT · DEVGROUND</div>
        <h1>${escapeHtml(row.game_title)}</h1>
        <p style="color:#cbd5e1;margin:0 0 12px;">${escapeHtml(row.short_pitch || '')}</p>
        ${steamHref ? `<a class="btn" href="${escapeHtml(steamHref)}" target="_blank" rel="noopener">Steam 스토어 페이지 ↗</a>` : ''}
        ${trailerHref ? `<a class="btn" href="${escapeHtml(trailerHref)}" target="_blank" rel="noopener" style="background:#ffd166;">트레일러 보기 ↗</a>` : ''}
        ${webHref ? `<a class="btn" href="${escapeHtml(webHref)}" target="_blank" rel="noopener" style="background:#10b981;">공식 홈페이지 ↗</a>` : ''}
      </div>
    </div>
    <div class="grid">
      <div class="box">
        <h2>📋 Fact Sheet</h2>
        <p><strong>개발사:</strong> ${escapeHtml(row.studio_name)}</p>
        <p><strong>출시 일정:</strong> ${escapeHtml(row.release_date || '미정')}</p>
        <p><strong>예상 가격:</strong> ${escapeHtml(row.price_usd || '미정')}</p>
        <p><strong>플랫폼:</strong> ${escapeHtml(row.platforms || 'PC (Steam)')}</p>
        <p><strong>보도·키 문의:</strong> ${escapeHtml(row.contact_email || '미기재')}</p>
      </div>
      <div class="box">
        <h2>📝 게임 소개</h2>
        <p>${escapeHtml(row.description || '')}</p>
      </div>
    </div>
    ${screenshots.length > 0 ? `<div class="box"><h2>🖼️ 스크린샷 (Click to Save)</h2><div class="shots">${screenshots.map((u) => `<img src="${escapeHtml(u)}" alt="screenshot" />`).join('')}</div></div>` : ''}
  </div>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  }

  return res.json({
    ...row,
    screenshots,
    publicUrl: `https://gamedev-platform.onrender.com/api/presskits/${encodeURIComponent(row.slug)}?format=html`,
  });
});

app.post('/api/presskits', (req, res) => {
  const b = req.body || {};
  const gameTitle = String(b.game_title || '').trim().slice(0, 120);
  const studioName = String(b.studio_name || '').trim().slice(0, 80) || 'Indie Studio';
  if (!gameTitle) {
    return res.status(400).json({ error: 'game_title is required' });
  }
  const rawSlug = String(b.slug || gameTitle)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  const slug = rawSlug || `game-${Date.now()}`;
  const steamMatch = String(b.steam_app_id || '').match(/(\d{4,10})/);
  const steamAppId = steamMatch ? steamMatch[1] : '';
  const screenshots = Array.isArray(b.screenshots)
    ? b.screenshots.map((s: any) => safeExternalHref(s)).filter(Boolean).slice(0, 6)
    : [];
  const headerImg = safeExternalHref(b.header_image) || VERIFIED_UPCOMING_STEAM_GAMES[0].headerImage;

  db.prepare(`
    INSERT INTO presskits (slug, game_title, studio_name, steam_app_id, release_date, price_usd, platforms, short_pitch, description, trailer_url, website_url, contact_email, header_image, screenshots_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      game_title = excluded.game_title,
      studio_name = excluded.studio_name,
      steam_app_id = excluded.steam_app_id,
      release_date = excluded.release_date,
      price_usd = excluded.price_usd,
      platforms = excluded.platforms,
      short_pitch = excluded.short_pitch,
      description = excluded.description,
      trailer_url = excluded.trailer_url,
      website_url = excluded.website_url,
      contact_email = excluded.contact_email,
      header_image = excluded.header_image,
      screenshots_json = excluded.screenshots_json
  `).run(
    slug,
    gameTitle,
    studioName,
    steamAppId,
    String(b.release_date || '출시 예정').slice(0, 50),
    String(b.price_usd || '$14.99').slice(0, 30),
    String(b.platforms || 'PC (Steam)').slice(0, 80),
    String(b.short_pitch || '').slice(0, 200),
    String(b.description || '').slice(0, 1500),
    safeExternalHref(b.trailer_url),
    safeExternalHref(b.website_url),
    String(b.contact_email || '').slice(0, 120),
    headerImg,
    JSON.stringify(screenshots)
  );

  const saved = db.prepare('SELECT * FROM presskits WHERE slug = ?').get(slug) as any;
  const publicUrl = `https://gamedev-platform.onrender.com/api/presskits/${encodeURIComponent(slug)}?format=html`;
  return res.status(201).json({ ok: true, slug, publicUrl, presskit: saved });
});

// ── Wave 5: 48H Live Game Jam Persistence & 4-Axis (FUN/JUICE/ART/SFX) Voting ──
db.exec(`
  CREATE TABLE IF NOT EXISTS jam_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    theme TEXT DEFAULT '1-Bit Dungeon · 단 하나의 버튼만 쓰는 중력 반전 던전',
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    engine TEXT DEFAULT 'Unity',
    play_url TEXT,
    description TEXT,
    votes INTEGER DEFAULT 1,
    fun_sum REAL DEFAULT 5,
    juice_sum REAL DEFAULT 5,
    art_sum REAL DEFAULT 5,
    sfx_sum REAL DEFAULT 5,
    rating_count INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS jam_votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id INTEGER NOT NULL,
    voter_key TEXT NOT NULL,
    fun_score INTEGER DEFAULT 5,
    juice_score INTEGER DEFAULT 5,
    art_score INTEGER DEFAULT 5,
    sfx_score INTEGER DEFAULT 5,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(entry_id, voter_key)
  );
`);

try {
  const jamCount = (db.prepare('SELECT COUNT(*) as c FROM jam_entries').get() as any).c;
  if (jamCount === 0) {
    const insJam = db.prepare(`
      INSERT INTO jam_entries (theme, title, author, engine, play_url, description, votes, fun_sum, juice_sum, art_sum, sfx_sum, rating_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insJam.run('1-Bit Dungeon · 단 하나의 버튼만 쓰는 중력 반전 던전', '1-Bit Crypt', 'PixelKnight', 'Godot 4', 'https://itch.io/games/html5', '단색 도트만으로 구현한 1버튼 턴제 중력 던전 크롤러', 14, 68.6, 67.2, 70.0, 65.8, 14);
    insJam.run('1-Bit Dungeon · 단 하나의 버튼만 쓰는 중력 반전 던전', 'Dash & Parry', 'ShaderWizard', 'Unity WebGL', 'https://itch.io/games/tag-roguelike', '48시간 만에 제작한 보스 러시 저스트 패링 프로토타입', 9, 43.2, 45.0, 41.4, 43.2, 9);
    insJam.run('1-Bit Dungeon · 단 하나의 버튼만 쓰는 중력 반전 던전', 'Gravity Flip Vending', 'NeonSlime', 'Unity 6', 'https://itch.io', '중력이 거꾸로 흐르는 던전 자판기 디펜스', 7, 32.9, 32.2, 33.6, 31.5, 7);
  }
} catch { }

const formatJamEntry = (row: any, votedIds: Set<string>) => {
  const cnt = Math.max(1, Number(row.rating_count || 1));
  return {
    id: String(row.id),
    theme: row.theme || '',
    title: row.title,
    author: row.author,
    engine: row.engine || 'Unity',
    url: row.play_url || 'https://itch.io',
    desc: row.description || '',
    votes: Number(row.votes || 0),
    funScore: Number((Number(row.fun_sum || 5) / cnt).toFixed(1)),
    juiceScore: Number((Number(row.juice_sum || 5) / cnt).toFixed(1)),
    artScore: Number((Number(row.art_sum || 5) / cnt).toFixed(1)),
    soundScore: Number((Number(row.sfx_sum || 5) / cnt).toFixed(1)),
    ratingCount: cnt,
    voted: votedIds.has(String(row.id)),
  };
};

app.get('/api/jams/entries', (req, res) => {
  const voter = String(req.query?.voter || '').trim().slice(0, 80);
  const votedIds = new Set<string>();
  if (voter) {
    const vRows = db.prepare('SELECT entry_id FROM jam_votes WHERE voter_key = ?').all(voter) as any[];
    vRows.forEach((v) => votedIds.add(String(v.entry_id)));
  }
  const rows = db.prepare('SELECT * FROM jam_entries ORDER BY votes DESC, id DESC LIMIT 40').all() as any[];
  res.json(rows.map((r) => formatJamEntry(r, votedIds)));
});

app.post('/api/jams/entries', (req, res) => {
  const { theme, title, author, engine, url, desc } = req.body || {};
  const cleanTitle = String(title || '').trim().slice(0, 80);
  if (!cleanTitle) return res.status(400).json({ error: 'title required' });
  const cleanAuthor = String(author || 'IndieDev').trim().slice(0, 40) || 'IndieDev';
  const cleanEngine = String(engine || 'Unity').trim().slice(0, 30) || 'Unity';
  const cleanUrl = safeExternalHref(url) || 'https://itch.io';
  const cleanTheme = String(theme || '1-Bit Dungeon').trim().slice(0, 120);
  const cleanDesc = String(desc || `[테마: ${cleanTheme.split('·')[0].trim()}] 48시간 게임잼 프로토타입`).trim().slice(0, 240);

  db.prepare(`
    INSERT INTO jam_entries (theme, title, author, engine, play_url, description, votes, fun_sum, juice_sum, art_sum, sfx_sum, rating_count)
    VALUES (?, ?, ?, ?, ?, ?, 1, 5, 5, 5, 5, 1)
  `).run(cleanTheme, cleanTitle, cleanAuthor, cleanEngine, cleanUrl, cleanDesc);

  const rows = db.prepare('SELECT * FROM jam_entries ORDER BY votes DESC, id DESC LIMIT 40').all() as any[];
  res.status(201).json(rows.map((r) => formatJamEntry(r, new Set<string>())));
});

app.post('/api/jams/entries/:id/vote', (req, res) => {
  const entryId = Number(req.params.id);
  const entry: any = db.prepare('SELECT * FROM jam_entries WHERE id = ?').get(entryId);
  if (!entry) return res.status(404).json({ error: 'Jam entry not found' });

  const voterKey = String(req.body?.voterKey || req.ip || 'anon').trim().slice(0, 80);
  const existing = db.prepare('SELECT id FROM jam_votes WHERE entry_id = ? AND voter_key = ?').get(entryId, voterKey);
  if (existing) {
    return res.status(409).json({ error: '이미 투표하신 작품입니다.' });
  }

  const clampScore = (v: any) => Math.min(5, Math.max(1, Math.round(Number(v) || 5)));
  const fun = clampScore(req.body?.fun);
  const juice = clampScore(req.body?.juice);
  const art = clampScore(req.body?.art);
  const sfx = clampScore(req.body?.sfx);

  db.prepare(
    'INSERT INTO jam_votes (entry_id, voter_key, fun_score, juice_score, art_score, sfx_score) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(entryId, voterKey, fun, juice, art, sfx);

  db.prepare(`
    UPDATE jam_entries
    SET votes = COALESCE(votes, 0) + 1,
        fun_sum = COALESCE(fun_sum, 0) + ?,
        juice_sum = COALESCE(juice_sum, 0) + ?,
        art_sum = COALESCE(art_sum, 0) + ?,
        sfx_sum = COALESCE(sfx_sum, 0) + ?,
        rating_count = COALESCE(rating_count, 0) + 1
    WHERE id = ?
  `).run(fun, juice, art, sfx, entryId);

  const updated = db.prepare('SELECT * FROM jam_entries WHERE id = ?').get(entryId);
  res.json({ ok: true, entry: formatJamEntry(updated, new Set([String(entryId)])) });
});

db.exec(`
  CREATE TABLE IF NOT EXISTS showcase_qa_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    showcase_id INTEGER NOT NULL,
    reviewer TEXT NOT NULL,
    fun_score INTEGER DEFAULT 5,
    difficulty_vote TEXT DEFAULT '적당함',
    juice_score INTEGER DEFAULT 5,
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS team_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL,
    applicant TEXT NOT NULL,
    role TEXT NOT NULL,
    portfolio_url TEXT,
    message TEXT NOT NULL,
    status TEXT DEFAULT 'PENDING',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS direct_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender TEXT NOT NULL,
    recipient TEXT NOT NULL,
    content TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

try {
  const qaCnt = (db.prepare('SELECT COUNT(*) as c FROM showcase_qa_reviews').get() as any).c;
  if (qaCnt === 0) {
    const insQa = db.prepare('INSERT INTO showcase_qa_reviews (showcase_id, reviewer, fun_score, difficulty_vote, juice_score, comment) VALUES (?, ?, ?, ?, ?, ?)');
    insQa.run(1, 'ShaderWizard', 5, '쫄깃하고 적당함', 5, '패링 타이밍과 화면 흔들림(Juice) 손맛이 아주 훌륭합니다! 보스 2페이즈 전조만 조금 더 길면 완벽할 듯!');
    insQa.run(1, 'GodotCrafter', 5, '조금 매운맛', 4, '도트 타격 이펙트가 시원시원해요. 웹 데모인데도 60프레임 끊김 없이 돌아가네요.');
  }
} catch { }

app.get('/api/showcases/:id/qa', (req, res) => {
  const rows = db.prepare('SELECT * FROM showcase_qa_reviews WHERE showcase_id = ? ORDER BY id DESC LIMIT 30').all(req.params.id);
  res.json(rows);
});

app.post('/api/showcases/:id/qa', (req, res) => {
  const showcaseId = Number(req.params.id);
  const { reviewer, fun_score, difficulty_vote, juice_score, comment } = req.body || {};
  db.prepare(
    'INSERT INTO showcase_qa_reviews (showcase_id, reviewer, fun_score, difficulty_vote, juice_score, comment) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    showcaseId,
    String(reviewer || 'IndieTester').trim(),
    Math.min(5, Math.max(1, Number(fun_score) || 5)),
    String(difficulty_vote || '적당함'),
    Math.min(5, Math.max(1, Number(juice_score) || 5)),
    String(comment || '').trim()
  );
  const rows = db.prepare('SELECT * FROM showcase_qa_reviews WHERE showcase_id = ? ORDER BY id DESC LIMIT 30').all(showcaseId);
  res.status(201).json(rows);
});

app.get('/api/teams/:id/applications', (req, res) => {
  const rows = db.prepare('SELECT * FROM team_applications WHERE team_id = ? ORDER BY id DESC').all(req.params.id);
  res.json(rows);
});

app.post('/api/teams/:id/apply', (req, res) => {
  const teamId = Number(req.params.id);
  const { applicant, role, portfolio_url, message } = req.body || {};
  if (!message) return res.status(400).json({ error: 'message required' });
  db.prepare(
    'INSERT INTO team_applications (team_id, applicant, role, portfolio_url, message) VALUES (?, ?, ?, ?, ?)'
  ).run(
    teamId,
    String(applicant || 'Creator').trim(),
    String(role || '개발/아트 지원').trim(),
    String(portfolio_url || '').trim(),
    String(message).trim()
  );
  const team: any = db.prepare('SELECT * FROM team_posts WHERE id = ?').get(teamId);
  if (team && team.author) {
    const targetUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(team.author);
    if (targetUser) {
      createNotification(targetUser.id, 0, 'team_apply', `🤝 ${applicant || 'Creator'}님이 [${team.project_title}] 팀 모집에 지원서를 보냈습니다!`, 'devlog', 1);
    }
  }
  const rows = db.prepare('SELECT * FROM team_applications WHERE team_id = ? ORDER BY id DESC').all(teamId);
  res.status(201).json(rows);
});

app.get('/api/messages/:username', (req, res) => {
  const u = req.params.username;
  const rows = db.prepare('SELECT * FROM direct_messages WHERE recipient = ? OR sender = ? ORDER BY id DESC LIMIT 40').all(u, u);
  res.json(rows);
});

app.post('/api/messages', (req, res) => {
  const { sender, recipient, content } = req.body || {};
  if (!sender || !recipient || !content) return res.status(400).json({ error: 'sender, recipient, content required' });
  db.prepare('INSERT INTO direct_messages (sender, recipient, content) VALUES (?, ?, ?)').run(
    String(sender).trim(),
    String(recipient).trim(),
    String(content).trim()
  );
  const targetUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(recipient);
  if (targetUser) {
    createNotification(targetUser.id, 0, 'dm', `💌 @${sender}님으로부터 새 쪽지(DM): "${String(content).slice(0, 40)}"`, 'devlog', 1);
  }
  const rows = db.prepare('SELECT * FROM direct_messages WHERE recipient = ? OR sender = ? ORDER BY id DESC LIMIT 40').all(sender, sender);
  res.status(201).json(rows);
});

app.put('/api/devlogs/:id', authenticateToken, (req: any, res: any) => {
  const devlogId = req.params.id;
  const { title, content, tags, image_url } = req.body;
  const existing: any = db.prepare('SELECT * FROM devlogs WHERE id = ?').get(devlogId);
  if (!existing) return res.status(404).json({ error: 'DevLog not found' });
  if (Number(existing.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Not authorized to edit this DevLog' });
  }

  const updatedTitle = title !== undefined ? title : existing.title;
  const updatedContent = content !== undefined ? content : existing.content;
  const updatedTags = tags !== undefined ? JSON.stringify(tags) : existing.tags;
  const updatedImage = image_url !== undefined ? image_url : existing.image_url;

  db.prepare('UPDATE devlogs SET title = ?, content = ?, tags = ?, image_url = ? WHERE id = ?')
    .run(updatedTitle, updatedContent, updatedTags, updatedImage, devlogId);

  res.json({
    id: String(devlogId),
    title: updatedTitle,
    content: updatedContent,
    image_url: updatedImage,
    tags: tags !== undefined ? tags : (existing.tags ? JSON.parse(existing.tags) : [])
  });
});

app.delete('/api/devlogs/:id', authenticateToken, (req: any, res: any) => {
  const devlogId = req.params.id;
  const existing: any = db.prepare('SELECT * FROM devlogs WHERE id = ?').get(devlogId);
  if (!existing) return res.status(404).json({ error: 'DevLog not found' });
  if (Number(existing.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Not authorized to delete this DevLog' });
  }

  db.prepare('DELETE FROM comments WHERE devlog_id = ?').run(devlogId);
  db.prepare('DELETE FROM devlog_likes WHERE devlog_id = ?').run(devlogId);
  db.prepare('DELETE FROM devlogs WHERE id = ?').run(devlogId);
  res.json({ success: true });
});

app.post('/api/devlogs/:id/vote', (req: any, res: any) => {
  const devlogId = req.params.id;
  const option = req.body?.option === 'B' ? 'B' : 'A';
  if (option === 'A') {
    db.prepare('UPDATE devlogs SET poll_votes_a = COALESCE(poll_votes_a, 0) + 1 WHERE id = ?').run(devlogId);
  } else {
    db.prepare('UPDATE devlogs SET poll_votes_b = COALESCE(poll_votes_b, 0) + 1 WHERE id = ?').run(devlogId);
  }
  const row = db.prepare('SELECT poll_votes_a, poll_votes_b FROM devlogs WHERE id = ?').get(devlogId) as any;
  res.json({ poll_votes_a: row?.poll_votes_a || 0, poll_votes_b: row?.poll_votes_b || 0 });
});

app.post('/api/devlogs/:id/like', authenticateToken, (req: any, res: any) => {
  const devlogId = req.params.id;
  const userId = req.user.id;

  const devlogStmt = db.prepare('SELECT id, likes FROM devlogs WHERE id = ?');
  const devlog: any = devlogStmt.get(devlogId);
  if (!devlog) return res.status(404).json({ error: 'DevLog not found' });

  const existingStmt = db.prepare('SELECT id FROM devlog_likes WHERE devlog_id = ? AND user_id = ?');
  const existing = existingStmt.get(devlogId, userId);

  let isLiked = false;
  let newLikes = devlog.likes;

  if (existing) {
    db.prepare('DELETE FROM devlog_likes WHERE devlog_id = ? AND user_id = ?').run(devlogId, userId);
    newLikes = Math.max(0, devlog.likes - 1);
    db.prepare('UPDATE devlogs SET likes = ? WHERE id = ?').run(newLikes, devlogId);
    isLiked = false;
  } else {
    db.prepare('INSERT INTO devlog_likes (devlog_id, user_id) VALUES (?, ?)').run(devlogId, userId);
    newLikes = devlog.likes + 1;
    db.prepare('UPDATE devlogs SET likes = ? WHERE id = ?').run(newLikes, devlogId);
    isLiked = true;
  }

  res.json({ liked: isLiked, likes: newLikes });
});

app.post('/api/devlogs/:id/comments', authenticateToken, (req: any, res: any) => {
  const devlogId = req.params.id;
  const { content } = req.body;
  const userId = req.user.id;

  if (!content) return res.status(400).json({ error: 'Content is required' });

  const stmt = db.prepare('INSERT INTO comments (devlog_id, user_id, content) VALUES (?, ?, ?)');
  const info = stmt.run(devlogId, userId, content);

  const targetLog: any = db.prepare('SELECT user_id, title FROM devlogs WHERE id = ?').get(devlogId);
  if (targetLog) {
    createNotification(targetLog.user_id, userId, 'comment', `${req.user.username}님이 "${targetLog.title}"에 댓글을 남겼습니다.`, 'devlog', devlogId);
  }

  res.status(201).json({
    id: info.lastInsertRowid.toString(),
    devlog_id: devlogId,
    content,
    author: req.user.username,
    created_at: new Date().toISOString()
  });
});

app.delete('/api/devlogs/:id/comments/:commentId', authenticateToken, (req: any, res: any) => {
  const { commentId } = req.params;
  const existing: any = db.prepare('SELECT * FROM comments WHERE id = ?').get(commentId);
  if (!existing) return res.status(404).json({ error: 'Comment not found' });
  if (Number(existing.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Not authorized to delete this comment' });
  }
  db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);
  res.json({ success: true });
});

// Asset Hub Routes
app.get('/api/assets', optionalAuthenticateToken, (req: any, res: any) => {
  const { category, search } = req.query;
  let query = `
    SELECT a.*, u.username as author,
      (SELECT AVG(rating) FROM asset_feedbacks WHERE asset_id = a.id) as avg_rating,
      (SELECT COUNT(*) FROM asset_feedbacks WHERE asset_id = a.id) as feedback_count
    FROM assets a
    LEFT JOIN users u ON a.user_id = u.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (category) {
    query += ` AND a.category = ?`;
    params.push(category);
  }

  if (search) {
    query += ` AND (a.title LIKE ? OR a.description LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }

  query += ` ORDER BY a.id DESC`;

  const stmt = db.prepare(query);
  const assets = stmt.all(...params).map((asset: any) => ({
    ...asset,
    id: asset.id.toString(),
    tags: asset.tags ? JSON.parse(asset.tags) : [],
    is_liked: req.user
      ? !!db.prepare('SELECT 1 FROM asset_likes WHERE asset_id = ? AND user_id = ?').get(asset.id, req.user.id)
      : false,
    avg_rating: asset.avg_rating ? Math.round(asset.avg_rating * 10) / 10 : 0
  }));

  res.json(assets);
});

app.get('/api/assets/:id', optionalAuthenticateToken, (req: any, res: any) => {
  const assetId = req.params.id;
  const stmt = db.prepare(`
    SELECT a.*, u.username as author,
      (SELECT AVG(rating) FROM asset_feedbacks WHERE asset_id = a.id) as avg_rating,
      (SELECT COUNT(*) FROM asset_feedbacks WHERE asset_id = a.id) as feedback_count
    FROM assets a
    LEFT JOIN users u ON a.user_id = u.id
    WHERE a.id = ?
  `);
  const asset: any = stmt.get(assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });

  asset.id = asset.id.toString();
  asset.tags = asset.tags ? JSON.parse(asset.tags) : [];
  asset.avg_rating = asset.avg_rating ? Math.round(asset.avg_rating * 10) / 10 : 0;
  asset.is_liked = req.user
    ? !!db.prepare('SELECT 1 FROM asset_likes WHERE asset_id = ? AND user_id = ?').get(assetId, req.user.id)
    : false;

  const feedbackStmt = db.prepare(`
    SELECT f.*, u.username as author
    FROM asset_feedbacks f
    JOIN users u ON f.user_id = u.id
    WHERE f.asset_id = ?
    ORDER BY f.created_at DESC
  `);
  asset.feedbacks = feedbackStmt.all(assetId).map((f: any) => ({
    ...f,
    id: f.id.toString(),
    asset_id: f.asset_id.toString()
  }));

  res.json(asset);
});

try { db.exec("ALTER TABLE assets ADD COLUMN license TEXT DEFAULT 'CC0';"); } catch { }

app.post('/api/assets', authenticateToken, (req: any, res: any) => {
  const { title, description, category, file_url, image_url, tags, code_snippet, license } = req.body;
  const userId = req.user.id;

  if (!title) return res.status(400).json({ error: 'Title is required' });
  const allowedLicenses = new Set(['CC0', 'CC-BY', 'MIT']);
  const normalizedLicense = allowedLicenses.has(String(license || '').trim()) ? String(license).trim() : 'CC0';

  const stmt = db.prepare('INSERT INTO assets (user_id, title, description, category, file_url, image_url, tags, code_snippet, license) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const info = stmt.run(userId, title, description || '', category || '2D', file_url || '', image_url || null, JSON.stringify(tags || []), code_snippet || null, normalizedLicense);

  // 팔로워들에게 실시간 에셋 알림 푸시
  try {
    const followers = db.prepare('SELECT follower_id FROM user_follows WHERE following_username = ?').all(req.user.username) as Array<{ follower_id: number }>;
    for (const f of followers) {
      createNotification(
        f.follower_id,
        userId,
        'follow_asset',
        `🧊 @${req.user.username}님이 [${category || '2D'}] 에셋 "${String(title).slice(0, 40)}"을(를) 공유했습니다!`,
        'asset',
        info.lastInsertRowid
      );
    }
  } catch { }

  res.status(201).json({
    id: info.lastInsertRowid.toString(),
    title,
    description: description || '',
    category: category || '2D',
    license: normalizedLicense,
    file_url: file_url || '',
    image_url: image_url || null,
    author: req.user.username,
    tags: tags || [],
    likes: 0,
    avg_rating: 0,
    feedback_count: 0
  });
});

app.delete('/api/assets/:id', authenticateToken, (req: any, res: any) => {
  const assetId = req.params.id;
  const existing: any = db.prepare('SELECT * FROM assets WHERE id = ?').get(assetId);
  if (!existing) return res.status(404).json({ error: 'Asset not found' });
  if (Number(existing.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Not authorized to delete this asset' });
  }

  db.prepare('DELETE FROM asset_feedbacks WHERE asset_id = ?').run(assetId);
  db.prepare('DELETE FROM assets WHERE id = ?').run(assetId);
  res.json({ success: true });
});

app.post('/api/assets/:id/feedbacks', authenticateToken, (req: any, res: any) => {
  const assetId = req.params.id;
  const { rating, feedback_type, content } = req.body;
  const userId = req.user.id;

  if (!content) return res.status(400).json({ error: 'Feedback content is required' });

  const stmt = db.prepare('INSERT INTO asset_feedbacks (asset_id, user_id, rating, feedback_type, content) VALUES (?, ?, ?, ?, ?)');
  const info = stmt.run(assetId, userId, rating || 5, feedback_type || 'General', content);

  const targetAsset: any = db.prepare('SELECT user_id, title FROM assets WHERE id = ?').get(assetId);
  if (targetAsset) {
    createNotification(targetAsset.user_id, userId, 'feedback', `${req.user.username}님이 에셋 "${targetAsset.title}"에 리뷰를 남겼습니다.`, 'asset', assetId);
  }

  res.status(201).json({
    id: info.lastInsertRowid.toString(),
    asset_id: assetId,
    rating: rating || 5,
    feedback_type: feedback_type || 'General',
    content,
    author: req.user.username,
    created_at: new Date().toISOString()
  });
});

app.put('/api/assets/:id', authenticateToken, (req: any, res: any) => {
  const assetId = req.params.id;
  const { title, description, category, file_url, image_url, tags } = req.body;
  const existing: any = db.prepare('SELECT * FROM assets WHERE id = ?').get(assetId);
  if (!existing) return res.status(404).json({ error: 'Asset not found' });
  if (Number(existing.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Not authorized to edit this asset' });
  }

  const next = {
    title: title !== undefined ? title : existing.title,
    description: description !== undefined ? description : existing.description,
    category: category !== undefined ? category : existing.category,
    file_url: file_url !== undefined ? file_url : existing.file_url,
    image_url: image_url !== undefined ? image_url : existing.image_url,
    tags: tags !== undefined ? JSON.stringify(tags) : existing.tags,
  };
  db.prepare('UPDATE assets SET title = ?, description = ?, category = ?, file_url = ?, image_url = ?, tags = ? WHERE id = ?')
    .run(next.title, next.description, next.category, next.file_url, next.image_url, next.tags, assetId);

  res.json({ ...next, id: String(assetId), tags: next.tags ? JSON.parse(next.tags) : [] });
});

app.post('/api/assets/:id/download', (req: any, res: any) => {
  const assetId = req.params.id;
  db.prepare('UPDATE assets SET downloads = COALESCE(downloads, 0) + 1 WHERE id = ?').run(assetId);
  const row = db.prepare('SELECT downloads FROM assets WHERE id = ?').get(assetId) as any;
  res.json({ downloads: row?.downloads || 1 });
});

app.post('/api/assets/:id/like', authenticateToken, (req: any, res: any) => {
  const assetId = req.params.id;
  const userId = req.user.id;
  const asset: any = db.prepare('SELECT id, user_id, title, likes FROM assets WHERE id = ?').get(assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });

  const existing = db.prepare('SELECT id FROM asset_likes WHERE asset_id = ? AND user_id = ?').get(assetId, userId);
  let liked = false;
  let newLikes = asset.likes || 0;
  if (existing) {
    db.prepare('DELETE FROM asset_likes WHERE asset_id = ? AND user_id = ?').run(assetId, userId);
    newLikes = Math.max(0, newLikes - 1);
  } else {
    db.prepare('INSERT INTO asset_likes (asset_id, user_id) VALUES (?, ?)').run(assetId, userId);
    newLikes += 1;
    liked = true;
    createNotification(asset.user_id, userId, 'like', `${req.user.username}님이 에셋 "${asset.title}"을(를) 좋아합니다.`, 'asset', assetId);
  }
  db.prepare('UPDATE assets SET likes = ? WHERE id = ?').run(newLikes, assetId);
  res.json({ liked, likes: newLikes });
});

// Notifications + Real-Time SSE Stream
app.get('/api/notifications/stream', (req: any, res: any) => {
  const authHeader = req.headers['authorization'];
  const headerToken = authHeader && authHeader.split(' ')[1];
  const rawToken = String(req.query?.token || headerToken || '').trim();
  if (!rawToken) return res.status(401).json({ error: 'Token required' });

  jwt.verify(rawToken, JWT_SECRET, (err: any, user: any) => {
    if (err || !user?.id) return res.status(403).json({ error: 'Invalid token' });
    const userId = Number(user.id);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    (res as any).flushHeaders?.();

    let bucket = userNotifSseClients.get(userId);
    if (!bucket) {
      bucket = new Set();
      userNotifSseClients.set(userId, bucket);
    }
    bucket.add(res);

    const items = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30')
      .all(userId)
      .map((n: any) => ({ ...n, id: String(n.id), ref_id: n.ref_id != null ? String(n.ref_id) : null, is_read: !!n.is_read }));
    const unread = items.filter((n: any) => !n.is_read).length;

    try {
      res.write(`data: ${JSON.stringify({ type: 'init', unread, items })}\n\n`);
    } catch { }

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        bucket?.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      bucket?.delete(res);
      if (bucket && bucket.size === 0) userNotifSseClients.delete(userId);
    });
  });
});

app.get('/api/notifications', authenticateToken, (req: any, res: any) => {
  const items = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(req.user.id)
    .map((n: any) => ({ ...n, id: String(n.id), ref_id: n.ref_id != null ? String(n.ref_id) : null, is_read: !!n.is_read }));
  const unread = items.filter((n: any) => !n.is_read).length;
  res.json({ unread, items });
});

app.post('/api/notifications/read', authenticateToken, (req: any, res: any) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ success: true });
});

app.post('/api/notifications/:id/read', authenticateToken, (req: any, res: any) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// Image upload (base64 JSON, max ~5MB). Uses Cloudinary (unsigned preset) when configured, else local disk.
const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD_PRESET = process.env.CLOUDINARY_UPLOAD_PRESET;

app.post('/api/upload', authenticateToken, async (req: any, res: any) => {
  const { data } = req.body || {};
  if (!data || typeof data !== 'string') return res.status(400).json({ error: 'data is required' });

  const match = data.match(/^data:(image\/(png|jpeg|jpg|gif|webp));base64,(.+)$/);
  if (!match) return res.status(400).json({ error: 'Only png/jpeg/gif/webp images are allowed' });

  const buffer = Buffer.from(match[3], 'base64');
  if (buffer.length > 5 * 1024 * 1024) return res.status(413).json({ error: 'File too large (max 5MB)' });

  if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET) {
    try {
      const form = new URLSearchParams({ file: data, upload_preset: CLOUDINARY_UPLOAD_PRESET });
      const cloudRes = await axios.post(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
        form.toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, maxBodyLength: Infinity }
      );
      return res.status(201).json({ url: cloudRes.data.secure_url, storage: 'cloudinary' });
    } catch (e: any) {
      console.error('Cloudinary upload failed, falling back to local disk:', e.response?.data || e.message);
    }
  }

  const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
  const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, safeName), buffer);

  const host = req.get('host');
  const rawProto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const protocol = rawProto.split(',')[0].trim();
  res.status(201).json({ url: `${protocol}://${host}/uploads/${safeName}`, storage: 'local' });
});

// ── Wave 7 Feature 4: Direct Asset File Upload (.glb/.obj/.wav/.ogg/.mp3/.cs/.gd/.png/.zip up to 10MB) ──
const ALLOWED_ASSET_EXTS = new Set(['glb', 'obj', 'wav', 'ogg', 'mp3', 'cs', 'gd', 'png', 'jpg', 'jpeg', 'webp', 'zip']);

app.post('/api/upload-asset', authenticateToken, (req: any, res: any) => {
  const { data, filename } = req.body || {};
  if (!data || typeof data !== 'string' || !filename) {
    return res.status(400).json({ error: 'data and filename are required' });
  }
  const cleanName = String(filename).trim().replace(/[^a-zA-Z0-9._-]/g, '_');
  const extMatch = cleanName.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';
  if (!ALLOWED_ASSET_EXTS.has(ext)) {
    return res.status(400).json({ error: '허용 확장자: .glb, .obj, .wav, .ogg, .mp3, .cs, .gd, .png, .jpg, .webp, .zip' });
  }
  const b64Match = data.match(/^data:[^;]+;base64,(.+)$/);
  const rawB64 = b64Match ? b64Match[1] : data;
  const buffer = Buffer.from(rawB64, 'base64');
  if (!buffer.length) return res.status(400).json({ error: 'Invalid empty file' });
  if (buffer.length > 10 * 1024 * 1024) return res.status(413).json({ error: '파일 크기는 최대 10MB까지 업로드할 수 있습니다.' });

  const storedName = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${cleanName.slice(-40)}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, storedName), buffer);

  const host = req.get('host');
  const rawProto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const protocol = rawProto.split(',')[0].trim();
  res.status(201).json({
    url: `${protocol}://${host}/uploads/${storedName}`,
    filename: cleanName,
    sizeBytes: buffer.length,
  });
});

// ── Wave 7 Feature 2 & 5: 48H Game Jam Squad Room & Creator Follow System ──
db.exec(`
  CREATE TABLE IF NOT EXISTS jam_squads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    engine TEXT DEFAULT 'Godot 4',
    leader TEXT NOT NULL,
    slots_json TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS user_follows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    follower_id INTEGER NOT NULL,
    following_username TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(follower_id, following_username)
  );
`);

try {
  const sqCnt = (db.prepare('SELECT COUNT(*) as c FROM jam_squads').get() as any).c;
  if (sqCnt === 0) {
    const insSq = db.prepare('INSERT INTO jam_squads (title, engine, leader, slots_json, description) VALUES (?, ?, ?, ?, ?)');
    insSq.run(
      '1-Bit Gravity Crypt 잼 스쿼드',
      'Godot 4',
      'PixelKnight',
      JSON.stringify([
        { role: '💻 프로그래머', filledBy: 'PixelKnight' },
        { role: '🎨 2D 도트/아트', filledBy: null },
        { role: '🎵 사운드/BGM', filledBy: null },
        { role: '📋 기획/레벨', filledBy: 'GodotCrafter' },
      ]),
      '이번 주 48H 게임잼 1버튼 중력 던전 함께 완주할 도트/사운드 팀원 구합니다!'
    );
    insSq.run(
      'Dash & Parry 보스러시 팀',
      'Unity 6',
      'ShaderWizard',
      JSON.stringify([
        { role: '💻 프로그래머', filledBy: 'ShaderWizard' },
        { role: '🎨 2D 도트/아트', filledBy: null },
        { role: '🎵 사운드/BGM', filledBy: null },
      ]),
      '유니티 2D 패링 보스러시 잼 빌드 같이 깎으실 분 바로 슬롯 합류해 주세요!'
    );
  }
} catch { }

const formatSquad = (row: any) => {
  let slots: Array<{ role: string; filledBy: string | null }> = [];
  try { slots = JSON.parse(row.slots_json || '[]'); } catch { }
  return {
    id: String(row.id),
    title: row.title,
    engine: row.engine || 'Unity',
    leader: row.leader,
    slots,
    description: row.description || '',
    created_at: row.created_at,
  };
};

app.get('/api/jams/squads', (_req, res) => {
  const rows = db.prepare('SELECT * FROM jam_squads ORDER BY id DESC LIMIT 30').all() as any[];
  res.json(rows.map(formatSquad));
});

app.post('/api/jams/squads', (req, res) => {
  const { title, engine, leader, description, roles } = req.body || {};
  const cleanTitle = String(title || '').trim().slice(0, 80);
  if (!cleanTitle) return res.status(400).json({ error: 'title required' });
  const cleanLeader = String(leader || 'IndieDev').trim().slice(0, 40) || 'IndieDev';
  const roleList = Array.isArray(roles) && roles.length > 0
    ? roles.map((r: any) => String(r))
    : ['💻 프로그래머', '🎨 2D 도트/아트', '🎵 사운드/BGM', '📋 기획/레벨'];
  const slots = roleList.map((role: string, idx: number) => ({
    role,
    filledBy: idx === 0 ? cleanLeader : null,
  }));

  db.prepare('INSERT INTO jam_squads (title, engine, leader, slots_json, description) VALUES (?, ?, ?, ?, ?)').run(
    cleanTitle,
    String(engine || 'Godot 4').trim().slice(0, 30),
    cleanLeader,
    JSON.stringify(slots),
    String(description || '48시간 게임잼 완주 목표 스쿼드입니다!').trim().slice(0, 200)
  );
  const rows = db.prepare('SELECT * FROM jam_squads ORDER BY id DESC LIMIT 30').all() as any[];
  res.status(201).json(rows.map(formatSquad));
});

app.post('/api/jams/squads/:id/join', (req, res) => {
  const squadId = Number(req.params.id);
  const row: any = db.prepare('SELECT * FROM jam_squads WHERE id = ?').get(squadId);
  if (!row) return res.status(404).json({ error: 'Squad not found' });

  const { role, applicant } = req.body || {};
  const cleanApplicant = String(applicant || 'Creator').trim().slice(0, 40) || 'Creator';
  let slots: Array<{ role: string; filledBy: string | null }> = [];
  try { slots = JSON.parse(row.slots_json || '[]'); } catch { }

  const target = slots.find((s) => s.role === role);
  if (!target) return res.status(400).json({ error: 'Role slot not found' });
  if (target.filledBy) return res.status(409).json({ error: '이미 모집 완료된 포지션입니다.' });

  target.filledBy = cleanApplicant;
  db.prepare('UPDATE jam_squads SET slots_json = ? WHERE id = ?').run(JSON.stringify(slots), squadId);

  try {
    const leaderUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(row.leader);
    if (leaderUser) {
      createNotification(
        leaderUser.id,
        0,
        'squad_join',
        `🤝 @${cleanApplicant}님이 [${row.title}] 게임잼 스쿼드의 [${role}] 슬롯에 합류했습니다!`,
        'devlog',
        1
      );
    }
  } catch { }

  const updated = db.prepare('SELECT * FROM jam_squads WHERE id = ?').get(squadId);
  res.json({ ok: true, squad: formatSquad(updated) });
});

app.get('/api/follows', authenticateToken, (req: any, res: any) => {
  const rows = db.prepare('SELECT following_username FROM user_follows WHERE follower_id = ? ORDER BY id DESC').all(req.user.id) as any[];
  res.json({ following: rows.map((r) => r.following_username) });
});

app.post('/api/follows/:username', authenticateToken, (req: any, res: any) => {
  const target = String(req.params.username || '').trim();
  if (!target) return res.status(400).json({ error: 'Target username required' });
  if (target === req.user.username) return res.status(400).json({ error: 'Cannot follow yourself' });

  const existing = db.prepare('SELECT id FROM user_follows WHERE follower_id = ? AND following_username = ?').get(req.user.id, target);
  let followingNow = false;
  if (existing) {
    db.prepare('DELETE FROM user_follows WHERE follower_id = ? AND following_username = ?').run(req.user.id, target);
    followingNow = false;
  } else {
    db.prepare('INSERT INTO user_follows (follower_id, following_username) VALUES (?, ?)').run(req.user.id, target);
    followingNow = true;
    try {
      const targetUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(target);
      if (targetUser) {
        createNotification(targetUser.id, req.user.id, 'follow', `⭐ @${req.user.username}님이 회원님을 팔로우하기 시작했습니다!`, 'devlog', 1);
      }
    } catch { }
  }

  const list = (db.prepare('SELECT following_username FROM user_follows WHERE follower_id = ? ORDER BY id DESC').all(req.user.id) as any[]).map((r) => r.following_username);
  const cntRow = db.prepare('SELECT COUNT(*) as c FROM user_follows WHERE following_username = ?').get(target) as any;
  res.json({ following: followingNow, followingList: list, followerCount: Number(cntRow?.c || 0) });
});

// ── Wave 8: Project Hub, GitHub Commits & Dev Streak, QA Issue Board, Cross-Promo/Key Drop, Asset Pack ZIP ──
db.exec(`
  CREATE TABLE IF NOT EXISTS project_guestbook (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_title TEXT NOT NULL,
    author TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS qa_issues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    devlog_id INTEGER NOT NULL,
    reporter TEXT NOT NULL,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    detail TEXT,
    status TEXT DEFAULT 'open',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS promo_listings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    game_name TEXT NOT NULL,
    steam_app_id TEXT,
    author TEXT NOT NULL,
    description TEXT,
    keys_total INTEGER DEFAULT 0,
    keys_claimed INTEGER DEFAULT 0,
    requests_json TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

try {
  const qaCnt = (db.prepare('SELECT COUNT(*) as c FROM qa_issues').get() as any).c;
  if (qaCnt === 0) {
    const latestLogs = db.prepare('SELECT id FROM devlogs ORDER BY id DESC LIMIT 3').all() as Array<{ id: number }>;
    if (latestLogs.length > 0) {
      const insQa = db.prepare('INSERT INTO qa_issues (devlog_id, reporter, category, title, detail, status) VALUES (?, ?, ?, ?, ?, ?)');
      insQa.run(latestLogs[0].id, 'PixelKnight', '🎮 조작감', '대시 직후 공중 점프 입력 버퍼가 0.08초 짧게 끊깁니다', '코요테 타임 직후 대시 연계 시 입력 버퍼 0.12초로 늘리면 훨씬 쾌적할 것 같습니다.', 'in_progress');
      insQa.run(latestLogs[0].id, 'GodotCrafter', '🐛 버그', '16:10 스팀덱 해상도에서 우측 미니맵 12px 잘림', 'Canvas Scaler Match 0.5 조정 시 해결 확인했습니다.', 'fixed');
      if (latestLogs[1]) {
        insQa.run(latestLogs[1].id, 'IndieSoundLab', '⚖️ 밸런스', '2페이즈 탄막 속도가 초회 플레이 기준 15% 빠름', '첫 탄막 예고선(0.3s) 추가 추천합니다!', 'open');
      }
    }
  }
} catch { }

try {
  const promoCnt = (db.prepare('SELECT COUNT(*) as c FROM promo_listings').get() as any).c;
  if (promoCnt === 0) {
    const insPromo = db.prepare(
      'INSERT INTO promo_listings (type, title, game_name, steam_app_id, author, description, keys_total, keys_claimed, requests_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insPromo.run(
      'bundle',
      '2026 K-인디 로그라이크/도트 스팀 번들 합작 파트너 2팀 모집',
      'Neon Abyssal Dungeon',
      '3201140',
      'PixelKnight',
      '스팀 출시일이 비슷한 2D 도트/액션 인디게임 3~4종을 묶어 Complete-The-Set 번들로 상호 위시리스트 시너지를 낼 팀을 찾습니다.',
      0,
      0,
      JSON.stringify([{ applicant: 'GodotCrafter', channelUrl: 'https://store.steampowered.com/app/3757750/', note: 'Cozy Pixel Valley 합류 희망합니다!', created_at: '2026-12-09' }])
    );
    insPromo.run(
      'swap',
      '스팀 넥스트 페스트 대비 데모 맞플레이 & 상점 피드백 교환해요',
      'Cozy Pixel Valley',
      '3757750',
      'GodotCrafter',
      '서로 WebGL/스팀 데모 15분 플레이 후 상점 태그·트레일러·튜토리얼 5줄 정밀 피드백을 교환하실 개발자분 환영합니다.',
      0,
      0,
      '[]'
    );
    insPromo.run(
      'keydrop',
      '[선착순 20키] 보스러시 얼리빌드 스트리머/리뷰어 베타 키 드랍',
      'Chrono Parry EX',
      '2940810',
      'ShaderWizard',
      '유튜브·치지직·트위치 인디게임 리뷰어 및 QA 테스터분들께 테스트 빌드 스팀 키를 즉시 발급해 드립니다. (방송 허용)',
      20,
      6,
      JSON.stringify([{ applicant: 'IndieGamerTV', channelUrl: 'https://chzzk.naver.com/', note: '주말 방송에서 보스러시 리뷰 예정입니다!', created_at: '2026-12-09' }])
    );
  }
} catch { }

// Wave 9: Project Privacy Settings, Public Roadmap & Fan Upvote, Weekly Trending Awards
db.exec(`
  CREATE TABLE IF NOT EXISTS project_settings (
    project_title TEXT PRIMARY KEY,
    owner_username TEXT NOT NULL,
    is_private INTEGER DEFAULT 0,
    access_code TEXT DEFAULT '',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS project_roadmap (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_title TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'planned',
    votes INTEGER DEFAULT 0,
    voters_json TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

try {
  const rmCnt = (db.prepare('SELECT COUNT(*) as c FROM project_roadmap').get() as any).c;
  if (rmCnt === 0) {
    const firstProj = db.prepare("SELECT TRIM(series_title) as st FROM devlogs WHERE TRIM(COALESCE(series_title, '')) != '' ORDER BY id DESC LIMIT 1").get() as any;
    const sampleTitle = firstProj?.st || 'Cozy Pixel Valley';
    const insRm = db.prepare('INSERT INTO project_roadmap (project_title, title, description, status, votes, voters_json) VALUES (?, ?, ?, ?, ?, ?)');
    insRm.run(sampleTitle, '보스 2페이즈 패턴 & 패링 히트스톱 보강', '플레이테스트 피드백을 반영해 전조 이펙트와 0.06초 히트스톱 튜닝 진행', 'shipped', 18, JSON.stringify(['PixelKnight', 'ShaderWizard']));
    insRm.run(sampleTitle, '스팀 덱 16:10 UI 스케일링 및 컨트롤러 진동 지원', 'Steam Deck 1280x800 화면에서 HUD 겹침 제거 및 듀얼센스 햅틱 연동', 'in_progress', 24, JSON.stringify(['GodotCrafter', 'IndieSoundLab']));
    insRm.run(sampleTitle, '무한 보스 러시 아레나 모드 & 글로벌 리더보드', '클리어 후 엔드게임 콘텐츠로 타임어택 리더보드 추가 예정', 'planned', 31, JSON.stringify(['PixelKnight']));
  }
} catch { }

try { db.exec("ALTER TABLE users ADD COLUMN equipped_badge TEXT DEFAULT '';"); } catch {}

const getProjectPrivacy = (projectTitle: string, fallbackOwner: string) => {
  const row: any = db.prepare('SELECT * FROM project_settings WHERE project_title = ?').get(projectTitle);
  return {
    is_private: Boolean(row?.is_private),
    access_code: String(row?.access_code || ''),
    owner_username: String(row?.owner_username || fallbackOwner || ''),
  };
};

db.exec(`
  CREATE TABLE IF NOT EXISTS project_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_title TEXT NOT NULL,
    member_username TEXT NOT NULL,
    role TEXT NOT NULL,
    added_by TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(project_title, member_username)
  );
`);

const getProjectMembers = (projectTitle: string) =>
  db.prepare('SELECT id, member_username, role, added_by, created_at FROM project_members WHERE project_title = ? ORDER BY id ASC').all(projectTitle)
    .map((m: any) => ({ ...m, id: String(m.id) }));

const getRoadmapForProject = (projectTitle: string) => {
  const rows = db.prepare('SELECT * FROM project_roadmap WHERE project_title = ? ORDER BY votes DESC, id DESC').all(projectTitle) as any[];
  return rows.map((r) => {
    let voters: string[] = [];
    try { voters = JSON.parse(r.voters_json || '[]'); } catch { }
    return {
      id: String(r.id),
      project_title: r.project_title,
      title: r.title,
      description: r.description || '',
      status: r.status || 'planned',
      votes: Number(r.votes || 0),
      voters,
      created_at: r.created_at,
    };
  });
};

// Wave 8 Feature 1 + Wave 9 Privacy: Project Hub (Auto-grouped by series_title)
app.get('/api/projects', optionalAuthenticateToken, (req: any, res: any) => {
  const viewer = String(req.user?.username || '').trim();
  const rows = db.prepare(`
    SELECT d.*, u.username as author, u.engine as author_engine
    FROM devlogs d
    JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) != ''
    ORDER BY d.id DESC
  `).all() as any[];

  const map = new Map<string, any>();
  for (const row of rows) {
    const title = String(row.series_title).trim();
    if (!title) continue;
    let parsedTags: string[] = [];
    try { parsedTags = JSON.parse(row.tags || '[]'); } catch { }
    const existing = map.get(title);
    if (!existing) {
      map.set(title, {
        title,
        author: row.author,
        engine: row.author_engine || 'Unity',
        cover_image: row.image_url || null,
        latest_progress: Number(row.progress_pct || 0),
        post_count: 1,
        total_likes: Number(row.likes || 0),
        steam_app_id: row.steam_app_id || null,
        demo_url: row.demo_url || null,
        tags: parsedTags.slice(0, 5),
        updated_at: row.created_at,
        latest_devlog_id: String(row.id),
      });
    } else {
      existing.post_count += 1;
      existing.total_likes += Number(row.likes || 0);
      if (!existing.cover_image && row.image_url) existing.cover_image = row.image_url;
      if (!existing.steam_app_id && row.steam_app_id) existing.steam_app_id = row.steam_app_id;
      if (!existing.demo_url && row.demo_url) existing.demo_url = row.demo_url;
      if (Number(row.progress_pct || 0) > existing.latest_progress) {
        existing.latest_progress = Number(row.progress_pct || 0);
      }
    }
  }

  const projects = Array.from(map.values())
    .map((proj) => {
      const privacy = getProjectPrivacy(proj.title, proj.author);
      const isOwner = Boolean(viewer && (viewer === proj.author || viewer === privacy.owner_username));
      const members = getProjectMembers(proj.title);
      const isMember = Boolean(viewer && members.some((m: any) => m.member_username === viewer));
      const gb = db.prepare('SELECT COUNT(*) as c FROM project_guestbook WHERE project_title = ?').get(proj.title) as any;
      return {
        ...proj,
        guestbook_count: Number(gb?.c || 0),
        is_private: privacy.is_private,
        is_owner: isOwner,
        is_member: isMember,
      };
    })
    .filter((proj) => !proj.is_private || proj.is_owner || proj.is_member);
  res.json(projects);
});

app.get('/api/projects/:title', optionalAuthenticateToken, (req: any, res: any) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  if (!title) return res.status(400).json({ error: 'Project title required' });

  const devlogs = db.prepare(`
    SELECT d.*, u.username as author,
      (SELECT COUNT(*) FROM comments c WHERE c.devlog_id = d.id) as comment_count
    FROM devlogs d
    JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ?
    ORDER BY d.id DESC
  `).all(title) as any[];

  if (devlogs.length === 0) return res.status(404).json({ error: 'Project not found' });

  const formattedLogs = devlogs.map((d) => {
    let tags: string[] = [];
    try { tags = JSON.parse(d.tags || '[]'); } catch { }
    return { ...d, id: String(d.id), tags };
  });

  const first = formattedLogs[0];
  const privacy = getProjectPrivacy(title, first.author);
  const viewer = String(req.user?.username || '').trim();
  const isOwner = Boolean(viewer && (viewer === first.author || viewer === privacy.owner_username));
  const members = getProjectMembers(title);
  const isMember = Boolean(viewer && members.some((m: any) => m.member_username === viewer));
  const suppliedCode = String(req.query?.code || '').trim();
  const codeGranted = Boolean(privacy.access_code && suppliedCode && suppliedCode === privacy.access_code);

  if (privacy.is_private && !isOwner && !isMember && !codeGranted) {
    return res.status(403).json({
      error: '비공개 프로젝트입니다. 제작자·팀 멤버 로그인 또는 초대 코드를 입력해 주세요.',
      is_private: true,
      requires_code: Boolean(privacy.access_code),
    });
  }

  const ids = devlogs.map((d) => Number(d.id));
  const placeholders = ids.map(() => '?').join(',');
  const issueRow = db.prepare(
    `SELECT COUNT(*) as total, SUM(CASE WHEN status = 'fixed' THEN 1 ELSE 0 END) as fixed FROM qa_issues WHERE devlog_id IN (${placeholders})`
  ).get(...ids) as any;

  const guestbook = db.prepare(
    'SELECT * FROM project_guestbook WHERE project_title = ? ORDER BY id DESC LIMIT 40'
  ).all(title).map((g: any) => ({ ...g, id: String(g.id) }));

  const roadmap = getRoadmapForProject(title);
  const releases = db.prepare(
    'SELECT * FROM project_releases WHERE project_title = ? ORDER BY id DESC LIMIT 30'
  ).all(title).map((r: any) => ({ ...r, id: String(r.id) }));

  const project = {
    title,
    author: first.author,
    cover_image: formattedLogs.find((d) => d.image_url)?.image_url || null,
    latest_progress: Math.max(...formattedLogs.map((d) => Number(d.progress_pct || 0))),
    post_count: formattedLogs.length,
    total_likes: formattedLogs.reduce((acc, d) => acc + Number(d.likes || 0), 0),
    steam_app_id: formattedLogs.find((d) => d.steam_app_id)?.steam_app_id || null,
    demo_url: formattedLogs.find((d) => d.demo_url)?.demo_url || null,
    tags: Array.from(new Set(formattedLogs.flatMap((d) => d.tags || []))).slice(0, 6),
    updated_at: first.created_at,
    is_private: privacy.is_private,
    is_owner: isOwner,
    access_code: isOwner ? privacy.access_code : undefined,
  };

  res.json({
    project,
    devlogs: formattedLogs,
    guestbook,
    roadmap,
    releases,
    members,
    issue_stats: { total: Number(issueRow?.total || 0), fixed: Number(issueRow?.fixed || 0) },
  });
});

app.patch('/api/projects/:title/settings', authenticateToken, (req: any, res: any) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  if (!title) return res.status(400).json({ error: 'Project title required' });

  const ownerRow: any = db.prepare(`
    SELECT u.username as author
    FROM devlogs d
    JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ?
    ORDER BY d.id DESC LIMIT 1
  `).get(title);
  if (!ownerRow) return res.status(404).json({ error: 'Project not found' });
  if (ownerRow.author !== req.user.username) {
    return res.status(403).json({ error: '프로젝트 제작자만 공개 설정을 변경할 수 있습니다.' });
  }

  const isPrivate = req.body?.is_private ? 1 : 0;
  const accessCode = String(req.body?.access_code || '').trim().slice(0, 24);
  db.prepare(`
    INSERT INTO project_settings (project_title, owner_username, is_private, access_code, updated_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(project_title) DO UPDATE SET
      owner_username = excluded.owner_username,
      is_private = excluded.is_private,
      access_code = excluded.access_code,
      updated_at = CURRENT_TIMESTAMP
  `).run(title, req.user.username, isPrivate, accessCode);

  res.json({ ok: true, is_private: Boolean(isPrivate), access_code: accessCode });
});

app.post('/api/projects/:title/roadmap', authenticateToken, (req: any, res: any) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  const itemTitle = String(req.body?.title || '').trim().slice(0, 120);
  const description = String(req.body?.description || '').trim().slice(0, 300);
  const status = ['planned', 'in_progress', 'shipped'].includes(String(req.body?.status || ''))
    ? String(req.body.status)
    : 'planned';
  if (!title || !itemTitle) return res.status(400).json({ error: '로드맵 항목 제목을 입력해 주세요.' });

  const ownerRow: any = db.prepare(`
    SELECT u.username as author
    FROM devlogs d JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ? ORDER BY d.id DESC LIMIT 1
  `).get(title);
  if (!ownerRow || ownerRow.author !== req.user.username) {
    return res.status(403).json({ error: '프로젝트 제작자만 로드맵 항목을 추가할 수 있습니다.' });
  }

  db.prepare(
    'INSERT INTO project_roadmap (project_title, title, description, status, votes, voters_json) VALUES (?, ?, ?, ?, 1, ?)'
  ).run(title, itemTitle, description, status, JSON.stringify([req.user.username]));

  res.status(201).json(getRoadmapForProject(title));
});

app.patch('/api/projects/:title/roadmap/:itemId', authenticateToken, (req: any, res: any) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  const itemId = Number(req.params.itemId);
  const status = String(req.body?.status || '').trim();
  if (!['planned', 'in_progress', 'shipped'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const ownerRow: any = db.prepare(`
    SELECT u.username as author
    FROM devlogs d JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ? ORDER BY d.id DESC LIMIT 1
  `).get(title);
  if (!ownerRow || ownerRow.author !== req.user.username) {
    return res.status(403).json({ error: '프로젝트 제작자만 로드맵 상태를 변경할 수 있습니다.' });
  }

  db.prepare('UPDATE project_roadmap SET status = ? WHERE id = ? AND project_title = ?').run(status, itemId, title);
  res.json(getRoadmapForProject(title));
});

app.post('/api/projects/:title/roadmap/:itemId/upvote', (req: any, res: any) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  const itemId = Number(req.params.itemId);
  const voterKey = String(req.body?.voterKey || 'anon').trim().slice(0, 60) || 'anon';

  const row: any = db.prepare('SELECT * FROM project_roadmap WHERE id = ? AND project_title = ?').get(itemId, title);
  if (!row) return res.status(404).json({ error: 'Roadmap item not found' });

  let voters: string[] = [];
  try { voters = JSON.parse(row.voters_json || '[]'); } catch { }
  if (voters.includes(voterKey)) {
    voters = voters.filter((v) => v !== voterKey);
  } else {
    voters.push(voterKey);
  }
  const nextVotes = voters.length;
  db.prepare('UPDATE project_roadmap SET voters_json = ?, votes = ? WHERE id = ?').run(JSON.stringify(voters), nextVotes, itemId);
  res.json(getRoadmapForProject(title));
});

// Wave 9 Feature 5: Weekly Trending Leaderboard & Top 3 Badges
app.get('/api/trending/weekly', (_req, res) => {
  const privateTitles = new Set(
    (db.prepare('SELECT project_title FROM project_settings WHERE is_private = 1').all() as any[]).map((r) => String(r.project_title))
  );

  const devlogRows = db.prepare(`
    SELECT d.id, d.title, d.image_url, d.likes, d.views, d.demo_plays, d.series_title, d.post_category, d.created_at,
      u.username as author,
      (SELECT COUNT(*) FROM comments c WHERE c.devlog_id = d.id) as comment_count
    FROM devlogs d
    JOIN users u ON d.user_id = u.id
    ORDER BY d.id DESC LIMIT 60
  `).all() as any[];

  const scoredDevLogs = devlogRows
    .filter((d) => !d.series_title || !privateTitles.has(String(d.series_title).trim()))
    .map((d) => {
      const score = Math.round(
        Number(d.likes || 0) * 3 +
        Number(d.comment_count || 0) * 4 +
        Number(d.demo_plays || 0) * 2 +
        Number(d.views || 0) * 0.1
      );
      return { ...d, id: String(d.id), score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const weeklyRankMap: Record<string, number> = {};
  scoredDevLogs.slice(0, 3).forEach((d, idx) => {
    weeklyRankMap[String(d.id)] = idx + 1;
  });

  const assetRows = db.prepare(`
    SELECT a.id, a.title, a.category, a.license, a.likes, a.downloads, a.image_url, u.username as author
    FROM assets a
    JOIN users u ON a.user_id = u.id
    ORDER BY a.id DESC LIMIT 60
  `).all() as any[];

  const topAssets = assetRows
    .map((a) => ({
      ...a,
      id: String(a.id),
      score: Number(a.likes || 0) * 3 + Number(a.downloads || 0) * 2,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const qaRows = db.prepare('SELECT reporter, status FROM qa_issues').all() as any[];
  const hunterMap = new Map<string, { reporter: string; fixed: number; active: number; total: number; score: number }>();
  for (const r of qaRows) {
    const rep = String(r.reporter || '').trim();
    if (!rep) continue;
    const cur = hunterMap.get(rep) || { reporter: rep, fixed: 0, active: 0, total: 0, score: 0 };
    cur.total += 1;
    if (r.status === 'fixed') {
      cur.fixed += 1;
      cur.score += 5;
    } else if (r.status === 'in_progress') {
      cur.active += 1;
      cur.score += 3;
    } else {
      cur.score += 1;
    }
    hunterMap.set(rep, cur);
  }
  const topQaHunters = Array.from(hunterMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  res.json({
    topDevLogs: scoredDevLogs,
    topAssets,
    topQaHunters,
    weeklyRankMap,
  });
});

// ── Wave 10: Project Releases, Creator Analytics, Team Board 2.0, Storage Health & Admin DB Snapshot Backup ──
db.exec(`
  CREATE TABLE IF NOT EXISTS project_releases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_title TEXT NOT NULL,
    version TEXT NOT NULL,
    channel TEXT DEFAULT 'alpha',
    changelog TEXT NOT NULL,
    build_url TEXT,
    author TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS team_board_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_title TEXT NOT NULL,
    author TEXT NOT NULL,
    engine TEXT DEFAULT 'Unity 6',
    role_needed TEXT NOT NULL,
    compensation TEXT DEFAULT '수익배분(Rev-Share)',
    summary TEXT NOT NULL,
    contact_url TEXT,
    status TEXT DEFAULT 'OPEN',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS team_board_apps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    applicant TEXT NOT NULL,
    role TEXT NOT NULL,
    message TEXT NOT NULL,
    portfolio_summary_json TEXT DEFAULT '{}',
    status TEXT DEFAULT 'PENDING',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

try {
  const relCnt = (db.prepare('SELECT COUNT(*) as c FROM project_releases').get() as any).c;
  if (relCnt === 0) {
    const firstProj = db.prepare("SELECT TRIM(series_title) as st, u.username as author FROM devlogs d JOIN users u ON d.user_id = u.id WHERE TRIM(COALESCE(series_title, '')) != '' ORDER BY d.id DESC LIMIT 1").get() as any;
    const pTitle = firstProj?.st || 'Cozy Pixel Valley';
    const pAuthor = firstProj?.author || 'PixelKnight';
    const insRel = db.prepare('INSERT INTO project_releases (project_title, version, channel, changelog, build_url, author) VALUES (?, ?, ?, ?, ?, ?)');
    insRel.run(pTitle, 'v0.1.0-alpha', 'alpha', '• 기본 8방향 이동 및 대시 i-frame 프로토타입 구현\n• 타일맵 충돌 판정 최적화 (60FPS 방어)', 'https://itch.io', pAuthor);
    insRel.run(pTitle, 'v0.2.0-demo', 'demo', '• 보스 1종 패턴 및 히트스톱 0.06초 연출 추가\n• 웹(WebGL) 플레이테스트 데모 및 스팀 덱 16:10 대응 완료', 'https://itch.io', pAuthor);
  }
} catch {}

try {
  const tbCnt = (db.prepare('SELECT COUNT(*) as c FROM team_board_posts').get() as any).c;
  if (tbCnt === 0) {
    const insTb = db.prepare(
      'INSERT INTO team_board_posts (project_title, author, engine, role_needed, compensation, summary, contact_url, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insTb.run(
      'Neon Abyssal Dungeon (스팀 출시 목표)',
      'PixelKnight',
      'Unity 6',
      '2D 도트/애니메이션',
      '수익배분(Rev-Share)',
      '프로토타입 70% 완성! 보스 3종 픽셀 스프라이트 및 타격 이펙트를 함께 깎아주실 도트 아티스트분을 찾습니다. (스팀 수익 투명 배분)',
      'https://discord.com',
      'OPEN'
    );
    insTb.run(
      'Gravity Flip 48H 프로토타입',
      'GodotCrafter',
      'Godot 4',
      '사운드/BGM',
      '48H 게임잼',
      '중력 반전 퍼즐 플랫폼에 어울리는 신스웨이브 8비트 루프 2곡 + 효과음 10종 협업하실 사운드 디자이너 구인합니다.',
      'https://itch.io',
      'OPEN'
    );
    insTb.run(
      'Chrono Parry EX',
      'ShaderWizard',
      'Unreal 5',
      '프로그래머',
      '유급/외주',
      '언리얼 5.4 GAS 기반 보스 패턴 및 네트워크 동기화 최적화 단기 외주/계약 합류하실 C++ 개발자 모십니다.',
      'https://github.com',
      'OPEN'
    );
  }
} catch {}

app.post('/api/projects/:title/releases', authenticateToken, (req: any, res: any) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  const version = String(req.body?.version || '').trim().slice(0, 32);
  const channel = ['alpha', 'beta', 'demo', 'release'].includes(String(req.body?.channel || ''))
    ? String(req.body.channel)
    : 'alpha';
  const changelog = String(req.body?.changelog || '').trim().slice(0, 1200);
  const buildUrl = safeExternalHref(req.body?.build_url) || '';

  if (!title || !version || !changelog) {
    return res.status(400).json({ error: '버전(예: v0.3.0)과 변경 내역을 입력해 주세요.' });
  }

  const ownerRow: any = db.prepare(`
    SELECT u.username as author
    FROM devlogs d JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ? ORDER BY d.id DESC LIMIT 1
  `).get(title);
  if (!ownerRow || ownerRow.author !== req.user.username) {
    return res.status(403).json({ error: '프로젝트 제작자만 새 릴리즈를 배포할 수 있습니다.' });
  }

  db.prepare(
    'INSERT INTO project_releases (project_title, version, channel, changelog, build_url, author) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(title, version, channel, changelog, buildUrl || null, req.user.username);

  const privacy = getProjectPrivacy(title, req.user.username);
  if (!privacy.is_private) {
    try {
      const followers = db.prepare('SELECT follower_id FROM user_follows WHERE following_username = ?').all(req.user.username) as Array<{ follower_id: number }>;
      for (const f of followers) {
        createNotification(
          f.follower_id,
          req.user.id,
          'project_release',
          `🚀 [${title}] 새 빌드 ${version} (${channel.toUpperCase()})가 릴리즈되었습니다!`,
          'devlog',
          1
        );
      }
    } catch {}
  }

  const releases = db.prepare('SELECT * FROM project_releases WHERE project_title = ? ORDER BY id DESC LIMIT 30').all(title)
    .map((r: any) => ({ ...r, id: String(r.id) }));
  res.status(201).json(releases);
});

// Wave 11 Feature 3: Public In-Game Patch Notes & News Feed JSON API (Unity/Godot ready)
app.get('/api/public/projects/:title/news.json', (req, res) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  if (!title) return res.status(400).json({ error: 'Project title required' });

  const devlogs = db.prepare(`
    SELECT d.id, d.title, d.content, d.image_url, d.progress_pct, d.post_category, d.steam_app_id, d.demo_url, d.created_at, u.username as author
    FROM devlogs d
    JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ?
    ORDER BY d.id DESC
    LIMIT 10
  `).all(title) as any[];

  if (devlogs.length === 0) return res.status(404).json({ error: 'Project not found' });

  const first = devlogs[0];
  const privacy = getProjectPrivacy(title, first.author);
  const suppliedCode = String(req.query?.code || '').trim();
  if (privacy.is_private && (!privacy.access_code || suppliedCode !== privacy.access_code)) {
    return res.status(403).json({ error: 'Private project — valid access code required' });
  }

  const releases = db.prepare(
    'SELECT id, version, channel, changelog, build_url, created_at FROM project_releases WHERE project_title = ? ORDER BY id DESC LIMIT 10'
  ).all(title).map((r: any) => ({ ...r, id: String(r.id) }));

  const roadmapTop = db.prepare(
    'SELECT id, title, status, votes FROM project_roadmap WHERE project_title = ? ORDER BY votes DESC LIMIT 5'
  ).all(title).map((r: any) => ({ ...r, id: String(r.id) }));

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.json({
    schema: 'devground.ingame-news.v1',
    generated_at: new Date().toISOString(),
    project: {
      title,
      author: first.author,
      progress_pct: Math.max(...devlogs.map((d) => Number(d.progress_pct || 0))),
      steam_app_id: devlogs.find((d) => d.steam_app_id)?.steam_app_id || null,
      demo_url: devlogs.find((d) => d.demo_url)?.demo_url || null,
      hub_url: `https://gamedev-platform-expo-client.vercel.app/?project=${encodeURIComponent(title)}`,
    },
    latest_release: releases[0] || null,
    releases,
    roadmap_top: roadmapTop,
    devlogs: devlogs.map((d) => ({
      id: String(d.id),
      title: d.title,
      category: d.post_category || '개발일지',
      summary: String(d.content || '').replace(/```[\s\S]*?```/g, '').trim().slice(0, 180),
      url: `https://gamedev-platform-expo-client.vercel.app/?devlog=${d.id}`,
      created_at: d.created_at,
    })),
  });
});

// Wave 12 Feature 3: Dynamic SVG Embed Badges for GitHub README / Notion / Blogs
app.get('/api/embed/project/:title.svg', (req, res) => {
  const title = decodeURIComponent(String(req.params.title || '')).replace(/\.svg$/i, '').trim();
  const rows = db.prepare(`
    SELECT d.progress_pct, d.likes, u.username as author
    FROM devlogs d JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ?
    ORDER BY d.id DESC
  `).all(title) as any[];

  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=120');

  if (rows.length === 0) {
    return res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="440" height="100" viewBox="0 0 440 100"><rect width="440" height="100" rx="12" fill="#0B0F16" stroke="#334155" stroke-width="1.5"/><text x="20" y="55" fill="#94A3B8" font-family="monospace" font-size="14" font-weight="bold">DevGround · Project Not Found</text></svg>`);
  }

  const author = String(rows[0].author || 'IndieDev');
  const privacy = getProjectPrivacy(title, author);
  const suppliedCode = String(req.query?.code || '').trim();
  if (privacy.is_private && (!privacy.access_code || suppliedCode !== privacy.access_code)) {
    return res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="440" height="100" viewBox="0 0 440 100"><rect width="440" height="100" rx="12" fill="#0B0F16" stroke="#F59E0B" stroke-width="1.5"/><text x="20" y="44" fill="#FBBF24" font-family="monospace" font-size="13" font-weight="bold">🔒 Private Indie Project on DevGround</text><text x="20" y="68" fill="#94A3B8" font-family="monospace" font-size="11">Invited access code required</text></svg>`);
  }

  const progress = Math.max(0, Math.min(100, Math.max(...rows.map((r) => Number(r.progress_pct || 0)))));
  const totalLikes = rows.reduce((s, r) => s + Number(r.likes || 0), 0);
  const latestRel = db.prepare('SELECT version FROM project_releases WHERE project_title = ? ORDER BY id DESC LIMIT 1').get(title) as any;
  const verText = latestRel?.version ? String(latestRel.version) : 'DEV';
  const barW = Math.round((396 * progress) / 100);

  res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="440" height="118" viewBox="0 0 440 118">
  <rect width="440" height="118" rx="12" fill="#0B0F16" stroke="#00E5FF" stroke-width="1.5"/>
  <rect x="20" y="16" width="84" height="20" rx="5" fill="#FF6B2C"/>
  <text x="28" y="30" fill="#FFFFFF" font-family="monospace" font-size="11" font-weight="bold">DEVGROUND</text>
  <rect x="336" y="16" width="84" height="20" rx="5" fill="#162032" stroke="#00E5FF" stroke-width="1"/>
  <text x="346" y="30" fill="#00E5FF" font-family="monospace" font-size="11" font-weight="bold">${escapeHtml(verText.slice(0, 10))}</text>
  <text x="20" y="58" fill="#F8FAFC" font-family="sans-serif" font-size="16" font-weight="bold">${escapeHtml(title.slice(0, 32))}</text>
  <text x="20" y="77" fill="#94A3B8" font-family="monospace" font-size="11">@${escapeHtml(author)} · DevLogs ${rows.length} · Likes ${totalLikes} · Progress ${progress}%</text>
  <rect x="20" y="88" width="396" height="10" rx="5" fill="#1E293B"/>
  <rect x="20" y="88" width="${barW}" height="10" rx="5" fill="#10B981"/>
</svg>`);
});

app.get('/api/embed/user/:username.svg', (req, res) => {
  const uname = decodeURIComponent(String(req.params.username || '')).replace(/\.svg$/i, '').trim();
  const user: any = db.prepare('SELECT id, username, COALESCE(engine, \'Unity\') as engine FROM users WHERE username = ?').get(uname);

  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=120');

  if (!user) {
    return res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="440" height="100" viewBox="0 0 440 100"><rect width="440" height="100" rx="12" fill="#0B0F16" stroke="#334155" stroke-width="1.5"/><text x="20" y="55" fill="#94A3B8" font-family="monospace" font-size="14">Creator Not Found on DevGround</text></svg>`);
  }

  const devlogCount = Number((db.prepare('SELECT COUNT(*) as c FROM devlogs WHERE user_id = ?').get(user.id) as any)?.c || 0);
  const assetCount = Number((db.prepare('SELECT COUNT(*) as c FROM assets WHERE user_id = ?').get(user.id) as any)?.c || 0);
  const likesCount = Number((db.prepare('SELECT COALESCE(SUM(likes), 0) as s FROM devlogs WHERE user_id = ?').get(user.id) as any)?.s || 0);
  const activeDays = (db.prepare("SELECT COUNT(DISTINCT date(created_at)) as c FROM devlogs WHERE user_id = ? AND created_at >= date('now', '-90 days')").get(user.id) as any)?.c || 0;

  res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="440" height="114" viewBox="0 0 440 114">
  <rect width="440" height="114" rx="12" fill="#0B0F16" stroke="#A855F7" stroke-width="1.5"/>
  <rect x="20" y="16" width="128" height="20" rx="5" fill="#A855F7"/>
  <text x="28" y="30" fill="#FFFFFF" font-family="monospace" font-size="11" font-weight="bold">DEVGROUND CREATOR</text>
  <rect x="330" y="16" width="90" height="20" rx="5" fill="#1E293B" stroke="#F97316" stroke-width="1"/>
  <text x="340" y="30" fill="#FB923C" font-family="monospace" font-size="11" font-weight="bold">${escapeHtml(String(user.engine).slice(0, 10))}</text>
  <text x="20" y="60" fill="#F8FAFC" font-family="monospace" font-size="17" font-weight="bold">@${escapeHtml(user.username)}</text>
  <text x="20" y="88" fill="#38BDF8" font-family="monospace" font-size="12" font-weight="bold">DevLogs: ${devlogCount}  |  Assets: ${assetCount}  |  Likes: ${likesCount}  |  Active(90d): ${activeDays}d</text>
</svg>`);
});

app.get('/api/projects/:title/analytics', authenticateToken, (req: any, res: any) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  if (!title) return res.status(400).json({ error: 'Project title required' });

  const logs = db.prepare(`
    SELECT d.id, d.title, d.likes, d.views, d.wishlist_clicks, d.demo_plays, d.demo_play_seconds, d.created_at,
      u.username as author,
      (SELECT COUNT(*) FROM comments c WHERE c.devlog_id = d.id) as comment_count
    FROM devlogs d
    JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ?
    ORDER BY d.id DESC
  `).all(title) as any[];

  if (logs.length === 0) return res.status(404).json({ error: 'Project not found' });
  const ownerUsername = logs[0].author;
  if (ownerUsername !== req.user.username) {
    return res.status(403).json({ error: '제작자 본인만 프로젝트 통계 대시보드를 열람할 수 있습니다.' });
  }

  const ids = logs.map((d) => Number(d.id));
  const placeholders = ids.map(() => '?').join(',');
  const qaRow = db.prepare(
    `SELECT COUNT(*) as total, SUM(CASE WHEN status = 'fixed' THEN 1 ELSE 0 END) as fixed FROM qa_issues WHERE devlog_id IN (${placeholders})`
  ).get(...ids) as any;

  const totalViews = logs.reduce((s, d) => s + Number(d.views || 0), 0);
  const totalLikes = logs.reduce((s, d) => s + Number(d.likes || 0), 0);
  const totalComments = logs.reduce((s, d) => s + Number(d.comment_count || 0), 0);
  const totalWishlistClicks = logs.reduce((s, d) => s + Number(d.wishlist_clicks || 0), 0);
  const totalDemoPlays = logs.reduce((s, d) => s + Number(d.demo_plays || 0), 0);
  const totalDemoSec = logs.reduce((s, d) => s + Number(d.demo_play_seconds || 0), 0);
  const qaTotal = Number(qaRow?.total || 0);
  const qaFixed = Number(qaRow?.fixed || 0);
  const followerRow = db.prepare('SELECT COUNT(*) as c FROM user_follows WHERE following_username = ?').get(ownerUsername) as any;
  const topRoadmapItems = db.prepare('SELECT id, title, status, votes FROM project_roadmap WHERE project_title = ? ORDER BY votes DESC LIMIT 3').all(title)
    .map((r: any) => ({ ...r, id: String(r.id) }));

  res.json({
    totalViews,
    totalLikes,
    totalComments,
    totalWishlistClicks,
    wishlistCtrPct: totalViews > 0 ? Number(((totalWishlistClicks / totalViews) * 100).toFixed(1)) : 0,
    totalDemoPlays,
    avgDemoPlaySec: totalDemoPlays > 0 ? Math.round(totalDemoSec / totalDemoPlays) : 0,
    qaTotal,
    qaFixed,
    qaResolveRatePct: qaTotal > 0 ? Math.round((qaFixed / qaTotal) * 100) : 100,
    followerCount: Number(followerRow?.c || 0),
    topRoadmapItems,
    perPostMetrics: logs.slice(0, 8).map((d) => ({
      id: String(d.id),
      title: d.title,
      views: Number(d.views || 0),
      likes: Number(d.likes || 0),
      wishlistClicks: Number(d.wishlist_clicks || 0),
      demoPlays: Number(d.demo_plays || 0),
    })),
  });
});

// Team Board 2.0 (Role + Compensation Filters & Auto-Portfolio Applications)
const formatTeamBoardPost = (row: any) => {
  const apps = db.prepare('SELECT * FROM team_board_apps WHERE post_id = ? ORDER BY id DESC').all(row.id) as any[];
  return {
    ...row,
    id: String(row.id),
    applications: apps.map((a) => {
      let portfolio: any = {};
      try { portfolio = JSON.parse(a.portfolio_summary_json || '{}'); } catch {}
      return {
        ...a,
        id: String(a.id),
        post_id: String(a.post_id),
        portfolio,
      };
    }),
  };
};

app.get('/api/team-board', (req, res) => {
  const role = String(req.query?.role || '').trim();
  const comp = String(req.query?.compensation || '').trim();
  let sql = 'SELECT * FROM team_board_posts WHERE 1=1';
  const params: any[] = [];
  if (role && role !== '전체') {
    sql += ' AND role_needed LIKE ?';
    params.push(`%${role}%`);
  }
  if (comp && comp !== '전체') {
    sql += ' AND compensation LIKE ?';
    params.push(`%${comp}%`);
  }
  sql += ' ORDER BY id DESC LIMIT 40';
  const rows = db.prepare(sql).all(...params) as any[];
  res.json(rows.map(formatTeamBoardPost));
});

app.post('/api/team-board', (req, res) => {
  const { project_title, author, engine, role_needed, compensation, summary, contact_url } = req.body || {};
  const cleanTitle = String(project_title || '').trim().slice(0, 80);
  const cleanSummary = String(summary || '').trim().slice(0, 400);
  if (!cleanTitle || !cleanSummary) {
    return res.status(400).json({ error: '프로젝트 제목과 모집 설명을 입력해 주세요.' });
  }
  db.prepare(
    'INSERT INTO team_board_posts (project_title, author, engine, role_needed, compensation, summary, contact_url, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    cleanTitle,
    String(author || 'IndieDev').trim().slice(0, 40) || 'IndieDev',
    String(engine || 'Unity 6').trim().slice(0, 30),
    String(role_needed || '프로그래머').trim().slice(0, 40),
    String(compensation || '수익배분(Rev-Share)').trim().slice(0, 40),
    cleanSummary,
    safeExternalHref(contact_url) || null,
    'OPEN'
  );
  const rows = db.prepare('SELECT * FROM team_board_posts ORDER BY id DESC LIMIT 40').all() as any[];
  res.status(201).json(rows.map(formatTeamBoardPost));
});

app.post('/api/team-board/:id/apply', (req, res) => {
  const postId = Number(req.params.id);
  const postRow: any = db.prepare('SELECT * FROM team_board_posts WHERE id = ?').get(postId);
  if (!postRow) return res.status(404).json({ error: 'Recruitment post not found' });

  const applicant = String(req.body?.applicant || 'Creator').trim().slice(0, 40) || 'Creator';
  const role = String(req.body?.role || postRow.role_needed || '협업 지원').trim().slice(0, 40);
  const message = String(req.body?.message || '').trim().slice(0, 300);
  if (!message) return res.status(400).json({ error: '지원 메시지를 입력해 주세요.' });

  // Auto-attach applicant's DevGround portfolio summary
  let portfolioSummary = { devlogCount: 0, assetCount: 0, totalLikes: 0, activeDaysLast90: 0, engine: 'Unity' };
  try {
    const u: any = db.prepare('SELECT id, engine FROM users WHERE username = ?').get(applicant);
    if (u) {
      const dc = (db.prepare('SELECT COUNT(*) as c FROM devlogs WHERE user_id = ?').get(u.id) as any)?.c || 0;
      const ac = (db.prepare('SELECT COUNT(*) as c FROM assets WHERE user_id = ?').get(u.id) as any)?.c || 0;
      const tl = (db.prepare('SELECT COALESCE(SUM(likes), 0) as s FROM devlogs WHERE user_id = ?').get(u.id) as any)?.s || 0;
      const daysSet = new Set(
        (db.prepare("SELECT date(created_at) as d FROM devlogs WHERE user_id = ? AND created_at >= date('now', '-90 days')").all(u.id) as any[]).map((r) => r.d)
      );
      portfolioSummary = {
        devlogCount: Number(dc),
        assetCount: Number(ac),
        totalLikes: Number(tl),
        activeDaysLast90: daysSet.size,
        engine: String(u.engine || 'Unity'),
      };
    }
  } catch {}

  db.prepare(
    'INSERT INTO team_board_apps (post_id, applicant, role, message, portfolio_summary_json, status) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(postId, applicant, role, message, JSON.stringify(portfolioSummary), 'PENDING');

  try {
    const leaderUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(postRow.author);
    if (leaderUser) {
      createNotification(
        leaderUser.id,
        0,
        'team_v2_apply',
        `🤝 @${applicant}님이 [${postRow.project_title}] 팀원 모집(${role})에 DevGround 포트폴리오와 함께 지원했습니다!`,
        'devlog',
        1
      );
    }
  } catch {}

  res.status(201).json({ ok: true, post: formatTeamBoardPost(postRow) });
});

app.patch('/api/team-board/:id/applications/:appId', (req, res) => {
  const postId = Number(req.params.id);
  const appId = Number(req.params.appId);
  const status = String(req.body?.status || '').trim().toUpperCase();
  if (!['PENDING', 'ACCEPTED', 'HOLD', 'REJECTED'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const postRow: any = db.prepare('SELECT * FROM team_board_posts WHERE id = ?').get(postId);
  const appRow: any = db.prepare('SELECT * FROM team_board_apps WHERE id = ? AND post_id = ?').get(appId, postId);
  if (!postRow || !appRow) return res.status(404).json({ error: 'Application not found' });

  db.prepare('UPDATE team_board_apps SET status = ? WHERE id = ?').run(status, appId);

  try {
    const applicantUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(appRow.applicant);
    if (applicantUser) {
      const label = status === 'ACCEPTED' ? '✅ 합류 승인' : status === 'HOLD' ? '⏸ 보류' : '❌ 거절';
      createNotification(
        applicantUser.id,
        0,
        'team_v2_decision',
        `🤝 [${postRow.project_title}] 지원서 상태가 [${label}]으로 변경되었습니다!`,
        'devlog',
        1
      );
    }
  } catch {}

  res.json({ ok: true, post: formatTeamBoardPost(postRow) });
});

// Storage Health & Admin DB Snapshot Backup
app.get('/api/system/storage-health', (_req, res) => {
  let dbSizeKb = 0;
  let uploadFileCount = 0;
  try {
    const st = fs.statSync(path.join(process.cwd(), 'database.sqlite'));
    dbSizeKb = Math.round(st.size / 1024);
  } catch {}
  try {
    uploadFileCount = fs.readdirSync(UPLOAD_DIR).length;
  } catch {}

  const cnt = (sql: string) => {
    try { return Number((db.prepare(sql).get() as any)?.c || 0); } catch { return 0; }
  };

  res.json({
    dbMode: 'sqlite',
    dbSizeKb,
    uploadFileCount,
    hasCloudinary: Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET),
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
    uptimeSec: Math.round(process.uptime()),
    tableCounts: {
      users: cnt('SELECT COUNT(*) as c FROM users'),
      devlogs: cnt('SELECT COUNT(*) as c FROM devlogs'),
      assets: cnt('SELECT COUNT(*) as c FROM assets'),
      qa_issues: cnt('SELECT COUNT(*) as c FROM qa_issues'),
      promos: cnt('SELECT COUNT(*) as c FROM promo_listings'),
      releases: cnt('SELECT COUNT(*) as c FROM project_releases'),
      team_posts: cnt('SELECT COUNT(*) as c FROM team_board_posts'),
    },
  });
});

app.get('/api/admin/backup', (req, res) => {
  const adminKey = process.env.ADMIN_PASSWORD || 'devground2026';
  const provided = String(req.query?.key || req.headers['x-admin-key'] || '');
  if (provided !== adminKey) {
    return res.status(401).json({ error: 'Unauthorized: admin key required' });
  }

  const dumpTable = (sql: string) => {
    try { return db.prepare(sql).all(); } catch { return []; }
  };

  const snapshot = {
    exportedAt: new Date().toISOString(),
    tables: {
      users: dumpTable('SELECT id, username, email, bio, engine, github_url, steam_url, itch_url, created_at FROM users'),
      devlogs: dumpTable('SELECT * FROM devlogs'),
      assets: dumpTable('SELECT * FROM assets'),
      comments: dumpTable('SELECT * FROM comments'),
      project_settings: dumpTable('SELECT * FROM project_settings'),
      project_roadmap: dumpTable('SELECT * FROM project_roadmap'),
      project_releases: dumpTable('SELECT * FROM project_releases'),
      qa_issues: dumpTable('SELECT * FROM qa_issues'),
      promo_listings: dumpTable('SELECT * FROM promo_listings'),
      jam_squads: dumpTable('SELECT * FROM jam_squads'),
      team_board_posts: dumpTable('SELECT * FROM team_board_posts'),
      team_board_apps: dumpTable('SELECT * FROM team_board_apps'),
    },
  };

  const filename = `devground-backup-${new Date().toISOString().slice(0, 10)}.json`;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(JSON.stringify(snapshot, null, 2));
});

// ── Wave 13: Project Team Members, Developer Achievements (12 Badges) & Check-In, Code Q&A Solver Board ──
db.exec(`
  CREATE TABLE IF NOT EXISTS user_checkins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    note TEXT,
    checkin_date TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, checkin_date)
  );

  CREATE TABLE IF NOT EXISTS qna_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    engine TEXT DEFAULT 'Unity',
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    code_snippet TEXT,
    author TEXT NOT NULL,
    accepted_answer_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS qna_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL,
    author TEXT NOT NULL,
    body TEXT NOT NULL,
    code_snippet TEXT,
    is_accepted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

try {
  const qCnt = (db.prepare('SELECT COUNT(*) as c FROM qna_questions').get() as any).c;
  if (qCnt === 0) {
    const q1 = db.prepare('INSERT INTO qna_questions (engine, title, body, code_snippet, author) VALUES (?, ?, ?, ?, ?)').run(
      'Unity',
      'Unity 6 WebGL 빌드 시 한글 폰트 깨짐 & 메모리 부족(Out of Memory) 해결법',
      'URP 2D 프로젝트를 WebGL로 빌드했는데 한국어 텍스트가 □□□로 깨지고 256MB에서 크래시가 납니다.',
      'PlayerSettings.WebGL.memorySize = 512;\n// TextMeshPro Atlas에서 Korean Hangul Syllables (AC00-D7AF) 포함 필요',
      'PixelKnight'
    );
    const a1 = db.prepare('INSERT INTO qna_answers (question_id, author, body, code_snippet, is_accepted) VALUES (?, ?, ?, ?, 1)').run(
      q1.lastInsertRowid,
      'ShaderWizard',
      '1) Window -> TextMeshPro -> Font Asset Creator에서 Pretendard .ttf로 Character Sequence AC00-D7A3 범위를 구워주세요.\n2) Publishing Settings에서 Compression Format = Disabled(또는 Gzip) + Decompression Fallback을 켜면 메모리 크래시도 함께 잡힙니다.',
      '// Player Settings > Publishing Settings > Decompression Fallback = true'
    );
    db.prepare('UPDATE qna_questions SET accepted_answer_id = ? WHERE id = ?').run(a1.lastInsertRowid, q1.lastInsertRowid);

    db.prepare('INSERT INTO qna_questions (engine, title, body, code_snippet, author) VALUES (?, ?, ?, ?, ?)').run(
      'Godot',
      'Godot 4.3 MultiplayerSynchronizer에서 클라이언트 위치 보간(Jitter) 없애기',
      '네트워크 동기화 주기를 20Hz로 줄였더니 2P 캐릭터가 뚝뚝 끊겨 보입니다. 보간 처리 패턴 공유 부탁드립니다.',
      'func _physics_process(delta):\n    global_position = global_position.lerp(synced_pos, 15.0 * delta)',
      'GodotCrafter'
    );
    db.prepare('INSERT INTO qna_questions (engine, title, body, code_snippet, author) VALUES (?, ?, ?, ?, ?)').run(
      'Unreal',
      'Unreal 5 Lumen 환경에서 GTX 1660 / 스팀덱 60FPS 방어 콘솔 변수 추천',
      '인디 3D 던전 게임인데 중저사양 GPU에서 프레임을 안정적으로 확보할 수 있는 세팅이 궁금합니다.',
      'r.Lumen.Reflections.Allow 0\nr.Shadow.Virtual.Enable 0',
      'NeonSlime'
    );
  }
} catch {}

app.post('/api/projects/:title/members', authenticateToken, (req: any, res: any) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  const memberUsername = String(req.body?.member_username || '').trim().replace(/^@/, '').slice(0, 40);
  const role = String(req.body?.role || '팀원').trim().slice(0, 32) || '팀원';
  if (!title || !memberUsername) return res.status(400).json({ error: '초대할 팀원 @닉네임을 입력해 주세요.' });

  const ownerRow: any = db.prepare(`
    SELECT u.username as author
    FROM devlogs d JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ? ORDER BY d.id DESC LIMIT 1
  `).get(title);
  if (!ownerRow || ownerRow.author !== req.user.username) {
    return res.status(403).json({ error: '프로젝트 리더만 공동 제작자를 등록할 수 있습니다.' });
  }

  db.prepare(`
    INSERT INTO project_members (project_title, member_username, role, added_by)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(project_title, member_username) DO UPDATE SET role = excluded.role
  `).run(title, memberUsername, role, req.user.username);

  try {
    const targetUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(memberUsername);
    if (targetUser) {
      createNotification(
        targetUser.id,
        req.user.id,
        'project_member_added',
        `👥 @${req.user.username}님이 [${title}] 프로젝트의 [${role}] 팀 멤버로 등록했습니다!`,
        'devlog',
        1
      );
    }
  } catch {}

  res.status(201).json(getProjectMembers(title));
});

app.delete('/api/projects/:title/members/:memberUsername', authenticateToken, (req: any, res: any) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  const memberUsername = decodeURIComponent(String(req.params.memberUsername || '')).trim();
  const ownerRow: any = db.prepare(`
    SELECT u.username as author
    FROM devlogs d JOIN users u ON d.user_id = u.id
    WHERE TRIM(COALESCE(d.series_title, '')) = ? ORDER BY d.id DESC LIMIT 1
  `).get(title);
  if (!ownerRow || ownerRow.author !== req.user.username) {
    return res.status(403).json({ error: '프로젝트 리더만 팀 멤버를 삭제할 수 있습니다.' });
  }
  db.prepare('DELETE FROM project_members WHERE project_title = ? AND member_username = ?').run(title, memberUsername);
  res.json(getProjectMembers(title));
});

// Developer Achievements (12 Badges) + Daily Check-In
app.get('/api/users/:username/achievements', (req, res) => {
  const username = String(req.params.username || '').trim();
  const user: any = db.prepare("SELECT id, username, COALESCE(equipped_badge, '') as equipped_badge FROM users WHERE username = ?").get(username);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const devlogCount = Number((db.prepare('SELECT COUNT(*) as c FROM devlogs WHERE user_id = ?').get(user.id) as any)?.c || 0);
  const totalLikes = Number((db.prepare('SELECT COALESCE(SUM(likes), 0) as s FROM devlogs WHERE user_id = ?').get(user.id) as any)?.s || 0);
  const assetCount = Number((db.prepare('SELECT COUNT(*) as c FROM assets WHERE user_id = ?').get(user.id) as any)?.c || 0);
  const demoCount = Number((db.prepare("SELECT COUNT(*) as c FROM devlogs WHERE user_id = ? AND TRIM(COALESCE(demo_url, '')) != ''").get(user.id) as any)?.c || 0);
  const steamCount = Number((db.prepare("SELECT COUNT(*) as c FROM devlogs WHERE user_id = ? AND TRIM(COALESCE(steam_app_id, '')) != ''").get(user.id) as any)?.c || 0);
  const qaFixedCount = Number((db.prepare("SELECT COUNT(*) as c FROM qa_issues WHERE reporter = ? AND status = 'fixed'").get(username) as any)?.c || 0);
  const releaseCount = Number((db.prepare('SELECT COUNT(*) as c FROM project_releases WHERE author = ?').get(username) as any)?.c || 0);
  const qnaAcceptedCount = Number((db.prepare('SELECT COUNT(*) as c FROM qna_answers WHERE author = ? AND is_accepted = 1').get(username) as any)?.c || 0);
  const checkinCount = Number((db.prepare('SELECT COUNT(*) as c FROM user_checkins WHERE user_id = ?').get(user.id) as any)?.c || 0);
  const followingCount = Number((db.prepare('SELECT COUNT(*) as c FROM user_follows WHERE follower_id = ?').get(user.id) as any)?.c || 0);

  const badges = [
    { id: 'first_devlog', icon: '📝', label: '첫 개발일지 돌파', desc: '첫 번째 개발일지 작성 완료', unlocked: devlogCount >= 1 },
    { id: 'prolific_dev', icon: '📚', label: '연재 마스터', desc: '개발일지 5편 이상 작성', unlocked: devlogCount >= 5 },
    { id: 'crowd_favorite', icon: '❤️', label: '응원 수집가', desc: '누적 좋아요 10개 이상 달성', unlocked: totalLikes >= 10 },
    { id: 'asset_smith', icon: '🧊', label: '에셋 대장장이', desc: 'Asset Forge에 무료 에셋 1개 이상 공유', unlocked: assetCount >= 1 },
    { id: 'playable_dev', icon: '🎮', label: '웹 데모 출시자', desc: '브라우저 WebGL 데모 링크 등록', unlocked: demoCount >= 1 },
    { id: 'steam_challenger', icon: '🚂', label: '스팀 도전자', desc: 'Steam 위시리스트 App ID 연동', unlocked: steamCount >= 1 },
    { id: 'qa_hunter', icon: '🐛', label: 'QA 버그 헌터', desc: '제보한 QA 티켓 패치완료 채택', unlocked: qaFixedCount >= 1 },
    { id: 'release_captain', icon: '🚀', label: '빌드 릴리즈 선장', desc: '프로젝트 허브 버전 빌드 배포', unlocked: releaseCount >= 1 },
    { id: 'code_mentor', icon: '🧠', label: '코드 해결사', desc: 'Q&A 해결소에서 답변 채택 1회 이상', unlocked: qnaAcceptedCount >= 1 },
    { id: 'daily_builder', icon: '⚡', label: '오늘의 개발 출석', desc: '일일 개발 체크인 1회 이상 완료', unlocked: checkinCount >= 1 },
    { id: 'streak_fighter', icon: '🔥', label: '성실 개발자', desc: '일일 개발 체크인 3일 이상 누적', unlocked: checkinCount >= 3 },
    { id: 'community_ally', icon: '⭐', label: '인디 네트워커', desc: '동료 크리에이터 1명 이상 팔로우', unlocked: followingCount >= 1 },
  ];

  const todayIso = new Date().toISOString().slice(0, 10);
  const recentCheckins = db.prepare('SELECT id, note, checkin_date, created_at FROM user_checkins WHERE user_id = ? ORDER BY id DESC LIMIT 14').all(user.id)
    .map((c: any) => ({ ...c, id: String(c.id) }));

  res.json({
    username: user.username,
    equippedBadge: user.equipped_badge || '',
    unlockedCount: badges.filter((b) => b.unlocked).length,
    totalCount: badges.length,
    badges,
    recentCheckins,
    checkedInToday: recentCheckins.some((c: any) => c.checkin_date === todayIso),
  });
});

app.patch('/api/users/me/badge', authenticateToken, (req: any, res: any) => {
  const badge = String(req.body?.badge || '').trim().slice(0, 36);
  db.prepare('UPDATE users SET equipped_badge = ? WHERE id = ?').run(badge, req.user.id);
  res.json({ ok: true, equippedBadge: badge });
});

app.post('/api/users/me/checkin', authenticateToken, (req: any, res: any) => {
  const note = String(req.body?.note || '오늘도 1커밋 완료!').trim().slice(0, 140) || '오늘도 1커밋 완료!';
  const todayIso = new Date().toISOString().slice(0, 10);
  db.prepare(`
    INSERT INTO user_checkins (user_id, note, checkin_date)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id, checkin_date) DO UPDATE SET note = excluded.note
  `).run(req.user.id, note, todayIso);
  res.status(201).json({ ok: true, checkin_date: todayIso, note });
});

// GameDev Code & Error Q&A Solver Board
const formatQnaQuestion = (row: any) => {
  const answers = db.prepare('SELECT * FROM qna_answers WHERE question_id = ? ORDER BY is_accepted DESC, id ASC').all(row.id)
    .map((a: any) => ({ ...a, id: String(a.id), question_id: String(a.question_id), is_accepted: Boolean(a.is_accepted) }));
  return {
    ...row,
    id: String(row.id),
    accepted_answer_id: row.accepted_answer_id ? String(row.accepted_answer_id) : null,
    answers,
  };
};

app.get('/api/qna', (req, res) => {
  const engine = String(req.query?.engine || '').trim();
  const rows = engine && engine !== '전체'
    ? (db.prepare('SELECT * FROM qna_questions WHERE engine = ? ORDER BY id DESC LIMIT 40').all(engine) as any[])
    : (db.prepare('SELECT * FROM qna_questions ORDER BY id DESC LIMIT 40').all() as any[]);
  res.json(rows.map(formatQnaQuestion));
});

app.post('/api/qna', (req, res) => {
  const engine = String(req.body?.engine || 'Unity').trim().slice(0, 24);
  const title = String(req.body?.title || '').trim().slice(0, 140);
  const body = String(req.body?.body || '').trim().slice(0, 1200);
  const codeSnippet = String(req.body?.code_snippet || '').trim().slice(0, 2000);
  const author = String(req.body?.author || 'Creator').trim().slice(0, 40) || 'Creator';
  if (!title || !body) return res.status(400).json({ error: '질문 제목과 내용을 입력해 주세요.' });

  db.prepare('INSERT INTO qna_questions (engine, title, body, code_snippet, author) VALUES (?, ?, ?, ?, ?)').run(
    engine,
    title,
    body,
    codeSnippet || null,
    author
  );
  const rows = db.prepare('SELECT * FROM qna_questions ORDER BY id DESC LIMIT 40').all() as any[];
  res.status(201).json(rows.map(formatQnaQuestion));
});

app.post('/api/qna/:id/answers', (req, res) => {
  const qId = Number(req.params.id);
  const qRow: any = db.prepare('SELECT * FROM qna_questions WHERE id = ?').get(qId);
  if (!qRow) return res.status(404).json({ error: 'Question not found' });

  const author = String(req.body?.author || 'Solver').trim().slice(0, 40) || 'Solver';
  const body = String(req.body?.body || '').trim().slice(0, 1200);
  const codeSnippet = String(req.body?.code_snippet || '').trim().slice(0, 2000);
  if (!body) return res.status(400).json({ error: '답변 내용을 입력해 주세요.' });

  db.prepare('INSERT INTO qna_answers (question_id, author, body, code_snippet) VALUES (?, ?, ?, ?)').run(
    qId,
    author,
    body,
    codeSnippet || null
  );

  try {
    const qUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(qRow.author);
    if (qUser) {
      createNotification(qUser.id, 0, 'qna_answer', `🧠 @${author}님이 Q&A 질문 [${qRow.title.slice(0, 36)}]에 해결 답변을 달았습니다!`, 'devlog', 1);
    }
  } catch {}

  const updated = db.prepare('SELECT * FROM qna_questions WHERE id = ?').get(qId);
  res.status(201).json({ ok: true, question: formatQnaQuestion(updated) });
});

app.post('/api/qna/:id/accept/:answerId', (req, res) => {
  const qId = Number(req.params.id);
  const aId = Number(req.params.answerId);
  const qRow: any = db.prepare('SELECT * FROM qna_questions WHERE id = ?').get(qId);
  const aRow: any = db.prepare('SELECT * FROM qna_answers WHERE id = ? AND question_id = ?').get(aId, qId);
  if (!qRow || !aRow) return res.status(404).json({ error: 'Question or answer not found' });

  db.prepare('UPDATE qna_answers SET is_accepted = 0 WHERE question_id = ?').run(qId);
  db.prepare('UPDATE qna_answers SET is_accepted = 1 WHERE id = ?').run(aId);
  db.prepare('UPDATE qna_questions SET accepted_answer_id = ? WHERE id = ?').run(aId, qId);

  try {
    const aUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(aRow.author);
    if (aUser) {
      createNotification(aUser.id, 0, 'qna_accepted', `✅ Q&A [${qRow.title.slice(0, 36)}]에서 회원님의 답변이 채택되었습니다!`, 'devlog', 1);
    }
  } catch {}

  const updated = db.prepare('SELECT * FROM qna_questions WHERE id = ?').get(qId);
  res.json({ ok: true, question: formatQnaQuestion(updated) });
});

app.post('/api/projects/:title/guestbook', (req, res) => {
  const title = decodeURIComponent(String(req.params.title || '')).trim();
  const message = String(req.body?.message || '').trim().slice(0, 300);
  const author = String(req.body?.author || 'Creator').trim().slice(0, 40) || 'Creator';
  if (!title || !message) return res.status(400).json({ error: 'message required' });

  db.prepare('INSERT INTO project_guestbook (project_title, author, message) VALUES (?, ?, ?)').run(title, author, message);
  try {
    const ownerRow: any = db.prepare('SELECT user_id, id FROM devlogs WHERE TRIM(COALESCE(series_title, \'\')) = ? ORDER BY id DESC LIMIT 1').get(title);
    if (ownerRow?.user_id) {
      createNotification(ownerRow.user_id, 0, 'project_guestbook', `🎮 [${title}] 프로젝트 방명록에 @${author}님이 응원을 남겼습니다!`, 'devlog', Number(ownerRow.id));
    }
  } catch { }

  const guestbook = db.prepare('SELECT * FROM project_guestbook WHERE project_title = ? ORDER BY id DESC LIMIT 40').all(title)
    .map((g: any) => ({ ...g, id: String(g.id) }));
  res.status(201).json(guestbook);
});

// Wave 8 Feature 2: GitHub Commits Proxy & Dev Streak Heatmap
app.get('/api/github/commits', async (req, res) => {
  const rawRepo = String(req.query?.repo || '').trim();
  const normalized = rawRepo
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .slice(0, 2)
    .join('/');

  if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(normalized)) {
    return res.status(400).json({ error: 'GitHub 저장소를 owner/repo 또는 https://github.com/owner/repo 형식으로 입력해 주세요.' });
  }

  try {
    const ghRes = await axios.get(`https://api.github.com/repos/${normalized}/commits?per_page=8`, {
      headers: {
        'User-Agent': 'DevGround-Platform',
        Accept: 'application/vnd.github+json',
      },
      timeout: 8000,
    });
    const commits = Array.isArray(ghRes.data)
      ? ghRes.data.map((c: any) => ({
        sha: String(c.sha || '').slice(0, 7),
        message: String(c.commit?.message || '').split('\n')[0].trim(),
        author: String(c.commit?.author?.name || c.author?.login || 'dev'),
        date: String(c.commit?.author?.date || ''),
        url: String(c.html_url || ''),
      }))
      : [];
    res.json({ repo: normalized, commits });
  } catch (err: any) {
    const status = err?.response?.status || 502;
    res.status(status === 404 ? 404 : 502).json({
      error: status === 404
        ? `저장소(${normalized})를 찾을 수 없거나 비공개(Private) 상태입니다.`
        : 'GitHub 커밋 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
    });
  }
});

app.get('/api/users/:username/streak', (req, res) => {
  const username = String(req.params.username || '').trim();
  const user: any = db.prepare('SELECT id, username FROM users WHERE username = ?').get(username);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const countMap = new Map<string, number>();
  const addDay = (rawDate: any) => {
    const key = String(rawDate || '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
      countMap.set(key, (countMap.get(key) || 0) + 1);
    }
  };

  (db.prepare("SELECT date(created_at) as d FROM devlogs WHERE user_id = ? AND created_at >= date('now', '-90 days')").all(user.id) as any[]).forEach((r) => addDay(r.d));
  (db.prepare("SELECT date(created_at) as d FROM assets WHERE user_id = ? AND created_at >= date('now', '-90 days')").all(user.id) as any[]).forEach((r) => addDay(r.d));
  (db.prepare("SELECT date(created_at) as d FROM comments WHERE user_id = ? AND created_at >= date('now', '-90 days')").all(user.id) as any[]).forEach((r) => addDay(r.d));

  const days: Array<{ date: string; count: number }> = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    days.push({ date: iso, count: countMap.get(iso) || 0 });
  }

  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) currentStreak += 1;
    else if (i === days.length - 1) continue; // Allow today not yet posted if yesterday active
    else break;
  }

  let longestStreak = 0;
  let running = 0;
  let totalActiveDays = 0;
  let totalContributions = 0;
  for (const day of days) {
    totalContributions += day.count;
    if (day.count > 0) {
      totalActiveDays += 1;
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  res.json({
    username: user.username,
    currentStreak,
    longestStreak,
    totalActiveDays,
    totalContributions,
    days,
  });
});

// Wave 8 Feature 3: QA Issue Board (Playtest Bug & Balance Tracker)
const getDevlogIssuesPayload = (devlogId: number) => {
  const issues = db.prepare('SELECT * FROM qa_issues WHERE devlog_id = ? ORDER BY id DESC').all(devlogId)
    .map((r: any) => ({ ...r, id: String(r.id), devlog_id: String(r.devlog_id) }));
  const hunterMap = new Map<string, number>();
  for (const it of issues) {
    if (it.status === 'fixed' || it.status === 'in_progress') {
      hunterMap.set(it.reporter, (hunterMap.get(it.reporter) || 0) + 1);
    }
  }
  const qaHunters = Array.from(hunterMap.entries()).map(([reporter, count]) => ({ reporter, count }));
  return { issues, qaHunters };
};

app.get('/api/devlogs/:id/issues', (req, res) => {
  const devlogId = Number(req.params.id);
  if (!Number.isFinite(devlogId)) return res.status(400).json({ error: 'Invalid devlog ID' });
  res.json(getDevlogIssuesPayload(devlogId));
});

app.post('/api/devlogs/:id/issues', (req, res) => {
  const devlogId = Number(req.params.id);
  const devlog: any = db.prepare('SELECT id, user_id, title FROM devlogs WHERE id = ?').get(devlogId);
  if (!devlog) return res.status(404).json({ error: 'DevLog not found' });

  const category = String(req.body?.category || '🐛 버그').trim().slice(0, 24);
  const title = String(req.body?.title || '').trim().slice(0, 120);
  const detail = String(req.body?.detail || '').trim().slice(0, 500);
  const reporter = String(req.body?.reporter || 'Tester').trim().slice(0, 40) || 'Tester';
  if (!title) return res.status(400).json({ error: '제보 제목을 입력해 주세요.' });

  const info = db.prepare(
    "INSERT INTO qa_issues (devlog_id, reporter, category, title, detail, status) VALUES (?, ?, ?, ?, ?, 'open')"
  ).run(devlogId, reporter, category, title, detail);

  try {
    createNotification(
      devlog.user_id,
      0,
      'qa_issue',
      `🐛 [${devlog.title}]에 @${reporter}님이 새 QA 티켓(${category})을 등록했습니다: ${title}`,
      'devlog',
      devlogId
    );
  } catch { }

  const payload = getDevlogIssuesPayload(devlogId);
  const created = payload.issues.find((x: any) => Number(x.id) === Number(info.lastInsertRowid)) || payload.issues[0];
  res.status(201).json({ issue: created, ...payload });
});

app.patch('/api/devlogs/:id/issues/:issueId', (req, res) => {
  const devlogId = Number(req.params.id);
  const issueId = Number(req.params.issueId);
  const status = String(req.body?.status || '').trim();
  if (!['open', 'in_progress', 'fixed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status (open | in_progress | fixed)' });
  }
  const existing: any = db.prepare('SELECT * FROM qa_issues WHERE id = ? AND devlog_id = ?').get(issueId, devlogId);
  if (!existing) return res.status(404).json({ error: 'Issue not found' });

  db.prepare('UPDATE qa_issues SET status = ? WHERE id = ?').run(status, issueId);

  if (status === 'fixed') {
    try {
      const reporterUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(existing.reporter);
      if (reporterUser) {
        createNotification(
          reporterUser.id,
          0,
          'qa_fixed',
          `✅ 제보하신 QA 티켓 [${existing.title}]이 패치 완료 처리되었습니다! (크레딧 후보 등재)`,
          'devlog',
          devlogId
        );
      }
    } catch { }
  }

  const payload = getDevlogIssuesPayload(devlogId);
  const updated = payload.issues.find((x: any) => Number(x.id) === issueId);
  res.json({ issue: updated, ...payload });
});

// Wave 8 Feature 4: Steam Bundle / Cross-Promo & Creator Key Drop Board
const formatPromo = (row: any) => {
  let requests: Array<{ applicant: string; channelUrl?: string; note?: string; created_at?: string }> = [];
  try { requests = JSON.parse(row.requests_json || '[]'); } catch { }
  return {
    id: String(row.id),
    type: row.type,
    title: row.title,
    game_name: row.game_name,
    steam_app_id: row.steam_app_id || null,
    author: row.author,
    description: row.description || '',
    keys_total: Number(row.keys_total || 0),
    keys_claimed: Number(row.keys_claimed || 0),
    requests,
    created_at: row.created_at,
  };
};

app.get('/api/promos', (req, res) => {
  const type = String(req.query?.type || '').trim();
  const rows = type && ['bundle', 'swap', 'keydrop'].includes(type)
    ? (db.prepare('SELECT * FROM promo_listings WHERE type = ? ORDER BY id DESC LIMIT 40').all(type) as any[])
    : (db.prepare('SELECT * FROM promo_listings ORDER BY id DESC LIMIT 40').all() as any[]);
  res.json(rows.map(formatPromo));
});

app.post('/api/promos', (req, res) => {
  const type = String(req.body?.type || 'bundle').trim();
  const title = String(req.body?.title || '').trim().slice(0, 120);
  const gameName = String(req.body?.game_name || '').trim().slice(0, 80);
  const steamAppId = String(req.body?.steam_app_id || '').replace(/[^0-9]/g, '').slice(0, 20);
  const author = String(req.body?.author || 'IndieDev').trim().slice(0, 40) || 'IndieDev';
  const description = String(req.body?.description || '').trim().slice(0, 400);
  const keysTotal = type === 'keydrop' ? Math.max(1, Math.min(500, Number(req.body?.keys_total || 10))) : 0;

  if (!['bundle', 'swap', 'keydrop'].includes(type) || !title || !gameName) {
    return res.status(400).json({ error: '유형, 제목, 게임 이름을 모두 입력해 주세요.' });
  }

  db.prepare(
    'INSERT INTO promo_listings (type, title, game_name, steam_app_id, author, description, keys_total, keys_claimed, requests_json) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
  ).run(type, title, gameName, steamAppId || null, author, description, keysTotal, '[]');

  const rows = db.prepare('SELECT * FROM promo_listings ORDER BY id DESC LIMIT 40').all() as any[];
  res.status(201).json(rows.map(formatPromo));
});

app.post('/api/promos/:id/apply', (req, res) => {
  const promoId = Number(req.params.id);
  const row: any = db.prepare('SELECT * FROM promo_listings WHERE id = ?').get(promoId);
  if (!row) return res.status(404).json({ error: 'Promo listing not found' });

  const applicant = String(req.body?.applicant || 'Creator').trim().slice(0, 40) || 'Creator';
  const channelUrl = String(req.body?.channelUrl || '').trim().slice(0, 200);
  const note = String(req.body?.note || '').trim().slice(0, 240);

  let requests: any[] = [];
  try { requests = JSON.parse(row.requests_json || '[]'); } catch { }

  let nextKeysClaimed = Number(row.keys_claimed || 0);
  if (row.type === 'keydrop') {
    if (nextKeysClaimed >= Number(row.keys_total || 0)) {
      return res.status(400).json({ error: '준비된 베타/리뷰 키가 모두 소진되었습니다.' });
    }
    nextKeysClaimed += 1;
  }

  requests.push({
    applicant,
    channelUrl,
    note,
    created_at: new Date().toISOString().slice(0, 10),
  });

  db.prepare('UPDATE promo_listings SET requests_json = ?, keys_claimed = ? WHERE id = ?').run(
    JSON.stringify(requests),
    nextKeysClaimed,
    promoId
  );

  try {
    const ownerUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(row.author);
    if (ownerUser) {
      createNotification(
        ownerUser.id,
        0,
        'promo_apply',
        `📣 @${applicant}님이 [${row.title}]에 참여/키 신청을 보냈습니다!`,
        'devlog',
        1
      );
    }
  } catch { }

  const updated = db.prepare('SELECT * FROM promo_listings WHERE id = ?').get(promoId);
  res.json({ ok: true, promo: formatPromo(updated) });
});

// Wave 8 Feature 5: Asset Forge Jam Starter Pack ZIP Download (includes CREDITS.txt & IMPORT_GUIDE.md)
app.post('/api/assets/pack', (req, res) => {
  const rawIds = Array.isArray(req.body?.assetIds) ? req.body.assetIds : [];
  const ids = rawIds.map((id: any) => Number(id)).filter((n: number) => Number.isFinite(n)).slice(0, 20);
  if (ids.length === 0) return res.status(400).json({ error: '팩에 담은 에셋을 1개 이상 선택해 주세요.' });

  const engine = ['Unity', 'Godot', 'Unreal'].includes(String(req.body?.engine || ''))
    ? String(req.body.engine)
    : 'Unity';

  const placeholders = ids.map(() => '?').join(',');
  const rows = db.prepare(`
    SELECT a.*, u.username as author
    FROM assets a
    JOIN users u ON a.user_id = u.id
    WHERE a.id IN (${placeholders})
  `).all(...ids) as any[];

  if (rows.length === 0) return res.status(404).json({ error: 'Selected assets not found' });

  const entries: Array<{ name: string; data: Buffer | string }> = [];
  const creditLines: string[] = [
    '============================================================',
    '  DevGround Asset Forge — Jam Starter Pack CREDITS.txt',
    `  Generated At : ${new Date().toISOString()}`,
    `  Target Engine: ${engine}`,
    `  Total Assets : ${rows.length}`,
    '============================================================',
    '',
  ];

  rows.forEach((asset, idx) => {
    const lic = asset.license || 'CC0';
    creditLines.push(`${idx + 1}. ${asset.title}`);
    creditLines.push(`   - Creator  : @${asset.author}`);
    creditLines.push(`   - Category : ${asset.category}`);
    creditLines.push(`   - License  : ${lic}`);
    if (asset.file_url) creditLines.push(`   - File URL : ${asset.file_url}`);
    if (asset.description) creditLines.push(`   - Note     : ${String(asset.description).replace(/\r?\n/g, ' ')}`);
    creditLines.push('');

    const safeSlug = String(asset.title || `asset_${asset.id}`)
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || `asset_${asset.id}`;

    if (asset.code_snippet) {
      const ext = engine === 'Godot' ? 'gd' : engine === 'Unreal' ? 'cpp' : 'cs';
      entries.push({
        name: `scripts/${asset.id}_${safeSlug}.${ext}`,
        data: String(asset.code_snippet),
      });
    }

    const fileUrl = String(asset.file_url || '').trim();
    const uploadMatch = fileUrl.match(/\/uploads\/([^/?#]+)$/);
    if (uploadMatch) {
      const safeFile = path.basename(uploadMatch[1]);
      const absPath = path.join(UPLOAD_DIR, safeFile);
      if (fs.existsSync(absPath)) {
        try {
          const buf = fs.readFileSync(absPath);
          entries.push({ name: `files/${safeFile}`, data: buf });
        } catch { }
      }
    }
  });

  const importGuide = [
    `# DevGround Jam Starter Pack (${engine})`,
    '',
    '1. `CREDITS.txt` 파일을 게임 프로젝트 루트 또는 크레딧 화면에 포함해 주세요.',
    '   - `CC0` 에셋은 출처 표기 없이 상업적 이용이 가능합니다.',
    '   - `CC-BY` 에셋은 `CREDITS.txt`의 제작자 닉네임을 게임 크레딧에 표기해 주세요.',
    engine === 'Unity'
      ? '2. Unity: `scripts/*.cs`를 `Assets/Scripts/DevGround/`에 넣고, 2D 스프라이트는 Filter Mode = Point(No Filter), Compression = None으로 설정하세요.'
      : engine === 'Godot'
        ? '2. Godot 4: `scripts/*.gd`를 `res://scripts/`에 넣고, 도트 텍스처는 Project Settings -> Rendering -> Textures -> Default Texture Filter를 Nearest로 설정하세요.'
        : '2. Unreal Engine 5: 에셋 파일(.glb/.wav 등)을 Content Browser로 드래그 앤 드롭하여 임포트하세요.',
  ].join('\n');

  entries.unshift({ name: 'CREDITS.txt', data: creditLines.join('\n') });
  entries.splice(1, 0, { name: 'IMPORT_GUIDE.md', data: importGuide });

  const zipBuf = createZipBuffer(entries);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="devground-starter-pack.zip"');
  res.setHeader('Content-Length', String(zipBuf.length));
  res.send(zipBuf);
});


// Account Deletion Route (App Store / Google Play mandatory compliance)
app.delete('/api/users/me', authenticateToken, (req: any, res: any) => {
  const userId = req.user.id;
  try {
    db.prepare('DELETE FROM oauth_accounts WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM notifications WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM comments WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM devlog_likes WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM asset_likes WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM asset_feedbacks WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM devlogs WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM assets WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM user_follows WHERE follower_id = ?').run(userId);
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message || 'Failed to delete account' });
  }
});

// Update User Portfolio Profile
app.put('/api/users/profile', authenticateToken, (req: any, res: any) => {
  const { bio, engine, github_url, steam_url, itch_url, support_url, discord_webhook_url } = req.body || {};
  const rawHook = String(discord_webhook_url || '').trim();
  const safeHook =
    rawHook === '' || /^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//i.test(rawHook)
      ? rawHook
      : '';
  db.prepare(
    'UPDATE users SET bio = ?, engine = ?, github_url = ?, steam_url = ?, itch_url = ?, support_url = ?, discord_webhook_url = ? WHERE id = ?'
  ).run(
    (bio || '').trim(),
    (engine || 'Unity').trim(),
    (github_url || '').trim(),
    (steam_url || '').trim(),
    (itch_url || '').trim(),
    (support_url || '').trim(),
    safeHook,
    req.user.id
  );
  res.json({ success: true });
});

// User Profile Route
app.get('/api/users/:username', (req, res) => {
  const username = req.params.username;
  const userStmt = db.prepare('SELECT id, username, profile_image, bio, engine, github_url, steam_url, itch_url, support_url, discord_webhook_url, created_at FROM users WHERE username = ?');
  const user: any = userStmt.get(username);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const devlogCountStmt = db.prepare('SELECT COUNT(*) as count FROM devlogs WHERE user_id = ?');
  const devlogCount = (devlogCountStmt.get(user.id) as any).count;

  const assetCountStmt = db.prepare('SELECT COUNT(*) as count FROM assets WHERE user_id = ?');
  const assetCount = (assetCountStmt.get(user.id) as any).count;

  const totalLikesStmt = db.prepare('SELECT SUM(likes) as likes FROM devlogs WHERE user_id = ?');
  const totalLikes = (totalLikesStmt.get(user.id) as any).likes || 0;

  const recentDevlogsStmt = db.prepare(`
    SELECT d.id, d.title, d.likes, d.image_url, d.created_at,
      (SELECT COUNT(*) FROM comments c WHERE c.devlog_id = d.id) as comment_count
    FROM devlogs d
    WHERE d.user_id = ?
    ORDER BY d.id DESC
    LIMIT 20
  `);
  const recentDevlogs = recentDevlogsStmt.all(user.id).map((d: any) => ({
    ...d,
    id: d.id.toString()
  }));

  const recentAssetsStmt = db.prepare(`
    SELECT a.id, a.title, a.category, a.likes, a.image_url, a.file_url, a.created_at
    FROM assets a
    WHERE a.user_id = ?
    ORDER BY a.id DESC
    LIMIT 20
  `);
  const recentAssets = recentAssetsStmt.all(user.id).map((a: any) => ({
    ...a,
    id: a.id.toString()
  }));

  // 112-day Activity Grass Heatmap, Streak & Badges
  const dayCounts = new Map<string, number>();
  const addActivityRows = (rows: Array<{ day?: string; cnt?: number }>) => {
    rows.forEach((r) => {
      if (!r.day) return;
      dayCounts.set(r.day, (dayCounts.get(r.day) || 0) + Number(r.cnt || 1));
    });
  };
  try {
    addActivityRows(db.prepare("SELECT substr(created_at, 1, 10) as day, COUNT(*) as cnt FROM devlogs WHERE user_id = ? GROUP BY day").all(user.id) as any[]);
    addActivityRows(db.prepare("SELECT substr(created_at, 1, 10) as day, COUNT(*) as cnt FROM assets WHERE user_id = ? GROUP BY day").all(user.id) as any[]);
    addActivityRows(db.prepare("SELECT substr(created_at, 1, 10) as day, COUNT(*) as cnt FROM comments WHERE user_id = ? GROUP BY day").all(user.id) as any[]);
    addActivityRows(db.prepare("SELECT substr(created_at, 1, 10) as day, COUNT(*) as cnt FROM jam_entries WHERE author = ? GROUP BY day").all(user.username) as any[]);
  } catch { }

  const activity_days: Array<{ date: string; count: number }> = [];
  const today = new Date();
  for (let i = 111; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    activity_days.push({ date: iso, count: dayCounts.get(iso) || 0 });
  }

  let streak_days = 0;
  for (let i = activity_days.length - 1; i >= 0; i--) {
    if (activity_days[i].count > 0) streak_days++;
    else if (i === activity_days.length - 1) continue; // Allow streak active if yesterday had activity
    else break;
  }

  const jamCountRow = db.prepare('SELECT COUNT(*) as c FROM jam_entries WHERE author = ?').get(user.username) as any;
  const jamCount = Number(jamCountRow?.c || 0);
  const badges: Array<{ id: string; label: string; color: string }> = [
    { id: 'founder', label: '🛠️ Engine Forge 빌더', color: '#FF6B2C' },
  ];
  if (streak_days >= 3) badges.push({ id: 'streak', label: `🔥 ${streak_days}일 연속 개발`, color: '#F59E0B' });
  if (devlogCount >= 1) badges.push({ id: 'logger', label: `📝 개발일지 ${devlogCount}편`, color: '#00E5FF' });
  if (assetCount >= 1) badges.push({ id: 'sharer', label: `🧊 무료 에셋 기여자`, color: '#A855F7' });
  if (jamCount >= 1) badges.push({ id: 'jammer', label: `🏆 48H 게임잼 참가자`, color: '#22C55E' });
  if (totalLikes >= 15) badges.push({ id: 'star', label: '⭐ 커뮤니티 인기 제작자', color: '#EAB308' });

  res.json({
    user: {
      id: user.id.toString(),
      username: user.username,
      profile_image: user.profile_image,
      bio: user.bio,
      engine: user.engine,
      github_url: user.github_url,
      steam_url: user.steam_url,
      itch_url: user.itch_url,
      support_url: user.support_url,
      discord_webhook_url: user.discord_webhook_url,
      created_at: user.created_at
    },
    stats: {
      devlog_count: devlogCount,
      asset_count: assetCount,
      total_likes: totalLikes
    },
    activity_days,
    streak_days,
    badges,
    recent_devlogs: recentDevlogs,
    recent_assets: recentAssets
  });
});

const KAKAO_REST_API_KEY = process.env.KAKAO_REST_API_KEY || '3561b2d56ccfedbef1d54c2172b29aa5';
const KAKAO_CLIENT_SECRET = process.env.KAKAO_CLIENT_SECRET || 'A5nhmU4K7cvzDgapPKvAYYkiLk1WNZ7b';

app.get('/api/auth/kakao/login', (req: any, res: any) => {
  const returnUrl = req.query.state || 'https://gamedev-platform-expo-client.vercel.app';
  const host = req.get('host');
  const rawProto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const protocol = rawProto.split(',')[0].trim();
  const callbackUrl = host?.includes('onrender.com')
    ? 'https://gamedev-platform.onrender.com/api/auth/kakao/callback'
    : `${protocol}://${host}/api/auth/kakao/callback`;

  const authUrl = `https://kauth.kakao.com/oauth/authorize?client_id=${KAKAO_REST_API_KEY}&redirect_uri=${encodeURIComponent(callbackUrl)}&response_type=code&state=${encodeURIComponent(returnUrl)}`;
  return res.redirect(authUrl);
});

app.get('/api/auth/kakao/callback', async (req: any, res: any) => {
  const code = req.query.code;
  const returnUrl = req.query.state || `https://gamedev-platform-expo-client.vercel.app`;
  if (!code) return res.status(400).send('No code provided');

  try {
    // 1. Exchange code for Kakao access token
    const host = req.get('host');
    const rawProto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
    const protocol = rawProto.split(',')[0].trim();
    const dynamicRedirectUri = host?.includes('onrender.com')
      ? 'https://gamedev-platform.onrender.com/api/auth/kakao/callback'
      : `${protocol}://${host}/api/auth/kakao/callback`;

    const formBody = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: KAKAO_REST_API_KEY,
      client_secret: KAKAO_CLIENT_SECRET,
      redirect_uri: dynamicRedirectUri,
      code: String(code),
    }).toString();

    const tokenResponse = await axios.post('https://kauth.kakao.com/oauth/token', formBody, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8'
      }
    });

    const accessToken = tokenResponse.data.access_token;

    // 2. Fetch Kakao user info
    const userResponse = await axios.get('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    const { id, properties, kakao_account } = userResponse.data;
    const providerId = id.toString();
    const displayName = properties?.nickname || kakao_account?.profile?.nickname || `kakao_${providerId.slice(0, 6)}`;
    const email = kakao_account?.email || `kakao_${providerId}@devground.local`;

    // 3. Create or get user
    let stmt = db.prepare('SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_id = ?');
    let oauthAccount: any = stmt.get('kakao', providerId);
    let userId;
    let username = displayName;

    if (!oauthAccount) {
      const existingUser: any = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (existingUser) {
        username = `${displayName}_${providerId.slice(0, 4)}`;
      }
      const insertUser = db.prepare('INSERT INTO users (username, email) VALUES (?, ?)');
      const userInfo = insertUser.run(username, email);
      userId = userInfo.lastInsertRowid;

      const insertOauth = db.prepare('INSERT OR REPLACE INTO oauth_accounts (user_id, provider, provider_id, access_token) VALUES (?, ?, ?, ?)');
      insertOauth.run(userId, 'kakao', providerId, accessToken);
    } else {
      userId = oauthAccount.user_id;
      const existingUser: any = db.prepare('SELECT username FROM users WHERE id = ?').get(userId);
      if (existingUser?.username) {
        username = existingUser.username;
      }
      const updateOauth = db.prepare('UPDATE oauth_accounts SET access_token = ? WHERE user_id = ? AND provider = ?');
      updateOauth.run(accessToken, userId, 'kakao');
    }

    // 4. Generate JWT
    const jwtToken = jwt.sign({ id: userId, username }, JWT_SECRET, { expiresIn: '7d' });

    // 5. Redirect back to app or web with token
    const separator = returnUrl.includes('?') ? '&' : '?';
    res.redirect(`${returnUrl}${separator}token=${jwtToken}&username=${encodeURIComponent(username)}`);
  } catch (error: any) {
    console.error('Kakao callback error:', error.response?.data || error.message);
    res.status(500).send('Kakao authentication failed.');
  }
});

const NAVER_CLIENT_ID = process.env.NAVER_CLIENT_ID || 'yF0dOdVNbAfFQitfKcYv';
const NAVER_CLIENT_SECRET = process.env.NAVER_CLIENT_SECRET || 'VRLVlIVRdE';

app.get('/api/auth/naver/login', (req: any, res: any) => {
  const returnUrl = req.query.state || 'https://gamedev-platform-expo-client.vercel.app';
  const host = req.get('host');
  const rawProto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const protocol = rawProto.split(',')[0].trim();
  const callbackUrl = host?.includes('onrender.com')
    ? 'https://gamedev-platform.onrender.com/api/auth/naver/callback'
    : `${protocol}://${host}/api/auth/naver/callback`;

  const authUrl = `https://nid.naver.com/oauth2.0/authorize?response_type=code&client_id=${NAVER_CLIENT_ID}&redirect_uri=${encodeURIComponent(callbackUrl)}&state=${encodeURIComponent(returnUrl)}`;
  return res.redirect(authUrl);
});

app.get('/api/auth/naver/callback', async (req: any, res: any) => {
  const { code, state } = req.query;
  const returnUrl = state ? decodeURIComponent(String(state)) : 'https://gamedev-platform-expo-client.vercel.app';

  if (!code) {
    return res.redirect(returnUrl);
  }

  try {
    const tokenRes = await axios.get('https://nid.naver.com/oauth2.0/token', {
      params: {
        grant_type: 'authorization_code',
        client_id: NAVER_CLIENT_ID,
        client_secret: NAVER_CLIENT_SECRET,
        code: String(code),
        state: String(state || ''),
      }
    });

    const accessToken = tokenRes.data.access_token;
    if (!accessToken) {
      console.error('Naver token exchange failed:', tokenRes.data);
      return res.redirect(returnUrl);
    }

    const profileRes = await axios.get('https://openapi.naver.com/v1/nid/me', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    const naverProfile = profileRes.data?.response || {};
    const providerId = String(naverProfile.id);
    const displayName = naverProfile.nickname || naverProfile.name || `naver_${providerId.slice(0, 6)}`;
    const email = naverProfile.email || `naver_${providerId}@devground.local`;

    let oauthAccount: any = db.prepare('SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_id = ?').get('naver', providerId);
    let userId: any;
    let username = displayName;

    if (!oauthAccount) {
      const existingByName: any = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (existingByName) {
        username = `${displayName}_${providerId.slice(0, 4)}`;
      }
      const insertUser = db.prepare('INSERT INTO users (username, email) VALUES (?, ?)');
      const userInfo = insertUser.run(username, email);
      userId = userInfo.lastInsertRowid;

      db.prepare('INSERT OR REPLACE INTO oauth_accounts (user_id, provider, provider_id, access_token) VALUES (?, ?, ?, ?)').run(userId, 'naver', providerId, accessToken);
    } else {
      userId = oauthAccount.user_id;
      const existingUser: any = db.prepare('SELECT username FROM users WHERE id = ?').get(userId);
      if (existingUser?.username) {
        username = existingUser.username;
      }
      db.prepare('UPDATE oauth_accounts SET access_token = ? WHERE user_id = ? AND provider = ?').run(accessToken, userId, 'naver');
    }

    const jwtToken = jwt.sign({ id: userId, username }, JWT_SECRET, { expiresIn: '7d' });
    const separator = returnUrl.includes('?') ? '&' : '?';
    res.redirect(`${returnUrl}${separator}token=${jwtToken}&username=${encodeURIComponent(username)}`);
  } catch (error: any) {
    console.error('Naver callback error:', error.response?.data || error.message);
    res.status(500).send('Naver authentication failed.');
  }
});

// PlayLoop 마이크로 BaaS (Prisma + PostgreSQL)
app.use('/api/baas', baasRouter);

// Global Express JSON error handler to keep 24/7 server alive on unexpected route errors
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[DevGround Express Error]', err?.stack || err?.message || err);
  if (res.headersSent) return;
  res.status(err?.status || 500).json({
    error: err?.message || 'Internal server error',
  });
});

const server = app.listen(Number(port), '0.0.0.0', () => {
  console.log(`DevGround API server running at http://0.0.0.0:${port}`);
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

process.on('uncaughtException', (err) => {
  console.error('[DevGround uncaughtException]', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[DevGround unhandledRejection]', reason);
});

const gracefulShutdown = async (signal: string) => {
  console.log(`[DevGround] Received ${signal}, shutting down cleanly...`);
  server.close(async () => {
    try { db.close(); } catch { }
    try { await prisma.$disconnect(); } catch { }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
