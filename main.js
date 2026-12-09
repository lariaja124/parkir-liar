import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { whistle, honk, crash, unlockAudio, coin, settings, saveSettings, vibrate, startMusic, stopMusic } from './audio.js';
import { t as tr, applyLang, toggleLang } from './i18n.js';
import { buildWorld } from './world.js';
import { makeCard, shareCard } from './share.js';
import { meta, payout, tipChance, spawnMul, fleeMul, stayMul, track, addWallet, renderShop, renderMissions, renderWallet, unclaimed, tt } from './meta.js';
import { buildAccessories } from './accessories.js';
import { player, submitScore, renderBoard, lt } from './leaderboard.js';
import { createFPP } from './fpp.js';
import { makeTruckModel } from './truck.js';

// ---------- konfigurasi ----------
const LOT = { x0: -6, z0: -5, cols: 12, rows: 6 };      // lahan parkir (grid 1x1)
const ROAD_Z = 3.4, EXIT_Z = 5.6, MAX_QUEUE = 6;
let portrait = false;
// kendaraan datang dari kiri jalan; antrean terdepan paling kanan (dekat lahan)
const QUEUE_X = i => (portrait ? 4 - i * 3.2 : 6 - i * 4);
const TYPES = {
  motor:   { w: 1, l: 2, weight: 4 },
  gerobak: { w: 2, l: 2, weight: 2 },
  becak:   { w: 2, l: 2, weight: 2 },
  mobil:   { w: 2, l: 3, weight: 2 },
  angkot:  { w: 2, l: 4, weight: 1.3 },
  truk:    { w: 2, l: 5, weight: 0.8, pay: 2, after: 40, model: 'code' }, // truk boks: paling panjang, bayar 2x, muncul setelah 40 detik
};
const pick = a => a[(Math.random() * a.length) | 0];
const MODEL_V = 2; // naikkan setiap kali file .glb diganti, supaya browser tidak memakai model lama (samakan dengan public/sw.js)

// ---------- renderer / scene ----------
const stage = document.getElementById('stage');
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
// kamera orbit: seret area kosong untuk putar 360°, scroll untuk zoom
const ORBIT_T = new THREE.Vector3(0, 0, -2.5), ORBIT_R = Math.hypot(14, 20, 24.5);
const orbit = { yaw: Math.atan2(14, 24.5), pitch: Math.atan2(20, Math.hypot(14, 24.5)) };
let orbitDrag = null;
function applyOrbit() {
  const c = Math.cos(orbit.pitch);
  camera.position.set(ORBIT_T.x + Math.sin(orbit.yaw) * c * ORBIT_R, ORBIT_T.y + Math.sin(orbit.pitch) * ORBIT_R, ORBIT_T.z + Math.cos(orbit.yaw) * c * ORBIT_R);
  camera.lookAt(ORBIT_T);
}
applyOrbit();
// kunci arah kamera (mode biasa): saat dikunci, kamera kembali ke sudut awal & tidak bisa diputar/zoom
const ORBIT0 = { ...orbit };
let camLocked = localStorage.getItem('parkirliar_camlock') === '1';
function setCamLock(on) {
  camLocked = on; localStorage.setItem('parkirliar_camlock', on ? '1' : '0');
  if (on) { Object.assign(orbit, ORBIT0); applyOrbit(); camera.zoom = 1; camera.updateProjectionMatrix(); }
  const b = document.getElementById('camLock'); b.textContent = on ? '🔒' : '🔓'; b.classList.toggle('on', on);
}
const world = buildWorld(scene, LOT, renderer);
const fpCam = new THREE.PerspectiveCamera(72, 1, 0.03, 200);
scene.add(fpCam);
let mode = 'classic', cam = camera; // kamera aktif

// ghost (pratinjau penempatan)
const ghost = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#3f3', transparent: true, opacity: 0.45, depthWrite: false }));
ghost.rotation.x = -Math.PI / 2; ghost.position.y = 0.04; ghost.visible = false; scene.add(ghost);

// ---------- aset ----------
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const proto = {};
let attendant, mixer, curAnim = null;
const actions = {};
function setAnim(name, fade = 0.2) {
  if (curAnim === name || !actions[name]) return;
  const next = actions[name].reset().fadeIn(fade).play();
  if (curAnim) actions[curAnim].fadeOut(fade);
  curAnim = name;
}

function fitModel(root, w, l, h = null, vehicle = false) {
  // orientasikan sisi terpanjang ke sumbu Z, lalu skala agar muat di w x l
  root.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(root);
  let s = box.getSize(new THREE.Vector3());
  const wrap = new THREE.Group();
  wrap.add(root);
  if (vehicle && s.x > s.z) root.rotation.y = Math.PI / 2; // kendaraan: depan model menghadap +Z (juga becak & gerobak); tukang parkir & toko tidak diputar
  wrap.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(wrap); s = box.getSize(new THREE.Vector3());
  let k = Math.min((w * 0.92) / s.x, (l * 0.92) / s.z);
  if (h) k = h / s.y;
  root.scale.multiplyScalar(k);
  wrap.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(wrap);
  const c = box.getCenter(new THREE.Vector3());
  root.position.x -= c.x; root.position.z -= c.z; root.position.y -= box.min.y;
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return wrap;
}

