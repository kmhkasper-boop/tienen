import * as THREE from '../vendor/three.module.js';

export const FIELD = { xMin: -5.4, xMax: 5.4, zMax: 15, goalHalfW: 1.5, goalH: 2.1, boxHalfW: 2.6, boxDepth: 2.6 };

function canvasTex(w, h, draw, repX = 1, repY = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repX, repY); t.anisotropy = 4;
  return t;
}
function rnd(a, b) { return a + Math.random() * (b - a); }

const texBrick = (base) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d9d0c0'; g.fillRect(0, 0, w, h);
  const bh = 16, bw = 48;
  for (let y = 0; y < h / bh; y++) for (let x = -1; x < w / bw + 1; x++) {
    const off = (y % 2) * bw / 2; const c = new THREE.Color(base); c.offsetHSL(rnd(-0.015, 0.015), rnd(-0.05, 0.05), rnd(-0.06, 0.05));
    g.fillStyle = '#' + c.getHexString(); g.fillRect(x * bw + off + 1.5, y * bh + 1.5, bw - 3, bh - 3);
  }
});
const texTiles = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#9c9890'; g.fillRect(0, 0, w, h);
  const s = 64;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 175 + rnd(-14, 12) | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(0,0,0,${rnd(0.02, 0.07)})`; g.fillRect(x * s + rnd(2, s - 4), y * s + rnd(2, s - 4), 2, 2); }
  }
});
const texAsphalt = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#5c6066'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = rnd(60, 125) | 0; g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
  g.strokeStyle = 'rgba(40,40,45,.35)'; g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { g.beginPath(); let x = rnd(0, w), y = rnd(0, h); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += rnd(-30, 30); y += rnd(-30, 30); g.lineTo(x, y); } g.stroke(); }
});
const texGarage = () => canvasTex(256, 180, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4AA89F'); gr.addColorStop(1, '#2E8F86');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { const y = i * h / 8; g.fillStyle = 'rgba(30,42,68,.22)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,241,214,.28)'; g.fillRect(0, y + 3, w, 2); }
  g.fillStyle = '#1E2A44'; g.fillRect(w / 2 - 18, h * 0.62, 36, 7);
});
const texBall = () => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#fafafa'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b1b1b';
  const spots = [[32, 30], [96, 30], [160, 30], [224, 30], [0, 92], [64, 92], [128, 92], [192, 92], [256, 92], [32, 128], [96, 128], [160, 128], [224, 128], [0, 0], [64, 0], [128, 0], [192, 0], [256, 0]];
  for (const [x, y] of spots) { g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 11); } g.fill(); }
  g.strokeStyle = '#555'; g.lineWidth = 1.2;
  for (const [x, y] of spots) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 13, y + Math.sin(a) * 11); g.lineTo(x + Math.cos(a) * 28, y + Math.sin(a) * 24); g.stroke(); }
});

const mats = {};
function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!mats[k]) mats[k] = new THREE.MeshLambertMaterial({ color, ...opts });
  return mats[k];
}
function box(w, h, d, m, x = 0, y = 0, z = 0, parent) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z);
  if (parent) parent.add(me); return me;
}
function tagOcclude(obj, list) {
  obj.traverse(m => { if (m.isMesh) { m.userData.occlude = true; if (list) list.push(m); } });
  return obj;
}

function roofGeo(w, d, h) { // driehoekig zadeldak, nok parallel aan x
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.lineTo(-d / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); return g;
}

function makeHouseRow(scene, side, opts) {
  // side: -1 links, +1 rechts; gevel kijkt naar het midden
  const colors = ['#9b4a33', '#8a3f2e', '#a8573a', '#7d4a3a', '#b0603f'];
  const doorCols = ['#1f5f8b', '#2e7d32', '#b23a48', '#f2c14e', '#3a3a3a', '#6a4c93'];
  const brickTexs = colors.map(c => texBrick(c));
  const x = side * 11.5;
  for (let i = 0; i < 6; i++) {
    const z = -2 + i * 6.2; const w = 6.2, d = 8, h = 6;
    const g = new THREE.Group(); g.position.set(x + side * d / 2 - side * 0.0, 0, z + w / 2);
    const bt = brickTexs[i % colors.length].clone(); bt.needsUpdate = true; bt.repeat.set(3, 3);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), new THREE.MeshLambertMaterial({ map: brickTexs[i % colors.length] }));
    brickTexs[i % colors.length].repeat.set(2.5, 2.5);
    wall.position.y = h / 2; wall.receiveShadow = true; g.add(wall);
    const roof = new THREE.Mesh(roofGeo(w + 0.3, d + 0.6, 3.2), mat(i % 2 ? '#4a3b36' : '#5b3a2e'));
    roof.rotation.y = Math.PI / 2; roof.position.y = h; g.add(roof);
    const fx = -side * (d / 2 + 0.02);
    // ramen
    const winM = mat('#9fc6e0', { emissive: '#22384a' });
    const frameM = mat('#f4f1ea');
    for (const [wy, wz, ww, wh] of [[1.6, -1.4, 2.2, 1.5], [4.2, -1.4, 2.0, 1.2], [4.2, 1.5, 1.6, 1.2]]) {
      box(0.08, wh + 0.2, ww + 0.2, frameM, fx, wy, wz, g);
      box(0.1, wh, ww, winM, fx - side * 0.01, wy, wz, g);
      box(0.12, 0.08, ww, frameM, fx - side * 0.02, wy, wz, g);
    }
    box(0.1, 2.2, 1.0, mat(doorCols[(i + (side > 0 ? 2 : 0)) % doorCols.length]), fx, 1.1, 1.5, g);
    box(0.12, 0.12, 0.12, mat('#d4af37'), fx - side * 0.05, 1.1, 1.85, g);
    // heg / tuintje
    const heg = box(0.9, 0.8, w - 1.4, mat('#3f7d3a'), fx - side * 1.0, 0.4, -0.3, g); heg.castShadow = true;
    scene.add(g); tagOcclude(g, scene.userData.occluders);
  }
}

function makeCar(color) {
  const g = new THREE.Group();
  const body = box(1.7, 0.6, 3.9, mat(color), 0, 0.55, 0, g); body.castShadow = true;
  const top = box(1.5, 0.55, 2.0, mat(color), 0, 1.12, -0.2, g); top.castShadow = true;
  const glass = mat('#2b3c4f', { emissive: '#0c1622' });
  box(1.52, 0.42, 0.05, glass, 0, 1.12, 0.81, g); box(1.52, 0.42, 0.05, glass, 0, 1.12, -1.21, g);
  box(1.53, 0.38, 1.7, glass, 0, 1.12, -0.2, g).scale.set(1, 1, 1);
  const wm = mat('#1c1c1c');
  for (const [x, z] of [[-0.8, 1.25], [0.8, 1.25], [-0.8, -1.25], [0.8, -1.25]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 12), wm); w.rotation.z = Math.PI / 2; w.position.set(x, 0.33, z); g.add(w);
  }
  box(0.3, 0.15, 0.05, mat('#fff7c2', { emissive: '#665' }), -0.55, 0.62, 1.96, g); box(0.3, 0.15, 0.05, mat('#fff7c2', { emissive: '#665' }), 0.55, 0.62, 1.96, g);
  box(0.3, 0.12, 0.05, mat('#c62828'), -0.6, 0.62, -1.96, g); box(0.3, 0.12, 0.05, mat('#c62828'), 0.6, 0.62, -1.96, g);
  return g;
}

function makeLamp() {
  const g = new THREE.Group(); const m = mat('#2f3a40');
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5, 8), m); p.position.y = 2.5; p.castShadow = true; g.add(p);
  const arm = box(0.08, 0.08, 1.0, m, 0, 4.95, 0.45, g);
  const head = box(0.35, 0.18, 0.55, m, 0, 4.88, 0.9, g);
  box(0.28, 0.04, 0.45, mat('#fff3b0', { emissive: '#bba450' }), 0, 4.78, 0.9, g);
  return g;
}

function makeTree() {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.4, 7), mat('#6b4a2f')); t.position.y = 1.2; t.castShadow = true; g.add(t);
  const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), mat('#4f8f3a', { flatShading: true })); c.position.y = 3.1; c.castShadow = true; g.add(c);
  const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 0), mat('#5fa046', { flatShading: true })); c2.position.set(0.5, 3.7, 0.3); g.add(c2);
  return g;
}

export function buildWorld(scene, quality) {
  scene.background = new THREE.Color('#9fd3f2');
  scene.fog = new THREE.Fog('#bfe3f6', 30, 75);
  const hemi = new THREE.HemisphereLight('#f3f7ff', '#7a6a55', 1.05); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d0', 1.85); sun.position.set(-8, 16, 14);
  const fill = new THREE.DirectionalLight('#b9d7ff', 0.35); fill.position.set(10, 6, -4); scene.add(fill);
  const rim = new THREE.DirectionalLight('#ffe0b0', 0.22); rim.position.set(0, 4, 18); scene.add(rim);
  if (quality.shadows) {
    sun.castShadow = true; sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    const sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 20; sc.bottom = -6; sc.near = 1; sc.far = 50;
    sun.shadow.bias = -0.0008; sun.target.position.set(0, 0, 6); scene.add(sun.target);
  }
  scene.add(sun);

  const occluders = []; scene.userData.occluders = occluders;
  // straat
  const asph = texAsphalt(); asph.repeat.set(5, 8);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 60), new THREE.MeshLambertMaterial({ map: asph }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 22); ground.receiveShadow = true; scene.add(ground);
  // stoepen
  const tt = texTiles(); tt.repeat.set(2, 30);
  for (const s of [-1, 1]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 60), new THREE.MeshLambertMaterial({ map: tt }));
    st.position.set(s * 9.8, 0.08, 22); st.receiveShadow = true; scene.add(st);
    const curb = box(0.2, 0.18, 60, mat('#b9b5ac'), s * 8.0, 0.09, 22, scene); curb.receiveShadow = true;
  }
  // stoep voor de garage
  const st2 = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.02, 2), new THREE.MeshLambertMaterial({ map: texTiles() }));
  st2.position.set(0, 0.01, -1); scene.add(st2);

  // krijtlijnen
  const chalk = new THREE.MeshBasicMaterial({ color: '#f4f4ee', transparent: true, opacity: 0.85 });
  const line = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.09, len), chalk);
    m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(x2 - x1, z2 - z1); m.position.set((x1 + x2) / 2, 0.012, (z1 + z2) / 2); scene.add(m);
  };
  const F = FIELD;
  line(F.xMin, 0.02, F.xMin, F.zMax); line(F.xMax, 0.02, F.xMax, F.zMax); line(F.xMin, F.zMax, F.xMax, F.zMax);
  line(-F.boxHalfW, 0.02, -F.boxHalfW, F.boxDepth); line(F.boxHalfW, 0.02, F.boxHalfW, F.boxDepth); line(-F.boxHalfW, F.boxDepth, F.boxHalfW, F.boxDepth);
  line(F.xMin, 0.05, F.xMax, 0.05);

  // het huis met de garage (doel)
  const goalHouse = new THREE.Group(); scene.add(goalHouse);
  const bt = texBrick('#A8412F'); bt.repeat.set(5, 2.5);
  const brickM = new THREE.MeshLambertMaterial({ map: bt });
  const wallL = box(8.5, 6, 6, brickM, -1.5 - 4.25, 3, -3, goalHouse); wallL.receiveShadow = true;
  const wallR = box(8.5, 6, 6, brickM, 1.5 + 4.25, 3, -3, goalHouse); wallR.receiveShadow = true;
  box(3.0, 6 - F.goalH, 6, brickM, 0, F.goalH + (6 - F.goalH) / 2, -3, goalHouse).receiveShadow = true;
  const roof = new THREE.Mesh(roofGeo(20, 6.6, 3.0), mat('#4a3b36')); roof.position.set(0, 6, -3); goalHouse.add(roof);
  // garagedeur iets verzonken
  const door = new THREE.Mesh(new THREE.PlaneGeometry(3.0, F.goalH), new THREE.MeshLambertMaterial({ map: texGarage() }));
  door.position.set(0, F.goalH / 2, -0.35); goalHouse.add(door);
  const sideM = mat('#cfc8bd');
  box(0.02, F.goalH, 0.35, sideM, -1.5, F.goalH / 2, -0.175, goalHouse); box(0.02, F.goalH, 0.35, sideM, 1.5, F.goalH / 2, -0.175, goalHouse);
  box(3.0, 0.02, 0.35, sideM, 0, F.goalH, -0.175, goalHouse);
  // witte "palen" geschilderd op de muur
  const paint = mat('#ffffff');
  box(0.14, F.goalH + 0.07, 0.04, paint, -1.57, (F.goalH + 0.07) / 2, 0.005, goalHouse); box(0.14, F.goalH + 0.07, 0.04, paint, 1.57, (F.goalH + 0.07) / 2, 0.005, goalHouse);
  box(3.28, 0.14, 0.04, paint, 0, F.goalH + 0.07, 0.005, goalHouse);
  // ramen boven + buurman-raam links
  const winM = mat('#9fc6e0', { emissive: '#22384a' }), frameM = mat('#f4f1ea');
  for (const wx of [-1.4, 1.4]) { box(1.8, 1.3, 0.06, frameM, wx, 4.1, 0.01, goalHouse); box(1.6, 1.1, 0.07, winM, wx, 4.1, 0.02, goalHouse); }
  box(1.9, 1.4, 0.02, mat('#1e2833'), -5.0, 1.75, 0.01, goalHouse);
  for (const [w, h, x, y] of [[2.1, 0.1, -5.0, 2.5], [2.1, 0.14, -5.0, 1.0], [0.1, 1.6, -6.0, 1.75], [0.1, 1.6, -4.0, 1.75]]) box(w, h, 0.08, frameM, x, y, 0.04, goalHouse);
  box(2.2, 0.08, 0.3, frameM, -5.0, 1.02, 0.12, goalHouse); // vensterbank
  // gordijntjes
  box(0.35, 1.3, 0.02, mat('#e9c46a'), -5.75, 1.78, 0.03, goalHouse); box(0.35, 1.3, 0.02, mat('#e9c46a'), -4.25, 1.78, 0.03, goalHouse);
  box(1.0, 2.2, 0.06, mat('#b23a48'), 4.6, 1.1, 0.01, goalHouse);
  box(0.12, 0.6, 0.06, mat('#444'), 3.4, 1.5, 0.03, goalHouse); // brievenbus

  // buurman in het raam
  const nb = new THREE.Group(); nb.position.set(-5.0, 1.06, 0.05); goalHouse.add(nb);
  const nbBody = box(0.9, 0.7, 0.4, mat('#6d8a4a'), 0, 0.35, 0, nb);
  const nbHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), mat('#f0c19a')); nbHead.position.y = 0.95; nb.add(nbHead);
  const bald = new THREE.Mesh(new THREE.SphereGeometry(0.265, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.35), mat('#d9d9d9')); bald.position.y = 0.95; nb.add(bald);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), mat('#111')); e.position.set(s * 0.09, 1.0, 0.23); nb.add(e); }
  const mous = box(0.22, 0.05, 0.05, mat('#ddd'), 0, 0.87, 0.25, nb);
  const nbArm = box(0.12, 0.55, 0.12, mat('#6d8a4a'), 0.42, 0.75, 0.1, nb); nbArm.geometry.translate(0, 0.25, 0);
  nb.visible = true;

  tagOcclude(goalHouse, occluders);

  // geparkeerde auto's, lantaarnpalen, bomen
  const carCols = ['#c0392b', '#2471a3', '#f1c40f', '#ecf0f1', '#27ae60', '#7f8c8d', '#e67e22'];
  let ci = 0;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    if (s < 0 && i === 1) continue;
    const c = makeCar(carCols[ci++ % carCols.length]); c.position.set(s * 6.9, 0, 4 + i * 6.5 + (s > 0 ? 2.5 : 0)); c.rotation.y = s > 0 ? Math.PI : 0; scene.add(c); tagOcclude(c, occluders);
  }
  const lamp = makeLamp(); lamp.position.set(-8.4, 0, 7.5); lamp.rotation.y = Math.PI / 2; scene.add(lamp); tagOcclude(lamp, occluders);
  const lamp2 = makeLamp(); lamp2.position.set(8.4, 0, 21); lamp2.rotation.y = -Math.PI / 2; scene.add(lamp2); tagOcclude(lamp2, occluders);
  for (const [x, z] of [[8.6, 4], [-8.6, 18], [8.6, 30], [-8.6, 31]]) { const t = makeTree(); t.position.set(x, 0, z); scene.add(t); tagOcclude(t, occluders); }
  // fiets tegen de gevel
  const fiets = new THREE.Group(); fiets.position.set(6.8, 0, 0.3);
  for (const fx of [-0.5, 0.5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 6, 16), mat('#222')); w.position.set(fx, 0.35, 0); fiets.add(w); }
  box(1.0, 0.05, 0.05, mat('#1a6fb5'), 0, 0.62, 0, fiets); box(0.05, 0.4, 0.05, mat('#1a6fb5'), 0.2, 0.45, 0, fiets);
  scene.add(fiets);

  // huizenrijen
  makeHouseRow(scene, -1); makeHouseRow(scene, 1);
  // overkant aan het eind van de straat (achter de camera)
  // huizen aan het eind van de straat (gevels richting het doel)
  const farCols = ['#a0583a', '#8c4a35', '#b0673f', '#94503a', '#a85f3f'];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group(); const w = 6.4; g.position.set(-12.8 + i * w, 0, 46);
    const t = texBrick(farCols[i]); t.repeat.set(2.5, 2.5);
    box(w, 6.5, 8, new THREE.MeshLambertMaterial({ map: t }), 0, 3.25, 4, g);
    const roof = new THREE.Mesh(roofGeo(w + 0.2, 8.6, 3.0), mat(i % 2 ? '#4a3b36' : '#5b3a2e')); roof.position.set(0, 6.5, 4); g.add(roof);
    const winM = mat('#9fc6e0', { emissive: '#22384a' }), frameM = mat('#f4f1ea');
    for (const [wx, wy, ww, wh] of [[-1.4, 1.6, 2.2, 1.5], [-1.4, 4.4, 2.0, 1.2], [1.6, 4.4, 1.6, 1.2]]) { box(ww + 0.2, wh + 0.2, 0.08, frameM, wx, wy, -0.02, g); box(ww, wh, 0.1, winM, wx, wy, -0.04, g); }
    box(1.0, 2.2, 0.1, mat(['#1f5f8b', '#2e7d32', '#b23a48', '#f2c14e', '#6a4c93'][i]), 1.6, 1.1, -0.03, g);
    scene.add(g); tagOcclude(g, occluders);
  }

  // wolken
  const cloudM = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#bbbbbb', flatShading: true });
  for (let i = 0; i < 7; i++) {
    const cg = new THREE.Group();
    for (let j = 0; j < 4; j++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(1.4, 2.4), 0), cloudM); s.position.set(j * 1.8 - 2.7, rnd(-0.3, 0.4), rnd(-0.5, 0.5)); cg.add(s); }
    cg.position.set(rnd(-30, 30), rnd(16, 24), rnd(-30, 10)); scene.add(cg);
  }

  // tweede doel (partijtje): pionnen + trui-paaltjes aan het eind van het veld
  const away = new THREE.Group(); away.position.set(0, 0, FIELD.zMax + 0.05); away.visible = false;
  const coneM = mat('#ff6b00'), coneW = mat('#ffffff'), postM = mat('#2a9d8f'), barM = mat('#e9c46a');
  function cone(x, z) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 8), coneM); c.position.set(x, 0.25, z); c.castShadow = true; away.add(c);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 6, 10), coneW); r.rotation.x = Math.PI / 2; r.position.set(x, 0.18, z); away.add(r);
  }
  cone(-FIELD.goalHalfW, 0.15); cone(FIELD.goalHalfW, 0.15);
  const postH = FIELD.goalH;
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, postH, 8), postM); p.position.set(s * FIELD.goalHalfW, postH / 2, 0); p.castShadow = true; away.add(p);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, FIELD.goalHalfW * 2 + 0.1, 8), barM); bar.rotation.z = Math.PI / 2; bar.position.set(0, postH, 0); away.add(bar);
  // 'truien' over de paaltjes
  for (const s of [-1, 1]) box(0.28, 0.35, 0.12, mat(s < 0 ? '#3a86ff' : '#e63946'), s * FIELD.goalHalfW, 0.55, 0.02, away);
  scene.add(away);

  return { neighbour: { group: nb, arm: nbArm, head: nbHead, body: nbBody }, door, sun, awayGoal: away, occluders };
}

export function makeBall() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), new THREE.MeshLambertMaterial({ map: texBall(), emissive: '#000000' }));
  m.castShadow = true;
  // gloed
  const gc = document.createElement('canvas'); gc.width = gc.height = 64; const g = gc.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(255,230,120,1)'); gr.addColorStop(0.4, 'rgba(255,190,40,.6)'); gr.addColorStop(1, 'rgba(255,160,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
  glow.scale.set(0.9, 0.9, 0.9); glow.visible = false; m.add(glow);
  // schaduwblob (altijd, ook zonder echte schaduwen)
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const s = sc.getContext('2d');
  const sg = s.createRadialGradient(32, 32, 2, 32, 32, 30); sg.addColorStop(0, 'rgba(0,0,0,.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); s.fillStyle = sg; s.fillRect(0, 0, 64, 64);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  // spoor
  const trailN = 14; const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(trailN * 3), 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.8 }));
  trail.frustumCulled = false; trail.visible = false;
  return { mesh: m, glow, blob, trail, trailN };
}

// ---------- Poppetjes ----------
export function makeCharacter(look) {
  const L = Object.assign({ skin: '#f0c19a', shirt: '#2a9d8f', shorts: '#264653', shoes: '#222', hair: '#4a2c1a', height: 1.0, hairStyle: 'short', extra: [] }, look);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body); body.scale.setScalar(L.height);
  const skinM = mat(L.skin), shirtM = mat(L.shirt), shortsM = mat(L.shorts), shoeM = mat(L.shoes), hairM = mat(L.hair);
  const hips = new THREE.Group(); hips.position.y = 0.82; body.add(hips);
  const legs = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.12, 0, 0); hips.add(pivot);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.42, 8), shortsM); thigh.position.y = -0.2; pivot.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.4; pivot.add(knee);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.38, 8), L.socks ? mat(L.socks) : skinM); shin.position.y = -0.19; knee.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.25), shoeM); shoe.position.set(0, -0.38, 0.05); knee.add(shoe);
    thigh.castShadow = shin.castShadow = shoe.castShadow = true;
    legs.push({ pivot, knee });
  }
  const torso = new THREE.Group(); hips.add(torso);
  const chestGeo = new THREE.CylinderGeometry(L.belly ? 0.24 : 0.2, L.belly ? 0.26 : 0.19, 0.55, 10);
  const chest = new THREE.Mesh(chestGeo, shirtM); chest.position.y = 0.3; chest.castShadow = true; torso.add(chest);
  if (L.number) {
    const nc = document.createElement('canvas'); nc.width = nc.height = 64; const g = nc.getContext('2d'); g.fillStyle = '#fff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText(L.number, 32, 48);
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(nc), transparent: true }));
    np.position.set(0, 0.33, -(L.belly ? 0.25 : 0.2)); np.rotation.y = Math.PI; torso.add(np);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.25, 0.52, 0); torso.add(sh);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.3, 7), shirtM); up.position.y = -0.14; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.29; sh.add(el);
    const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.27, 7), L.longSleeve ? shirtM : skinM); lo.position.y = -0.13; el.add(lo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), L.gloves ? mat(L.gloves) : skinM); hand.position.y = -0.29; el.add(hand);
    up.castShadow = lo.castShadow = true;
    sh.rotation.z = s * 0.12;
    arms.push({ sh, el, hand });
  }
  const neck = new THREE.Group(); neck.position.y = 0.6; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.2; neck.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skinM); skull.castShadow = true; head.add(skull);
  for (const s of [-1, 1]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), mat('#ffffff')); ew.position.set(s * 0.06, 0.03, 0.145); head.add(ew);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), mat('#1a1a1a')); ep.position.set(s * 0.06, 0.03, 0.178); head.add(ep);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), skinM); ear.position.set(s * 0.165, 0, 0); head.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(L.bigNose ? 0.045 : 0.03, 6, 6), mat(L.skin)); nose.position.set(0, -0.02, 0.175); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 4, 10, Math.PI), mat('#7a2b2b')); mouth.position.set(0, -0.07, 0.15); mouth.rotation.z = Math.PI; head.add(mouth);
  // haar & accessoires
  const hs = L.hairStyle;
  if (hs === 'short' || hs === 'ponytail' || hs === 'bun' || hs === 'curly' || hs === 'bunches' || hs === 'braid' || hs === 'bob') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.178, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairM); cap.rotation.x = -0.25; cap.position.y = 0.01; head.add(cap);
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairM); back.rotation.x = -1.2; head.add(back);
  }
  if (hs === 'braid') {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.022, 0.42, 7), hairM);
    br.position.set(0.12, -0.12, -0.08); br.rotation.z = -0.55; br.rotation.x = 0.35; head.add(br);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), hairM); tip.position.set(0.2, -0.3, -0.02); head.add(tip);
  }
  if (hs === 'bob') {
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 7), hairM);
      side.scale.set(0.7, 1.15, 0.85); side.position.set(s * 0.13, -0.02, 0.02); head.add(side);
    }
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.06), hairM); fringe.position.set(0, 0.08, 0.14); head.add(fringe);
  }
  if (hs === 'curly') for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const c = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), hairM); c.position.set(Math.cos(a) * 0.15, 0.1 + Math.sin(i) * 0.03, Math.sin(a) * 0.15 - 0.02); head.add(c); }
  if (hs === 'ponytail') { const p = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 7), hairM); p.position.set(0, 0.02, -0.22); p.rotation.x = 2.5; head.add(p); }
  if (hs === 'bun') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), hairM); b.position.set(0, 0.16, -0.09); head.add(b); }
  if (hs === 'bunches') {
    for (const s of [-1, 1]) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 7), hairM); bun.position.set(s * 0.16, 0.1, -0.02); head.add(bun);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 5, 8), mat(L.capColor || '#ff006e')); tie.position.set(s * 0.155, 0.06, 0); head.add(tie);
    }
  }
  if (hs === 'bald') { for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), hairM); t.position.set(s * 0.15, 0.02, -0.04); head.add(t); } }
  for (const e of L.extra) {
    if (e === 'moustache') { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.04), hairM); m.position.set(0, -0.045, 0.172); head.add(m); for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 4), hairM); t.position.set(s * 0.085, -0.055, 0.165); head.add(t); } }
    if (e === 'glasses') { const gm = mat('#222'); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 4, 12), gm); r.position.set(s * 0.06, 0.03, 0.18); head.add(r); } const br = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.008), gm); br.position.set(0, 0.035, 0.185); head.add(br); }
    if (e === 'capBack' || e === 'cap') { const cm = mat(L.capColor || '#c0392b'); const c = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), cm); c.position.y = 0.03; head.add(c); const v = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.14), cm); v.position.set(0, 0.06, e === 'cap' ? 0.2 : -0.2); head.add(v); }
    if (e === 'beanie') { const c = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(L.capColor || '#e9c46a')); c.position.y = 0.02; head.add(c); if (L.pom !== false) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), mat('#fff')); p.position.y = 0.21; head.add(p); } }
    if (e === 'headband') { const hb = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.022, 5, 18), mat(L.capColor || '#ffffff')); hb.rotation.x = Math.PI / 2 - 0.2; hb.position.y = 0.07; head.add(hb); }
    if (e === 'beard') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), hairM); b.position.set(0, -0.04, 0.05); head.add(b); }
    if (e === 'scarf') { const sc = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 6, 14), mat(L.capColor || '#e63946')); sc.rotation.x = Math.PI / 2; sc.position.y = 0.58; torso.add(sc); }
    if (e === 'hoodie') {
      const hm = mat(L.hoodie || L.shirt);
      const hoodBody = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.62, 10), hm); hoodBody.position.y = 0.28; torso.add(hoodBody);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hm);
      hood.position.set(0, 0.22, -0.05); head.add(hood);
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.08), hm); pouch.position.set(0, 0.12, 0.2); torso.add(pouch);
    }
    if (e === 'helmet') {
      const hm = mat(L.capColor || '#ff006e');
      const hel = new THREE.Mesh(new THREE.SphereGeometry(0.195, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hm);
      hel.position.y = 0.02; head.add(hel);
      const vis = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.08), hm); vis.position.set(0, 0.05, 0.16); head.add(vis);
    }
    if (e === 'backpack') {
      const pm = mat(L.pack || L.capColor || '#023047');
      const bp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.18), pm); bp.position.set(0, 0.32, -0.30); torso.add(bp);
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), mat('#F2B64A')); st.position.set(0, 0.16, -0.30); torso.add(st);
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), mat('#E8772E')); patch.position.set(0.07, 0.38, -0.40); torso.add(patch);
    }
    if (e === 'hijab') {
      const hm = mat(L.capColor || '#2E8F86');
      const wrapH = new THREE.Mesh(new THREE.SphereGeometry(0.195, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72), hm);
      wrapH.position.y = 0.01; head.add(wrapH);
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.28, 10, 1, true), hm);
      drape.position.set(0, -0.12, -0.06); head.add(drape);
    }
    if (e === 'blazer') {
      const bm = mat(L.blazer || '#1E2A44');
      const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.58, 10), bm); jacket.position.y = 0.28; torso.add(jacket);
      for (const sx of [-0.07, 0.07]) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), mat('#F2B64A')); btn.position.set(sx, 0.22, 0.22); torso.add(btn);
      }
    }
    if (e === 'wrap') {
      const wm = mat(L.wrap || L.capColor || '#e0b1cb');
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.22, 0.35, 10, 1, true), wm); w.position.y = 0.38; torso.add(w);
    }
    if (e === 'shades') {
      const gm = mat(L.capColor || '#d4af37');
      // zonnebril omhoog in het haar
      for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 4, 10), mat('#1a1a1a')); r.position.set(s * 0.055, 0.14, 0.08); r.rotation.x = -0.8; head.add(r); }
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.01), gm); br.position.set(0, 0.15, 0.08); head.add(br);
    }
    if (e === 'mittens') { /* handschoenen via L.gloves */ }
    if (e === 'oversized') { chest.scale.set(1.28, 1.15, 1.22); chest.position.y = 0.26; }
    if (e === 'laces') {
      const lm = mat(L.laces || '#80ed99');
      for (const leg of legs) {
        const lace = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.02), lm);
        lace.position.set(0, -0.48, 0.1); lace.rotation.x = 0.5; leg.knee.add(lace);
      }
    }
  }
  const c = { root, body, hips, torso, head, neck, legs, arms, look: L, anim: 'idle', at: 0, ad: 1, phase: Math.random() * 6, run: 0, extra: {} };
  return c;
}

// Pose-animatie. a = naam, t = tijd binnen anim (0..1 genormaliseerd)
export function animateCharacter(c, dt) {
  c.at += dt; c.phase += dt * (6 + c.run * 8);
  const p = Math.min(1, c.at / c.ad);
  const [lL, lR] = c.legs, [aL, aR] = c.arms;
  // reset
  let hipY = 0.82, torsoX = 0, torsoZ = 0, bodyRotX = 0, bodyRotZ = 0, bodyY = 0, bodyX = 0, headX = 0;
  let legLx = 0, legRx = 0, kneeL = 0, kneeR = 0, armLx = 0, armRx = 0, armLz = -0.12, armRz = 0.12, elL = 0, elR = 0;
  const sw = Math.sin(c.phase);
  const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const bump = x => Math.sin(Math.PI * Math.min(1, Math.max(0, x)));
  switch (c.anim) {
    case 'idle':
      legLx = 0; legRx = 0; armLx = Math.sin(c.phase * 0.3) * 0.05; armRx = -armLx; bodyY = Math.sin(c.phase * 0.5) * 0.008;
      if (c.run > 0.05) { const r = Math.min(1, c.run); legLx = sw * 0.8 * r; legRx = -sw * 0.8 * r; kneeL = Math.max(0, -sw) * 1.1 * r; kneeR = Math.max(0, sw) * 1.1 * r; armLx = -sw * 0.7 * r; armRx = sw * 0.7 * r; elL = elR = -0.8 * r; bodyY = Math.abs(sw) * 0.05 * r; torsoX = 0.15 * r; }
      break;
    case 'ready': // klaarstaan / keeperhouding
      kneeL = kneeR = 0.5; legLx = legRx = -0.35; hipY = 0.76; torsoX = 0.3; armLx = armRx = -0.6; armLz = -0.5; armRz = 0.5; elL = elR = -0.6;
      bodyY = Math.sin(c.phase * 0.8) * 0.01; break;
    case 'juggle': { const b = bump(p); legRx = -1.0 * b; kneeR = 0.9 * b; armLz = -0.5; armRz = 0.5; armLx = armRx = -0.2; break; }
    case 'kick': { // achterzwaai en trap
      const e1 = ease(Math.min(1, p / 0.35)), e2 = ease(Math.min(1, Math.max(0, (p - 0.35) / 0.3))), e3 = Math.max(0, (p - 0.7) / 0.3);
      legRx = p < 0.35 ? -0.9 * e1 : (-0.9 + 2.5 * e2) * (1 - e3) ;
      kneeR = p < 0.35 ? 1.4 * e1 : 1.4 * (1 - e2);
      armLx = p < 0.5 ? 0.7 * e1 : 0.7 * (1 - e3); armRx = -0.5 * e1 * (1 - e3); armLz = -0.7; torsoX = -0.2 * bump(p); break;
    }
    case 'pass': { legRx = -1.2 * bump(p); kneeR = 0.4 * bump(p); legRx -= 0.2; armLz = -0.6; armRz = 0.5; break; }
    case 'header': { const b = bump(p); bodyY = 0.45 * b; kneeL = kneeR = 0.8 * b; legLx = legRx = 0.3 * b; armLx = armRx = 0.7 * b; armLz = -0.6; armRz = 0.6; torsoX = p < 0.5 ? -0.5 * ease(p * 2) : -0.5 + 1.0 * ease((p - 0.5) * 2); headX = torsoX * 0.5; break; }
    case 'heel': { const b = bump(p); legRx = 1.3 * b; kneeR = 1.6 * b; torsoX = 0.25 * b; armLz = -0.6; armRz = 0.6; break; }
    case 'bicycle': { // omhaal: achterover, been omhoog
      const b = bump(p); bodyY = 0.9 * b; bodyRotX = -2.4 * ease(Math.min(1, p * 1.4)) * (p < 0.8 ? 1 : 1 - (p - 0.8) * 3);
      legRx = -2.2 * b; legLx = 0.8 * b; kneeL = 1.0 * b; armLz = -1.4 * b; armRz = 1.4 * b; break;
    }
    case 'dive': { // keeper duik, richting via c.extra.dir (-1 links/+1 rechts in eigen frame), 0 = omhoog
      const d = c.extra.dir || 0, b = ease(Math.min(1, p * 1.6));
      if (d === 0) { bodyY = 0.55 * bump(p); armLx = armRx = 2.9 * b; armLz = -0.3; armRz = 0.3; legLx = legRx = 0.2; kneeL = kneeR = 0.5 * bump(p); }
      else {
        bodyRotZ = -d * 1.25 * b; bodyX = d * 1.4 * b; bodyY = 0.5 * bump(Math.min(1, p * 1.2)) * (1 - b * 0.3);
        armLz = armRz = 0; armLx = armRx = 0; if (d > 0) { armRz = 2.8 * b; armLz = 2.2 * b; } else { armLz = -2.8 * b; armRz = -2.2 * b; }
        legLx = 0.2; legRx = -0.2;
      }
      break;
    }
    case 'catch': { armLx = armRx = -1.3; elL = elR = -0.9; armLz = -0.2; armRz = 0.2; torsoX = 0.35; kneeL = kneeR = 0.3; break; }
    case 'throw': { const b = bump(p); armRx = p < 0.5 ? 3.0 * ease(p * 2) : 3.0 - 2.5 * ease((p - 0.5) * 2); armLx = 1.0 * b; torsoX = -0.2 * b; break; }
    case 'cheer': { const b = Math.abs(Math.sin(c.at * 7)); bodyY = 0.25 * b; armLx = armRx = 2.8; armLz = -0.4 - 0.2 * b; armRz = 0.4 + 0.2 * b; kneeL = kneeR = 0.4 * (1 - b); break; }
    case 'sad': { torsoX = 0.45; headX = 0.5; armLx = armRx = 0.1; armLz = -0.05; armRz = 0.05; hipY = 0.8; break; }
    case 'bend': { // billenbrand: voorover gebogen
      torsoX = 1.25; headX = -0.6; legLx = legRx = -0.25; armLx = armRx = -1.2; elL = elR = -0.4; hipY = 0.8;
      if (c.extra.hit && c.at - c.extra.hit < 0.6) { const k = (c.at - c.extra.hit) / 0.6; bodyY = 0.35 * bump(k); torsoX = 1.25 - 1.0 * bump(k); armLx = armRx = 2.5 * bump(k); }
      break;
    }
    case 'walk': { legLx = sw * 0.5; legRx = -sw * 0.5; kneeL = Math.max(0, -sw) * 0.6; kneeR = Math.max(0, sw) * 0.6; armLx = -sw * 0.4; armRx = sw * 0.4; bodyY = Math.abs(sw) * 0.02; break; }
  }
  c.hips.position.y = hipY; c.body.position.y = bodyY; c.body.position.x = bodyX;
  c.body.rotation.x = bodyRotX; c.body.rotation.z = bodyRotZ;
  c.torso.rotation.x = torsoX; c.torso.rotation.z = torsoZ; c.head.rotation.x = headX;
  lL.pivot.rotation.x = -legLx; lR.pivot.rotation.x = -legRx; lL.knee.rotation.x = kneeL; lR.knee.rotation.x = kneeR;
  aL.sh.rotation.x = -armLx; aR.sh.rotation.x = -armRx; aL.sh.rotation.z = armLz; aR.sh.rotation.z = armRz; aL.el.rotation.x = elL; aR.el.rotation.x = elR;
}

export function setAnim(c, name, dur = 0.5) { c.anim = name; c.at = 0; c.ad = dur; }
