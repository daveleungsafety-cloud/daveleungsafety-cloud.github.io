// Hong Kong street around the site: road parallel to the facade, pavements,
// shopfronts and blocks of buildings so no bare ground is visible from the deck.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Fixed seed: every trainee sees the same street.
let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Box whose UVs repeat every tileW x tileH metres on the walls.
function wallBox(w, h, d, x, y, z, tileW = 10, tileH = 11) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const spans = [d, d, w, w, w, w];
  for (let i = 0; i < uv.count; i++) {
    const span = spans[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(span / tileW)), uv.getY(i) * Math.max(1, Math.round(h / tileH)));
  }
  geo.translate(x, y, z);
  return geo;
}

function flat(w, d, x, y, z) {
  return new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z);
}

const SHOPS = [
  ['榮記茶餐廳', '#a81c1c'], ['興隆五金', '#14532d'], ['康寧藥房', '#0f5e9c'], ['祥發麵家', '#7c2d12'],
  ['好景士多', '#b45309'], ['永安建材', '#1e3a8a'], ['美味燒臘', '#991b1b'], ['順利找換', '#374151'],
];

function shopTexture() {
  return canvasTexture(2048, 256, (ctx, w, h) => {
    const bay = w / SHOPS.length;
    SHOPS.forEach(([name, color], i) => {
      const x = i * bay;
      ctx.fillStyle = '#8d8a83';
      ctx.fillRect(x, 0, bay, h);
      ctx.fillStyle = color;
      ctx.fillRect(x + 8, 14, bay - 16, 70);
      ctx.fillStyle = '#fff7e0';
      ctx.font = 'bold 40px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, x + bay / 2, 50);
      if (i % 3 === 2) {
        ctx.fillStyle = '#9aa0a6';
        ctx.fillRect(x + 14, 96, bay - 28, h - 100);
        ctx.strokeStyle = '#6b7076';
        for (let y = 104; y < h - 4; y += 11) ctx.strokeRect(x + 14, y, bay - 28, 1);
      } else {
        ctx.fillStyle = '#243441';
        ctx.fillRect(x + 14, 96, bay - 28, h - 100);
        ctx.fillStyle = 'rgba(255,226,160,0.55)';
        ctx.fillRect(x + 22, 108, bay * 0.45, h - 130);
        ctx.strokeStyle = '#cfd4d8';
        ctx.lineWidth = 5;
        ctx.strokeRect(x + bay * 0.62, 100, bay * 0.28, h - 100);
        ctx.lineWidth = 1;
      }
    });
  });
}