async function loadAll() {
  const names = [...Object.keys(TYPES).filter(t => !TYPES[t].model), 'tukang_parkir', 'minimarket'];
  const prog = {};
  const onProg = n => e => {
    prog[n] = [e.loaded, e.total || e.loaded];
    const [a, b] = Object.values(prog).reduce((s, [l, tt]) => [s[0] + l, s[1] + tt], [0, 0]);
    const pct = Math.round((a / Math.max(b, 1)) * Math.min(1, Object.keys(prog).length / names.length) * 100);
    $('loadbar').firstElementChild.style.width = pct + '%';
    if ($('loading')) $('loading').textContent = tr('loadingPct') + pct + '%';
  };
  const res = await Promise.all(names.map(n => loader.loadAsync(`/models/${n}.glb?v=${MODEL_V}`, onProg(n))));
  names.forEach((n, i) => (proto[n] = res[i].scene));
  proto.truk = makeTruckModel();
  const clips = res[names.indexOf('tukang_parkir')].animations;
  for (const t in TYPES) {
    const fitted = fitModel(proto[t], TYPES[t].w, TYPES[t].l, null, true);
    // model becak & gerobak menghadap terbalik: putar 180° supaya depannya searah panah
    if (t === 'becak' || t === 'gerobak') { fitted.rotation.y = Math.PI; proto[t] = new THREE.Group().add(fitted); }
    else proto[t] = fitted;
  }

  const shop = fitModel(proto.minimarket, 8.5, 8.5);
  shop.position.set(0.5, 0, -10.2);
  scene.add(shop);

  attendant = fitModel(skClone(proto.tukang_parkir), 1, 1, 1.9);
  mixer = new THREE.AnimationMixer(attendant);
  for (const c of clips) actions[c.name] = mixer.clipAction(c);
  if (actions.faint) { actions.faint.setLoop(THREE.LoopOnce); actions.faint.clampWhenFinished = true; }
  setAnim('idle', 0);
  accessories = buildAccessories(attendant);
  accessories.set(meta.worn);
  attendant.position.set(5, 0, 0.9);
  attendant.rotation.y = HOME_FACE;
  scene.add(attendant);
}

// ---------- state game ----------
let state = 'menu';
let queue = [], parked = [], leaving = [];
let occ, score, best = +localStorage.getItem('parkirliar_best') || 0;
let spawnTimer, elapsed, held = null, waveT = 0, money = 0;
const buyers = [];
const HOME = new THREE.Vector3(6.9, 0, 0.9), SHOP_DOOR = new THREE.Vector3(0.6, 0, -6.3);
const att = { target: null, after: null, panicCd: 0, faint: false };
function attGo(p, after, look = null) { att.target = new THREE.Vector3(p.x, 0, p.z); att.after = after; att.look = look; }
const HOME_FACE = -Math.PI / 2; // menghadap kiri (arah datang kendaraan)
const fmt = n => n.toLocaleString('id-ID');

function makeBuyer() {
  const g = new THREE.Group();
  const add = (geo, c, x, y, z) => { const o = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: c })); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(0.2, 0.23, 0.6, 10), pick(['#e74c3c', '#3498db', '#f1c40f', '#9b59b6', '#1abc9c', '#ff7aa2']), 0, 0.85, 0);
  const legs = [-1, 1].map(s => { const l = add(new THREE.BoxGeometry(0.12, 0.5, 0.14), '#2c3e50', s * 0.09, 0.5, 0); l.geometry.translate(0, -0.25, 0); return l; });
  add(new THREE.SphereGeometry(0.17, 10, 8), pick(['#e0ac69', '#c68642', '#f1c27d']), 0, 1.32, 0);
  add(new THREE.SphereGeometry(0.18, 10, 6, 0, Math.PI * 2, 0, 1.3), pick(['#222', '#3b2a1a', '#ddd']), 0, 1.36, -0.01);
  add(new THREE.BoxGeometry(0.24, 0.3, 0.14), '#f6f6f2', 0.3, 0.62, 0);        // kantong belanja
  add(new THREE.BoxGeometry(0.1, 0.08, 0.04), '#e33', 0.3, 0.66, 0.08);         // logo kantong
  g.userData.legs = legs;
  g.position.copy(SHOP_DOOR);
  scene.add(g); return g;
}

function departVehicle(v) {
  setOcc(v, null); parked.splice(parked.indexOf(v), 1);
  v.leaveT = 0; v.from = v.g.position.clone();
  // rute keluar: balik dari rute masuk (lewat lorong kosong), lalu ke lajur keluar
  const [fw, fl] = dims(v);
  const p = fpp.planPath(v, { gx: v.gx, gz: v.gz, fw, fl });
  v.heading = v.g.rotation.y; v.lspeed = 0;
  v.crossX = p ? p[0].x : v.from.x; // titik menyeberang lajur antrean
  v.exitPath = p && [...p.slice(1).reverse(), { x: p[0].x, z: EXIT_Z }, { x: 30, z: EXIT_Z }];
  const r = Math.random(), base = v.type === 'motor' ? 0.3 : 0.15;
  v.flee = r < base * fleeMul();
  const caught = !v.flee && r < base; // mau kabur tapi dicegat Teman Satpam
  leaving.push(v);
  const head = v.g.position.clone().setY(1.6);
  if (v.flee) {
    honk(v.type);
    floatText(pick(tr('flee')), (mode === 'fpp' ? v.g.position : attendant.position).clone().setY(2.4), 'flee');
    attGo(new THREE.Vector3(Math.min(v.from.x + 2, 8), 0, 1.3), () => (waveT = 0.6), v.g.position);
  } else {
    let pay = payout() * (TYPES[v.type].pay || 1);
    if (Math.random() < tipChance()) { pay += 500; floatText(tr('tip'), head.clone().setY(3.1), 'money'); }
    if (caught) floatText(tr('caught'), head.clone().setY(3.4), 'honk');
    money += pay; $('money').textContent = fmt(money);
    coin(); floatText('+Rp' + fmt(pay), head, 'money');
    missionDone(track('cashGame', money, true));
    floatText(tr('bye'), head.clone().setY(2.6), 'honk');
  }
}
const $ = id => document.getElementById(id);
$('best').textContent = best;

