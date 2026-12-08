import * as THREE from 'three';

// ---------- util ----------
const rnd = (a, b) => a + Math.random() * (b - a);
function cv(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function speckle(g, w, h, n, colors, rMax = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(Math.random() * colors.length) | 0];
    g.globalAlpha = rnd(0.05, 0.25);
    g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(0.5, rMax), 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}
function crack(g, x, y, len, width = 1.5) {
  g.strokeStyle = 'rgba(40,35,30,.55)'; g.lineWidth = width; g.beginPath(); g.moveTo(x, y);
  let a = rnd(0, 6.28);
  for (let i = 0; i < len; i++) { a += rnd(-0.7, 0.7); x += Math.cos(a) * 8; y += Math.sin(a) * 8; g.lineTo(x, y); }
  g.stroke();
}
function stain(g, x, y, r, col = 'rgba(30,25,20,.35)') {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1, rnd(0.5, 0.9)); g.translate(-x, -y);
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
}
const toon = (color, map) => new THREE.MeshToonMaterial({ color, map: map || null });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true; parent?.add(m); return m;
}
function flat(scene, w, d, mat, x, z, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m;
}

// ---------- tekstur ----------
function lotTexture(LOT, ax, az, aw, ad, ppu) {
  return cv(aw * ppu, ad * ppu, (g, w, h) => {
    g.fillStyle = '#a9a39a'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 9000, ['#7d776f', '#c9c3b8', '#8f897f', '#6b655d'], 2.5);
    // tambalan semen beda warna
    for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(${rnd(140, 190)},${rnd(135, 180)},${rnd(120, 165)},.35)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(40, 160), rnd(30, 120)); }
    for (let i = 0; i < 14; i++) stain(g, rnd(0, w), rnd(0, h), rnd(15, 45));
    for (let i = 0; i < 12; i++) crack(g, rnd(0, w), rnd(0, h), (rnd(4, 14)) | 0);
    // garis parkir dicat tangan, pudar
    const X = x => (x - ax) * ppu, Z = z => (z - az) * ppu;
    g.strokeStyle = 'rgba(250,248,235,.6)'; g.lineCap = 'round';
    const jl = (x1, y1, x2, y2) => { g.lineWidth = rnd(3, 5); g.beginPath(); g.moveTo(x1 + rnd(-2, 2), y1 + rnd(-2, 2)); g.lineTo(x2 + rnd(-2, 2), y2 + rnd(-2, 2)); g.stroke(); };
    for (let i = 0; i <= LOT.cols; i++) jl(X(LOT.x0 + i), Z(LOT.z0), X(LOT.x0 + i), Z(LOT.z0 + LOT.rows));
    for (let j = 0; j <= LOT.rows; j++) jl(X(LOT.x0), Z(LOT.z0 + j), X(LOT.x0 + LOT.cols), Z(LOT.z0 + j));
    // bekas cat kuning di tepi
    g.strokeStyle = 'rgba(240,190,40,.75)'; g.lineWidth = 7; g.setLineDash([26, 14]);
    g.strokeRect(X(LOT.x0) - 8, Z(LOT.z0) - 8, LOT.cols * ppu + 16, LOT.rows * ppu + 16); g.setLineDash([]);
    // tulisan semprot
    g.save(); g.translate(X(LOT.x0 + LOT.cols) - 30, Z(LOT.z0 + 0.5)); g.rotate(-0.08);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.font = 'bold 34px Arial Black, sans-serif'; g.textAlign = 'right';
    g.fillText('KHUSUS PEMBELI', 0, 0); g.restore();
    g.fillStyle = 'rgba(30,90,200,.35)'; g.font = 'bold 150px Arial Black'; g.textAlign = 'center';
    g.fillText('P', X(LOT.x0 - 1), Z(LOT.z0 + LOT.rows / 2) + 50);
  });
}

