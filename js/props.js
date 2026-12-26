// Hand-built props for items with no suitable scanned model.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const steel = new THREE.MeshStandardMaterial({ color: '#c3c9cf', metalness: 0.95, roughness: 0.32 });
const rubber = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.92 });

function shadowed(group) {
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

function mesh(geo, mat, pos, rot) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  return m;
}

const tube = (points, radius, mat, closed = false) =>
  new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), 40, radius, 8, closed),
    mat
  );

// Moulded ABS hard hat: domed shell, crown ribs, brim with front peak, chin strap.
export function createHardHat() {
  const g = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: '#f2c200', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide });
  const profile = [[0.134, 0.018], [0.133, 0.045], [0.126, 0.074], [0.11, 0.1], [0.085, 0.121], [0.05, 0.135], [0.001, 0.14]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const dome = mesh(new THREE.LatheGeometry(profile, 40), shell);
  dome.scale.z = 1.14;
  g.add(dome);
  [-0.038, 0, 0.038].forEach((x) => {
    const top = x === 0 ? 0.146 : 0.14;
    g.add(tube([[x, 0.05, -0.146], [x, 0.112, -0.105], [x, top - 0.004, 0], [x, 0.112, 0.105], [x, 0.05, 0.146]], 0.0075, shell));
  });
  const brim = mesh(new THREE.TorusGeometry(0.14, 0.012, 8, 48), shell, [0, 0.018, 0], [Math.PI / 2, 0, 0]);
  brim.scale.set(1, 1.15, 0.6);
  g.add(brim);
  const peak = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.008, 32, 1, false, -Math.PI / 2, Math.PI), shell, [0, 0.018, 0.108]);
  peak.scale.z = 0.85;
  g.add(peak);
  g.add(tube([[-0.122, 0.03, 0], [-0.085, 0.008, 0.11], [0, 0.006, 0.19], [0.085, 0.008, 0.11], [0.122, 0.03, 0]], 0.004, rubber));
  return shadowed(g);
}

function webbingTexture(base) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      ctx.fillStyle = (x + y) % 8 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.1)';
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 1);
  return t;
}

// Flat woven strap following a path across a horizontal surface.
function strap(points, width, mat) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = 48;
  const pos = [];
  const uv = [];
  const index = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPoint(i / steps);
    const side = curve.getTangent(i / steps).cross(up).normalize().multiplyScalar(width / 2);
    pos.push(p.x - side.x, p.y, p.z - side.z, p.x + side.x, p.y, p.z + side.z);
    uv.push(i / steps, 0, i / steps, 1);
    if (i < steps) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function buckle(x, y, z, w = 0.048) {
  const g = new THREE.Group();
  [-1, 1].forEach((s) => {
    g.add(mesh(new THREE.BoxGeometry(w, 0.008, 0.007), steel, [0, 0, s * 0.017]));
    g.add(mesh(new THREE.BoxGeometry(0.007, 0.008, 0.04), steel, [s * (w / 2), 0, 0]));
  });
  g.add(mesh(new THREE.BoxGeometry(w, 0.006, 0.006), steel));
  g.position.set(x, y, z);
  return g;
}

// Full-body harness laid out flat: shoulder straps, chest strap, waist belt, leg loops, rear D-ring.
export function createHarness() {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ map: webbingTexture('#e3a80c'), roughness: 0.82, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ map: webbingTexture('#23272d'), roughness: 0.86, side: THREE.DoubleSide });
  [-1, 1].forEach((s) => {
    g.add(strap([[s * 0.025, 0.022, -0.27], [s * 0.105, 0.012, -0.2], [s * 0.085, 0.012, -0.05], [s * 0.07, 0.016, 0.07]], 0.038, yellow));
    g.add(strap([[s * 0.07, 0.01, 0.07], [s * 0.19, 0.01, 0.13], [s * 0.15, 0.01, 0.26], [s * 0.04, 0.01, 0.23], [s * 0.02, 0.01, 0.12], [s * 0.07, 0.012, 0.07]], 0.04, black));
    g.add(buckle(s * 0.095, 0.017, 0.25, 0.042));
  });
  g.add(strap([[-0.14, 0.018, -0.13], [0, 0.022, -0.12], [0.14, 0.018, -0.13]], 0.026, black));
  g.add(strap([[-0.18, 0.02, 0.05], [-0.06, 0.024, 0.075], [0.06, 0.024, 0.075], [0.18, 0.02, 0.05]], 0.07, black));
  g.add(buckle(0, 0.027, -0.121), buckle(0, 0.03, 0.074, 0.06));
  g.add(mesh(new RoundedBoxGeometry(0.07, 0.014, 0.075, 2, 0.006), rubber, [0, 0.022, -0.25]));
  g.add(mesh(new THREE.TorusGeometry(0.033, 0.0065, 8, 20), steel, [0, 0.032, -0.28], [Math.PI / 2, 0, 0]));
  return shadowed(g);
}