function resetGrid() { occ = Array.from({ length: LOT.cols }, () => Array(LOT.rows).fill(null)); }

function pickType() {
  const entries = Object.entries(TYPES).filter(([, v]) => !v.after || elapsed >= v.after);
  let r = Math.random() * entries.reduce((a, [, v]) => a + v.weight, 0);
  for (const [k, v] of entries) if ((r -= v.weight) <= 0) return k;
  return 'motor';
}

function makeVehicle(type) {
  const g = new THREE.Group();
  const body = proto[type].clone(true);
  g.add(body);
  const T = TYPES[type];
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(T.w, 1.4, T.l), new THREE.MeshBasicMaterial({ visible: false }));
  proxy.position.y = 0.7; g.add(proxy);
  const v = { type, g, body, proxy, rot: 1, wait: 0, honkCd: 2 + Math.random() * 2, shake: 0, gx: 0, gz: 0 };
  proxy.userData.v = v;
  g.rotation.y = Math.PI / 2;
  g.position.set(-20, 0, ROAD_Z);
  scene.add(g);
  return v;
}

const dims = v => (v.rot % 2 === 0 ? [TYPES[v.type].w, TYPES[v.type].l] : [TYPES[v.type].l, TYPES[v.type].w]);

function canPlace(v, gx, gz) {
  const [fw, fl] = dims(v);
  if (gx < 0 || gz < 0 || gx + fw > LOT.cols || gz + fl > LOT.rows) return false;
  for (let i = gx; i < gx + fw; i++) for (let j = gz; j < gz + fl; j++) if (occ[i][j]) return false;
  return true;
}
function setOcc(v, val) {
  const [fw, fl] = dims(v);
  for (let i = v.gx; i < v.gx + fw; i++) for (let j = v.gz; j < v.gz + fl; j++) occ[i][j] = val;
}

function startGame(m) {
  unlockAudio();
  mode = m === 'fpp' ? 'fpp' : 'classic';
  cam = mode === 'fpp' ? fpCam : camera;
  fpp.exit();
  if (mode === 'fpp') fpp.enter();
  if (attendant) attendant.visible = mode === 'classic';
  $('hint').textContent = mode === 'fpp' ? tr('fppHint') : tr('hint');
  [...queue, ...parked, ...leaving].forEach(v => scene.remove(v.g));
  queue = []; parked = []; leaving = []; held = null; picked = null;
  buyers.forEach(b => scene.remove(b.g)); buyers.length = 0;
  money = 0; $('money').textContent = 0;
  Object.assign(att, { target: null, after: null, faint: false });
  if (attendant) { attendant.position.copy(HOME); attendant.rotation.set(0, HOME_FACE, 0); setAnim('idle', 0.1); }
  resetGrid(); score = 0; elapsed = 0; spawnTimer = 0.5;
  $('score').textContent = 0;
  $('menu').classList.add('hidden'); $('over').classList.add('hidden');
  state = 'play';
  startMusic();
  tutStep = mode === 'classic' && !localStorage.getItem('parkirliar_tut') ? 1 : 0;
  if (mode === 'fpp' && !localStorage.getItem('parkirliar_fpptut')) { tutStep = 9; fpp.setEnabled(false); }
  showTut();
  updateQueueHUD();
}

function gameOver() {
  state = 'over';
  if (held) dropHeld(false);
  fpp.setEnabled(false); if (document.pointerLockElement) document.exitPointerLock();
  crash(); vibrate([120, 60, 220]); stopMusic(); tutStep = 0; showTut();
  const isBest = score > best;
  addWallet(money); renderWallet(); updateBadge();
  lastRun = { score, duration: elapsed, mode };
  $('rankMsg').classList.add('hidden');
  $('lbSubmit').classList.toggle('hidden', !(score > 0 && !player.name));
  if (score > 0 && player.name) sendScore();
  if (isBest) { best = score; localStorage.setItem('parkirliar_best', best); $('best').textContent = best; }
  $('finalScore').textContent = score;
  $('finalMoney').textContent = fmt(money);
  att.faint = true; att.target = null;
  setTimeout(() => attendant && floatText(tr('faint'), attendant.position.clone().setY(1.2), 'honk'), 500);
  $('newBest').classList.toggle('hidden', !isBest);
  $('cardPrev').removeAttribute('src'); card = null;
  setTimeout(() => {
    if (state !== 'over') return; // pemain sudah mulai lagi / ke menu
    renderer.render(scene, cam); // render ulang lalu ambil gambar di frame yang sama
    card = makeCard(canvas, { score, money, best, isBest, tr });
    $('cardPrev').src = card.toDataURL('image/jpeg', 0.8);
    $('over').classList.remove('hidden');
  }, 900);
}

function updateQueueHUD() {
  const n = queue.length + (held ? 1 : 0);
  $('queue').textContent = `${n}/${MAX_QUEUE}`;
  const bar = $('qbar').firstElementChild;
  bar.style.width = (n / MAX_QUEUE) * 100 + '%';
  bar.style.background = n >= MAX_QUEUE - 1 ? '#e33' : n >= MAX_QUEUE - 2 ? '#fa2' : '#3c3';
  $('qpill').classList.toggle('danger', n >= MAX_QUEUE - 1);
}