function roadTexture(len, width, ppu) {
  return cv(len * ppu, width * ppu, (g, w, h) => {
    g.fillStyle = '#4b4d52'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 14000, ['#2f3034', '#6a6c70', '#3b3c40', '#7b7a75'], 1.8);
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(${rnd(25, 45)},${rnd(25, 45)},${rnd(28, 48)},.25)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(30, 120), rnd(20, 60)); } // tambalan aspal
    for (let i = 0; i < 30; i++) crack(g, rnd(0, w), rnd(0, h), (rnd(3, 10)) | 0, 1.2);
    for (let i = 0; i < 25; i++) stain(g, rnd(0, w), rnd(h * 0.2, h * 0.8), rnd(8, 22), 'rgba(15,15,15,.4)');
    // marka tengah putus-putus, pudar
    for (let x = 0; x < w; x += ppu * 3) { g.fillStyle = `rgba(240,240,225,${rnd(0.35, 0.75)})`; g.fillRect(x, h / 2 - 3, ppu * 1.6, 6); }
    g.fillStyle = 'rgba(240,240,225,.4)'; g.fillRect(0, 4, w, 3); g.fillRect(0, h - 7, w, 3);
  });
}

function pavingTexture() {
  const t = cv(128, 128, (g, w, h) => {
    g.fillStyle = '#c4b9a6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#9b907e'; g.lineWidth = 3;
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < w; x += 32) { g.fillStyle = `hsl(35,${rnd(10, 20)}%,${rnd(66, 76)}%)`; g.fillRect(x + 2, y + 2, 28, 28); }
    speckle(g, w, h, 400, ['#7a705f', '#e0d6c4'], 1.5);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function curbTexture() {
  const t = cv(64, 16, (g, w, h) => { g.fillStyle = '#d23a2a'; g.fillRect(0, 0, 32, h); g.fillStyle = '#f2efe6'; g.fillRect(32, 0, 32, h); speckle(g, w, h, 80, ['#000'], 1.5); });
  t.wrapS = THREE.RepeatWrapping; return t;
}

function facadeTexture({ wall, sign, signBg, signFg, shutter = 0.5, awning }) {
  return cv(512, 512, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 1500, ['#000', '#fff'], 2);
    for (let i = 0; i < 6; i++) { // noda air hujan
      const x = rnd(0, w); const gr = g.createLinearGradient(0, 0, 0, 140);
      gr.addColorStop(0, 'rgba(60,50,40,.25)'); gr.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = gr; g.fillRect(x, 0, rnd(8, 30), 140);
    }
    // jendela lantai 2
    for (const x of [60, 290]) {
      g.fillStyle = '#efe9dc'; g.fillRect(x - 8, 40, 176, 130);
      g.fillStyle = '#3d5a6e'; g.fillRect(x, 48, 160, 114);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 10, 52, 30, 106);
      g.fillStyle = '#efe9dc'; g.fillRect(x + 76, 48, 8, 114);
    }
    g.fillStyle = '#ddd'; g.fillRect(380, 172, 90, 46); g.fillStyle = '#999'; for (let i = 0; i < 6; i++) g.fillRect(388, 178 + i * 6, 74, 2); // AC
    // papan nama
    g.fillStyle = signBg; g.fillRect(20, 228, w - 40, 72);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 5; g.strokeRect(20, 228, w - 40, 72);
    g.fillStyle = signFg; g.font = 'bold 46px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(sign, w / 2, 266, w - 70);
    // rolling door
    const top = 310, bot = h, open = top + (bot - top) * shutter;
    g.fillStyle = '#1e1b19'; g.fillRect(30, top, w - 60, bot - top);
    g.fillStyle = '#5b4a3a'; for (let i = 0; i < 5; i++) g.fillRect(60 + i * 85, open + 30, 55, 60);
    for (let y = top; y < open; y += 9) { g.fillStyle = y % 18 ? '#a7aaa8' : '#8d908e'; g.fillRect(30, y, w - 60, 9); }
    g.fillStyle = '#666'; g.fillRect(30, open - 6, w - 60, 8);
    if (awning) for (let x = 0; x < w; x += 40) { g.fillStyle = x % 80 ? '#fff' : awning; g.fillRect(x, 300, 40, 14); }
  });
}

