// Klien leaderboard.
import { lang } from './i18n.js';

const L = o => o[lang] || o.id;
export const T = {
  title: { id: '🏆 PERINGKAT', en: '🏆 LEADERBOARD' }, week: { id: 'Minggu Ini', en: 'This Week' }, all: { id: 'Sepanjang Masa', en: 'All Time' },
  namePh: { id: 'Nama kamu', en: 'Your name' }, send: { id: 'KIRIM SKOR', en: 'SUBMIT SCORE' }, sending: { id: 'Mengirim...', en: 'Sending...' },
  rank: { id: 'Peringkat minggu ini', en: 'This week rank' }, offline: { id: 'Peringkat belum bisa dimuat (offline?)', en: "Couldn't load leaderboard (offline?)" },
  empty: { id: 'Belum ada skor. Jadi yang pertama!', en: 'No scores yet. Be the first!' }, badName: { id: 'Nama 2–16 huruf, yang sopan ya 🙏', en: '2–16 letters, keep it clean 🙏' },
  failed: { id: 'Gagal kirim, coba lagi', en: 'Submit failed, try again' }, classic: { id: 'Klasik', en: 'Classic' }, you: { id: 'kamu', en: 'you' },
};
export const lt = k => L(T[k]);

export const player = {
  get id() {
    let id = localStorage.getItem('parkirliar_pid');
    if (!id) { id = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, ''); localStorage.setItem('parkirliar_pid', id); }
    return id;
  },
  get name() { return localStorage.getItem('parkirliar_name') || ''; },
  set name(v) { localStorage.setItem('parkirliar_name', v); },
};

export async function submitScore(score, duration, mode = 'classic') {
  const r = await fetch('/api/leaderboard', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: player.id, name: player.name, score, duration, mode }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'http');
  return j; // { week: {rank, score}, all: {...} }
}

async function fetchBoard(board, mode) {
  const r = await fetch(`/api/leaderboard?board=${board}&mode=${mode}&id=${player.id}`);
  if (!r.ok) throw new Error('http');
  return r.json();
}

const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export async function renderBoard(root, board = 'week', mode = 'classic') {
  root.innerHTML = `<h2>${lt('title')}</h2>
    <div class="tabs"><button data-b="week" class="${board === 'week' ? 'on' : ''}">${lt('week')}</button><button data-b="all" class="${board === 'all' ? 'on' : ''}">${lt('all')}</button></div>
    <div class="tabs"><button data-m="classic" class="${mode === 'classic' ? 'on' : ''}">🅿️ ${lt('classic')}</button><button data-m="fpp" class="${mode === 'fpp' ? 'on' : ''}">FPP</button></div>
    <div class="lb"><div class="item"><div>…</div></div></div>`;
  root.querySelectorAll('.tabs button').forEach(b => (b.onclick = () => renderBoard(root, b.dataset.b || board, b.dataset.m || mode)));
  const box = root.querySelector('.lb');
  try {
    const { list, me } = await fetchBoard(board, mode);
    if (!list.length) { box.innerHTML = `<div class="item"><div>${lt('empty')}</div></div>`; return; }
    const medal = i => ['🥇', '🥈', '🥉'][i] || `#${i + 1}`;
    box.innerHTML = list.map((e, i) => `<div class="item row${e.me ? ' worn' : ''}"><span class="rk">${medal(i)}</span><div><b>${esc(e.name)}${e.me ? ` (${lt('you')})` : ''}</b></div><span class="sc">${e.score}</span></div>`).join('')
      + (me && me.rank > 20 ? `<div class="item row worn"><span class="rk">#${me.rank}</span><div><b>${esc(player.name)} (${lt('you')})</b></div><span class="sc">${me.score}</span></div>` : '');
  } catch {
    box.innerHTML = `<div class="item"><div>${lt('offline')}</div></div>`;
  }
}
