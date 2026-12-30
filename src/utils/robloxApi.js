// Client-side Roblox user search & profile lookup with caching and CORS-safe proxy fallbacks

const SEARCH_CACHE_TTL_MS = 60 * 1000;
const PROFILE_CACHE_TTL_MS = 120 * 1000;

const searchCache = new Map();
const profileCache = new Map();

function getCached(cache, key, ttlMs) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > ttlMs) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(cache, key, value, maxEntries = 80) {
  if (cache.size >= maxEntries) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) cache.delete(firstKey);
  }
  cache.set(key, { ts: Date.now(), value });
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function fetchFallbackAvatars(userIds) {
  const cleanIds = Array.from(new Set((userIds || []).filter(Boolean).map(String))).slice(0, 20);
  if (cleanIds.length === 0) return {};

  const endpoints = [
    `https://thumbnails.roproxy.com/v1/users/avatar-headshot?userIds=${cleanIds.join(',')}&size=150x150&format=Png&isCircular=false`,
    `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${cleanIds.join(',')}&size=150x150&format=Png&isCircular=false`
  ];

  for (const url of endpoints) {
    const data = await fetchJsonWithTimeout(url, {}, 5500);
    if (Array.isArray(data?.data)) {
      const map = {};
      data.data.forEach(item => {
        if (item?.targetId && item?.imageUrl) {
          map[String(item.targetId)] = item.imageUrl;
        }
      });
      return map;
    }
  }
  return {};
}

async function fallbackSearchRoblox(keyword, limit, signal) {
  const bases = ['https://users.roproxy.com', 'https://users.roblox.com'];
  for (const base of bases) {
    const searchData = await fetchJsonWithTimeout(
      `${base}/v1/users/search?keyword=${encodeURIComponent(keyword)}&limit=${limit}`,
      { signal },
      6500
    );
    if (Array.isArray(searchData?.data)) {
      const list = searchData.data.slice(0, limit).map(u => ({
        id: u.id,
        name: u.name,
        displayName: u.displayName || u.name,
        hasVerifiedBadge: Boolean(u.hasVerifiedBadge)
      }));
      const avatars = await fetchFallbackAvatars(list.map(u => u.id));
      return {
        users: list.map(u => ({ ...u, avatarUrl: avatars[String(u.id)] || '' })),
        source: base
      };
    }

    // Also try exact username lookup if search failed/rate-limited
    if (keyword.length >= 3 && !/\s/.test(keyword)) {
      const exactData = await fetchJsonWithTimeout(
        `${base}/v1/usernames/users`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ usernames: [keyword], excludeBannedUsers: false }),
          signal
        },
        6000
      );
      if (Array.isArray(exactData?.data) && exactData.data.length > 0) {
        const u = exactData.data[0];
        const avatars = await fetchFallbackAvatars([u.id]);
        return {
          users: [{
            id: u.id,
            name: u.name,
            displayName: u.displayName || u.name,
            hasVerifiedBadge: Boolean(u.hasVerifiedBadge),
            avatarUrl: avatars[String(u.id)] || ''
          }],
          source: base
        };
      }
    }
  }
  return { users: [], source: 'unavailable' };
}

export async function searchRobloxUsers(keyword, { limit = 8, signal } = {}) {
  const q = String(keyword || '').trim();
  if (q.length < 2) return { users: [] };

  const cacheKey = `${q.toLowerCase()}:${limit}`;
  const cached = getCached(searchCache, cacheKey, SEARCH_CACHE_TTL_MS);
  if (cached) return cached;

  // 1. Try first-party proxy (/api/roblox on Vercel / Vite dev server)
  if (typeof window !== 'undefined' && window.location?.protocol !== 'file:') {
    const apiData = await fetchJsonWithTimeout(
      `/api/roblox?action=search&q=${encodeURIComponent(q)}&limit=${limit}`,
      { signal },
      7000
    );
    if (apiData && Array.isArray(apiData.users) && (apiData.users.length > 0 || !apiData.rateLimited)) {
      const res = { users: apiData.users, rateLimited: Boolean(apiData.rateLimited) };
      if (res.users.length > 0) setCached(searchCache, cacheKey, res);
      return res;
    }
  }

  // 2. Fallback to roproxy / direct (useful in Electron file:// or if serverless rate-limited)
  const fallbackRes = await fallbackSearchRoblox(q, limit, signal);
  if (fallbackRes.users.length > 0) {
    setCached(searchCache, cacheKey, fallbackRes);
  }
  return fallbackRes;
}

export async function fetchRobloxUserProfile({ userId = null, username = '' } = {}) {
  const cleanId = userId ? String(userId).trim() : '';
  const cleanUsername = String(username || '').trim();
  if (!cleanId && !cleanUsername) return null;

  const cacheKey = cleanId ? `id:${cleanId}` : `name:${cleanUsername.toLowerCase()}`;
  const cached = getCached(profileCache, cacheKey, PROFILE_CACHE_TTL_MS);
  if (cached) return cached;

  if (typeof window !== 'undefined' && window.location?.protocol !== 'file:') {
    const qs = cleanId
      ? `action=profile&userId=${encodeURIComponent(cleanId)}`
      : `action=profile&username=${encodeURIComponent(cleanUsername)}`;
    const apiData = await fetchJsonWithTimeout(`/api/roblox?${qs}`, {}, 7500);
    if (apiData?.user?.id) {
      setCached(profileCache, cacheKey, apiData.user);
      return apiData.user;
    }
  }

  // Fallback via roproxy / direct
  const bases = ['https://users.roproxy.com', 'https://users.roblox.com'];
  for (const base of bases) {
    let resolvedId = cleanId;
    let exactMatch = null;
    if (!resolvedId && cleanUsername) {
      const exactData = await fetchJsonWithTimeout(
        `${base}/v1/usernames/users`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ usernames: [cleanUsername], excludeBannedUsers: false })
        },
        6000
      );
      if (Array.isArray(exactData?.data) && exactData.data.length > 0) {
        exactMatch = exactData.data[0];
        resolvedId = String(exactMatch.id);
      }
    }
    if (!resolvedId) continue;

    const detail = await fetchJsonWithTimeout(`${base}/v1/users/${encodeURIComponent(resolvedId)}`, {}, 6000);
    const avatars = await fetchFallbackAvatars([resolvedId]);
    const userObj = detail?.id
      ? {
          id: detail.id,
          name: detail.name,
          displayName: detail.displayName || detail.name,
          description: detail.description || '',
          created: detail.created || null,
          isBanned: Boolean(detail.isBanned),
          hasVerifiedBadge: Boolean(detail.hasVerifiedBadge),
          avatarUrl: avatars[String(detail.id)] || ''
        }
      : exactMatch
        ? {
            id: exactMatch.id,
            name: exactMatch.name,
            displayName: exactMatch.displayName || exactMatch.name,
            description: '',
            created: null,
            isBanned: false,
            hasVerifiedBadge: Boolean(exactMatch.hasVerifiedBadge),
            avatarUrl: avatars[String(exactMatch.id)] || ''
          }
        : null;

    if (userObj) {
      setCached(profileCache, cacheKey, userObj);
      return userObj;
    }
  }

  return null;
}

export function getRobloxProfileUrl(userId) {
  if (!userId) return null;
  return `https://www.roblox.com/users/${encodeURIComponent(String(userId))}/profile`;
}