export function buildCity(siteGroup) {
  const city = new THREE.Group();
  siteGroup.add(city);
  const add = (geos, material, receive = false) => {
    if (!geos.length) return null;
    const mesh = new THREE.Mesh(mergeGeometries(geos), material);
    mesh.receiveShadow = receive;
    city.add(mesh);
    return mesh;
  };
  const std = (params) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...params });

  // --- Ground: concrete lots and back lanes, never bare earth ---
  const lotTex = canvasTexture(512, 512, (ctx, w) => {
    ctx.fillStyle = '#77797a';
    ctx.fillRect(0, 0, w, w);
    for (let i = 0; i < 5000; i++) {
      const g = 90 + Math.floor(rand() * 60);
      ctx.fillStyle = `rgba(${g},${g},${g},0.35)`;
      ctx.fillRect(rand() * w, rand() * w, 3, 3);
    }
    ctx.strokeStyle = 'rgba(40,40,40,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, w, w);
  });
  lotTex.repeat.set(75, 75);
  add([flat(600, 600, 0, -0.06, 0)], std({ map: lotTex }), true);

  // --- Road (z = 7..18), two lanes, parallel to the facade ---
  const roadTex = canvasTexture(1024, 1024, (ctx) => {
    ctx.fillStyle = '#45474a';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 16000; i++) {
      const g = 50 + Math.floor(rand() * 70);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(rand() * 1024, rand() * 1024, 3, 3);
    }
    ctx.fillStyle = 'rgba(232,232,226,0.85)';
    for (let y = 0; y < 1024; y += 256) ctx.fillRect(500, y + 40, 22, 140);
    ctx.fillStyle = 'rgba(214,168,20,0.9)';
    [34, 62, 950, 978].forEach((x) => ctx.fillRect(x, 0, 14, 1024));
  });
  roadTex.repeat.set(1, 20);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 300).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0, 12.5),
    std({ map: roadTex, roughness: 0.86 })
  );
  road.receiveShadow = true;
  city.add(road);

  // --- Pavements, kerbs and street furniture ---
  const paveTex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#b9b3a8';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 4; x++) {
      for (let y = 0; y < 4; y++) {
        const g = 168 + Math.floor(rand() * 26);
        ctx.fillStyle = `rgb(${g + 8},${g + 2},${g - 8})`;
        ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      }
    }
  });
  const paveMat = std({ map: paveTex, color: '#c4c4c4' });
  const pave = (d, z) => {
    const geo = flat(300, d, 0, 0.02, z);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 150, uv.getY(i) * (d / 2));
    return geo;
  };
  add([pave(4.2, 4.9), pave(4, 20)], paveMat, true);
  add(
    [7, 18].map((z) => new THREE.BoxGeometry(300, 0.16, 0.22).translate(0, 0.06, z)),
    std({ color: '#cfccc4' })
  );
  const poles = [];
  const lamps = [];
  const trunks = [];
  const leaves = [];
  for (let x = -66; x <= 66; x += 22) {
    poles.push(new THREE.CylinderGeometry(0.09, 0.12, 7, 8).translate(x, 3.5, 18.6));
    poles.push(new THREE.BoxGeometry(0.1, 0.1, 1.6).translate(x, 6.95, 17.9));
    lamps.push(new THREE.BoxGeometry(0.45, 0.16, 0.8).translate(x, 6.9, 17.1));
    trunks.push(new THREE.CylinderGeometry(0.13, 0.18, 2.4, 7).translate(x + 11, 1.2, 19));
    leaves.push(new THREE.IcosahedronGeometry(1.35, 1).scale(1, 0.8, 1).translate(x + 11, 3.1, 19));
  }
  add(poles, std({ color: '#6b7280', metalness: 0.6, roughness: 0.5 }));
  add(lamps, std({ color: '#e5e7eb' }));
  add(trunks, std({ color: '#6b4f35' }));
  add(leaves, std({ color: '#3f6b35', flatShading: true }));

  // --- Buildings ---
  // One photographed facade, repainted in the faded colours common on old blocks.
  const materials = ['#e8e4dc', '#e9c9b4', '#c9ddd0', '#cbd5e6', '#efe0b8'].map((color) => std({ color }));
  new THREE.TextureLoader().load('./assets/hk_neighbor_facade.jpg', (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    materials.forEach((m) => {
      m.map = tex;
      m.needsUpdate = true;
    });
  });
  const walls = materials.map(() => []);
  const roofs = [];
  const tanks = [];
  const shopFronts = [];

  const building = (x, z, w, d, h, style) => {
    walls[style].push(wallBox(w, h, d, x, h / 2, z));
    roofs.push(flat(w, d, x, h + 0.02, z));
    tanks.push(new THREE.BoxGeometry(w * 0.3, 1.6, d * 0.3).translate(x + (rand() - 0.5) * w * 0.4, h + 0.8, z + (rand() - 0.5) * d * 0.4));
  };
  const shopFront = (width, x, z, rotY) => {
    const geo = new THREE.PlaneGeometry(width, 3.4);
    const uv = geo.attributes.uv;
    const offset = Math.floor(rand() * SHOPS.length) / SHOPS.length;
    for (let i = 0; i < uv.count; i++) uv.setX(i, offset + uv.getX(i) * (width / 24));
    shopFronts.push(geo.rotateY(rotY).translate(x, 1.7, z));
  };

  // Keep the tower crane's lot (and the named flanking towers) clear.
  const reserved = [
    [9, 23, 22, 34],
    [-31.5, -16.5, -13, 1], [16.5, 31.5, -13, 1],
    [-36, -20, 24, 40], [20, 36, 24, 40],
  ];
  const isFree = (x0, x1, z0, z1) => !reserved.some(([a, b, c, d]) => x1 > a && x0 < b && z1 > c && z0 < d);

  // Rows of blocks: across the street, then further back on both sides of the site.
  const rows = [
    { z: 28, d: 12, minH: 12, maxH: 30, front: true },
    { z: 43, d: 14, minH: 20, maxH: 44 },
    { z: 60, d: 15, minH: 24, maxH: 52 },
    { z: 79, d: 16, minH: 26, maxH: 58 },
    { z: 100, d: 18, minH: 28, maxH: 60 },
    { z: -22, d: 14, minH: 20, maxH: 46 },
    { z: -40, d: 14, minH: 24, maxH: 52 },
    { z: -60, d: 16, minH: 26, maxH: 58 },
    { z: -82, d: 18, minH: 28, maxH: 60 },
  ];
  rows.forEach((row) => {
    let x = -120 - rand() * 6;
    while (x < 120) {
      const w = 7 + rand() * 7;
      const h = row.minH + rand() * (row.maxH - row.minH);
      if (isFree(x, x + w, row.z - row.d / 2, row.z + row.d / 2)) {
        building(x + w / 2, row.z, w - 0.25, row.d, h, Math.floor(rand() * materials.length));
        if (row.front) shopFront(w - 0.25, x + w / 2, row.z - row.d / 2 - 0.03, Math.PI);
      }
      x += w;
    }
  });

  // Either side of the site building: low tong lau, then more blocks outwards.
  [-1, 1].forEach((side) => {
    building(side * 13, -5.5, 6.6, 9, side < 0 ? 12 : 9.5, side < 0 ? 1 : 2);
    shopFront(6.6, side * 13, -0.97, 0);
    for (let x = 39; x < 120; x += 13) {
      building(side * x, -5, 11.5, 11, 14 + rand() * 30, Math.floor(rand() * materials.length));
      shopFront(11.5, side * x, 0.53, 0);
    }
  });

  // Close both ends of the street.
  [-1, 1].forEach((side) => {
    building(side * 131, 13, 20, 44, side < 0 ? 40 : 34, side < 0 ? 3 : 4);
  });

  walls.forEach((geos, i) => add(geos, materials[i]));
  add(roofs, std({ color: '#8b8d8f' }));
  add(tanks, std({ color: '#a3a19b' }));
  add(shopFronts, std({ map: shopTexture(), roughness: 0.7 }));

  // Crane lot across the street, fenced like a real site.
  add([flat(13.5, 11.5, 16, 0.03, 28)], std({ color: '#8a7a62' }), true);
  add(
    [new THREE.BoxGeometry(13.6, 2.4, 0.15).translate(16, 1.2, 22.2)],
    std({ color: '#2f6b4f', roughness: 0.6 })
  );
  return city;
}
