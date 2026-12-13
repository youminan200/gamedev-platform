import { DevLog, DevLogCreateRequest } from '../models/DevLog';
import { Platform } from 'react-native';
import { readPreference, writePreference } from './preferences';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://gamedev-platform.onrender.com/api';

const TOKEN_KEY = 'devground_auth_token';
const USERNAME_KEY = 'devground_username';

const getStorageItem = (key: string): string | null => {
  if (Platform.OS !== 'web') return readPreference(key);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {}
  return null;
};

const setStorageItem = (key: string, value: string | null) => {
  if (Platform.OS !== 'web') return writePreference(key, value);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (value === null) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, value);
      }
    }
  } catch {}
};

let authToken: string | null = getStorageItem(TOKEN_KEY);
let savedUsername: string | null = getStorageItem(USERNAME_KEY);
let warmUpPromise: Promise<void> | null = null;

const RETRYABLE_STATUSES = new Set([502, 503, 504]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const fetchWithRetry = async (
  url: string,
  init: RequestInit = {},
  maxRetries = 2,
  timeoutMs = 25000
): Promise<Response> => {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await fetch(url, {
        ...init,
        signal: init.signal ?? controller?.signal,
      });
      if (RETRYABLE_STATUSES.has(response.status) && attempt < maxRetries) {
        await sleep(attempt === 0 ? 1000 : 2500);
        continue;
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await sleep(attempt === 0 ? 1000 : 2500);
        continue;
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Network request failed');
};

export interface SteamUpcomingGame {
  appId: number;
  title: string;
  releaseDate: string;
  headerImage: string;
  screenshotUrl: string;
  genres: string[];
  steamUrl: string;
}

export const ApiClient = {
  getSteamUpcomingGames: async (): Promise<SteamUpcomingGame[]> => {
    try {
      const res = await fetchWithRetry(`${BASE_URL}/steam/upcoming`, { method: 'GET' }, 1, 15000);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data?.games) ? data.games : [];
    } catch {
      return [];
    }
  },

  getHealthInfo: async (): Promise<{ ok: boolean; latencyMs: number; uptimeSec?: number }> => {
    const started = Date.now();
    try {
      const res = await fetchWithRetry(`${BASE_URL}/health`, { method: 'GET' }, 1, 12000);
      const latencyMs = Date.now() - started;
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: true, latencyMs, uptimeSec: typeof data?.uptimeSec === 'number' ? data.uptimeSec : undefined };
      }
      return { ok: false, latencyMs };
    } catch {
      return { ok: false, latencyMs: Date.now() - started };
    }
  },

  checkHealth: async (): Promise<boolean> => {
    try {
      const res = await fetchWithRetry(`${BASE_URL}/health`, { method: 'GET' }, 1, 15000);
      if (res.ok) return true;
      const fallback = await fetchWithRetry(`${BASE_URL}/stats`, { method: 'GET' }, 0, 10000);
      return fallback.ok;
    } catch {
      return false;
    }
  },

  warmUpServer: (): Promise<void> => {
    if (!warmUpPromise) {
      warmUpPromise = ApiClient.checkHealth().then(() => undefined).catch(() => undefined);
    }
    return warmUpPromise;
  },
  setToken: (token: string | null) => {
    authToken = token;
    setStorageItem(TOKEN_KEY, token);
  },

  getToken: () => authToken,

  setUsername: (username: string | null) => {
    savedUsername = username;
    setStorageItem(USERNAME_KEY, username);
  },

  getUsername: () => savedUsername,

  logout: () => {
    authToken = null;
    savedUsername = null;
    setStorageItem(TOKEN_KEY, null);
    setStorageItem(USERNAME_KEY, null);
  },

  decodeTokenUsername: (token: string): string | null => {
    try {
      const base64Url = token.split('.')[1];
      if (!base64Url) return null;
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const parsed = JSON.parse(jsonPayload);
      return parsed.username || null;
    } catch {
      return null;
    }
  },

  getHeaders: () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }
    return headers;
  },

  login: async (username: string, password: string):Promise<any> => {
    const response = await fetchWithRetry(`${BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to login');
    if (data.token) {
      ApiClient.setToken(data.token);
      ApiClient.setUsername(data.user?.username || username);
    }
    return data;
  },

  signup: async (username: string, password: string):Promise<any> => {
    const response = await fetchWithRetry(`${BASE_URL}/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to sign up');
    if (data.token) {
      ApiClient.setToken(data.token);
      ApiClient.setUsername(data.user?.username || username);
    }
    return data;
  },

  loginWithKakao: async (accessToken: string): Promise<any> => {
    const response = await fetchWithRetry(`${BASE_URL}/auth/kakao`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessToken })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to login with Kakao');
    if (data.token) {
      ApiClient.setToken(data.token);
      const decodedUser = ApiClient.decodeTokenUsername(data.token);
      if (decodedUser) ApiClient.setUsername(decodedUser);
    }
    return data;
  },

  getDevLogs: async (search?: string, tag?: string): Promise<DevLog[]> => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (tag) params.append('tag', tag);
    const queryString = params.toString() ? `?${params.toString()}` : '';

    const response = await fetchWithRetry(`${BASE_URL}/devlogs${queryString}`, { headers: ApiClient.getHeaders() });
    if (!response.ok) throw new Error('Failed to fetch devlogs');
    return response.json();
  },

  getDevLogDetails: async (id: string): Promise<any> => {
    const response = await fetchWithRetry(`${BASE_URL}/devlogs/${id}`, { headers: ApiClient.getHeaders() });
    if (!response.ok) throw new Error('Failed to fetch devlog details');
    return response.json();
  },

  postDevLog: async (request: any): Promise<DevLog> => {
    const response = await fetch(`${BASE_URL}/devlogs`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(request),
    });
    if (!response.ok) throw new Error('Failed to post devlog');
    return response.json();
  },

  updateDevLog: async (id: string, request: any): Promise<any> => {
    const response = await fetch(`${BASE_URL}/devlogs/${id}`, {
      method: 'PUT',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(request),
    });
    if (!response.ok) throw new Error('Failed to update devlog');
    return response.json();
  },

  deleteDevLog: async (id: string): Promise<any> => {
    const response = await fetch(`${BASE_URL}/devlogs/${id}`, {
      method: 'DELETE',
      headers: ApiClient.getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to delete devlog');
    return response.json();
  },

  toggleLikeDevLog: async (id: string): Promise<{ liked: boolean; likes: number }> => {
    const response = await fetch(`${BASE_URL}/devlogs/${id}/like`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to toggle like');
    return response.json();
  },

  postComment: async (devlogId: string, content: string): Promise<any> => {
    const response = await fetch(`${BASE_URL}/devlogs/${devlogId}/comments`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify({ content }),
    });
    if (!response.ok) throw new Error('Failed to post comment');
    return response.json();
  },

  deleteComment: async (devlogId: string, commentId: string): Promise<any> => {
    const response = await fetch(`${BASE_URL}/devlogs/${devlogId}/comments/${commentId}`, {
      method: 'DELETE',
      headers: ApiClient.getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to delete comment');
    return response.json();
  },

  // Asset API
  getAssets: async (category?: string, search?: string): Promise<any[]> => {
    const params = new URLSearchParams();
    if (category) params.append('category', category);
    if (search) params.append('search', search);
    const queryString = params.toString() ? `?${params.toString()}` : '';

    const response = await fetchWithRetry(`${BASE_URL}/assets${queryString}`, { headers: ApiClient.getHeaders() });
    if (!response.ok) throw new Error('Failed to fetch assets');
    return response.json();
  },

  getAssetDetails: async (id: string): Promise<any> => {
    const response = await fetchWithRetry(`${BASE_URL}/assets/${id}`, { headers: ApiClient.getHeaders() });
    if (!response.ok) throw new Error('Failed to fetch asset details');
    return response.json();
  },

  postAsset: async (assetData: any): Promise<any> => {
    const response = await fetch(`${BASE_URL}/assets`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(assetData),
    });
    if (!response.ok) throw new Error('Failed to post asset');
    return response.json();
  },

  pickAndUploadAssetFile: async (): Promise<{ url: string; filename: string } | null> => {
    if (typeof document === 'undefined') return null;
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.glb,.obj,.wav,.ogg,.mp3,.cs,.gd,.png,.jpg,.jpeg,.webp,.zip';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return resolve(null);
        if (file.size > 10 * 1024 * 1024) return reject(new Error('파일 크기는 최대 10MB까지 업로드 가능합니다.'));
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const response = await fetch(`${BASE_URL}/upload-asset`, {
              method: 'POST',
              headers: ApiClient.getHeaders(),
              body: JSON.stringify({ data: reader.result, filename: file.name }),
            });
            const body = await response.json().catch(() => ({}));
            if (!response.ok) return reject(new Error(body.error || '에셋 파일 업로드 실패'));
            resolve({ url: body.url, filename: body.filename });
          } catch (err) {
            reject(err);
          }
        };
        reader.onerror = () => reject(new Error('파일 읽기 오류'));
        reader.readAsDataURL(file);
      };
      input.click();
    });
  },

  deleteAsset: async (id: string): Promise<any> => {
    const response = await fetch(`${BASE_URL}/assets/${id}`, {
      method: 'DELETE',
      headers: ApiClient.getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to delete asset');
    return response.json();
  },

  postAssetFeedback: async (assetId: string, feedbackData: any): Promise<any> => {
    const response = await fetch(`${BASE_URL}/assets/${assetId}/feedbacks`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(feedbackData),
    });
    if (!response.ok) throw new Error('Failed to submit asset feedback');
    return response.json();
  },

  updateAsset: async (id: string, data: any): Promise<any> => {
    const response = await fetch(`${BASE_URL}/assets/${id}`, {
      method: 'PUT',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to update asset');
    return response.json();
  },

  toggleLikeAsset: async (id: string): Promise<{ liked: boolean; likes: number }> => {
    const response = await fetch(`${BASE_URL}/assets/${id}/like`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to toggle asset like');
    return response.json();
  },

  getNotifications: async (): Promise<{ unread: number; items: any[] }> => {
    const response = await fetchWithRetry(`${BASE_URL}/notifications`, { headers: ApiClient.getHeaders() });
    if (!response.ok) throw new Error('Failed to fetch notifications');
    return response.json();
  },

  markNotificationsRead: async (): Promise<any> => {
    const response = await fetch(`${BASE_URL}/notifications/read`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to mark notifications read');
    return response.json();
  },

  markNotificationRead: async (id: string): Promise<any> => {
    const response = await fetch(`${BASE_URL}/notifications/${id}/read`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to mark notification read');
    return response.json();
  },

  uploadImageData: async (dataUrl: string): Promise<string> => {
    const response = await fetch(`${BASE_URL}/upload`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify({ data: dataUrl }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Failed to upload image');
    return body.url;
  },

  // Web-only: open the browser file picker and upload the chosen image. Resolves null if cancelled/unsupported.
  pickAndUploadImage: (): Promise<string | null> => {
    return new Promise((resolve, reject) => {
      if (Platform.OS !== 'web' || typeof document === 'undefined') {
        resolve(null);
        return;
      }
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/gif,image/webp';
      input.onchange = () => {
        const file = input.files && input.files[0];
        if (!file) return resolve(null);
        if (file.size > 5 * 1024 * 1024) return reject(new Error('이미지는 5MB 이하만 가능합니다.'));
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            resolve(await ApiClient.uploadImageData(String(reader.result)));
          } catch (e) {
            reject(e);
          }
        };
        reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
        reader.readAsDataURL(file);
      };
      input.click();
    });
  },

  // Bookmarks (localStorage + in-memory fallback)
  getBookmarks: (type: 'devlog' | 'asset' | 'game' = 'devlog'): string[] => {
    const raw = getStorageItem(`devground_bookmarks_${type}`);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  toggleBookmark: (id: string, type: 'devlog' | 'asset' | 'game' = 'devlog'): boolean => {
    const current = ApiClient.getBookmarks(type);
    const exists = current.includes(String(id));
    const next = exists ? current.filter((item) => item !== String(id)) : [...current, String(id)];
    setStorageItem(`devground_bookmarks_${type}`, JSON.stringify(next));
    return !exists;
  },

  isBookmarked: (id: string, type: 'devlog' | 'asset' | 'game' = 'devlog'): boolean => {
    return ApiClient.getBookmarks(type).includes(String(id));
  },

  // Profile API
  recordAssetDownload: async (id: string): Promise<{ downloads: number }> => {
    const response = await fetch(`${BASE_URL}/assets/${id}/download`, { method: 'POST' });
    if (!response.ok) return { downloads: 1 };
    return await response.json();
  },

  updateUserProfile: async (data: { bio?: string; engine?: string; github_url?: string; steam_url?: string; itch_url?: string; support_url?: string; discord_webhook_url?: string }): Promise<void> => {
    const response = await fetch(`${BASE_URL}/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to update profile');
  },

  voteDevLogPoll: async (id: string, option: 'A' | 'B'): Promise<{ poll_votes_a: number; poll_votes_b: number }> => {
    const response = await fetch(`${BASE_URL}/devlogs/${id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ option }),
    });
    if (!response.ok) return { poll_votes_a: 0, poll_votes_b: 0 };
    return await response.json();
  },

  getShowcases: async (): Promise<any[]> => {
    const response = await fetchWithRetry(`${BASE_URL}/showcases`, {}, 1, 15000);
    if (!response.ok) throw new Error('쇼케이스 조회 실패');
    return await response.json();
  },

  postShowcase: async (data: { title: string; developer: string; engine: string; homepage_url: string; thumbnail_url?: string; description?: string }): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/showcases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) return [];
    return await response.json();
  },

  visitShowcase: async (id: number | string): Promise<{ plays: number }> => {
    const response = await fetch(`${BASE_URL}/showcases/${id}/visit`, { method: 'POST' });
    if (!response.ok) return { plays: 1 };
    return await response.json();
  },

  getShoutbox: async (): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/shoutbox`);
    if (!response.ok) return [];
    return await response.json();
  },

  getShoutboxStreamUrl: (): string => `${BASE_URL}/shoutbox/stream`,

  postShoutbox: async (nickname: string, message: string, role = 'DEV'): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/shoutbox`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname, message, role }),
    });
    if (!response.ok) return [];
    return await response.json();
  },

  getLeaderboard: async (): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/leaderboard`);
    if (!response.ok) return [];
    return await response.json();
  },

  getArcadeScores: async (): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/arcade/scores`);
    if (!response.ok) return [];
    return await response.json();
  },

  getTeams: async (): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/teams`);
    if (!response.ok) return [];
    return await response.json();
  },

  postTeam: async (data: { project_title: string; role_needed: string; engine: string; author: string; contact_url: string; description: string }): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/teams`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) return [];
    return await response.json();
  },


  deleteMyAccount: async (): Promise<void> => {
    const response = await fetch(`${BASE_URL}/users/me`, {
      method: 'DELETE',
      headers: ApiClient.getHeaders(),
    });
    if (!response.ok) throw new Error('회원 탈퇴 처리에 실패했습니다.');
    ApiClient.logout();
  },

  reportContent: async (data: { target_type: string; target_id: string; target_author?: string; reason: string; reporter?: string }): Promise<void> => {
    const response = await fetch(`${BASE_URL}/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('신고 접수 실패');
  },

  getBlockedUsers: (): string[] => {
    const raw = getStorageItem('devground_blocked_users');
    if (!raw) return [];
    try { return JSON.parse(raw); } catch { return []; }
  },

  blockUser: (targetUsername: string): string[] => {
    const cur = ApiClient.getBlockedUsers();
    if (!cur.includes(targetUsername)) {
      const next = [...cur, targetUsername];
      setStorageItem('devground_blocked_users', JSON.stringify(next));
      return next;
    }
    return cur;
  },

  unblockUser: (targetUsername: string): string[] => {
    const next = ApiClient.getBlockedUsers().filter((u) => u !== targetUsername);
    setStorageItem('devground_blocked_users', JSON.stringify(next));
    return next;
  },


  getErrors: async (): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/errors`);
    if (!response.ok) return [];
    return await response.json();
  },

  postError: async (data: { engine: string; error_title: string; cause: string; solution: string; code_fix?: string; author?: string }): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) return [];
    return await response.json();
  },

  markErrorHelpful: async (id: number | string): Promise<{ helpful_count: number }> => {
    const response = await fetch(`${BASE_URL}/errors/${id}/helpful`, { method: 'POST' });
    if (!response.ok) return { helpful_count: 1 };
    return await response.json();
  },

  // ── Upgrade 2: PlayLoop Micro-BaaS API ──
  getBaasGames: async (): Promise<any[]> => {
    try {
      const endpoint = authToken ? `${BASE_URL}/baas/games/mine` : `${BASE_URL}/baas/games/demo`;
      const response = await fetch(endpoint, { headers: ApiClient.getHeaders() });
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  createBaasGame: async (title: string, slug?: string): Promise<any> => {
    const response = await fetch(`${BASE_URL}/baas/games`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify({ title, slug }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to create BaaS game');
    }
    return response.json();
  },

  getBaasGameLeaderboard: async (gameId: string): Promise<any[]> => {
    try {
      const response = await fetch(`${BASE_URL}/baas/games/${gameId}/leaderboard`, { headers: ApiClient.getHeaders() });
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  getBaasGameFeedbacks: async (gameId: string): Promise<any[]> => {
    try {
      const response = await fetch(`${BASE_URL}/baas/games/${gameId}/feedbacks`, { headers: ApiClient.getHeaders() });
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  postBaasTestScore: async (apiKey: string, username: string, score: number, stage: string): Promise<any> => {
    const response = await fetch(`${BASE_URL}/baas/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify({
        userId: `u_${username}`,
        username,
        score,
        metadata: { stage, engine: 'Unity 6' },
      }),
    });
    return response.json();
  },

  postBaasTestFeedback: async (apiKey: string, type: 'BUG' | 'SUGGESTION' | 'REVIEW', message: string, buildVer = 'v0.4.0'): Promise<any> => {
    const response = await fetch(`${BASE_URL}/baas/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify({
        buildVer,
        type,
        message,
        deviceInfo: 'WebGL / DevGround Live Tester',
        position: '(12.5, 4.0, 0)',
      }),
    });
    return response.json();
  },

  // ── Wave 3 Features: Steam Audit, Wishlist Click, Beta Playtest Hub, BaaS Telemetry ──
  auditSteamPage: async (appIdOrUrl: string): Promise<any> => {
    const cleaned = String(appIdOrUrl || '').trim();
    const match = cleaned.match(/(\d{4,10})/);
    const appId = match ? match[1] : cleaned;
    const response = await fetchWithRetry(`${BASE_URL}/steam/audit/${encodeURIComponent(appId)}`, { method: 'GET' }, 1, 15000);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || '스팀 상점 분석 실패');
    return data;
  },

  trackDevLogWishlistClick: async (devlogId: string): Promise<{ wishlist_clicks: number }> => {
    try {
      const response = await fetch(`${BASE_URL}/devlogs/${devlogId}/wishlist-click`, { method: 'POST' });
      if (!response.ok) return { wishlist_clicks: 1 };
      return await response.json();
    } catch {
      return { wishlist_clicks: 1 };
    }
  },

  getPlaytests: async (): Promise<any[]> => {
    try {
      const response = await fetchWithRetry(`${BASE_URL}/playtests`, { method: 'GET' }, 1, 15000);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  createPlaytest: async (data: {
    game_title: string;
    engine?: string;
    build_url: string;
    thumbnail_url?: string;
    summary?: string;
    keys?: string;
  }): Promise<any> => {
    const response = await fetch(`${BASE_URL}/playtests`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '플레이테스트 등록 실패 (로그인 필요)');
    return body;
  },

  submitPlaytestSurvey: async (
    campaignId: number | string,
    survey: {
      tester_name: string;
      fun_rating: number;
      difficulty: string;
      dropoff_stage: string;
      would_recommend: boolean;
      feedback_text: string;
    }
  ): Promise<any> => {
    const response = await fetch(`${BASE_URL}/playtests/${campaignId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(survey),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '설문 제출에 실패했습니다.');
    return body;
  },

  getBaasGameTelemetry: async (gameId: string): Promise<{ points: any[]; summary: { total: number; deaths: number; dropoffs: number; clears: number } }> => {
    try {
      const response = await fetch(`${BASE_URL}/baas/games/${encodeURIComponent(gameId)}/telemetry`, {
        headers: ApiClient.getHeaders(),
      });
      if (!response.ok) return { points: [], summary: { total: 0, deaths: 0, dropoffs: 0, clears: 0 } };
      return await response.json();
    } catch {
      return { points: [], summary: { total: 0, deaths: 0, dropoffs: 0, clears: 0 } };
    }
  },

  postBaasTelemetry: async (
    apiKey: string,
    payload: { stage: string; eventType: 'DEATH' | 'DROPOFF' | 'CLEAR'; x: number; y: number; meta?: string }
  ): Promise<any> => {
    const response = await fetch(`${BASE_URL}/baas/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify(payload),
    });
    return response.json();
  },

  // ── Wave 4: Indie Launch Hub Press Kit API ──
  getPressKits: async (): Promise<any[]> => {
    try {
      const response = await fetchWithRetry(`${BASE_URL}/presskits`, { method: 'GET' }, 1, 15000);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  savePressKit: async (payload: {
    slug?: string;
    game_title: string;
    studio_name: string;
    steam_app_id?: string;
    release_date?: string;
    price_usd?: string;
    platforms?: string;
    short_pitch?: string;
    description?: string;
    trailer_url?: string;
    website_url?: string;
    contact_email?: string;
    header_image?: string;
    screenshots?: string[];
  }): Promise<{ ok: boolean; slug: string; publicUrl: string; presskit: any }> => {
    const response = await fetch(`${BASE_URL}/presskits`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '프레스킷 저장 실패');
    return body;
  },

  // ── Upgrade 3: Showcase Structured QA Reviews ──
  getShowcaseQaReviews: async (showcaseId: number | string): Promise<any[]> => {
    try {
      const response = await fetch(`${BASE_URL}/showcases/${showcaseId}/qa`);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  postShowcaseQaReview: async (showcaseId: number | string, data: { reviewer: string; fun_score: number; difficulty_vote: string; juice_score: number; comment: string }): Promise<any[]> => {
    try {
      const response = await fetch(`${BASE_URL}/showcases/${showcaseId}/qa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  // ── Upgrade 4: Team Applications & Direct Messages (DM) ──
  getTeamApplications: async (teamId: number | string): Promise<any[]> => {
    try {
      const response = await fetch(`${BASE_URL}/teams/${teamId}/applications`);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  applyToTeam: async (teamId: number | string, data: { applicant: string; role: string; portfolio_url: string; message: string }): Promise<any[]> => {
    try {
      const response = await fetch(`${BASE_URL}/teams/${teamId}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  getDirectMessages: async (username: string): Promise<any[]> => {
    try {
      const response = await fetch(`${BASE_URL}/messages/${encodeURIComponent(username)}`);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  sendDirectMessage: async (sender: string, recipient: string, content: string): Promise<any[]> => {
    try {
      const response = await fetch(`${BASE_URL}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender, recipient, content }),
      });
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  // Draft storage for Workshop -> AssetHub / DevLog one-click handoff
  setWorkshopAssetDraft: (draft: { title?: string; description?: string; category?: '2D' | '3D' | 'Audio' | 'UI' | 'Code'; imageUrl?: string; fileUrl?: string; codeSnippet?: string } | null) => {
    setStorageItem('devground_workshop_asset_draft', draft ? JSON.stringify(draft) : null);
  },

  consumeWorkshopAssetDraft: (): any | null => {
    const raw = getStorageItem('devground_workshop_asset_draft');
    if (!raw) return null;
    setStorageItem('devground_workshop_asset_draft', null);
    try { return JSON.parse(raw); } catch { return null; }
  },

  setWorkshopDevlogDraft: (draft: { title?: string; content?: string; imageUrl?: string; seriesTitle?: string; progressPct?: number; tags?: string[] } | null) => {
    setStorageItem('devground_workshop_devlog_draft', draft ? JSON.stringify(draft) : null);
  },

  consumeWorkshopDevlogDraft: (): any | null => {
    const raw = getStorageItem('devground_workshop_devlog_draft');
    if (!raw) return null;
    setStorageItem('devground_workshop_devlog_draft', null);
    try { return JSON.parse(raw); } catch { return null; }
  },

  getUserProfile: async (username: string): Promise<any> => {
    const response = await fetchWithRetry(`${BASE_URL}/users/${username}`, { headers: ApiClient.getHeaders() });
    if (!response.ok) throw new Error('Failed to fetch user profile');
    return response.json();
  },

  getNotificationStreamUrl: (): string | null => {
    if (!authToken) return null;
    return `${BASE_URL}/notifications/stream?token=${encodeURIComponent(authToken)}`;
  },

  getDevLogShareCardUrl: (id: string): string => {
    return `https://gamedev-platform.onrender.com/api/share/devlog/${encodeURIComponent(id)}`;
  },

  getClientVoterKey: (): string => {
    const uname = ApiClient.getUsername();
    if (uname) return `u_${uname}`;
    let key = getStorageItem('devground_voter_key');
    if (!key) {
      key = `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      setStorageItem('devground_voter_key', key);
    }
    return key;
  },

  trackDevLogDemoPlay: async (
    devlogId: string,
    seconds: number,
    isStart = false
  ): Promise<{ demo_plays: number; demo_play_seconds: number; avg_seconds: number }> => {
    try {
      const response = await fetch(`${BASE_URL}/devlogs/${encodeURIComponent(devlogId)}/demo-play`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seconds, isStart }),
      });
      if (!response.ok) return { demo_plays: 1, demo_play_seconds: seconds, avg_seconds: seconds };
      return await response.json();
    } catch {
      return { demo_plays: 1, demo_play_seconds: seconds, avg_seconds: seconds };
    }
  },

  getJamEntries: async (voterKey?: string): Promise<any[]> => {
    try {
      const q = voterKey ? `?voter=${encodeURIComponent(voterKey)}` : '';
      const response = await fetchWithRetry(`${BASE_URL}/jams/entries${q}`, { method: 'GET' }, 1, 12000);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  createJamEntry: async (data: {
    theme?: string;
    title: string;
    author?: string;
    engine?: string;
    url?: string;
    desc?: string;
  }): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/jams/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error || '게임잼 출품 등록 실패');
    }
    return await response.json();
  },

  voteJamEntry: async (
    entryId: string,
    payload: { voterKey: string; fun: number; juice: number; art: number; sfx: number }
  ): Promise<{ ok: boolean; entry?: any; error?: string }> => {
    const response = await fetch(`${BASE_URL}/jams/entries/${encodeURIComponent(entryId)}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body?.error || '투표 처리 실패');
    }
    return body;
  },

  getJamSquads: async (): Promise<any[]> => {
    try {
      const response = await fetchWithRetry(`${BASE_URL}/jams/squads`, { method: 'GET' }, 1, 12000);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  createJamSquad: async (data: { title: string; engine: string; leader: string; description?: string }): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/jams/squads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body?.error || '스쿼드 등록 실패');
    }
    return await response.json();
  },

  joinJamSquad: async (squadId: string, role: string, applicant: string): Promise<{ ok: boolean; squad?: any }> => {
    const response = await fetch(`${BASE_URL}/jams/squads/${encodeURIComponent(squadId)}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, applicant }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '슬롯 합류 실패');
    return body;
  },

  getFollowing: async (): Promise<string[]> => {
    if (!authToken) return [];
    try {
      const response = await fetch(`${BASE_URL}/follows`, { headers: ApiClient.getHeaders() });
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data?.following) ? data.following : [];
    } catch {
      return [];
    }
  },

  toggleFollow: async (targetUsername: string): Promise<{ following: boolean; followingList: string[]; followerCount: number }> => {
    const response = await fetch(`${BASE_URL}/follows/${encodeURIComponent(targetUsername)}`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '팔로우 처리 실패 (로그인 필요)');
    return body;
  },

  // ── Wave 8 & 9: Project Hub (w/ Privacy & Roadmap), GitHub Commits & Streak, QA Issues, Cross-Promo/KeyDrop, Asset Starter Pack ZIP, Weekly Trending ──
  getProjects: async (): Promise<any[]> => {
    try {
      const response = await fetchWithRetry(`${BASE_URL}/projects`, { method: 'GET', headers: ApiClient.getHeaders() }, 1, 12000);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  getProjectDetail: async (title: string, accessCode?: string): Promise<any> => {
    const codeParam = accessCode && accessCode.trim() ? `?code=${encodeURIComponent(accessCode.trim())}` : '';
    const response = await fetch(`${BASE_URL}/projects/${encodeURIComponent(title)}${codeParam}`, {
      headers: ApiClient.getHeaders(),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err: any = new Error(body?.error || '프로젝트 상세 조회 실패');
      if (response.status === 403 && body?.is_private) {
        err.isPrivate = true;
        err.requiresCode = Boolean(body?.requires_code);
      }
      throw err;
    }
    return body;
  },

  updateProjectSettings: async (title: string, data: { is_private: boolean; access_code?: string }): Promise<{ ok: boolean; is_private: boolean; access_code: string }> => {
    const response = await fetch(`${BASE_URL}/projects/${encodeURIComponent(title)}/settings`, {
      method: 'PATCH',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '프로젝트 공개 설정 저장 실패');
    return body;
  },

  createProjectRoadmapItem: async (
    title: string,
    data: { title: string; description?: string; status?: 'planned' | 'in_progress' | 'shipped' }
  ): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/projects/${encodeURIComponent(title)}/roadmap`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '로드맵 항목 추가 실패');
    return body;
  },

  updateProjectRoadmapStatus: async (
    title: string,
    itemId: string,
    status: 'planned' | 'in_progress' | 'shipped'
  ): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/projects/${encodeURIComponent(title)}/roadmap/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify({ status }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '로드맵 상태 변경 실패');
    return body;
  },

  upvoteProjectRoadmapItem: async (title: string, itemId: string, voterKey: string): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/projects/${encodeURIComponent(title)}/roadmap/${encodeURIComponent(itemId)}/upvote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voterKey }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '추천 투표 실패');
    return body;
  },

  getWeeklyTrending: async (): Promise<{
    topDevLogs: any[];
    topAssets: any[];
    topQaHunters: any[];
    weeklyRankMap: Record<string, number>;
  }> => {
    try {
      const response = await fetchWithRetry(`${BASE_URL}/trending/weekly`, { method: 'GET' }, 1, 12000);
      if (!response.ok) return { topDevLogs: [], topAssets: [], topQaHunters: [], weeklyRankMap: {} };
      return await response.json();
    } catch {
      return { topDevLogs: [], topAssets: [], topQaHunters: [], weeklyRankMap: {} };
    }
  },

  uploadGeneratedAssetData: async (dataUrl: string, filename: string): Promise<{ url: string; filename: string; sizeBytes: number }> => {
    if (!authToken) throw new Error('에셋을 등록하려면 먼저 로그인해 주세요.');
    const response = await fetch(`${BASE_URL}/upload-asset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ data: dataUrl, filename }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '생성 파일 업로드 실패');
    return body;
  },

  postProjectGuestbook: async (title: string, author: string, message: string): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/projects/${encodeURIComponent(title)}/guestbook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author, message }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '방명록 등록 실패');
    return body;
  },

  fetchGithubCommits: async (repo: string): Promise<{ repo: string; commits: Array<{ sha: string; message: string; author: string; date: string; url: string }> }> => {
    const response = await fetch(`${BASE_URL}/github/commits?repo=${encodeURIComponent(repo)}`);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || 'GitHub 커밋 불러오기 실패');
    return body;
  },

  getUserStreak: async (username: string): Promise<{
    username: string;
    currentStreak: number;
    longestStreak: number;
    totalActiveDays: number;
    totalContributions: number;
    days: Array<{ date: string; count: number }>;
  } | null> => {
    try {
      const response = await fetch(`${BASE_URL}/users/${encodeURIComponent(username)}/streak`);
      if (!response.ok) return null;
      return await response.json();
    } catch {
      return null;
    }
  },

  getDevLogIssues: async (devlogId: string): Promise<{ issues: any[]; qaHunters: Array<{ reporter: string; count: number }> }> => {
    try {
      const response = await fetch(`${BASE_URL}/devlogs/${encodeURIComponent(devlogId)}/issues`);
      if (!response.ok) return { issues: [], qaHunters: [] };
      return await response.json();
    } catch {
      return { issues: [], qaHunters: [] };
    }
  },

  createDevLogIssue: async (
    devlogId: string,
    data: { category: string; title: string; detail?: string; reporter: string }
  ): Promise<{ issue: any; issues: any[]; qaHunters: Array<{ reporter: string; count: number }> }> => {
    const response = await fetch(`${BASE_URL}/devlogs/${encodeURIComponent(devlogId)}/issues`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || 'QA 티켓 등록 실패');
    return body;
  },

  updateDevLogIssueStatus: async (
    devlogId: string,
    issueId: string,
    status: 'open' | 'in_progress' | 'fixed'
  ): Promise<{ issue: any; issues: any[]; qaHunters: Array<{ reporter: string; count: number }> }> => {
    const response = await fetch(
      `${BASE_URL}/devlogs/${encodeURIComponent(devlogId)}/issues/${encodeURIComponent(issueId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || 'QA 상태 변경 실패');
    return body;
  },

  getPromos: async (type?: string): Promise<any[]> => {
    try {
      const q = type && type !== 'all' ? `?type=${encodeURIComponent(type)}` : '';
      const response = await fetchWithRetry(`${BASE_URL}/promos${q}`, { method: 'GET' }, 1, 12000);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  createPromo: async (data: {
    type: 'bundle' | 'swap' | 'keydrop';
    title: string;
    game_name: string;
    steam_app_id?: string;
    author: string;
    description: string;
    keys_total?: number;
  }): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/promos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '프로모션 등록 실패');
    return body;
  },

  applyPromo: async (
    promoId: string,
    data: { applicant: string; channelUrl?: string; note?: string }
  ): Promise<{ ok: boolean; promo?: any }> => {
    const response = await fetch(`${BASE_URL}/promos/${encodeURIComponent(promoId)}/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '신청 처리 실패');
    return body;
  },

  downloadAssetPack: async (assetIds: string[], engine: 'Unity' | 'Godot' | 'Unreal'): Promise<{ ok: boolean; filename: string }> => {
    const response = await fetch(`${BASE_URL}/assets/pack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assetIds, engine }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body?.error || '스타터 팩 ZIP 생성 실패');
    }
    const filename = `devground-starter-pack-${engine.toLowerCase()}.zip`;
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return { ok: true, filename };
  },

  // ── Wave 10: Project Releases & Analytics, Team Board 2.0, Storage Health ──
  createProjectRelease: async (
    title: string,
    data: { version: string; channel: 'alpha' | 'beta' | 'demo' | 'release'; changelog: string; build_url?: string }
  ): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/projects/${encodeURIComponent(title)}/releases`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '새 빌드 릴리즈 등록 실패');
    return body;
  },

  getProjectAnalytics: async (title: string): Promise<any> => {
    const response = await fetch(`${BASE_URL}/projects/${encodeURIComponent(title)}/analytics`, {
      headers: ApiClient.getHeaders(),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '프로젝트 통계 조회 실패');
    return body;
  },

  getTeamBoardV2: async (filters?: { role?: string; compensation?: string }): Promise<any[]> => {
    try {
      const params = new URLSearchParams();
      if (filters?.role && filters.role !== '전체') params.set('role', filters.role);
      if (filters?.compensation && filters.compensation !== '전체') params.set('compensation', filters.compensation);
      const q = params.toString() ? `?${params.toString()}` : '';
      const response = await fetchWithRetry(`${BASE_URL}/team-board${q}`, { method: 'GET' }, 1, 12000);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  createTeamBoardV2: async (data: {
    project_title: string;
    author: string;
    engine: string;
    role_needed: string;
    compensation: string;
    summary: string;
    contact_url?: string;
  }): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/team-board`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '팀원 모집 등록 실패');
    return body;
  },

  applyTeamBoardV2: async (
    postId: string,
    data: { applicant: string; role: string; message: string }
  ): Promise<{ ok: boolean; post?: any }> => {
    const response = await fetch(`${BASE_URL}/team-board/${encodeURIComponent(postId)}/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '지원서 전송 실패');
    return body;
  },

  updateTeamAppStatusV2: async (
    postId: string,
    appId: string,
    status: 'PENDING' | 'ACCEPTED' | 'HOLD' | 'REJECTED'
  ): Promise<{ ok: boolean; post?: any }> => {
    const response = await fetch(
      `${BASE_URL}/team-board/${encodeURIComponent(postId)}/applications/${encodeURIComponent(appId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '지원 상태 변경 실패');
    return body;
  },

  getStorageHealth: async (): Promise<any | null> => {
    try {
      const response = await fetch(`${BASE_URL}/system/storage-health`);
      if (!response.ok) return null;
      return await response.json();
    } catch {
      return null;
    }
  },

  // ── Wave 13: Project Team Members, Achievements & Daily Check-In, Code Q&A Solver ──
  addProjectMember: async (title: string, member_username: string, role: string): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/projects/${encodeURIComponent(title)}/members`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify({ member_username, role }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '팀 멤버 등록 실패');
    return body;
  },

  removeProjectMember: async (title: string, memberUsername: string): Promise<any[]> => {
    const response = await fetch(
      `${BASE_URL}/projects/${encodeURIComponent(title)}/members/${encodeURIComponent(memberUsername)}`,
      {
        method: 'DELETE',
        headers: ApiClient.getHeaders(),
      }
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '팀 멤버 삭제 실패');
    return body;
  },

  getUserAchievements: async (username: string): Promise<any | null> => {
    try {
      const response = await fetch(`${BASE_URL}/users/${encodeURIComponent(username)}/achievements`);
      if (!response.ok) return null;
      return await response.json();
    } catch {
      return null;
    }
  },

  equipBadge: async (badge: string): Promise<{ ok: boolean; equippedBadge: string }> => {
    const response = await fetch(`${BASE_URL}/users/me/badge`, {
      method: 'PATCH',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify({ badge }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '대표 뱃지 장착 실패');
    return body;
  },

  postDailyCheckin: async (note: string): Promise<{ ok: boolean; checkin_date: string; note: string }> => {
    const response = await fetch(`${BASE_URL}/users/me/checkin`, {
      method: 'POST',
      headers: ApiClient.getHeaders(),
      body: JSON.stringify({ note }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '일일 출석 체크 실패 (로그인 필요)');
    return body;
  },

  getQnaList: async (engine?: string): Promise<any[]> => {
    try {
      const q = engine && engine !== '전체' ? `?engine=${encodeURIComponent(engine)}` : '';
      const response = await fetchWithRetry(`${BASE_URL}/qna${q}`, { method: 'GET' }, 1, 12000);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  },

  createQnaQuestion: async (data: {
    engine: string;
    title: string;
    body: string;
    code_snippet?: string;
    author: string;
  }): Promise<any[]> => {
    const response = await fetch(`${BASE_URL}/qna`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '질문 등록 실패');
    return body;
  },

  postQnaAnswer: async (
    questionId: string,
    data: { author: string; body: string; code_snippet?: string }
  ): Promise<{ ok: boolean; question?: any }> => {
    const response = await fetch(`${BASE_URL}/qna/${encodeURIComponent(questionId)}/answers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '답변 등록 실패');
    return body;
  },

  acceptQnaAnswer: async (questionId: string, answerId: string): Promise<{ ok: boolean; question?: any }> => {
    const response = await fetch(
      `${BASE_URL}/qna/${encodeURIComponent(questionId)}/accept/${encodeURIComponent(answerId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error || '답변 채택 실패');
    return body;
  },
};

// 앱/웹 로드 시 백그라운드로 Render 24시간 서버 웜업 (콜드 스타트 지연 완화)
if (typeof window !== 'undefined') {
  void ApiClient.warmUpServer();
}
