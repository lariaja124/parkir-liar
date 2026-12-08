// Mode FPP: pemain = tukang parkir. Tahan peluit untuk memandu kendaraan ke titik yang dilihat.
import * as THREE from 'three';
import { whistle, whistleStop, honk } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EYE = 1.62, WALK = 4.2, LOOK = 0.0024;
const FWD_SPEED = 5, REV_SPEED = 2.6, TURN = 2.8;

export function createFPP(ctx) {
  const { scene, cam, canvas, LOT, TYPES, dims, canPlace, ghost } = ctx;
  cam.rotation.order = 'YXZ';

  // ---------- tangan + peluit (menempel ke kamera) ----------
  const hand = new THREE.Group();
  const skin = new THREE.MeshToonMaterial({ color: '#b5774a' });
  const sleeve = new THREE.MeshToonMaterial({ color: '#f07a1f' }); // lengan rompi oranye
  const glove = new THREE.MeshToonMaterial({ color: '#2e241d' });
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.3, 4, 10), skin); arm.rotation.x = Math.PI / 2; arm.position.z = 0.17;
  const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 10), sleeve); sl.rotation.x = Math.PI / 2; sl.position.z = 0.36;
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), glove); fist.scale.set(1, 0.85, 1.15); fist.position.z = -0.02;
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.04, 3, 6), glove); thumb.position.set(-0.04, 0.025, -0.03); thumb.rotation.z = 0.8;
  const wh = new THREE.Group();
  const whMat = new THREE.MeshToonMaterial({ color: '#d9dde2', emissive: '#666', emissiveIntensity: 0.3 });
  const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.035, 14), whMat); wb.rotation.z = Math.PI / 2;
  const wm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.045), whMat); wm.position.set(0, 0.008, -0.03);
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 4, 16, Math.PI), new THREE.MeshToonMaterial({ color: '#e33' })); cord.position.set(0, -0.03, 0.03); cord.rotation.y = Math.PI / 2;
  wh.add(wb, wm, cord); wh.position.set(0.01, 0.055, -0.05);
  hand.add(arm, sl, fist, thumb, wh);  hand.traverse(o => { if (o.isMesh) { o.renderOrder = 10; o.material.depthTest = false; } }); // selalu di depan
  cam.add(hand);
  const HAND_REST = V(0.24, -0.24, -0.5), HAND_BLOW = V(0.1, -0.17, -0.42);

  // ---------- state ----------
  const P = { pos: V(), yaw: 0, pitch: 0, bob: 0 };
  const input = { f: 0, s: 0, whistle: false, reverse: false, joy: { x: 0, y: 0 } };
  const keys = new Set();
  // spot = petak terpilih {gx,gz,r,fw,fl,px,pz,type,ax,az,ok}; ok = sudah dikonfirmasi spasi
  let spot = null, magnet = false, selRot = 1, wasBlowing = false;

  // panah arah di tengah kotak hijau
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(-0.12, -0.45); arrowShape.lineTo(0.12, -0.45); arrowShape.lineTo(0.12, 0.05);
  arrowShape.lineTo(0.3, 0.05); arrowShape.lineTo(0, 0.45); arrowShape.lineTo(-0.3, 0.05); arrowShape.lineTo(-0.12, 0.05);
  const arrowMesh = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }));
  arrowMesh.rotation.x = Math.PI / 2; // bentuk +Y -> dunia +Z
  const arrow = new THREE.Group(); arrow.add(arrowMesh); arrow.visible = false; scene.add(arrow);

  function pickSpot(x, z, r) {
    const v = guided || ctx.peekFront?.();
    if (!v) return null;
    const keep = v.rot; v.rot = r; const [fw, fl] = dims(v);
    const cx = Math.round(x - LOT.x0 - fw / 2), cz = Math.round(z - LOT.z0 - fl / 2);
    let best = null, bd = 1e9;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const gx = cx + dx, gz = cz + dz;
      if (!canPlace(v, gx, gz)) continue;
      const px = LOT.x0 + gx + fw / 2, pz = LOT.z0 + gz + fl / 2, d = Math.hypot(px - x, pz - z);
      if (d < bd) { bd = d; best = { gx, gz, r, fw, fl, px, pz, type: v.type, ax: x, az: z, ok: false }; }
    }
    v.rot = keep; return best;
  }
  function selectAtAim() { // klik kiri / ketuk: pilih petak yang dilihat
    if (magnet || spot?.ok) return; // petak sudah dikunci: tidak bisa diganti sampai kendaraan terparkir
    ray.setFromCamera({ x: 0, y: 0 }, cam);
    if (!ray.ray.intersectPlane(ground, aim) || aim.distanceTo(P.pos) > 30) return;
    const s = pickSpot(aim.x, aim.z, selRot);
    if (s) spot = s; // melihat langit/tempat penuh tidak menghapus pilihan lama
  }
  function pressWhistle() { // spasi / tombol peluit
    if (spot && !spot.ok) { spot.ok = true; ctx.floatText(ctx.tr('fppOk'), V(spot.px, 1.2, spot.pz), 'money'); return; }
    input.whistle = true;
  }
  let guided = null, stillT = 0, bumpCd = 0, terusCd = 0, active = false, enabled = false;
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(V(0, 1, 0), 0), aim = V();

  function enter() {
    active = true; enabled = true;
    P.pos.set(2, 0, 1.2); P.yaw = Math.PI / 2 + 0.55; P.pitch = -0.32;
    guided = null; stillT = 0; spot = null; magnet = false;
    document.body.classList.add('fpp');
  }
  function exit() {
    release(); active = false; enabled = false;
    if (guided) { scene.remove(guided.g); guided = null; }
    ghost.visible = arrow.visible = false; spot = null;
    document.body.classList.remove('fpp');
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function release() { input.whistle = input.reverse = false; keys.clear(); input.joy.x = input.joy.y = 0; whistleStop(); }
  function setEnabled(on) { enabled = on; if (!on) release(); }

  // ---------- input desktop ----------
  addEventListener('keydown', e => {
    if (!active || e.target.tagName === 'INPUT') return;
    keys.add(e.code);
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && enabled) pressWhistle(); }
    if (e.code === 'ShiftLeft' || e.code === 'KeyQ') input.reverse = true;
  });
  addEventListener('keyup', e => {
    keys.delete(e.code);
    if (e.code === 'Space') input.whistle = false;
    if (e.code === 'ShiftLeft' || e.code === 'KeyQ') input.reverse = false;
  });
  canvas.addEventListener('mousedown', e => {
    if (!active || !enabled) return;
    if (document.pointerLockElement !== canvas) {
      dragLook = true; clickStart = e.button === 0 ? [e.clientX, e.clientY] : null; // cadangan: seret mouse untuk menoleh kalau pointer lock gagal
      try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {}
      return;
    }
    if (e.button === 0) selectAtAim();
    if (e.button === 2) input.reverse = true;
  });
  let clickStart = null;
  addEventListener('mouseup', e => {
    if (clickStart && active && enabled && Math.hypot(e.clientX - clickStart[0], e.clientY - clickStart[1]) < 6) selectAtAim();
    clickStart = null; dragLook = false; if (e.button === 2) input.reverse = false; });
  canvas.addEventListener('contextmenu', e => active && e.preventDefault());
  let dragLook = false;
  addEventListener('mousemove', e => {
    if (!active || !enabled || (document.pointerLockElement !== canvas && !dragLook)) return;
    P.yaw -= e.movementX * LOOK; P.pitch = THREE.MathUtils.clamp(P.pitch - e.movementY * LOOK, -1.5, 1.4);
  });
  document.addEventListener('pointerlockchange', () => {
    if (active && enabled && document.pointerLockElement !== canvas) { release(); ctx.onUnlock(); }
  });

  // ---------- input layar sentuh ----------
  const touches = new Map(); // id -> {kind, x0, y0, x, y}
  const knob = document.getElementById('joyKnob'), base = document.getElementById('joyBase');
  canvas.addEventListener('pointerdown', e => {
    if (!active || e.pointerType !== 'touch') return;
    const r = canvas.getBoundingClientRect(), left = e.clientX - r.left < r.width * 0.45;
    touches.set(e.pointerId, { kind: left ? 'joy' : 'look', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY });
    if (left) { base.style.left = e.clientX - r.left + 'px'; base.style.top = e.clientY - r.top + 'px'; base.classList.add('on'); }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    const t = touches.get(e.pointerId); if (!t) return;
    if (t.kind === 'look') { P.yaw -= (e.clientX - t.x) * 0.006; P.pitch = THREE.MathUtils.clamp(P.pitch - (e.clientY - t.y) * 0.006, -1.5, 1.4); }
    t.x = e.clientX; t.y = e.clientY;
    if (t.kind === 'joy') {
      let dx = t.x - t.x0, dy = t.y - t.y0; const d = Math.hypot(dx, dy), m = 55;
      if (d > m) { dx *= m / d; dy *= m / d; }
      input.joy.x = dx / m; input.joy.y = dy / m;
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  });
  const endTouch = e => {
    const t = touches.get(e.pointerId); if (!t) return;
    if (t.kind === 'joy') { input.joy.x = input.joy.y = 0; knob.style.transform = ''; base.classList.remove('on'); }
    else if (e.type === 'pointerup' && Math.hypot(t.x - t.x0, t.y - t.y0) < 10 && enabled) selectAtAim(); // ketuk = pilih petak
    touches.delete(e.pointerId);
  };
  canvas.addEventListener('pointerup', endTouch); canvas.addEventListener('pointercancel', endTouch);
  const holdBtn = (id, key) => {
    const b = document.getElementById(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (enabled) key === 'whistle' ? pressWhistle() : (input[key] = true); b.classList.add('down'); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { input[key] = false; b.classList.remove('down'); });
  };
  holdBtn('whistleBtn', 'whistle'); holdBtn('revBtn', 'reverse');

  // ---------- tabrakan kendaraan (OBB vs kotak) ----------
  function corners(pos, h, w, l) {
    const f = V(Math.sin(h), 0, Math.cos(h)), r = V(Math.cos(h), 0, -Math.sin(h));
    const out = [];
    for (const a of [-1, 0, 1]) for (const b of [-1, 1]) out.push(pos.clone().addScaledVector(f, a * l / 2).addScaledVector(r, b * w / 2));
    return out;
  }
  function hits(pos, h, v, onRoute) {
    const T = TYPES[v.type], cs = corners(pos, h, T.w * 0.9, T.l * 0.9);
    for (const c of [...cs, pos]) if (Math.hypot(c.x - P.pos.x, c.z - P.pos.z) < 0.45) return 'player';
    // tiang listrik: cek di ruang lokal kendaraan (kotak + jari-jari tiang)
    const sn = Math.sin(h), cs_ = Math.cos(h);
    for (const p of ctx.poles || []) {
      const dx = p.x - pos.x, dz = p.z - pos.z;
      const lx = dx * cs_ - dz * sn, lz = dx * sn + dz * cs_;
      if (Math.abs(lx) < T.w * 0.45 + p.r && Math.abs(lz) < T.l * 0.45 + p.r) return 'pole';
    }
    // kendaraan yang sedang keluar: berhenti & tunggu, jangan tabrak
    for (const o of ctx.getLeaving?.() || []) {
      const oh = o.g.rotation.y, os = Math.sin(oh), oc = Math.cos(oh), OT = TYPES[o.type];
      for (const c of [...cs, pos]) {
        const dx = c.x - o.g.position.x, dz = c.z - o.g.position.z;
        if (Math.abs(dx * oc - dz * os) < OT.w / 2 + 0.2 && Math.abs(dx * os + dz * oc) < OT.l / 2 + 0.2) return 'wait';
      }
    }
    for (const c of cs) {
      if (c.z < LOT.z0 - 0.7 || (Math.abs(c.x) > 15 && c.z < 2) || Math.abs(c.x) > 26 || c.z > 7) return true; // tembok toko & batas
      if (!onRoute) for (const p of ctx.getParked()) {
        const [fw, fl] = dims(p), cx = p.target.x, cz = p.target.z;
        if (Math.abs(c.x - cx) < fw / 2 - 0.05 && Math.abs(c.z - cz) < fl / 2 - 0.05) return true;
      }
    }
    return false;
  }

  // ---------- rute rapi (BFS di grid lahan, lebar = lebar kendaraan) ----------
  const ROAD_Z = 3.4;
  function planPath(v, s) {
    const w = TYPES[v.type].w, C = LOT.cols, R = LOT.rows;
    const free = (ax, az) => {
      if (ax < 0 || ax + w > C || az < 0) return false;
      for (let i = ax; i < ax + w; i++) for (let j = az; j < az + w; j++) if (j < R && !ctx.isFree(i, j)) return false;
      return true;
    };
    const key = (a, b) => a * 100 + b, prev = new Map(), q = [];
    // mulai dari dalam petak tujuan, cari jalan keluar ke tepi depan lahan
    for (let ax = s.gx; ax <= s.gx + s.fw - w; ax++) for (let az = s.gz; az <= s.gz + s.fl - w; az++) { q.push([ax, az]); prev.set(key(ax, az), null); }
    let end = null;
    while (q.length) {
      const [ax, az] = q.shift();
      if (az >= R) { end = [ax, az]; break; }
      for (const [dx, dz] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
        const nx = ax + dx, nz = az + dz, k = key(nx, nz);
        if (nz > R || prev.has(k) || !free(nx, nz)) continue;
        prev.set(k, [ax, az]); q.push([nx, nz]);
      }
    }
    if (!end) return null;
    const cells = [];
    for (let c = end; c; c = prev.get(key(c[0], c[1]))) cells.push(c);
    const pts = cells.map(([ax, az]) => ({ x: LOT.x0 + ax + w / 2, z: LOT.z0 + az + w / 2 }));
    pts.unshift({ x: pts[0].x, z: ROAD_Z }); // dari jalan, sejajar kolom masuk
    // buang titik segaris supaya jalannya lurus-lurus
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = out[out.length - 1], b = pts[i], c = pts[i + 1];
      if ((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x) !== 0) out.push(b);
    }
    out.push(pts[pts.length - 1]);
    // titik pertama: mundur/maju di jalan dulu ke kolom masuk
    return [{ x: out[0].x, z: ROAD_Z }, ...out.slice(1)];
  }

  // ---------- update ----------
  const fwd = V(), right = V();
  function update(dt, t) {
    if (!active) return;
    // gerak pemain
    let mx = input.joy.x, mz = input.joy.y;
    if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
    if (keys.has('KeyA')) mx -= 1;
    if (keys.has('KeyD')) mx += 1;
    // panah kiri/kanan = putar badan
    if (enabled && keys.has('ArrowLeft')) P.yaw += 2.4 * dt;
    if (enabled && keys.has('ArrowRight')) P.yaw -= 2.4 * dt;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
    if (enabled) P.pos.addScaledVector(fwd, -mz * WALK * dt).addScaledVector(right, mx * WALK * dt);
    P.pos.x = THREE.MathUtils.clamp(P.pos.x, -14, 14); P.pos.z = THREE.MathUtils.clamp(P.pos.z, LOT.z0 - 0.6, 8.3);
    const moving = ml > 0.1 && enabled;
    P.bob += moving ? dt * 10 : 0;
    cam.position.set(P.pos.x, EYE + (moving ? Math.abs(Math.sin(P.bob)) * 0.05 : 0), P.pos.z);
    cam.rotation.set(P.pitch, P.yaw, 0);

    // tangan & peluit
    const blowing = input.whistle && enabled;
    hand.position.lerp(blowing ? HAND_BLOW : HAND_REST.clone().add(V(0, moving ? Math.sin(P.bob) * 0.015 : 0, 0)), Math.min(1, dt * 14));
    hand.rotation.set(blowing ? 0.55 : 0.1, blowing ? 0.35 : -0.2, blowing ? -0.2 : 0.1);
    if (blowing && !wasBlowing) whistle(); // bunyi sekali saat mulai tekan, tidak terus-terusan
    wasBlowing = blowing;

    // panggil kendaraan terdepan (hanya kalau petak sudah dikonfirmasi)
    if (blowing && !guided && spot?.ok) {
      const v = ctx.takeFront();
      if (v) {
        guided = v; v.auto = true; v.speed = 0; v.heading = v.g.rotation.y; stillT = 0; ctx.floatText(ctx.tr('fppCome'), v.g.position.clone().setY(2), 'honk');
        if (v.type !== spot.type) { const ns = pickSpot(spot.ax, spot.az, spot.r); spot = ns && { ...ns, ok: true }; }
      }
    }
    if (guided && spot?.ok && guided.planFor !== spot) { guided.path = planPath(guided, spot); guided.planFor = spot; }

    // kotak hijau + panah arah
    ghost.visible = arrow.visible = !!spot;
    if (spot) {
      ghost.scale.set(spot.fw, spot.fl, 1); ghost.position.set(spot.px, 0.04, spot.pz);
      ghost.material.color.set(spot.ok ? '#2f2' : '#9f9'); ghost.material.opacity = spot.ok ? 0.6 : 0.4;
      arrow.position.set(spot.px, 0.06, spot.pz); arrow.rotation.y = spot.r * Math.PI / 2;
    }
    bumpCd -= dt; terusCd -= dt;

    // titik yang dilihat
    ray.setFromCamera({ x: 0, y: 0 }, cam);
    const seen = ray.ray.intersectPlane(ground, aim) && aim.distanceTo(P.pos) < 30;

    if (guided) {
      const v = guided, T = TYPES[v.type];
      const wrap = a => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      // titik rute berikutnya
      const path = spot?.ok ? v.path : null;
      while (path?.length > 0 && Math.hypot(path[0].x - v.g.position.x, path[0].z - v.g.position.z) < 0.3) path.shift();
      const tgt = path?.length ? path[0] : spot?.ok ? { x: spot.px, z: spot.pz } : null;
      const diff = tgt ? wrap(Math.atan2(tgt.x - v.g.position.x, tgt.z - v.g.position.z) - v.heading) : 0;
      // pelan saat belok supaya tidak melebar
      // titik masuk di jalan ada di belakang kendaraan -> mundur lurus, bukan putar balik
      const backing = path?.length && path[0].z === ROAD_Z && Math.abs(diff) > Math.PI / 2;
      // sekali tiup peluit, kendaraan jalan sendiri sampai parkir (tidak perlu ditahan)
      const go = (blowing || v.auto) && enabled && !input.reverse;
      const want = go && !tgt ? 0 : go ? (backing ? -REV_SPEED : FWD_SPEED * Math.max(0.2, Math.cos(diff))) : input.reverse && enabled ? -REV_SPEED : 0;
      v.speed += THREE.MathUtils.clamp(want - v.speed, -dt * 7, dt * 5);

      if (spot?.ok && go && !path?.length) {
        const d = Math.hypot(spot.px - v.g.position.x, spot.pz - v.g.position.z);
        if (d < 1.3 || path) magnet = true; // rute habis = sudah di dalam petak, tinggal rapikan
      }
      if (magnet && spot) { // tarik lurus ke petak lalu parkir
        const th = spot.r * Math.PI / 2;
        const k = Math.min(1, dt * 7);
        v.g.position.x += (spot.px - v.g.position.x) * k; v.g.position.z += (spot.pz - v.g.position.z) * k;
        v.heading += wrap(th - v.heading) * k; v.speed = 0.5;
        if (Math.hypot(spot.px - v.g.position.x, spot.pz - v.g.position.z) < 0.06 && Math.abs(wrap(th - v.heading)) < 0.05) {
          v.rot = spot.r; v.heading = th; v.g.rotation.y = th; v.body.rotation.x = 0;
          const s = spot; ghost.visible = arrow.visible = false; guided = null; magnet = false; spot = null;
          ctx.parkVehicle(v, s.gx, s.gz);
        }
        if (guided) { v.g.rotation.y = v.heading; }
        return;
      }

      if (Math.abs(v.speed) > 0.03) {
        if (v.speed > 0 && tgt && !backing) v.heading += THREE.MathUtils.clamp(diff, -TURN * 1.6 * dt, TURN * 1.6 * dt); // setir mengikuti rute
        if (v.speed < 0 && backing) v.heading += THREE.MathUtils.clamp(wrap(diff - Math.PI), -TURN * dt, TURN * dt);
        const np = v.g.position.clone().add(V(Math.sin(v.heading), 0, Math.cos(v.heading)).multiplyScalar(v.speed * dt));
        const h = hits(np, v.heading, v, !!path); // di rute, mobil parkir lain sudah dihindari oleh rute
        if (h) {
          v.speed = 0;
          if (h !== 'wait' && bumpCd <= 0) {
            bumpCd = 1.2; honk(v.type); v.shake = 0.4;
            if (h === 'player') ctx.floatText(ctx.tr('fppToe'), v.g.position.clone().setY(2), 'flee'); else ctx.onBump(v);
          }
        } else v.g.position.copy(np);
        if (v.speed > 0.5 && terusCd <= 0) { terusCd = 1.1; ctx.floatText(ctx.tr('fppTerus'), v.g.position.clone().setY(2), 'honk'); }
      }
      v.g.position.y = 0;
      v.g.rotation.y = v.heading;
      v.body.rotation.x = -v.speed * 0.012; // menukik saat rem/gas
      if (v.shake > 0) { v.shake -= dt; v.body.position.x = Math.sin(t * 60) * 0.05; } else v.body.position.x = 0;

    } else magnet = false;
  }

  function toggleRot() { // R: ganti arah (hanya sebelum dikonfirmasi)
    if (spot?.ok) return;
    selRot = (selRot + 1) % 4;
    if (spot) spot = pickSpot(spot.ax, spot.az, selRot);
  }

  return { planPath, _pick(x, z) { spot = pickSpot(x, z, selRot); return spot; }, enter, exit, update, setEnabled, release, toggleRot, P, get guided() { return guided; }, get active() { return active; } };
}
