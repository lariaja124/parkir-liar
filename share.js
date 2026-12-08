// Kartu skor 9:16 bergaya karcis parkir, untuk dibagikan ke WA / TikTok / IG Story.
const W = 1080, H = 1920;

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function stripes(g, y, h) {
  g.save(); g.beginPath(); g.rect(0, y, W, h); g.clip();
  g.fillStyle = '#1d1d1d'; g.fillRect(0, y, W, h);
  g.fillStyle = '#ffd21f';
  for (let x = -h; x < W + h; x += 80) { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + 40, y + h); g.lineTo(x + 40 + h, y); g.lineTo(x + h, y); g.fill(); }
  g.restore();
}
function txt(g, s, x, y, size, color, { align = 'center', shadow = null, font = 'Arial Black, Impact, sans-serif', max } = {}) {
  g.font = `900 ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle';
  if (shadow) { g.fillStyle = shadow; g.fillText(s, x, y + size * 0.09, max); }
  g.fillStyle = color; g.fillText(s, x, y, max);
}

/** snap: canvas game (sudah dirender). data: {score, money, best, isBest, tr} */
export function makeCard(snap, { score, money, best, isBest, tr }) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#ffb63b'); bg.addColorStop(1, '#e8472b');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // pola titik halftone
  g.fillStyle = 'rgba(255,255,255,.08)';
  for (let y = 0; y < H; y += 36) for (let x = (y / 36) % 2 ? 18 : 0; x < W; x += 36) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  stripes(g, 0, 56); stripes(g, H - 56, 56);

  // judul
  g.save(); g.translate(W / 2, 220); g.rotate(-0.05);
  txt(g, 'PARKIR', 0, -70, 150, '#fff', { shadow: '#7a1f10' });
  txt(g, 'LIAR', 0, 80, 170, '#ffe14d', { shadow: '#7a1f10' });
  g.restore();

  // cuplikan game, miring dengan bingkai foto
  const sw = 900, sh = 640, sx = (W - sw) / 2, sy = 420;
  g.save(); g.translate(W / 2, sy + sh / 2); g.rotate(0.025);
  g.fillStyle = 'rgba(0,0,0,.3)'; rr(g, -sw / 2 - 18 + 10, -sh / 2 - 18 + 14, sw + 36, sh + 36, 20); g.fill();
  g.fillStyle = '#fff'; rr(g, -sw / 2 - 18, -sh / 2 - 18, sw + 36, sh + 36, 20); g.fill();
  rr(g, -sw / 2, -sh / 2, sw, sh, 10); g.clip();
  // crop tengah snapshot agar rasio pas
  const r = Math.max(sw / snap.width, sh / snap.height);
  const dw = snap.width * r, dh = snap.height * r;
  g.drawImage(snap, -dw / 2, -dh / 2 + 20, dw, dh);
  g.restore();
  txt(g, tr('cardJam'), W / 2 + 230, sy + 40, 54, '#fff', { shadow: '#a11' }); // label "MACET!"

  // karcis parkir
  const tx = 110, ty = 1120, tw = W - 220, th = 620;
  g.save(); g.translate(W / 2, ty + th / 2); g.rotate(-0.02); g.translate(-W / 2, -(ty + th / 2));
  g.fillStyle = 'rgba(0,0,0,.25)'; rr(g, tx + 10, ty + 16, tw, th, 26); g.fill();
  g.fillStyle = '#fffdf2'; rr(g, tx, ty, tw, th, 26); g.fill();
  // lubang sobekan
  g.fillStyle = '#f07a34';
  for (const yy of [ty + 150]) { g.beginPath(); g.arc(tx, yy, 26, 0, 7); g.arc(tx + tw, yy, 26, 0, 7); g.fill(); }
  g.setLineDash([18, 14]); g.strokeStyle = '#d9cfb8'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(tx + 40, ty + 150); g.lineTo(tx + tw - 40, ty + 150); g.stroke(); g.setLineDash([]);
  txt(g, tr('cardTicket'), tx + 50, ty + 62, 50, '#1f5fc4', { align: 'left' });
  txt(g, 'No. ' + String(Math.floor(Math.random() * 900000) + 100000), tx + 50, ty + 112, 30, '#8a8270', { align: 'left', font: 'Courier New, monospace' });
  txt(g, 'P', tx + tw - 90, ty + 80, 110, '#1f5fc4');
  const row = (label, val, y, col = '#2b2b2b') => {
    txt(g, label, tx + 50, y, 40, '#6b6352', { align: 'left', font: 'system-ui, sans-serif' });
    txt(g, val, tx + tw - 50, y, 66, col, { align: 'right' });
  };
  row(tr('cardParked'), String(score), ty + 235, '#e8472b');
  row(tr('cardCash'), 'Rp' + money.toLocaleString('id-ID'), ty + 345, '#138a3e');
  row(tr('cardBest'), String(best), ty + 455);
  g.restore();

  // stempel
  g.save(); g.translate(W - 290, ty + th - 62); g.rotate(-0.25);
  g.strokeStyle = isBest ? '#e8472b' : '#1f5fc4'; g.lineWidth = 10; g.globalAlpha = 0.85;
  rr(g, -170, -62, 340, 124, 18); g.stroke();
  txt(g, isBest ? tr('cardRecord') : tr('cardPaid'), 0, 2, 58, isBest ? '#e8472b' : '#1f5fc4');
  g.restore();

  // ajakan
  txt(g, tr('cardChallenge'), W / 2, 1790, 64, '#fff', { shadow: '#7a1f10', max: W - 100 });
  txt(g, location.host, W / 2, 1855, 38, '#ffe14d', { font: 'system-ui, sans-serif' });
  return c;
}

export async function shareCard(card, text) {
  const blob = await new Promise(r => card.toBlob(r, 'image/png'));
  const file = new File([blob], 'parkir-liar-skor.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text, title: 'PARKIR LIAR' }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancel'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  return 'downloaded';
}