// ---------- objek ----------
function ruko(scene, x, z, wdt, hgt, dpt, opt) {
  const grp = new THREE.Group(); grp.position.set(x, 0, z);
  const wallM = toon(opt.wall);
  mesh(new THREE.BoxGeometry(wdt, hgt, dpt), wallM, 0, hgt / 2, -dpt / 2, grp);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(wdt, hgt), toon('#fff', facadeTexture(opt)));
  front.position.set(0, hgt / 2, 0.01); front.receiveShadow = true; grp.add(front);
  mesh(new THREE.BoxGeometry(wdt + 0.2, 0.35, dpt + 0.2), toon('#6d625a'), 0, hgt + 0.17, -dpt / 2, grp); // parapet
  if (opt.awning) { // kanopi seng miring
    const aw = mesh(new THREE.BoxGeometry(wdt * 0.95, 0.06, 1.2), toon(opt.awning), 0, hgt * 0.38, 0.55, grp);
    aw.rotation.x = 0.28;
  }
  scene.add(grp); return grp;
}

function pole(scene, x, z, h = 6.5) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const conc = toon('#b8b4ac');
  mesh(new THREE.CylinderGeometry(0.11, 0.16, h, 8), conc, 0, h / 2, 0, g);
  mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), conc, 0, h - 0.4, 0, g);
  mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.5, 8), toon('#6b7a80'), 0.25, h - 1.1, 0, g); // trafo
  // gulungan kabel kusut
  for (let i = 0; i < 3; i++) { const k = mesh(new THREE.TorusGeometry(0.28 + i * 0.05, 0.025, 4, 14), toon('#1c1c1c'), 0, h - 1.8 - i * 0.07, 0, g); k.rotation.set(rnd(1.2, 1.9), rnd(-0.4, 0.4), 0); }
  // stiker/iklan sedot WC
  const st = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.4), toon('#fff', cv(64, 96, (c) => { c.fillStyle = '#ffe14d'; c.fillRect(0, 0, 64, 96); c.fillStyle = '#c00'; c.font = 'bold 15px Arial'; c.fillText('SEDOT', 6, 30); c.fillText('WC', 18, 52); c.fillStyle = '#000'; c.font = '10px Arial'; c.fillText('0812xxxx', 6, 80); })));
  st.position.set(0, 1.5, 0.17); g.add(st);
  scene.add(g);
  return new THREE.Vector3(x, h - 0.4, z);
}

function wire(scene, a, b, sag) {
  const pts = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.025, 4), toon('#161616'));
  scene.add(m);
}

function potPlant(scene, x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.4, 10), toon(Math.random() < 0.5 ? '#b5562f' : '#3d6fb6'), 0, 0.2, 0, g);
  for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(rnd(0.18, 0.28), 7, 5), toon(['#3e8a3a', '#57a644', '#2f6e33'][i % 3]), rnd(-0.15, 0.15), 0.55 + rnd(0, 0.25), rnd(-0.15, 0.15), g);
  scene.add(g);
}

function tree(scene, x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  const tr = mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.4, 7), toon('#6b4a2e'), 0, 1.2, 0, g); tr.rotation.z = 0.08;
  mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.4, 8), toon('#f2efe6'), 0, 0.2, 0, g); // batang dicat putih
  for (let i = 0; i < 9; i++) mesh(new THREE.SphereGeometry(rnd(0.6, 0.95), 8, 6), toon(['#4d9a3c', '#3c8232', '#64ad48'][i % 3]), rnd(-0.9, 0.9), rnd(2.4, 3.3), rnd(-0.9, 0.9), g);
  scene.add(g);
}

function cone(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rnd(0, 6);
  mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), toon('#e4572e'), 0, 0.025, 0, g);
  mesh(new THREE.ConeGeometry(0.16, 0.55, 10), toon('#ff6a2b'), 0, 0.3, 0, g);
  mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.09, 10), toon('#fff'), 0, 0.33, 0, g);
  scene.add(g);
}

function cat(scene, x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  const fur = toon('#e8963f');
  const body = mesh(new THREE.SphereGeometry(0.2, 10, 8), fur, 0, 0.15, 0, g); body.scale.set(1.5, 0.75, 1);
  mesh(new THREE.SphereGeometry(0.12, 10, 8), fur, 0.27, 0.2, 0, g);
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.04, 0.09, 4), fur, 0.29, 0.33, s * 0.06, g); e.rotation.z = -0.2; }
  const tail = mesh(new THREE.TorusGeometry(0.16, 0.03, 5, 10, Math.PI), fur, -0.32, 0.1, 0, g); tail.rotation.x = Math.PI / 2;
  scene.add(g); return g;
}