// Aluminium D-shaped carabiner with a screw gate on the +x side.
export function createCarabiner() {
  const g = new THREE.Group();
  g.add(tube([[0.028, 0.052, 0], [0, 0.066, 0], [-0.03, 0.048, 0], [-0.032, -0.03, 0], [-0.014, -0.062, 0], [0.018, -0.055, 0], [0.028, -0.03, 0]], 0.0085, steel));
  g.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.084, 10), steel, [0.028, 0.011, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.034, 14), steel, [0.028, 0.004, 0]));
  return g;
}

export function createTrafficCone() {
  const g = new THREE.Group();
  const orange = new THREE.MeshStandardMaterial({ color: '#e4520f', roughness: 0.55 });
  const white = new THREE.MeshStandardMaterial({ color: '#e9ecee', roughness: 0.3, metalness: 0.2 });
  const radius = (y) => 0.17 - (y / 0.72) * 0.14;
  [[0.04, 0.3, orange], [0.3, 0.44, white], [0.44, 0.52, orange], [0.52, 0.62, white], [0.62, 0.74, orange]].forEach(([y0, y1, mat]) => {
    g.add(mesh(new THREE.CylinderGeometry(radius(y1), radius(y0), y1 - y0, 24, 1, y1 < 0.73), mat, [0, (y0 + y1) / 2, 0]));
  });
  g.add(mesh(new RoundedBoxGeometry(0.42, 0.05, 0.42, 2, 0.015), rubber, [0, 0.025, 0]));
  return g;
}

function extrude(points, depth, mat, bevel = 0.04) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, mat);
}

// Water-filled plastic road barrier (水馬), length along x.
export function createWaterBarrier(color) {
  const g = new THREE.Group();
  const plastic = new THREE.MeshStandardMaterial({ color, roughness: 0.42 });
  const body = extrude([[-0.24, 0.03], [0.24, 0.03], [0.23, 0.2], [0.11, 0.34], [0.085, 0.84], [-0.085, 0.84], [-0.11, 0.34], [-0.23, 0.2]], 1.42, plastic, 0.025);
  body.rotation.y = Math.PI / 2;
  g.add(body);
  [-0.42, 0.42].forEach((x) => g.add(mesh(new RoundedBoxGeometry(0.34, 0.16, 0.232, 2, 0.04), rubber, [x, 0.58, 0])));
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12), plastic, [0, 0.89, 0]));
  return shadowed(g);
}

