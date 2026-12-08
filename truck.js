// Truk boks pengantar barang ke minimarket: dibuat dari kode (tanpa file .glb).
// Depan truk menghadap +Z, sama seperti model kendaraan lain.
import * as THREE from 'three';

export function makeTruckModel() {
  const g = new THREE.Group();
  const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.05 });
  const box = (w, h, l, c, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat(c));
    m.position.set(x, y, z); g.add(m); return m;
  };

  // sasis
  box(1.7, 0.25, 4.9, '#2b2b30', 0, 0.45, 0);
  // bak boks (putih) + garis warna minimarket
  box(1.85, 1.75, 3.3, '#f4f1ea', 0, 1.5, -0.75);
  box(1.87, 0.18, 3.32, '#e8352b', 0, 1.15, -0.75);
  box(1.87, 0.12, 3.32, '#ffc83d', 0, 1.33, -0.75);
  box(1.87, 0.1, 3.32, '#2462e0', 0, 0.98, -0.75);
  box(1.6, 1.5, 0.04, '#d9d5cc', 0, 1.5, -2.42);                // pintu belakang
  box(0.06, 1.4, 0.06, '#9a968c', 0, 1.5, -2.45);                // celah pintu
  // kabin (biru) + kaca + atap
  box(1.75, 1.25, 1.35, '#2f6fd6', 0, 1.15, 1.6);
  box(1.6, 0.55, 0.05, '#bfe3ff', 0, 1.45, 2.28);                // kaca depan
  [-1, 1].forEach(s => box(0.05, 0.45, 0.7, '#bfe3ff', s * 0.88, 1.45, 1.75)); // kaca samping
  box(1.77, 0.12, 1.37, '#245bb5', 0, 1.83, 1.6);
  box(1.8, 0.3, 0.12, '#1b2230', 0, 0.6, 2.32);                  // bumper
  [-0.65, 0.65].forEach(x => box(0.3, 0.16, 0.05, '#fff6c2', x, 0.85, 2.3)); // lampu depan
  [-0.7, 0.7].forEach(x => box(0.22, 0.14, 0.05, '#ff3b2f', x, 0.7, -2.42));  // lampu belakang
  [-1, 1].forEach(s => box(0.08, 0.18, 0.22, '#1b2230', s * 0.98, 1.5, 2.05)); // spion

  // roda
  const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 18);
  const hGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.34, 12);
  for (const z of [1.55, -1.3, -1.95]) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(wGeo, mat('#1c1c1f')); w.rotation.z = Math.PI / 2; w.position.set(s * 0.85, 0.42, z); g.add(w);
    const h = new THREE.Mesh(hGeo, mat('#b9bec7')); h.rotation.z = Math.PI / 2; h.position.set(s * 0.85, 0.42, z); g.add(h);
  }
  return g;
}
