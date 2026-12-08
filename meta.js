// Progres permanen: dompet, toko (upgrade & aksesori), misi harian.
import { lang } from './i18n.js';

const KEY = 'parkirliar_meta';
const L = o => o[lang] || o.id;
const fmt = n => 'Rp' + n.toLocaleString('id-ID');

export const meta = Object.assign(
  { wallet: 0, up: { tarif: 0, satpam: 0, peluit: 0 }, owned: [], worn: [], day: '', mis: [] },
  JSON.parse(localStorage.getItem(KEY) || '{}'),
);
const save = () => localStorage.setItem(KEY, JSON.stringify(meta));

// ---------- upgrade ----------
export const UPGRADES = {
  tarif:  { icon: '💰', name: { id: 'Spanduk Tarif', en: 'Price Banner' }, desc: { id: '+Rp1.000 per kendaraan', en: '+Rp1,000 per vehicle' }, cost: [5000, 15000, 35000] },
  satpam: { icon: '🦺', name: { id: 'Teman Satpam', en: 'Security Buddy' }, desc: { id: 'Lebih sedikit yang kabur', en: 'Fewer runners' }, cost: [4000, 12000, 30000] },
  peluit: { icon: '📣', name: { id: 'Peluit Sakti', en: 'Magic Whistle' }, desc: { id: 'Pembeli belanja lebih cepat', en: 'Customers shop faster' }, cost: [6000, 16000, 36000] },
};
export const fee = () => 2000 + meta.up.tarif * 1000;
export const fleeMul = () => 1 - meta.up.satpam * 0.3;
export const stayMul = () => 1 - meta.up.peluit * 0.12;

// ---------- aksesori (slot topi eksklusif) ----------
export const COSMETICS = {
  kacamata: { icon: '🕶️', name: { id: 'Kacamata Gaul', en: 'Cool Shades' }, cost: 8000, slot: 'mata', desc: { id: '30% pembeli kasih tip Rp500', en: '30% of customers tip Rp500' } },
  kalung:   { icon: '📿', name: { id: 'Kalung Emas', en: 'Gold Chain' }, cost: 12000, slot: 'leher', desc: { id: '+Rp500 per kendaraan', en: '+Rp500 per vehicle' } },
  caping:   { icon: '👒', name: { id: 'Topi Caping', en: 'Straw Hat' }, cost: 10000, slot: 'kepala', desc: { id: 'Kendaraan datang 10% lebih jarang', en: 'Vehicles arrive 10% slower' } },
  mahkota:  { icon: '👑', name: { id: 'Mahkota Raja Parkir', en: 'Parking King Crown' }, cost: 50000, slot: 'kepala', desc: { id: 'Semua setoran +25%', en: 'All earnings +25%' } },
};
// efek aksesori yang sedang dipakai
const wears = k => meta.worn.includes(k);
export const tipChance = () => (wears('kacamata') ? 0.3 : 0);
export const spawnMul = () => (wears('caping') ? 1.1 : 1);
/** uang dari satu kendaraan (tarif + kalung, lalu bonus mahkota) */
export const payout = () => Math.round((fee() + (wears('kalung') ? 500 : 0)) * (wears('mahkota') ? 1.25 : 1));

// ---------- misi harian ----------
const POOL = [
  { k: 'parkGame', n: 10, r: 3000, t: { id: 'Parkir 10 kendaraan dalam 1 ronde', en: 'Park 10 vehicles in one round' } },
  { k: 'parkGame', n: 20, r: 7000, t: { id: 'Parkir 20 kendaraan dalam 1 ronde', en: 'Park 20 vehicles in one round' } },
  { k: 'angkot', n: 3, r: 4000, t: { id: 'Parkirkan 3 angkot', en: 'Park 3 minibuses' } },
  { k: 'motor', n: 8, r: 3000, t: { id: 'Parkirkan 8 motor', en: 'Park 8 scooters' } },
  { k: 'gerobak', n: 3, r: 3500, t: { id: 'Parkirkan 3 gerobak bakso', en: 'Park 3 meatball carts' } },
  { k: 'cashGame', n: 15000, r: 5000, t: { id: 'Kumpulkan Rp15.000 dalam 1 ronde', en: 'Earn Rp15,000 in one round' } },
  { k: 'survive', n: 90, r: 4000, t: { id: 'Bertahan 90 detik tanpa macet', en: 'Survive 90 seconds without a jam' } },
  { k: 'rotate', n: 5, r: 2500, t: { id: 'Parkir 5 kendaraan dalam posisi diputar', en: 'Park 5 vehicles rotated' } },
];
function today() { return new Date().toISOString().slice(0, 10); }
function rollMissions() {
  const d = today();
  if (meta.day === d && meta.mis.length) return;
  let seed = [...d].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
  const idx = new Set(); while (idx.size < 3) idx.add(Math.floor(rnd() * POOL.length));
  meta.day = d; meta.mis = [...idx].map(i => ({ i, p: 0, done: false, claimed: false }));
  save();
}
rollMissions();