// Saloon / taxi (van = tall body), nose towards +z.
export function createCar(bodyColor, roofColor, van = false) {
  const g = new THREE.Group();
  const paint = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });
  const glass = new THREE.MeshStandardMaterial({ color: '#121a22', roughness: 0.06, metalness: 0.9 });
  const lower = extrude(
    [[-2.1, 0.34], [-1.72, 0.3], [-1.55, 0.62], [-1.05, 0.62], [-0.9, 0.3], [0.9, 0.3], [1.05, 0.62], [1.55, 0.62], [1.72, 0.3], [2.1, 0.36], [2.14, 0.72], [1.95, 0.88], [1.05, 1.0], [-1.6, 1.02], [-2.12, 0.9]],
    1.66, paint(bodyColor), 0.09
  );
  const cabinShape = van
    ? [[-2.08, 1.02], [1.35, 1.0], [0.95, 1.82], [-2.0, 1.86]]
    : [[-1.45, 1.02], [0.98, 1.0], [0.38, 1.46], [-0.82, 1.48]];
  const cabin = extrude(cabinShape, 1.46, glass, 0.07);
  const roofShape = van
    ? [[-2.02, 1.84], [0.97, 1.8], [0.88, 1.93], [-1.95, 1.96]]
    : [[-0.86, 1.46], [0.42, 1.44], [0.3, 1.53], [-0.74, 1.55]];
  const roof = extrude(roofShape, 1.5, paint(roofColor), 0.06);
  [lower, cabin, roof].forEach((part) => {
    part.rotation.y = -Math.PI / 2;
    g.add(part);
  });
  [-1, 1].forEach((side) => {
    [-1.3, 1.3].forEach((z) => {
      g.add(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 24), rubber, [side * 0.82, 0.32, z], [0, 0, Math.PI / 2]));
      g.add(mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.25, 16), steel, [side * 0.825, 0.32, z], [0, 0, Math.PI / 2]));
    });
    const lamp = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.2 });
    g.add(mesh(new THREE.BoxGeometry(0.34, 0.11, 0.05), lamp('#fff6d8'), [side * 0.55, 0.74, 2.2]));
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.12, 0.05), lamp('#a80f12'), [side * 0.58, 0.78, -2.2]));
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.11, 0.09), rubber, [side * 0.98, 1.08, 0.82]));
  });
  return shadowed(g);
}

// Guided-type fall arrester (rope grab) riding a vertical lifeline: rope runs along y, lever points to +z.
export function createFallArrester() {
  const g = new THREE.Group();
  const anodised = new THREE.MeshStandardMaterial({ color: '#d9480f', metalness: 0.55, roughness: 0.38 });
  const side = [[-0.034, -0.085], [0.03, -0.085], [0.048, -0.045], [0.048, 0.04], [0.022, 0.085], [-0.034, 0.085]];
  [-0.029, 0.029].forEach((x) => {
    const plate = extrude(side, 0.007, anodised, 0.003);
    plate.rotation.y = -Math.PI / 2;
    plate.position.x = x;
    g.add(plate);
    [[-0.022, 0.062], [-0.022, -0.062], [0.024, -0.004]].forEach(([z, y]) =>
      g.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12), steel, [x * 1.2, y, z], [0, 0, Math.PI / 2]))
    );
  });
  // Rope guides top and bottom, back spine, locking cam and the lever that carries the connector.
  [-0.07, 0.07].forEach((y) => g.add(mesh(new THREE.TorusGeometry(0.023, 0.007, 8, 20), steel, [0, y, 0], [Math.PI / 2, 0, 0])));
  g.add(mesh(new THREE.BoxGeometry(0.052, 0.15, 0.008), steel, [0, 0, -0.03]));
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 16), steel, [0, -0.004, 0.026], [0, 0, Math.PI / 2]));
  g.add(mesh(new RoundedBoxGeometry(0.018, 0.022, 0.085, 2, 0.006), steel, [0, -0.022, 0.062], [0.38, 0, 0]));
  g.add(mesh(new THREE.TorusGeometry(0.022, 0.0065, 8, 20), steel, [0, -0.045, 0.112], [0, Math.PI / 2, 0]));

  // "UP" marking on both faces so it cannot be fitted upside down.
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 64, 128);
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('▲', 32, 46);
  ctx.fillText('UP', 32, 84);
  const label = new THREE.CanvasTexture(c);
  label.colorSpace = THREE.SRGBColorSpace;
  [-1, 1].forEach((s) =>
    g.add(mesh(new THREE.PlaneGeometry(0.034, 0.068), new THREE.MeshStandardMaterial({ map: label, roughness: 0.5 }), [s * 0.0362, 0.022, 0.006], [0, (s * Math.PI) / 2, 0]))
  );
  return shadowed(g);
}