function sign(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = 0.35;
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), toon('#888'), 0, 0.95, 0, g);
  const tex = cv(256, 256, (c) => {
    c.fillStyle = '#1f5fc4'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#fff'; c.lineWidth = 14; c.strokeRect(10, 10, 236, 236);
    c.fillStyle = '#fff'; c.font = 'bold 150px Arial Black'; c.textAlign = 'center'; c.fillText('P', 128, 170);
    c.font = 'bold 30px Arial Black'; c.fillText('Rp 2.000', 128, 225);
  });
  mesh(new THREE.BoxGeometry(0.75, 0.75, 0.05), [toon('#ccc'), toon('#ccc'), toon('#ccc'), toon('#ccc'), toon('#fff', tex), toon('#ccc')], 0, 1.75, 0, g);
  scene.add(g);
}

function warungKopi(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const wood = toon('#8a5a34');
  mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), wood, 0, 0.45, 0, g);                         // bangku
  for (const sx of [-0.8, 0.8]) mesh(new THREE.BoxGeometry(0.08, 0.45, 0.4), wood, sx, 0.22, 0, g);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), toon('#ddd'), 0, 1.2, -0.6, g);   // payung
  const um = mesh(new THREE.ConeGeometry(1.3, 0.5, 8, 1, true), new THREE.MeshToonMaterial({ color: '#e23a3a', side: THREE.DoubleSide }), 0, 2.3, -0.6, g);
  mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8), toon('#fff'), -0.5, 0.55, 0, g);   // gelas kopi
  mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8), toon('#fff'), 0.3, 0.55, 0.05, g);
  for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(0.5, 0.35, 0.35), toon(['#3a7bd5', '#f2c230', '#e0e0e0'][i]), 1.3, 0.17 + i * 0.36, -0.2, g); // krat
  um.castShadow = true;
  scene.add(g);
}

function galon(scene, x, z) {
  const m = toon('#7fc4ee'); m.transparent = true; m.opacity = 0.85;
  for (let i = 0; i < 4; i++) mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.48, 10), m, x + (i % 2) * 0.38, 0.24 + ((i / 2) | 0) * 0.5, z, scene);
}

function trash(scene, x, z, col = '#2e7d4f') {
  mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.8, 12), toon(col), x, 0.4, z, scene);
  mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 12), toon('#1d5236'), x, 0.82, z, scene);
  mesh(new THREE.SphereGeometry(0.18, 6, 5), toon('#222'), x + 0.35, 0.15, z + 0.1, scene); // kantong sampah
}