// ---------- teks melayang ----------
const tmpV = new THREE.Vector3();
function floatText(text, pos, cls = '') {
  tmpV.copy(pos).project(cam);
  if (tmpV.z > 1 || Math.abs(tmpV.x) > 1.2 || Math.abs(tmpV.y) > 1.2) return; // di belakang kamera / luar layar
  const r = stage.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = 'floater ' + cls;
  d.textContent = text;
  d.style.left = ((tmpV.x + 1) / 2) * r.width + 'px';
  d.style.top = ((1 - tmpV.y) / 2) * r.height + 'px';
  $('floaters').appendChild(d);
  setTimeout(() => d.remove(), 1500);
}

// ---------- input ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
let lastPointer = null;

function setNdc(e) {
  const r = canvas.getBoundingClientRect();
  const lift = e.pointerType === 'touch' && held ? 90 : 0; // saat diseret di HP, kendaraan tampil di atas jari
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - lift - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
// HP: kendaraan yang diangkat dipilih dulu (ketuk), diputar, baru diseret
let picked = null;

canvas.addEventListener('pointerdown', e => {
  if (state !== 'play' || mode !== 'classic') return;
  setNdc(e);
  const hits = ray.intersectObjects(queue.map(v => v.proxy), false);
  if (!hits.length) { picked = null; if (camLocked) return; orbitDrag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); return; }
  const tv = hits[0].object.userData.v;
  if (e.pointerType === 'touch' && tv !== picked) { // ketuk pertama: angkat saja
    picked = tv; vibrate(15); floatText(tr('picked'), tv.g.position.clone().setY(2), 'honk'); return;
  }
  picked = null;
  held = tv;
  queue.splice(queue.indexOf(held), 1);
  held.wait = 0;
  lastPointer = e;
  canvas.setPointerCapture(e.pointerId);
  moveHeld(e);
});
canvas.addEventListener('pointermove', e => {
  if (held) { lastPointer = e; moveHeld(e); return; }
  if (orbitDrag) {
    orbit.yaw -= (e.clientX - orbitDrag.x) * 0.008;
    orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + (e.clientY - orbitDrag.y) * 0.006, 0.25, 1.5);
    orbitDrag = { x: e.clientX, y: e.clientY }; applyOrbit();
// kunci arah kamera (mode biasa): saat dikunci, kamera kembali ke sudut awal & tidak bisa diputar/zoom
const ORBIT0 = { ...orbit };
let camLocked = localStorage.getItem('parkirliar_camlock') === '1';
function setCamLock(on) {
  camLocked = on; localStorage.setItem('parkirliar_camlock', on ? '1' : '0');
  if (on) { Object.assign(orbit, ORBIT0); applyOrbit(); camera.zoom = 1; camera.updateProjectionMatrix(); }
  const b = document.getElementById('camLock'); b.textContent = on ? '🔒' : '🔓'; b.classList.toggle('on', on);
}
  }
});
canvas.addEventListener('pointerup', () => { orbitDrag = null; if (held) dropHeld(true); });
canvas.addEventListener('pointercancel', () => { orbitDrag = null; if (held) dropHeld(false); });
canvas.addEventListener('wheel', e => {
  if (mode !== 'classic') return;
  e.preventDefault();
  if (camLocked) return;
  camera.zoom = THREE.MathUtils.clamp(camera.zoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.6, 2.5);
  camera.updateProjectionMatrix();
}, { passive: false });

function snapFor(v, p) {
  const [fw, fl] = dims(v);
  return [Math.round(p.x - LOT.x0 - fw / 2), Math.round(p.z - LOT.z0 - fl / 2)];
}

function moveHeld(e) {
  setNdc(e);
  if (!ray.ray.intersectPlane(groundPlane, hit)) return;
  const [fw, fl] = dims(held);
  const [gx, gz] = snapFor(held, hit);
  const inLot = gx > -fw && gz > -fl && gx < LOT.cols && gz < LOT.rows;
  held.g.position.set(hit.x, 0.6, hit.z);
  held.g.rotation.y = (held.rot * Math.PI) / 2;
  if (inLot) {
    const ok = canPlace(held, gx, gz);
    ghost.visible = true;
    ghost.scale.set(fw, fl, 1);
    ghost.position.set(LOT.x0 + gx + fw / 2, 0.04, LOT.z0 + gz + fl / 2);
    ghost.material.color.set(ok ? '#3f3' : '#f33');
  } else ghost.visible = false;
}

function dropHeld(tryPlace) {
  const v = held; held = null; ghost.visible = false;
  const [gx, gz] = snapFor(v, v.g.position);
  if (tryPlace && state === 'play' && canPlace(v, gx, gz)) parkVehicle(v, gx, gz);
  else {
    v.rot = 1;
    queue.unshift(v); // kembali ke depan antrean
  }
  updateQueueHUD();
}

function parkVehicle(v, gx, gz) {
  {
    v.gx = gx; v.gz = gz; setOcc(v, v);
    const [fw, fl] = dims(v);
    v.target = new THREE.Vector3(LOT.x0 + gx + fw / 2, 0, LOT.z0 + gz + fl / 2);
    v.stay = (9 + Math.random() * 12 - Math.min(elapsed / 30, 4)) * stayMul();
    v.pop = 0.25;
    parked.push(v);
    score++; $('score').textContent = score;
    whistle(); vibrate(25);
    missionDone([...track('parkGame', score, true), ...track(v.type, 1), ...(v.rot % 2 === 0 ? track('rotate', 1) : [])]);
    if (tutStep === 1 || tutStep === 2) { tutStep++; showTut(); }
    floatText(pick(tr('park')), v.target.clone().setY(1.5));
    attGo(v.target.clone().add(new THREE.Vector3(fw / 2 + 0.5, 0, 0.3)), () => (waveT = 1.3), v.target);
    v.body.rotation.x = 0; v.body.position.x = 0;
  }
  updateQueueHUD();
}

