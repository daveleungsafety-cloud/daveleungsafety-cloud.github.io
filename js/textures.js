import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Authentic Hong Kong aged exterior mosaic tiles + weathered concrete
export function createBuildingTileTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8c3b6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tile grid (classic HK residential/commercial wall)
  const tileW = 32;
  const tileH = 16;
  for (let y = 0; y < 512; y += tileH) {
    for (let x = 0; x < 512; x += tileW) {
      const shade = 188 + Math.floor((Math.random() - 0.5) * 24);
      const warm = Math.floor((Math.random() - 0.5) * 10);
      ctx.fillStyle = `rgb(${shade + warm}, ${shade + Math.floor(warm * 0.4)}, ${shade - 10})`;
      ctx.fillRect(x + 1, y + 1, tileW - 2, tileH - 2);
    }
  }

  // Weathering rain streaks & grime
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * 512;
    const w = 8 + Math.random() * 34;
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, 'rgba(65, 62, 54, 0.14)');
    grad.addColorStop(0.5, 'rgba(70, 66, 58, 0.03)');
    grad.addColorStop(1, 'rgba(55, 52, 46, 0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, w, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Weathered concrete texture for parapet, beams, and city buildings
export function createConcreteTexture(base = '#9a9d9e', repeatX = 2, repeatY = 2) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.random() > 0.5 ? 255 : 30;
    ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.06})`;
    ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }

  // Faint formwork lines
  ctx.strokeStyle = 'rgba(40,40,40,0.08)';
  ctx.lineWidth = 2;
  for (let y = 64; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Weathered bamboo culm: one internode per tile, node ring at the tile edges.
export function createBambooTexture() {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a89563';
  ctx.fillRect(0, 0, 256, 512);

  // Sun-bleached, greenish and mouldy blotches
  const tints = ['120,122,62', '204,184,128', '92,72,40', '150,128,72', '70,64,48'];
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 512;
    ctx.fillStyle = `rgba(${tints[i % tints.length]},${0.05 + Math.random() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + Math.random() * 16, 10 + Math.random() * 60, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine longitudinal fibres
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(232,215,165,0.16)' : 'rgba(52,38,16,0.18)';
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 1, 14 + Math.random() * 120);
  }
  // Dark speckles
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(40,30,18,${Math.random() * 0.35})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 1 + Math.random() * 2, 1 + Math.random() * 3);
  }
  // Node: pale waxy band + dark scar, split across the top and bottom edges
  for (const edge of [0, 512]) {
    const band = ctx.createLinearGradient(0, edge - 26, 0, edge + 26);
    band.addColorStop(0, 'rgba(70,52,26,0)');
    band.addColorStop(0.3, 'rgba(70,52,26,0.55)');
    band.addColorStop(0.5, 'rgba(48,34,16,0.92)');
    band.addColorStop(0.62, 'rgba(222,208,164,0.8)');
    band.addColorStop(1, 'rgba(222,208,164,0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, edge - 26, 256, 52);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
// Timber scaffold plank texture
export function createWoodPlankTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9c7853';
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 256;
    const h = 1 + Math.random() * 4;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(65,42,20,0.22)' : 'rgba(220,185,135,0.16)';
    ctx.fillRect(0, y, 512, h);
  }
  // Dust & cement smudges
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = 'rgba(200,198,188,0.12)';
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 256, 12 + Math.random() * 24, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Translucent green Hong Kong construction scaffold safety mesh
export function createSafetyNetTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(22, 118, 66, 0.32)';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(18, 92, 52, 0.85)';
  ctx.lineWidth = 2;
  const step = 12;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  // Reinforcement ribbon lines
  ctx.fillStyle = 'rgba(26, 148, 82, 0.72)';
  ctx.fillRect(0, 124, 256, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// High-contrast yellow/black hazard stripe texture
export function createHazardStripeTexture() {
  const c = makeCanvas(256, 64);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5b301';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#181c20';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x - 16, 64);
    ctx.lineTo(x - 40, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Surrounding Hong Kong high-rise tower facade texture
export function createCityTowerTexture(seed = 1) {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');
  const palettes = [
    ['#d4cfc5', '#425163'],
    ['#b8c2cc', '#334155'],
    ['#d9cbbd', '#475569'],
    ['#c9d1d4', '#384654'],
  ];
  const [wall, win] = palettes[seed % palettes.length];
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 256, 512);

  // Floors & windows
  const cols = 6;
  const rows = 20;
  const padX = 8;
  const padY = 6;
  const wW = (256 - padX * (cols + 1)) / cols;
  const wH = (512 - padY * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = padX + col * (wW + padX);
      const y = padY + r * (wH + padY);
      const lit = Math.random() > 0.84;
      ctx.fillStyle = lit ? '#e2d8a8' : win;
      ctx.fillRect(x, y, wW, wH);
      // AC unit box
      if (Math.random() > 0.45) {
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(x + wW * 0.65, y + wH * 0.65, wW * 0.35, wH * 0.38);
      }
    }
    // Horizontal floor slab line
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, padY + r * (wH + padY) - 3, 256, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// HK Asphalt Road with lane markings
export function createRoadTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const v = 40 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgba(${v},${v},${v},0.25)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.fillStyle = '#e2e8f0';
  for (let y = 0; y < 512; y += 96) {
    ctx.fillRect(250, y + 12, 12, 52);
  }
  // Yellow HK curb lines
  ctx.fillStyle = '#eab308';
  ctx.fillRect(24, 0, 10, 512);
  ctx.fillRect(478, 0, 10, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Hong Kong construction warning signboard
export function createSafetySignTexture(line1, line2, bg = '#f5b301', fg = '#111820') {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(line1, 256, 114, 456); // squeeze long titles inside the border
  ctx.font = 'bold 34px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(line2, 256, 184, 456);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
