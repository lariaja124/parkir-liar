// Aksesori tukang parkir, ditempel ke tulang (ikut animasi).
import * as THREE from 'three';

const toon = (c, e = 0) => new THREE.MeshToonMaterial({ color: c, emissive: c, emissiveIntensity: e });
const GOLD = () => toon('#f5c242', 0.25);
function m(geo, mat, x = 0, y = 0, z = 0, parent) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }

function kacamata() {
  const g = new THREE.Group(), black = toon('#111'), shine = toon('#5a7cff', 0.4);
  for (const s of [-1, 1]) {
    m(new THREE.BoxGeometry(0.12, 0.065, 0.025), black, s * 0.075, 0, 0, g);
    m(new THREE.BoxGeometry(0.03, 0.015, 0.005), shine, s * 0.095, 0.015, 0.014, g);
    const arm = m(new THREE.BoxGeometry(0.012, 0.012, 0.2), black, s * 0.135, 0.01, -0.1, g); arm.rotation.y = s * -0.12;
  }
  m(new THREE.BoxGeometry(0.04, 0.012, 0.015), black, 0, 0.015, 0, g);
  return g;
}
function kalung() {
  const g = new THREE.Group(), gold = GOLD();
  const ring = m(new THREE.TorusGeometry(0.15, 0.014, 6, 24), gold, 0, 0, 0, g); ring.rotation.x = Math.PI / 2 - 0.35;
  m(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16), gold, 0, -0.07, 0.14, g).rotation.x = Math.PI / 2 - 0.3;
  return g;
}
function caping() {
  const g = new THREE.Group();
  m(new THREE.ConeGeometry(0.42, 0.2, 18), toon('#d9b46a'), 0, 0, 0, g);
  m(new THREE.TorusGeometry(0.17, 0.018, 5, 18), toon('#8a5a2b'), 0, -0.06, 0, g).rotation.x = Math.PI / 2;
  return g;
}
function mahkota() {
  const g = new THREE.Group(), gold = GOLD(), gem = toon('#e3263a', 0.4);
  m(new THREE.CylinderGeometry(0.16, 0.15, 0.09, 20, 1, true), gold, 0, 0, 0, g).material.side = THREE.DoubleSide;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    m(new THREE.ConeGeometry(0.035, 0.1, 6), gold, Math.sin(a) * 0.15, 0.09, Math.cos(a) * 0.15, g);
    m(new THREE.SphereGeometry(0.022, 8, 6), gem, Math.sin(a) * 0.158, 0.005, Math.cos(a) * 0.158, g);
  }
  return g;
}

// posisi di ruang model tukang parkir (y ke atas, wajah menghadap +Z)
const DEFS = {
  kacamata: { make: kacamata, bone: 'head', pos: [0, 1.665, 0.2] },
  kalung:   { make: kalung,   bone: 'neck', pos: [0, 1.47, 0.03] },
  caping:   { make: caping,   bone: 'head', pos: [0, 1.86, -0.01] },
  mahkota:  { make: mahkota,  bone: 'head', pos: [0, 1.87, -0.01] },
};

export function buildAccessories(attendant) {
  attendant.updateMatrixWorld(true);
  const items = {};
  for (const [k, d] of Object.entries(DEFS)) {
    const bone = attendant.getObjectByName(d.bone);
    if (!bone) continue;
    const obj = d.make();
    // matriks target di dunia -> ubah ke ruang lokal tulang (pose bind)
    const world = new THREE.Matrix4().compose(attendant.localToWorld(new THREE.Vector3(...d.pos)), attendant.getWorldQuaternion(new THREE.Quaternion()), new THREE.Vector3(1, 1, 1));
    const local = bone.matrixWorld.clone().invert().multiply(world);
    local.decompose(obj.position, obj.quaternion, obj.scale);
    obj.visible = false;
    bone.add(obj);
    items[k] = obj;
  }
  return { set(worn) { for (const k in items) items[k].visible = worn.includes(k); } };
}