// ---------- mode FPP ----------
const fpp = createFPP({
  scene, cam: fpCam, canvas, LOT, poles: world.poles, TYPES, dims, canPlace, ghost, tr, floatText, parkVehicle, getParked: () => parked,
  peekFront: () => queue[0], getLeaving: () => leaving, isFree: (i, j) => !occ[i][j],
  takeFront() { const v = queue.shift(); if (v) { v.wait = 0; updateQueueHUD(); } return v; },
  onBump(v) {
    const fine = Math.min(money, 1000); money -= fine; $('money').textContent = fmt(money);
    floatText(tr('fppBump') + (fine ? ' -Rp' + fmt(fine) : ''), v.g.position.clone().setY(2.2), 'flee'); vibrate(80);
  },
  onUnlock() { pauseGame(); },
});

function rotateHeld() {
  if (mode === 'fpp') { fpp.toggleRot(); return; }
  const v = held || picked || queue[0];
  if (!v) return;
  v.rot = (v.rot + 1) % 4;
  if (held && lastPointer) moveHeld(lastPointer);
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'r') rotateHeld();
  if (k === 'escape' || k === 'p') state === 'pause' ? resumeGame() : pauseGame();
  if (k === 'v') { document.body.classList.toggle('rec'); setTimeout(resize, 30); }
});
// ---------- kunci zoom layar sentuh (ketuk 2x / cubit) ----------
let lastTouchEnd = 0;
document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastTouchEnd < 350) e.preventDefault(); lastTouchEnd = n; }, { passive: false });
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

// ---------- petunjuk (tombol ! atau Tab) ----------
function renderHelp() {
  $('helpTitle').textContent = tr('helpTitle'); $('helpClose').textContent = tr('helpClose');
  $('helpList').innerHTML = '';
  for (const [k, d] of tr(mode === 'fpp' ? 'helpFpp' : 'helpClassic')) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="keys">${k.split(' / ').map(x => `<kbd>${x}</kbd>`).join('')}</span><span></span>`;
    li.lastChild.textContent = d; $('helpList').append(li);
  }
}
let helpPaused = false;
function toggleHelp(show = $('help').classList.contains('hidden')) {
  if (show) renderHelp();
  $('help').classList.toggle('hidden', !show);
  // jeda permainan selama petunjuk dibaca (tanpa menampilkan layar jeda)
  if (show && state === 'play') {
    if (held) dropHeld(false);
    state = 'pause'; helpPaused = true; stopMusic(); fpp.setEnabled(false);
    if (document.pointerLockElement) document.exitPointerLock();
  } else if (!show && helpPaused) {
    helpPaused = false;
    if (state === 'pause' && $('pause').classList.contains('hidden')) {
      state = 'play'; startMusic();
      if (mode === 'fpp' && tutStep !== 9) fpp.setEnabled(true);
    }
  }
}
addEventListener('keydown', e => { if (e.key === 'Tab' && state !== 'menu') { e.preventDefault(); toggleHelp(); } });
$('camLock').addEventListener('click', e => { e.stopPropagation(); setCamLock(!camLocked); });
setCamLock(camLocked);
$('helpBtn').addEventListener('click', e => { e.stopPropagation(); toggleHelp(); });
$('helpX').addEventListener('click', () => toggleHelp(false));
$('help').addEventListener('pointerdown', e => { if (e.target.id === 'help') toggleHelp(false); });
document.addEventListener('langchange', () => { if (!$('help').classList.contains('hidden')) renderHelp(); });

$('rotBtn').addEventListener('pointerdown', e => { e.stopPropagation(); rotateHeld(); });
$('playBtn').addEventListener('click', () => startGame('classic'));
$('fppBtn').addEventListener('click', () => startGame('fpp'));
$('langBtn').addEventListener('click', toggleLang);
applyLang();
$('againBtn').addEventListener('click', () => startGame(mode));

let card = null;
$('shareBtn').addEventListener('click', async () => {
  if (!card) return;
  const res = await shareCard(card, tr('shareText')(score) + ' ' + location.origin);
  if (res === 'downloaded') floatText(tr('saved'), new THREE.Vector3(0, 2, 0), 'money');
});

// ---------- misi & toko ----------
let accessories = null, lastRun = null;
async function sendScore() {
  const msg = $('rankMsg');
  msg.textContent = lt('sending'); msg.classList.remove('hidden');
  try {
    const r = await submitScore(lastRun.score, lastRun.duration, lastRun.mode);
    msg.textContent = r.week ? `🏆 ${lt('rank')}: #${r.week.rank}` : '';
    $('lbSubmit').classList.add('hidden');
  } catch (e) {
    msg.textContent = e.message === 'name' ? lt('badName') : lt('failed');
    if (e.message === 'name') $('lbSubmit').classList.remove('hidden');
  }
}
$('sendBtn').addEventListener('click', () => {
  const n = $('nameIn').value.trim();
  if (n.length < 2) { $('rankMsg').textContent = lt('badName'); $('rankMsg').classList.remove('hidden'); return; }
  player.name = n; sendScore();
});
$('nameIn').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $('sendBtn').click(); });
$('lbBtn').addEventListener('click', () => {
  renderBoard($('panelBody'));
  $('menu').classList.add('hidden'); $('panel').classList.remove('hidden');
});
function missionDone(names) {
  for (const n of names) {
    coin(); vibrate([30, 40, 30]);
    floatText('✅ ' + n, new THREE.Vector3(0, 3, -2), 'money');
  }
  if (names.length) updateBadge();
}
function updateBadge() { const n = unclaimed(); $('misBadge').textContent = n; $('misBadge').classList.toggle('hidden', !n); }
function openPanel(which) {
  const root = $('panelBody');
  const refresh = () => { accessories?.set(meta.worn); updateBadge(); };
  (which === 'shop' ? renderShop : renderMissions)(root, refresh);
  $('menu').classList.add('hidden'); $('panel').classList.remove('hidden');
}
$('shopBtn').addEventListener('click', () => openPanel('shop'));
$('misBtn').addEventListener('click', () => openPanel('mis'));
$('panelBack').addEventListener('click', () => { $('panel').classList.add('hidden'); $('menu').classList.remove('hidden'); renderWallet(); });
function menuLabels() {
  $('shopBtn').firstChild.textContent = tt('shop') + ' ';
  $('misBtn').firstChild.textContent = tt('missions') + ' ';
  $('panelBack').textContent = tt('back');
  $('walletLbl').textContent = tt('wallet');
  $('lbBtn').textContent = lt('title');
  $('sendBtn').textContent = lt('send');
  $('nameIn').placeholder = lt('namePh');
}
document.addEventListener('langchange', menuLabels);
menuLabels(); renderWallet(); updateBadge();

