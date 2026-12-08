// Vercel Function: leaderboard PARKIR LIAR.
// Penyimpanan: Upstash Redis (env KV_REST_API_URL/KV_REST_API_TOKEN atau UPSTASH_REDIS_REST_URL/TOKEN).
// Tanpa env (dev lokal) memakai memori sementara.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

// ---------- penyimpanan ----------
const mem = { z: {}, h: {}, ttl: {} };
async function redis(cmds) {
  if (URL_ && TOKEN) {
    const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
    if (!r.ok) throw new Error('redis ' + r.status);
    return (await r.json()).map(x => x.result);
  }
  return cmds.map(([cmd, key, ...a]) => {
    const z = (mem.z[key] ??= new Map()), h = (mem.h[key] ??= new Map());
    switch (cmd) {
      case 'ZADD': { const [, s, m] = a; if (!z.has(m) || +s > z.get(m)) z.set(m, +s); return 1; } // a[0] = 'GT'
      case 'ZREVRANGE': { const arr = [...z].sort((x, y) => y[1] - x[1]).slice(+a[0], +a[1] + 1); return arr.flatMap(([m, s]) => [m, String(s)]); }
      case 'ZREVRANK': { const arr = [...z].sort((x, y) => y[1] - x[1]); const i = arr.findIndex(([m]) => m === a[0]); return i < 0 ? null : i; }
      case 'ZSCORE': return z.has(a[0]) ? String(z.get(a[0])) : null;
      case 'HSET': h.set(a[0], a[1]); return 1;
      case 'HMGET': return a.map(k => h.get(k) ?? null);
      case 'SET': { if (a.includes('NX') && mem.ttl[key] > Date.now()) return null; mem.ttl[key] = Date.now() + 1000 * +a[a.indexOf('EX') + 1]; return 'OK'; }
      case 'EXPIRE': return 1;
      default: return null;
    }
  });
}

// ---------- util ----------
function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `pl:week:${y}-${w}`;
}
const BOARDS = { all: () => 'pl:all', week: () => weekKey() };
const MODES = { classic: '', fpp: ':fpp' };
const boardKey = (board, mode) => BOARDS[board]() + (MODES[mode] ?? '');
const BAD = /(anjing|bangsat|kontol|memek|ngentot|babi|goblok|tolol|fuck|shit|bitch)/i;
function cleanName(s) {
  s = String(s || '').replace(/[\u0000-\u001f<>"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s.length < 2 || BAD.test(s) ? null : s;
}
const ID_RE = /^[a-z0-9]{12,40}$/i;

async function top(board, id, mode = 'classic') {
  const key = boardKey(board, mode);
  const [flat, rank, score] = await redis([['ZREVRANGE', key, '0', '19', 'WITHSCORES'], ['ZREVRANK', key, id || '-'], ['ZSCORE', key, id || '-']]);
  const ids = []; const scores = [];
  for (let i = 0; i < (flat || []).length; i += 2) { ids.push(flat[i]); scores.push(+flat[i + 1]); }
  const names = ids.length ? (await redis([['HMGET', 'pl:names', ...ids]]))[0] : [];
  return {
    list: ids.map((x, i) => ({ name: names[i] || '???', score: scores[i], me: x === id })),
    me: rank == null ? null : { rank: rank + 1, score: +score },
  };
}

// ---------- handler ----------
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams;
      const board = BOARDS[q.get('board')] ? q.get('board') : 'week';
      const mode = MODES[q.get('mode')] != null ? q.get('mode') : 'classic';
      return res.status(200).json(await top(board, ID_RE.test(q.get('id') || '') ? q.get('id') : null, mode));
    }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      const name = cleanName(b.name), score = Number(b.score), dur = Number(b.duration);
      if (!ID_RE.test(b.id || '') || !name) return res.status(400).json({ error: 'name' });
      // validasi masuk akal: skor bulat 1..999, rata-rata maksimal 1 parkir / 1,2 detik
      const mode = MODES[b.mode] != null ? b.mode : 'classic';
      const minSec = mode === 'fpp' ? 3 : 1.2; // FPP lebih lambat per kendaraan
      if (!Number.isInteger(score) || score < 1 || score > 999 || !(dur > 0) || score > dur / minSec + 3) return res.status(400).json({ error: 'score' });
      // batas kirim: sekali per 8 detik per pemain
      const [ok] = await redis([['SET', 'pl:rl:' + b.id, '1', 'NX', 'EX', '8']]);
      if (ok === null) return res.status(429).json({ error: 'slow' });
      const wk = boardKey('week', mode);
      await redis([['HSET', 'pl:names', b.id, name], ['ZADD', boardKey('all', mode), 'GT', score, b.id], ['ZADD', wk, 'GT', score, b.id], ['EXPIRE', wk, String(60 * 60 * 24 * 21)]]);
      const [week, all] = await Promise.all([top('week', b.id, mode), top('all', b.id, mode)]);
      return res.status(200).json({ week: week.me, all: all.me });
    }
    res.status(405).json({ error: 'method' });
  } catch (e) {
    res.status(500).json({ error: 'server' });
  }
}
