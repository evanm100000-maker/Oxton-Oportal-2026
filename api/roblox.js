// Shared Roblox API proxy handler (used by Vercel Serverless Function & Vite dev middleware)

const ROBLOX_HEADERS = {
  'Accept': 'application/json',
  'User-Agent': 'Oxton-Oportal/1.0'
};

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      ...options,
      headers: { ...ROBLOX_HEADERS, ...(options.headers || {}) },
      signal: controller.signal
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchAvatarsMap(userIds) {
  const cleanIds = Array.from(new Set((userIds || []).filter(Boolean).map(String))).slice(0, 25);
  if (cleanIds.length === 0) return {};

  const thumbUrl = `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${cleanIds.join(',')}&size=150x150&format=Png&isCircular=false`;
  const res = await fetchJson(thumbUrl);
  const map = {};
  if (res.ok && Array.isArray(res.data?.data)) {
    res.data.data.forEach(item => {
      if (item?.targetId && item?.imageUrl) {
        map[String(item.targetId)] = item.imageUrl;
      }
    });
  }
  return map;
}

async function resolveExactUsername(username) {
  const res = await fetchJson('https://users.roblox.com/v1/usernames/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
  });
  if (res.ok && Array.isArray(res.data?.data) && res.data.data.length > 0) {
    return res.data.data[0];
  }
  return null;
}

async function searchUsers(keyword, limit = 10) {
  const q = String(keyword || '').trim();
  if (!q) return { users: [] };

  const clampedLimit = Math.min(25, Math.max(1, Number(limit) || 10));
  const searchUrl = `https://users.roblox.com/v1/users/search?keyword=${encodeURIComponent(q)}&limit=${clampedLimit}`;

  const [searchRes, exactUser] = await Promise.all([
    fetchJson(searchUrl).catch(() => ({ ok: false, status: 500, data: null })),
    q.length >= 3 && !/\s/.test(q) ? resolveExactUsername(q).catch(() => null) : Promise.resolve(null)
  ]);

  let list = [];
  if (searchRes.ok && Array.isArray(searchRes.data?.data)) {
    list = searchRes.data.data.map(u => ({
      id: u.id,
      name: u.name,
      displayName: u.displayName || u.name,
      hasVerifiedBadge: Boolean(u.hasVerifiedBadge)
    }));
  }

  if (exactUser && exactUser.id) {
    const existsIdx = list.findIndex(u => String(u.id) === String(exactUser.id));
    const exactFormatted = {
      id: exactUser.id,
      name: exactUser.name,
      displayName: exactUser.displayName || exactUser.name,
      hasVerifiedBadge: Boolean(exactUser.hasVerifiedBadge)
    };
    if (existsIdx >= 0) {
      list.splice(existsIdx, 1);
    }
    list.unshift(exactFormatted);
  }

  list = list.slice(0, clampedLimit);
  const avatars = await fetchAvatarsMap(list.map(u => u.id)).catch(() => ({}));

  return {
    users: list.map(u => ({
      ...u,
      avatarUrl: avatars[String(u.id)] || ''
    })),
    rateLimited: searchRes.status === 429
  };
}

async function fetchProfile({ userId, username }) {
  let resolvedId = userId ? String(userId).trim() : '';
  let exactMatch = null;

  if (!resolvedId && username) {
    exactMatch = await resolveExactUsername(String(username).trim());
    if (exactMatch?.id) {
      resolvedId = String(exactMatch.id);
    }
  }

  if (!resolvedId) {
    return { user: null };
  }

  const [detailRes, avatars] = await Promise.all([
    fetchJson(`https://users.roblox.com/v1/users/${encodeURIComponent(resolvedId)}`).catch(() => ({ ok: false, data: null })),
    fetchAvatarsMap([resolvedId]).catch(() => ({}))
  ]);

  if (!detailRes.ok || !detailRes.data?.id) {
    if (exactMatch) {
      return {
        user: {
          id: exactMatch.id,
          name: exactMatch.name,
          displayName: exactMatch.displayName || exactMatch.name,
          hasVerifiedBadge: Boolean(exactMatch.hasVerifiedBadge),
          avatarUrl: avatars[String(exactMatch.id)] || '',
          description: '',
          created: null,
          isBanned: false
        }
      };
    }
    return { user: null };
  }

  const d = detailRes.data;
  return {
    user: {
      id: d.id,
      name: d.name,
      displayName: d.displayName || d.name,
      description: d.description || '',
      created: d.created || null,
      isBanned: Boolean(d.isBanned),
      hasVerifiedBadge: Boolean(d.hasVerifiedBadge),
      avatarUrl: avatars[String(d.id)] || ''
    }
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
  const urlObj = new URL(req.url, 'http://localhost');
  const action = urlObj.searchParams.get('action') || 'search';

  try {
    if (action === 'search') {
      const q = urlObj.searchParams.get('q') || '';
      const limit = urlObj.searchParams.get('limit') || '10';
      const result = await searchUsers(q, limit);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(result));
      return;
    }

    if (action === 'profile') {
      const userId = urlObj.searchParams.get('userId') || '';
      const username = urlObj.searchParams.get('username') || '';
      const result = await fetchProfile({ userId, username });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(result));
      return;
    }

    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Unknown action' }));
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: err?.message || 'Roblox lookup failed' }));
  }
}