// ---------- bangun dunia ----------
export function buildWorld(scene, LOT, renderer) {
  // suasana sore hangat
  scene.background = new THREE.Color('#b79c80');
  scene.fog = new THREE.Fog('#b79c80', 50, 90);
  renderer.toneMappingExposure = 1.05;
  scene.add(new THREE.HemisphereLight('#ffe8c8', '#6e5e52', 1.35));
  const sun = new THREE.DirectionalLight('#ffc98f', 2.9);
  sun.position.set(-14, 15, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, far: 80 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#9fb8ff', 0.35); fill.position.set(12, 8, -6); scene.add(fill);

  // tanah dasar (tanah + kerikil)
  const dirt = cv(256, 256, (g, w, h) => { g.fillStyle = '#b8a283'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2500, ['#8f7a5e', '#d4c2a3', '#6d5c46'], 2.5); });
  dirt.wrapS = dirt.wrapT = THREE.RepeatWrapping; dirt.repeat.set(40, 40);
  flat(scene, 240, 240, toon('#fff', dirt), 0, 0, -0.03);

  // pelataran depan toko (beton retak + garis parkir)
  const AX = -14, AZ = -6.2, AW = 28, AD = 7.75;
  flat(scene, AW, AD, toon('#fff', lotTexture(LOT, AX, AZ, AW, AD, 48)), AX + AW / 2, AZ + AD / 2, 0);

  // trotoar + kerb merah putih
  const pav = pavingTexture(); pav.repeat.set(60, 1);
  flat(scene, 120, 0.4, toon('#fff', pav), 0, 1.75, 0.01);
  const curbT = curbTexture(); curbT.repeat.set(60, 1);
  const curb = mesh(new THREE.BoxGeometry(120, 0.16, 0.22), [toon('#ccc'), toon('#ccc'), toon('#fff', curbT), toon('#ccc'), toon('#fff', curbT), toon('#ccc')], 0, 0.08, 1.96, scene);
  curb.castShadow = false;
  // got
  flat(scene, 120, 0.18, toon('#2b2a26'), 0, 1.55, 0.012);

  // jalan
  const roadLen = 90;
  flat(scene, roadLen, 5.0, toon('#fff', roadTexture(roadLen, 5, 24)), 0, 4.57, 0.005);
  const mh = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), toon('#2e2e30')); mh.rotation.x = -Math.PI / 2; mh.position.set(3, 0.012, 5.6); scene.add(mh);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), new THREE.MeshToonMaterial({ color: '#8fb0c8', transparent: true, opacity: 0.55 }));
  puddle.rotation.x = -Math.PI / 2; puddle.scale.set(1.6, 0.8, 1); puddle.position.set(-6.5, 0.013, 2.6); scene.add(puddle);

  // seberang jalan: trotoar + tembok pagar
  const pav2 = pavingTexture(); pav2.repeat.set(60, 3);
  flat(scene, 120, 1.6, toon('#fff', pav2), 0, 7.9, 0.01);
  mesh(new THREE.BoxGeometry(120, 0.14, 0.2), toon('#cfcac0'), 0, 0.07, 7.12, scene);
  const wallTex = cv(1024, 64, (g, w, h) => {
    g.fillStyle = '#e9dfc9'; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, ['#9b8f78', '#fff'], 2);
    const ads = [['SEDOT WC 24 JAM', '#c22'], ['TERIMA KOS PUTRI', '#226'], ['DILARANG PARKIR', '#c22'], ['SERVIS HP', '#063']];
    g.font = 'bold 18px Arial Black'; ads.forEach(([s, c], i) => { g.fillStyle = c; g.fillText(s, 24 + i * 256, 40, 210); });
  });
  wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(10, 1);
  mesh(new THREE.BoxGeometry(120, 0.7, 0.18), [toon('#ddd'), toon('#ddd'), toon('#cfc6b2'), toon('#ddd'), toon('#fff', wallTex), toon('#ddd')], 0, 0.35, 8.9, scene);

  // deretan ruko kiri & kanan minimarket
  const rukos = [
    { x: -15.6, w: 5.6, h: 4.6, wall: '#e9d9a9', sign: 'BENGKEL JAYA', signBg: '#1d4fa8', signFg: '#ffe14d', shutter: 0.35, awning: '#2f6fd1' },
    { x: -9.6, w: 5.6, h: 4.0, wall: '#b9dccb', sign: 'WARUNG MADURA', signBg: '#fff', signFg: '#1f8a3a', shutter: 0.15, awning: '#1f8a3a' },
    { x: 10.4, w: 5.4, h: 4.3, wall: '#f2b8a6', sign: 'LAUNDRY KILAT', signBg: '#e8417a', signFg: '#fff', shutter: 0.7 },
    { x: 16.2, w: 5.8, h: 4.8, wall: '#d7d2ea', sign: 'PULSA & KUOTA', signBg: '#ffcf1f', signFg: '#c41d1d', shutter: 0.4, awning: '#e2462c' },
  ];
  rukos.push(
    { x: -5.35, w: 2.9, h: 3.6, wall: '#f4f0e4', sign: 'APOTEK', signBg: '#1a9a5a', signFg: '#fff', shutter: 0.2 },
    { x: 6.25, w: 2.9, h: 3.9, wall: '#ffd98a', sign: 'FOTOKOPI', signBg: '#222', signFg: '#ffcc00', shutter: 0.6 },
  );
  for (const r of rukos) ruko(scene, r.x, -6.2, r.w, r.h, 6, r);
  // deretan belakang (atap-atap kota)
  const roofCols = ['#9b5a3c', '#7d6d63', '#a8673f', '#6f7c84', '#8e4f3a'];
  for (let x = -30, i = 0; x < 30; i++) {
    const w = rnd(4, 7), h = rnd(5, 8), z = -15 - rnd(0, 1.5);
    mesh(new THREE.BoxGeometry(w, h, 6), toon(['#d9c7a7', '#c7cfd6', '#e2b9a0', '#cfd8bd'][i % 4]), x + w / 2, h / 2, z, scene);
    mesh(new THREE.BoxGeometry(w + 0.3, 0.3, 6.3), toon(roofCols[i % 5]), x + w / 2, h + 0.15, z, scene);
    if (i % 2) mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), toon('#4a80c8'), x + w / 2 + 1, h + 0.8, z, scene); // toren air
    x += w + 0.1;
  }

  // tiang listrik + kabel kusut
  const poleXs = [-22, -10.8, 6.6, 20];
  const tops = poleXs.map(x => pole(scene, x, 1.45));
  for (let i = 0; i < tops.length - 1; i++) {
    for (let k = 0; k < 3; k++) {
      const a = tops[i].clone().add(new THREE.Vector3(rnd(-0.6, 0.6), rnd(-0.6, 0), 0));
      const b = tops[i + 1].clone().add(new THREE.Vector3(rnd(-0.6, 0.6), rnd(-0.6, 0), 0));
      wire(scene, a, b, rnd(0.5, 1.1));
    }
  }
  for (const t of tops) for (const r of rukos) if (Math.abs(t.x - r.x) < 7) wire(scene, t.clone().add(new THREE.Vector3(0, -0.5, 0)), new THREE.Vector3(r.x + rnd(-1, 1), r.h - 0.4, -6.1), 0.4);

  // seberang jalan: rumput + atap rumah kampung
  const grass = cv(256, 256, (g, w, h) => { g.fillStyle = '#7aa64e'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3000, ['#5d8a3a', '#98c062', '#4e7a32'], 3); });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(30, 6);
  flat(scene, 120, 24, toon('#fff', grass), 0, 21, -0.01);
  const tiles = ['#b5533a', '#c2663f', '#8f4a36', '#a85b3a'];
  for (let x = -30, i = 0; x < 30; i++) {
    const w = rnd(3.2, 4.6), z = 12.2 + rnd(0, 1.2);
    mesh(new THREE.BoxGeometry(w, 1.4, 3.4), toon(['#f0e6cf', '#d9e4ea', '#f2d4c2'][i % 3]), x + w / 2, 0.7, z, scene);
    const roof = mesh(new THREE.ConeGeometry(w * 0.75, 1.3, 4), toon(tiles[i % 4]), x + w / 2, 2.05, z, scene);
    roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 3.6 / w);
    if (i % 3 === 1) tree(scene, x + w + 0.4, 10.4, rnd(0.7, 0.9));
    x += w + rnd(0.6, 1.6);
  }

  // properti
  sign(scene, LOT.x0 - 0.9, 1.0);
  warungKopi(scene, 9.2, -2.6);
  galon(scene, 6.5, -5.6);
  trash(scene, -6.6, -5.5);
  trash(scene, 13.6, -5.3, '#e0802a');
  potPlant(scene, -7.6, -5.6); potPlant(scene, -8.3, -5.7, 0.8); potPlant(scene, 8.6, -5.6, 1.1); potPlant(scene, -12.5, -5.5);
  for (const [x, z] of [[-7, 1.1], [6.6, -0.2], [-12, 0.6]]) cone(scene, x, z);
  const kucing = cat(scene, -3.4, 1.55, 0.2);
  tree(scene, -18.5, -1.2, 1.1); tree(scene, 13.2, 0.1, 0.95); tree(scene, -25, 8.2, 1.2); tree(scene, 22, 8.5, 1.1);
  // motor rongsok tetangga & tumpukan ban
  for (let i = 0; i < 3; i++) { const b = mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 16), toon('#222'), -13.8, 0.12 + i * 0.22, -4.6, scene); b.rotation.x = Math.PI / 2; }

  return {
    poles: [...poleXs.map(x => ({ x, z: 1.45, r: 0.2 })), { x: LOT.x0 - 0.9, z: 1.0, r: 0.1 }], // tiang listrik + tiang papan P
    update(t) { kucing.children[4].rotation.z = Math.sin(t * 2) * 0.3; kucing.position.y = Math.sin(t * 1.3) * 0.01; },
  };
}