/** dipanggil game: track(jenis, nilai, modeMaks) -> mengembalikan misi yang baru selesai */
export function track(k, v, max = false) {
  rollMissions();
  const fin = [];
  for (const m of meta.mis) {
    const def = POOL[m.i];
    if (def.k !== k || m.done) continue;
    m.p = max ? Math.max(m.p, v) : m.p + v;
    if (m.p >= def.n) { m.p = def.n; m.done = true; fin.push(L(def.t)); }
  }
  save();
  return fin;
}
export function addWallet(n) { meta.wallet += n; save(); }

// ---------- UI ----------
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const T = {
  shop: { id: '🛒 TOKO', en: '🛒 SHOP' }, missions: { id: '📋 MISI HARIAN', en: '📋 DAILY MISSIONS' },
  wallet: { id: 'Dompet', en: 'Wallet' }, buy: { id: 'BELI', en: 'BUY' }, max: { id: 'MAKS', en: 'MAX' },
  wear: { id: 'PAKAI', en: 'WEAR' }, off: { id: 'LEPAS', en: 'REMOVE' }, claim: { id: 'AMBIL', en: 'CLAIM' },
  claimed: { id: '✔ DIAMBIL', en: '✔ CLAIMED' }, back: { id: 'KEMBALI', en: 'BACK' }, upgrades: { id: 'UPGRADE', en: 'UPGRADES' },
  style: { id: 'GAYA TUKANG PARKIR', en: 'ATTENDANT STYLE' }, reset: { id: 'Misi baru besok!', en: 'New missions tomorrow!' },
};
export const tt = k => L(T[k]);

export function renderWallet() { document.querySelectorAll('.walletAmt').forEach(e => (e.textContent = fmt(meta.wallet))); }

export function renderShop(root, onChange) {
  root.innerHTML = '';
  root.append(el('h2', '', tt('shop')), el('div', 'wallet', `${tt('wallet')}: <b class="walletAmt"></b>`), el('h3', '', tt('upgrades')));
  let grid = el('div', 'shopGrid'); root.append(grid);
  for (const [k, u] of Object.entries(UPGRADES)) {
    const lv = meta.up[k], cost = u.cost[lv];
    const row = el('div', 'item', `<span class="ic">${u.icon}</span><div><b>${L(u.name)}</b><small>${L(u.desc)}</small><i class="lv">${'★'.repeat(lv)}${'☆'.repeat(3 - lv)}</i></div>`);
    const b = el('button', '', cost == null ? tt('max') : fmt(cost));
    b.disabled = cost == null || meta.wallet < cost;
    b.onclick = () => { meta.wallet -= cost; meta.up[k]++; save(); renderShop(root, onChange); onChange?.(); };
    row.append(b); grid.append(row);
  }
  root.append(el('h3', '', tt('style'))); grid = el('div', 'shopGrid'); root.append(grid);
  for (const [k, c] of Object.entries(COSMETICS)) {
    const owned = meta.owned.includes(k), worn = meta.worn.includes(k);
    const row = el('div', 'item' + (worn ? ' worn' : ''), `<span class="ic">${c.icon}</span><div><b>${L(c.name)}</b><small>${L(c.desc)}</small></div>`);
    const b = el('button', '', !owned ? fmt(c.cost) : worn ? tt('off') : tt('wear'));
    b.disabled = !owned && meta.wallet < c.cost;
    b.onclick = () => {
      if (!owned) { meta.wallet -= c.cost; meta.owned.push(k); }
      if (meta.worn.includes(k)) meta.worn = meta.worn.filter(x => x !== k);
      else meta.worn = [...meta.worn.filter(x => COSMETICS[x].slot !== c.slot), k];
      save(); renderShop(root, onChange); onChange?.();
    };
    row.append(b); grid.append(row);
  }
  renderWallet();
}

export function renderMissions(root, onChange) {
  rollMissions();
  root.innerHTML = '';
  root.append(el('h2', '', tt('missions')), el('div', 'wallet', `${tt('wallet')}: <b class="walletAmt"></b>`));
  for (const m of meta.mis) {
    const d = POOL[m.i];
    const row = el('div', 'item mission', `<div><b>${L(d.t)}</b><div class="bar"><i style="width:${(m.p / d.n) * 100}%"></i></div><small>${Math.floor(m.p).toLocaleString('id-ID')} / ${d.n.toLocaleString('id-ID')} · 🎁 ${fmt(d.r)}</small></div>`);
    const b = el('button', '', m.claimed ? tt('claimed') : tt('claim'));
    b.disabled = !m.done || m.claimed;
    b.onclick = () => { m.claimed = true; meta.wallet += d.r; save(); renderMissions(root, onChange); onChange?.(); };
    row.append(b); root.append(row);
  }
  root.append(el('small', 'note', tt('reset')));
  renderWallet();
}
export const unclaimed = () => meta.mis.filter(m => m.done && !m.claimed).length;