// ---------- tutorial ----------
let tutStep = 0;
function showTut() {
  $('tut').classList.toggle('hidden', !tutStep);
  if (!tutStep) return;
  $('tutText').textContent = tr('tut' + tutStep);
  $('tutBtn').classList.toggle('hidden', tutStep !== 3 && tutStep !== 9);
}
$('tutBtn').addEventListener('click', () => {
  if (tutStep === 9) {
    localStorage.setItem('parkirliar_fpptut', '1'); fpp.setEnabled(true);
    if (!matchMedia('(pointer: coarse)').matches) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {}
  } else localStorage.setItem('parkirliar_tut', '1');
  tutStep = 0; showTut();
});
document.addEventListener('langchange', () => { showTut(); renderToggles(); });

// ---------- pause & pengaturan ----------
function pauseGame() {
  if (state !== 'play') return;
  if (held) dropHeld(false);
  state = 'pause'; stopMusic(); fpp.setEnabled(false);
  if (document.pointerLockElement) document.exitPointerLock();
  $('pause').classList.remove('hidden');
}
function resumeGame() {
  if (state !== 'pause') return;
  state = 'play'; unlockAudio(); startMusic();
  if (mode === 'fpp' && tutStep !== 9) { fpp.setEnabled(true); if (!matchMedia('(pointer: coarse)').matches) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {} }
  $('pause').classList.add('hidden');
}
function toMenu() {
  state = 'menu'; stopMusic(); tutStep = 0; showTut();
  fpp.exit(); cam = camera; mode = 'classic'; if (attendant) attendant.visible = true;
  $('pause').classList.add('hidden'); $('over').classList.add('hidden'); $('menu').classList.remove('hidden');
}
function renderToggles() {
  document.querySelectorAll('.tog[data-set]').forEach(b => { b.textContent = tr(b.dataset.set); b.classList.toggle('off', !settings[b.dataset.set]); });
}
document.querySelectorAll('.tog[data-set]').forEach(b => b.addEventListener('click', () => {
  settings[b.dataset.set] = !settings[b.dataset.set]; saveSettings(); renderToggles();
  if (b.dataset.set === 'vibe') vibrate(40);
}));
$('pauseBtn').addEventListener('click', () => (state === 'pause' ? resumeGame() : pauseGame()));
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', toMenu);
$('menuBtn').addEventListener('click', toMenu);
$('langBtn2').addEventListener('click', toggleLang);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
renderToggles();

// ---------- loop ----------
function spawnInterval() { // lebih santai: FPP butuh waktu memandu tiap kendaraan
  return (mode === 'fpp' ? Math.max(6, 12 - elapsed * 0.02) : Math.max(1.8, 5.5 - elapsed * 0.02)) * spawnMul(); }

