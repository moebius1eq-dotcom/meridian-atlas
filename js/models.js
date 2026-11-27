// Built-in massing models, generated from each project's `type`, `model` and `progress`.
// Solid = built so far, red ghost = still to build.
import * as THREE from 'three';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.88, ...o });
const M = {
  solid: std(0xf6f3ec),
  solid2: std(0xf6f3ec, { side: THREE.DoubleSide }),
  glass: std(0xcfd8da, { roughness: 0.3, metalness: 0.25 }),
  glass2: std(0xcfd8da, { roughness: 0.3, metalness: 0.25, side: THREE.DoubleSide }),
  dark: std(0xa39b8e),
  green: std(0xc9cfb4, { roughness: 1 }),
  water: std(0xbfccd0, { roughness: 0.35, metalness: 0.1 }),
  red: std(0xa9843f, { roughness: 0.45, metalness: 0.4 }),
  ghost: new THREE.MeshBasicMaterial({ color: 0xc8a96a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
};
const edge = new THREE.LineBasicMaterial({ color: 0x3a352e, transparent: true, opacity: 0.28 });
const ghostEdge = new THREE.LineBasicMaterial({ color: 0xa9843f, transparent: true, opacity: 0.55 });
const cableMat = new THREE.LineBasicMaterial({ color: 0x8d867a });

function add(g, geo, mat, x = 0, y = 0, z = 0, ry = 0) {
  const ghost = mat === M.ghost;
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = m.receiveShadow = !ghost;
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), ghost ? ghostEdge : edge));
  g.add(m);
  return m;
}
// box with its base at y
const box = (g, w, h, d, mat, x = 0, y = 0, z = 0, ry = 0) => add(g, new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, ry);
const pick = (built, mat) => (built ? mat : M.ghost);

function crane(g, x, y, z) {
  box(g, 0.16, 2.6, 0.16, M.red, x, y, z);
  box(g, 4, 0.1, 0.1, M.red, x + 1.1, y + 2.6, z);
}

function tower(g, p) {
  const { floors = 60, twist = 0, taper = 0.3, w = 4.4 } = p.model;
  const fh = 0.24, built = Math.round(floors * p.progress / 100);
  box(g, 8.5, 1, 8.5, M.solid);
  for (let i = 0; i < floors; i++) {
    const t = i / floors, s = w * (1 - taper * t * t);
    box(g, s, fh * 0.9, s, pick(i < built, i % 8 === 7 ? M.solid : M.glass), 0, 1 + i * fh, 0, THREE.MathUtils.degToRad(twist * i));
  }
  if (built < floors) {
    const coreH = 1 + Math.min(floors, built + 4) * fh;
    box(g, 1.3, coreH, 1.3, M.dark);
    crane(g, 0, coreH, 0);
  }
}

function bridge(g, p) {
  const L = 30, segs = 30, deckY = 2.6, prog = p.progress / 100, pylons = [-7, 7];
  box(g, 38, 0.06, 16, M.water);
  for (const x of [-17.5, 17.5]) box(g, 5, 1.7, 12, M.green, x);
  for (const px of pylons) {
    for (const pz of [-1.5, 1.5]) box(g, 0.6, 10.5, 0.6, M.solid, px, 0, pz);
    box(g, 0.5, 0.5, 3.6, M.solid, px, 2, 0); box(g, 0.5, 0.5, 3.6, M.solid, px, 10, 0);
  }
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const x = -L / 2 + (i + 0.5) * L / segs;
    const px = Math.abs(x + 7) < Math.abs(x - 7) ? -7 : 7, dist = Math.abs(x - px);
    const built = dist <= prog * 8.6;
    box(g, L / segs * 0.96, 0.35, 2.4, pick(built, M.solid), x, deckY, 0);
    if (built && dist > 1) for (const s of [-1, 1]) pts.push(px, 10.4, s * 1.5, x, deckY + 0.35, s * 1.15);
  }
  const cg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(cg, cableMat));
}

function stadium(g, p) {
  const prog = p.progress / 100, sz = 0.8, V = (x, y) => new THREE.Vector2(x, y);
  const bowl = add(g, new THREE.LatheGeometry([V(5.2, 0.15), V(8.6, 3.4), V(9.2, 3.4), V(9.4, 0)], 72), M.solid2);
  bowl.scale.z = sz;
  box(g, 7.4, 0.1, 4.7, M.green, 0, 0.02, 0);
  const roofDone = THREE.MathUtils.clamp((prog - 0.5) / 0.47, 0, 1) * Math.PI * 2, prof = [V(6.4, 4.4), V(9.9, 3.7)];
  if (roofDone > 0) add(g, new THREE.LatheGeometry(prof, 72, 0, roofDone), M.glass2).scale.z = sz;
  if (roofDone < Math.PI * 2) add(g, new THREE.LatheGeometry(prof, 72, roofDone, Math.PI * 2 - roofDone), M.ghost).scale.z = sz;
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2;
    box(g, 0.2, 3.7, 0.2, M.dark, Math.sin(a) * 9.75, 0, Math.cos(a) * 9.75 * sz);
  }
}

function terminal(g, p) {
  const done = Math.round(p.progress / 100 * 6);   // hall, roof, pier, pier, pier, tower
  box(g, 16, 1.7, 6, pick(done >= 1, M.glass));
  const roof = new THREE.PlaneGeometry(18, 7.8, 40, 1).rotateX(-Math.PI / 2), pos = roof.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, 0.45 * Math.sin(pos.getX(i) * 0.9) + 0.3);
  roof.computeVertexNormals();
  add(g, roof, pick(done >= 2, M.solid2), 0, 1.95, 0);
  [-6, 0, 6].forEach((x, i) => box(g, 1.7, 1.1, 9, pick(done >= 3 + i, M.solid), x, 0, 7.5));
  const t = pick(done >= 6, M.solid);
  add(g, new THREE.CylinderGeometry(0.45, 0.6, 6, 16), t, -10.5, 3, -5);
  add(g, new THREE.CylinderGeometry(1.1, 0.8, 0.9, 16), pick(done >= 6, M.glass), -10.5, 6.45, -5);
}

function campus(g, p) {
  const blocks = p.model.blocks || [[-4.5, -3.5, 5, 2.4, 4], [1.5, -4.5, 4, 3.8, 3], [5.5, 0.5, 3, 5.2, 5], [0, 4.5, 7, 1.9, 3], [-6, 2, 3, 3.1, 4]];
  const done = Math.round(p.progress / 100 * blocks.length);
  add(g, new THREE.CylinderGeometry(2.3, 2.3, 0.08, 40), M.green, 0, 0.04, 0);
  blocks.forEach(([x, z, w, h, d], i) => {
    const built = i < done;
    box(g, w, h, d, pick(built, i % 2 ? M.glass : M.solid), x, 0, z);
    if (built) box(g, w * 0.82, 0.12, d * 0.82, M.green, x, h, z);
  });
}

const BUILDERS = { tower, bridge, stadium, terminal, campus };

export function buildModel(p) {
  const g = new THREE.Group();
  (BUILDERS[p.type] || campus)(g, p);
  return g;
}