function update(dt, t) {
  world.update(t);
  // tangan tutorial menunjuk kendaraan terdepan
  const hand = $('hand');
  if (tutStep === 1 && queue[0] && !held && state === 'play') {
    tmpV.copy(queue[0].g.position).setY(0.8).project(camera);
    const r = stage.getBoundingClientRect();
    hand.style.left = ((tmpV.x + 1) / 2) * r.width + 'px'; hand.style.top = ((1 - tmpV.y) / 2) * r.height + 'px';
    hand.classList.remove('hidden');
  } else hand.classList.add('hidden');
  if (state === 'pause') return;
  if (mode === 'fpp') fpp.update(dt, t);
  if (state === 'play') {
    const prevSec = Math.floor(elapsed);
    elapsed += dt;
    if (Math.floor(elapsed) !== prevSec) missionDone(track('survive', Math.floor(elapsed), true));
    spawnTimer -= dt;
    if (tutStep && queue.length + (held ? 1 : 0) >= 1) spawnTimer = Math.max(spawnTimer, 0.5); // tahan saat tutorial
    if (spawnTimer <= 0) {
      spawnTimer = spawnInterval() * (0.75 + Math.random() * 0.5);
      queue.push(makeVehicle(pickType()));
      updateQueueHUD();
      if (queue.length + (held ? 1 : 0) >= MAX_QUEUE) gameOver();
    }
    // pembeli selesai belanja
    for (let i = parked.length - 1; i >= 0; i--) {
      const v = parked[i];
      if ((v.stay -= dt) <= 0 && !v.buyer) { v.buyer = makeBuyer(); buyers.push({ g: v.buyer, v }); }
    }
  }

  // antrean: maju ke slot, klakson kalau kelamaan
  // antrean menjaga jarak dari kendaraan di depannya (termasuk yang sedang dipandu & mundur di jalan)
  const gv = mode === 'fpp' ? fpp.guided : null;
  let aheadX = gv && gv.g.position.z > 2 ? gv.g.position.x : Infinity, aheadL = gv ? TYPES[gv.type].l : 0;
  // kendaraan yang keluar butuh celah di lajur antrean untuk menyeberang
  const crossings = leaving.filter(v => v.exitPath && v.g.position.z < EXIT_Z - 0.8).map(v => v.crossX);
  queue.forEach((v, i) => {
    const L = TYPES[v.type].l;
    let tx = Math.min(QUEUE_X(i), aheadX - (aheadL + L) / 2 - 0.6);
    // hanya yang datang dari kiri (belum lewat celah) yang menahan diri; yang sudah di kanan ditunggu oleh kendaraan keluar
    for (const cx of crossings) if (v.g.position.x < cx + 0.5 && tx > cx - L / 2 - 1.6) tx = Math.min(tx, cx - L / 2 - 1.6); // berhenti sebelum celah
    aheadX = Math.min(tx, v.g.position.x); aheadL = L;
    v.g.position.x += (tx - v.g.position.x) * Math.min(1, dt * 3);
    if (tx < QUEUE_X(i)) v.g.position.x = Math.min(v.g.position.x, tx + 0.3); // ikut mundur, jangan sampai bersentuhan
    v.g.position.z += (ROAD_Z - v.g.position.z) * Math.min(1, dt * 6);
    if (v === picked) { // terangkat & menghadap arah pilihan
      v.g.position.y = 0.5 + Math.sin(t * 6) * 0.08;
      v.g.rotation.y += ((v.rot * Math.PI) / 2 - v.g.rotation.y) * Math.min(1, dt * 12);
    } else {
      v.g.position.y = 0;
      v.g.rotation.y += (Math.PI / 2 - v.g.rotation.y) * Math.min(1, dt * 8);
    }
    if (state === 'play') {
      v.wait += dt;
      if (v.wait > (v.type === 'angkot' ? 10 : 14)) { // baru klakson kalau sudah lama menunggu
        v.honkCd -= dt;
        if (v.honkCd <= 0) {
          v.honkCd = 6 + Math.random() * 5; v.shake = 0.5; // jarang-jarang saja
          honk(v.type); floatText(pick(tr(v.type === 'angkot' ? 'ngetem' : v.type === 'gerobak' ? 'bakso' : v.type === 'becak' ? 'becak' : v.type === 'truk' ? 'truk' : 'honk')), v.g.position.clone().setY(1.8), 'honk');
        }
      }
    }
    if (v.shake > 0) { v.shake -= dt; v.body.position.x = Math.sin(t * 60) * 0.06; v.body.position.y = Math.abs(Math.sin(t * 45)) * 0.05; }
    else v.body.position.set(0, 0, 0);
  });

  // parkir: luncur ke posisi + efek pop
  for (const v of parked) {
    v.g.position.lerp(v.target, Math.min(1, dt * 14));
    v.g.rotation.y = (v.rot * Math.PI) / 2;
    if (v.pop > 0) { v.pop -= dt; const s = 1 + Math.sin((v.pop / 0.25) * Math.PI) * 0.15; v.g.scale.set(s, 1 / s, s); }
    else v.g.scale.set(1, 1, 1);
  }

  // pergi: ke jalur keluar lalu ke kanan
  for (let i = leaving.length - 1; i >= 0; i--) {
    const v = leaving[i];
    v.leaveT += dt;
    if (v.exitPath) {
      const P = v.exitPath, pos = v.g.position;
      while (P.length > 1 && Math.hypot(P[0].x - pos.x, P[0].z - pos.z) < 0.3) P.shift();
      const w = P[0], diff = ((Math.atan2(w.x - pos.x, w.z - pos.z) - v.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const inLot = pos.z < 1.2;
      const back = false; // selalu keluar dengan kepala di depan
      const turning = Math.abs(diff) > Math.PI / 3; // putar di tempat dulu sampai menghadap jalur keluar
      const max = v.flee ? 7 : 3.5;
      // tunggu di mulut parkiran kalau lajur antrean di depannya belum kosong
      const blocked = pos.z > 0.3 && pos.z < 2.2 && !back && [...queue, ...(mode === 'fpp' && fpp.guided && Math.abs(fpp.guided.speed) > 0.1 ? [fpp.guided] : [])].some(q => q.g.position.z > 2 && Math.abs(q.g.position.x - v.crossX) < TYPES[q.type].l / 2 + 1.2);
      const want = blocked || turning ? 0 : max * Math.max(0.25, Math.cos(diff));
      v.lspeed += THREE.MathUtils.clamp(want - v.lspeed, -dt * 8, dt * 5);
      // saat mundur, bagian belakang yang diarahkan ke titik tujuan
      const err = back ? ((diff + Math.PI * 4) % (Math.PI * 2)) - Math.PI : diff;
      v.heading += THREE.MathUtils.clamp(err, -4 * dt, 4 * dt);
      pos.x += Math.sin(v.heading) * v.lspeed * dt; pos.z += Math.cos(v.heading) * v.lspeed * dt; pos.y = 0;
      v.g.rotation.y = v.heading;
      if (v.flee && pos.z > 4.5) v.body.rotation.x = -0.22 + Math.sin(t * 20) * 0.04; // wheelie kabur
      if (pos.x > 24) { v.body.rotation.x = 0; scene.remove(v.g); leaving.splice(i, 1); }
      continue;
    }
    if (v.leaveT < 0.7) {
      const k = v.leaveT / 0.7;
      v.g.position.set(v.from.x, Math.sin(k * Math.PI) * 0.6, THREE.MathUtils.lerp(v.from.z, EXIT_Z, k));
    } else {
      v.g.rotation.y = -Math.PI / 2 + Math.PI;
      v.g.position.x += dt * (v.flee ? 24 : 14); v.g.position.y = 0; v.g.position.z = EXIT_Z;
      if (v.flee) v.body.rotation.x = -0.22 + Math.sin(t * 20) * 0.04; // wheelie kabur
      if (v.g.position.x > 24) { v.body.rotation.x = 0; scene.remove(v.g); leaving.splice(i, 1); }
    }
  }

  // pembeli jalan dari toko ke kendaraannya
  for (let i = buyers.length - 1; i >= 0; i--) {
    const b = buyers[i], [fw] = dims(b.v);
    const goal = b.v.target.clone().add(new THREE.Vector3(fw / 2 + 0.3, 0, 0));
    const d = goal.sub(b.g.position); d.y = 0;
    const dist = d.length();
    if (dist < 0.15) { scene.remove(b.g); buyers.splice(i, 1); departVehicle(b.v); continue; }
    d.normalize();
    b.g.position.addScaledVector(d, Math.min(dist, dt * 2.6));
    b.g.rotation.y = Math.atan2(d.x, d.z);
    b.g.position.y = Math.abs(Math.sin(t * 12)) * 0.05;
    b.g.userData.legs.forEach((l, k) => (l.rotation.x = Math.sin(t * 12 + k * Math.PI) * 0.6));
  }

  // tukang parkir: lari, mengarahkan, panik, pingsan
  if (attendant) {
    const a = attendant;
    if (att.faint) {
      setAnim('faint', 0.15);
    } else {
      const panic = state === 'play' && queue.length + (held ? 1 : 0) >= MAX_QUEUE - 1;
      if (waveT > 0) waveT -= dt;
      const waving = waveT > 0 && !att.target;
      if (!att.target && !waving) att.look = null; // selesai melayani -> pulang, hadap kiri lagi // berdiri di tempat sambil melambai
      const goal = att.target || (waving ? a.position : panic ?new THREE.Vector3(HOME.x + Math.sin(t * 1.6) * 1.4, 0, HOME.z + 0.3) : HOME);
      const dx = goal.x - a.position.x, dz = goal.z - a.position.z, dist = Math.hypot(dx, dz);
      let face;
      if (dist > 0.12) {
        const sp = (att.target ? 6.5 : panic ? 2.5 : 3) * dt;
        a.position.x += (dx / dist) * Math.min(sp, dist); a.position.z += (dz / dist) * Math.min(sp, dist);
        face = panic && !att.target ? HOME_FACE : Math.atan2(dx, dz);
        setAnim(panic && !att.target ? 'panic' : 'run');
      } else {
        if (att.target) { const f = att.after; att.target = null; att.after = null; f?.(); }
        // sampai: hadap kendaraan yang dilayani, kalau di rumah hadap kiri
        face = att.look ? Math.atan2(att.look.x - a.position.x, att.look.z - a.position.z) : HOME_FACE;
        setAnim(waving ? 'wave' : panic ? 'panic' : 'idle');
      }
      const da = ((face - a.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      a.rotation.y += da * Math.min(1, dt * 10);
      if (panic) {
        if ((att.panicCd -= dt) <= 0) { att.panicCd = 2.4; floatText(pick(tr('panic')), a.position.clone().setY(2.4), 'honk'); }
      } else att.panicCd = 0.3;
    }
  }
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  const aspect = w / h;
  portrait = aspect < 0.9;
  const viewW = portrait ? 17 : 24, viewH = 19; // area dunia yang harus kelihatan
  let halfH = viewH / 2;
  if (aspect * halfH * 2 < viewW) halfH = viewW / aspect / 2;
  Object.assign(camera, { left: -halfH * aspect, right: halfH * aspect, top: halfH, bottom: -halfH });
  camera.updateProjectionMatrix();
  fpCam.aspect = aspect; fpCam.fov = aspect < 0.9 ? 85 : 72; fpCam.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt, clock.elapsedTime);
  mixer?.update(dt);
  renderer.render(scene, cam);
});

loadAll().then(() => {
  $('loading').remove(); $('loadbar').remove();
  $('playBtn').disabled = false;
}).catch(err => { $('loading').textContent = tr('loadFail') + err.message; console.error(err); });
$('playBtn').disabled = true;

window.__game = { get state() { return state; }, get queue() { return queue; }, get parked() { return parked; }, startGame, gameOver, camera, spawn: t => queue.push(makeVehicle(t)), canPlace, parkVehicle, get occ() { return occ; }, get fpp() { return fpp; }, get attendant() { return attendant; } };
// PWA: daftarkan service worker (hanya build production)
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
