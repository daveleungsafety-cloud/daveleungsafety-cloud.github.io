import * as THREE from 'three';
import {
  createBuildingTileTexture,
  createConcreteTexture,
  createCityTowerTexture,
  createHazardStripeTexture,
  createSafetySignTexture,
} from './textures.js';
import { applyPbr, mountModel } from './assets.js';
import { createTrafficCone, createWaterBarrier, createCar } from './props.js';
import { buildCity } from './cityBuilder.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function buildHongKongSite(scene, renderer) {
  const siteGroup = new THREE.Group();
  scene.add(siteGroup);

  const texLoader = new THREE.TextureLoader();
  const pmrem = renderer ? new THREE.PMREMGenerator(renderer) : null;
  let normalBg = new THREE.Color('#8ec5ef');
  let stormBg = new THREE.Color('#2c3a47');

  texLoader.load(
    './assets/hk_sky_panorama.jpg',
    (panoTex) => {
      panoTex.mapping = THREE.EquirectangularReflectionMapping;
      panoTex.colorSpace = THREE.SRGBColorSpace;
      normalBg = panoTex;
      scene.background = panoTex;
      if (pmrem) {
        const envRT = pmrem.fromEquirectangular(panoTex);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 0.72;
        pmrem.dispose();
      }
    },
    undefined,
    () => {
      scene.background = normalBg;
    }
  );

  scene.fog = new THREE.Fog('#c6d9e8', 58, 220);

  // --- Daylight / Storm Dynamic Lighting ---
  const hemi = new THREE.HemisphereLight('#d6ecff', '#7d776e', 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff4de', 2.25);
  sun.position.set(22, 46, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 110;
  sun.shadow.camera.left = -24;
  sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 38;
  sun.shadow.camera.bottom = -14;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);

  const fill = new THREE.DirectionalLight('#a6c9eb', 0.55);
  fill.position.set(-18, 20, 14);
  scene.add(fill);

  // --- 3D Falling Storm Rain System (for Step 10 Sudden Thunderstorm!) ---
  const rainCount = 480;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainCount * 6); // line segments
  for (let i = 0; i < rainCount; i++) {
    const x = (Math.random() - 0.5) * 16;
    const y = 14 + Math.random() * 14;
    const z = -1.5 + Math.random() * 8;
    rainPos[i * 6 + 0] = x;
    rainPos[i * 6 + 1] = y;
    rainPos[i * 6 + 2] = z;
    rainPos[i * 6 + 3] = x - 0.14;
    rainPos[i * 6 + 4] = y - 0.55;
    rainPos[i * 6 + 5] = z + 0.08;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: '#cbd5e1',
    transparent: true,
    opacity: 0.58,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  scene.add(rainLines);

  let stormActive = false;
  let lightningTimer = 0;

  // --- Ground / Street Level (y = 0) ---
  buildCity(siteGroup);

  // Hoarding Fence, Water Barriers & Traffic Cones
  const hoardingMat = new THREE.MeshStandardMaterial({ color: '#1b4a88', roughness: 0.6 });
  applyPbr(hoardingMat, 'metal_plate', { repeat: [10, 1.2], color: '#7fb4ff', metalness: 0.05 });
  const stripeTex = createHazardStripeTexture();
  const stripeMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.5 });
  const hoarding = new THREE.Mesh(new THREE.BoxGeometry(20, 2.4, 0.2), hoardingMat);
  hoarding.position.set(0, 1.2, 2.8);
  siteGroup.add(hoarding);
  const hoardingStripe = new THREE.Mesh(new THREE.BoxGeometry(20, 0.35, 0.22), stripeMat);
  hoardingStripe.position.set(0, 0.25, 2.8);
  siteGroup.add(hoardingStripe);

  for (let i = -3; i <= 3; i++) {
    const b = createWaterBarrier(i % 2 === 0 ? '#c4161c' : '#e6e6e2');
    b.position.set(i * 1.6, 0, 4.4);
    siteGroup.add(b);
  }
  for (let i = -2; i <= 2; i++) {
    const cone = createTrafficCone();
    cone.position.set(i * 2.6 + 0.5, 0, 5.4);
    siteGroup.add(cone);
  }

  // A tarp-covered parked car and stacked cement by the hoarding.
  const parked = new THREE.Group();
  parked.position.set(-8.6, 0, 5.3);
  parked.rotation.y = Math.PI / 2;
  siteGroup.add(parked);
  mountModel(parked, 'covered_car', { size: 4.4 });
  [[7.2, 0, 4.0, 0], [7.75, 0, 4.0, 0.15], [7.45, 0.19, 4.0, 1.5]].forEach(([x, y, z, ry]) => {
    const bag = new THREE.Group();
    bag.position.set(x, y, z);
    bag.rotation.y = ry;
    siteGroup.add(bag);
    mountModel(bag, 'cement_bag', { size: 0.7 });
  });
  // Moving Hong Kong Street Vehicles (red taxis + vans 18m below)
  const movingCars = [];
  // Left-hand traffic: the near lane heads +x, the far lane -x.
  const vehicleSpecs = [
    { x: -30, z: 9.8, speed: 5.5, color: '#dc2626', roof: '#f8fafc' },
    { x: 12, z: 9.8, speed: 5.5, color: '#e2e8f0', roof: '#e2e8f0' },
    { x: 26, z: 15.2, speed: -5.0, color: '#dc2626', roof: '#f8fafc' },
    { x: -14, z: 15.2, speed: -5.0, color: '#1e40af', roof: '#1e40af' },
  ];
  vehicleSpecs.forEach((v) => {
    const car = createCar(v.color, v.roof, v.color === '#e2e8f0');
    // Nose points the way it drives.
    car.rotation.y = v.speed > 0 ? Math.PI / 2 : -Math.PI / 2;
    car.position.set(v.x, 0, v.z);
    siteGroup.add(car);
    movingCars.push({ mesh: car, speed: v.speed });
  });

  // --- MAIN BUILDING FACADE with Open Access Doorway into Indoor Safe Staging Room (y=18.0..20.5, x=1.6..3.2) ---
  const fallbackFacadeTex = createBuildingTileTexture();
  const mainWallMat = new THREE.MeshStandardMaterial({
    map: fallbackFacadeTex,
    roughness: 0.82,
    metalness: 0.04,
  });

  texLoader.load('./assets/hk_facade_diffuse.jpg', (realTileTex) => {
    realTileTex.wrapS = realTileTex.wrapT = THREE.RepeatWrapping;
    realTileTex.repeat.set(4.5, 4.5);
    realTileTex.colorSpace = THREE.SRGBColorSpace;
    mainWallMat.map = realTileTex;
    mainWallMat.bumpMap = realTileTex;
    mainWallMat.bumpScale = 0.035;
    mainWallMat.needsUpdate = true;
  });

  // Lower block (y = 0..18.0)
  const bldgLower = new THREE.Mesh(new THREE.BoxGeometry(18, 18, 10), mainWallMat);
  bldgLower.position.set(0, 9, -6.2);
  bldgLower.castShadow = true;
  bldgLower.receiveShadow = true;
  siteGroup.add(bldgLower);

  // Upper block (y = 20.6..32.0)
  const bldgUpper = new THREE.Mesh(new THREE.BoxGeometry(18, 11.4, 10), mainWallMat);
  bldgUpper.position.set(0, 26.3, -6.2);
  bldgUpper.castShadow = true;
  bldgUpper.receiveShadow = true;
  siteGroup.add(bldgUpper);

  // Middle working floor left wing (x = -9.0..1.6, y = 18.0..20.6)
  const bldgMidLeft = new THREE.Mesh(new THREE.BoxGeometry(10.6, 2.6, 10), mainWallMat);
  bldgMidLeft.position.set(-3.7, 19.3, -6.2);
  bldgMidLeft.castShadow = true;
  bldgMidLeft.receiveShadow = true;
  siteGroup.add(bldgMidLeft);

  // Middle working floor right wing (x = 3.2..9.0, y = 18.0..20.6)
  const bldgMidRight = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.6, 10), mainWallMat);
  bldgMidRight.position.set(6.1, 19.3, -6.2);
  bldgMidRight.castShadow = true;
  bldgMidRight.receiveShadow = true;
  siteGroup.add(bldgMidRight);

  // --- INDOOR SAFE STAGING ROOM (x = 0.4..4.4, y = 18.0..20.6, z = -1.2..-5.2) ---
  // Trainees equip PPE and inspect Form 5 SAFELY INDOORS before stepping onto the 18m scaffold!
  const indoorRoom = new THREE.Group();
  siteGroup.add(indoorRoom);

  const indoorWallMat = new THREE.MeshStandardMaterial({ color: '#e6eaee', roughness: 0.9 });
  const indoorFloorMat = new THREE.MeshStandardMaterial({
    map: createConcreteTexture('#7e868d', 3, 3),
    roughness: 0.88,
  });
  applyPbr(indoorWallMat, 'plastered_wall_02', { repeat: [2, 1.3], color: '#eef0f0', normalScale: 0.6 });
  applyPbr(indoorFloorMat, 'concrete_wall_008', { repeat: [2, 2], color: '#a9adb0' });
  const doorFrameMat =new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.5 });

  // Solid concrete interior floor (y = 18.02)
  const inFloor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 4.2), indoorFloorMat);
  inFloor.position.set(2.4, 17.99, -3.25);
  inFloor.receiveShadow = true;
  indoorRoom.add(inFloor);

  // Interior ceiling + glowing fluorescent LED tube + warm indoor point light
  const inCeil = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 4.2), indoorWallMat);
  inCeil.position.set(2.4, 20.58, -3.25);
  indoorRoom.add(inCeil);

  const ledTube = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.06, 0.16),
    new THREE.MeshBasicMaterial({ color: '#f8fafc' })
  );
  ledTube.position.set(2.4, 20.5, -3.1);
  indoorRoom.add(ledTube);

  const indoorLight = new THREE.PointLight('#fff7e8', 3.4, 9, 1.4);
  indoorLight.position.set(2.4, 20.25, -3.0);
  indoorRoom.add(indoorLight);

  // Interior back wall (z = -5.2) & side walls (x = 0.65 & x = 4.15)
  const inBack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.65, 0.12), indoorWallMat);
  inBack.position.set(2.4, 19.3, -5.2);
  indoorRoom.add(inBack);

  const inLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.65, 4.1), indoorWallMat);
  inLeft.position.set(1.56, 19.3, -3.2);
  indoorRoom.add(inLeft);

  const inRight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.65, 4.1), indoorWallMat);
  inRight.position.set(3.185, 19.3, -3.2);
  indoorRoom.add(inRight);

  // Interior front doorway jambs + yellow/black hazard threshold strip at z = -1.22
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 0.24), doorFrameMat);
  jambL.position.set(1.62, 19.3, -1.22);
  indoorRoom.add(jambL);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 0.24), doorFrameMat);
  jambR.position.set(3.18, 19.3, -1.22);
  indoorRoom.add(jambR);
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 0.24), doorFrameMat);
  headerBar.position.set(2.4, 20.52, -1.22);
  indoorRoom.add(headerBar);

  const thresholdStrip = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.04, 0.26), stripeMat);
  thresholdStrip.position.set(2.4, 18.06, -1.2);
  indoorRoom.add(thresholdStrip);

  // Indoor safety notice board above PPE bench
  const indoorSignTex = createSafetySignTexture('進入地盤前戴好 PPE', '安全帽・安全帶・手套・安全鞋', '#0b57a4', '#ffffff');
  const indoorSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.6),
    new THREE.MeshStandardMaterial({ map: indoorSignTex, roughness: 0.4 })
  );
  indoorSign.position.set(2.4, 19.66, -5.12);
  [[2.82, 18.04, -4.82, 0.1], [2.8, 18.22, -4.84, -0.2]].forEach(([x, y, z, ry]) => {
    const bag = new THREE.Group();
    bag.position.set(x, y, z);
    bag.rotation.y = ry;
    indoorRoom.add(bag);
    mountModel(bag, 'cement_bag', { size: 0.62 });
  });
  indoorRoom.add(indoorSign);

  // --- STEP 9 INTERACTIVE WALL PLASTERING PATCHES (3 cracked spalls -> smooth cement!) ---
  const crackedMat = new THREE.MeshStandardMaterial({
    map: createConcreteTexture('#585d63', 2, 2),
    roughness: 0.96,
  });
  const repairedMat = new THREE.MeshStandardMaterial({
    map: createConcreteTexture('#b9c0c7', 2, 2),
    roughness: 0.78,
  });
  applyPbr(crackedMat, 'damaged_plaster', { repeat: [0.8, 0.6], color: '#d9d4cc', normalScale: 1.4 });
  applyPbr(repairedMat, 'plastered_wall_02', { repeat: [0.7, 0.5], color: '#b7bcc0' });
  const patchMeshes = {};
  const patchSpecs = [
    { id: 'patch_1', pos: [-1.65, 19.35, -1.18], size: [0.85, 0.55] },
    { id: 'patch_2', pos: [-0.55, 19.1, -1.18], size: [0.9, 0.58] },
    { id: 'patch_3', pos: [0.55, 19.4, -1.18], size: [0.78, 0.52] },
  ];
  patchSpecs.forEach((p) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.size[0], p.size[1], 0.045), crackedMat);
    m.position.set(...p.pos);
    m.receiveShadow = true;
    siteGroup.add(m);
    patchMeshes[p.id] = m;
  });

  // Exterior windows, frames, AC condensers & pipes
  const winGlassMat = new THREE.MeshStandardMaterial({
    color: '#7d97ab',
    roughness: 0.04,
    metalness: 0.92,
    envMapIntensity: 1.6,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.38,
    metalness: 0.65,
  });
  const acMat = new THREE.MeshStandardMaterial({ color: '#d4d8dc', roughness: 0.62 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: '#586675', roughness: 0.55 });
  const sillMat = new THREE.MeshStandardMaterial({
    map: createConcreteTexture('#7c8288', 2, 2),
    roughness: 0.94,
  });

  applyPbr(sillMat, 'concrete_wall_008', { repeat: [1, 0.2], color: '#b9bcbd' });

  for (let floor = 1; floor <= 9; floor++) {
    const fy = floor * 3.1;
    for (let col = -2; col <= 2; col++) {
      // Leave the 6th-floor scaffold access doorway (x=1.6..3.2, y=18..20.5) completely open!
      if (floor === 6 && col === 1) continue;
      // Plain wall here: the Step 9 plaster patches sit on it.
      if (floor === 6 && col === 0) continue;
      const wx = col * 3.1;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.48, 0.14), frameMat);
      frame.position.set(wx, fy + 1.35, -1.16);
      siteGroup.add(frame);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.26, 0.16), winGlassMat);
      glass.position.set(wx, fy + 1.35, -1.15);
      siteGroup.add(glass);

      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.28, 0.18), frameMat);
      mullion.position.set(wx, fy + 1.35, -1.14);
      siteGroup.add(mullion);

      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.15, 0.28), sillMat);
      sill.position.set(wx, fy + 0.57, -1.08);
      siteGroup.add(sill);

      if ((floor + col) % 2 === 0 && Math.abs(wx) > 0.5) {
        const ac = new THREE.Group();
        ac.position.set(wx + 1.12, fy + 0.62, -0.99);
        siteGroup.add(ac);
        // Only units near the working deck need to cast shadows.
        mountModel(ac, 'exterior_aircon_unit', { nodes: ['exterior_aircon_unit'], size: 0.74, shadow: floor >= 5 && floor <= 7 });
      }
    }
  }

  [-6.8, -2.2, 3.75, 6.8].forEach((px) => { // none may cross the exit doorway (x = 1.5..3.2)
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 31, 12), pipeMat);
    pipe.position.set(px, 15.5, -1.05);
    pipe.castShadow = true;
    siteGroup.add(pipe);
  });

  // --- Nearby Flanking HK Kowloon Residential Towers ---
  const towerSpecs = [
    { x: -24, z: -6, w: 14, h: 38, d: 12, s: 0 },
    { x: -28, z: 32, w: 15, h: 46, d: 14, s: 1 },
    { x: 24, z: -6, w: 14, h: 42, d: 12, s: 2 },
    { x: 28, z: 32, w: 14, h: 36, d: 13, s: 3 },
  ];

  const neighborMats = [];
  towerSpecs.forEach((t) => {
    const fallbackTex = createCityTowerTexture(t.s);
    fallbackTex.repeat.set(Math.max(1, Math.round(t.w / 10)), Math.max(2, Math.round(t.h / 18)));
    const mat = new THREE.MeshStandardMaterial({ map: fallbackTex, roughness: 0.85, metalness: 0.08 });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), mat);
    tower.position.set(t.x, t.h / 2, t.z);
    siteGroup.add(tower);
    neighborMats.push({ mat, w: t.w, h: t.h });
  });

  texLoader.load('./assets/hk_neighbor_facade.jpg', (realNeighborTex) => {
    realNeighborTex.colorSpace = THREE.SRGBColorSpace;
    neighborMats.forEach(({ mat, w, h }) => {
      const cloned = realNeighborTex.clone();
      cloned.wrapS = cloned.wrapT = THREE.RepeatWrapping;
      cloned.repeat.set(Math.max(1, Math.round(w / 10)), Math.max(2, Math.round(h / 11)));
      cloned.needsUpdate = true;
      mat.map = cloned;
      mat.bumpMap = cloned;
      mat.bumpScale = 0.04;
      mat.needsUpdate = true;
    });
  });

  // Distant Tower Crane
  const craneGroup = new THREE.Group();
  const craneMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45, metalness: 0.45 });
  // Lattice girder: four chords plus zig-zag bracing, running along +y.
  const lattice = (length, side) => {
    const parts = [];
    const bar = (a, b, r) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const geo = new THREE.CylinderGeometry(r, r, dir.length(), 5);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
      geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      parts.push(geo);
    };
    const h = side / 2;
    const corners = [[-h, -h], [h, -h], [h, h], [-h, h]];
    corners.forEach(([x, z]) => bar(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, length, z), 0.09));
    const bays = Math.ceil(length / side);
    for (let i = 0; i < bays; i++) {
      const y0 = (i * length) / bays;
      const y1 = ((i + 1) * length) / bays;
      corners.forEach(([x, z], c) => {
        const [nx, nz] = corners[(c + 1) % 4];
        bar(new THREE.Vector3(x, i % 2 ? y1 : y0, z), new THREE.Vector3(nx, i % 2 ? y0 : y1, nz), 0.05);
      });
    }
    return mergeGeometries(parts);
  };
  const mast = new THREE.Mesh(lattice(48, 1.4), craneMat);
  craneGroup.add(mast);
  const jibGeo = lattice(36, 1.1).rotateZ(-Math.PI / 2).translate(-18, 0, 0);
  const jib = new THREE.Mesh(jibGeo, craneMat);
  jib.position.set(8, 47.5, 0);
  craneGroup.add(jib);
  const counterweight = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.2, 2.2),
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.8 })
  );
  counterweight.position.set(-9.5, 47.2, 0);
  craneGroup.add(counterweight);
  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 16, 6),
    new THREE.MeshStandardMaterial({ color: '#1e293b' })
  );
  cable.position.set(22, 39.5, 0);
  craneGroup.add(cable);
  craneGroup.position.set(16, 0, 26);
  craneGroup.rotation.y = -0.35;
  siteGroup.add(craneGroup);

  return {
    siteGroup,
    sun,
    craneJib: jib,
    resetWallPatches() {
      Object.values(patchMeshes).forEach((m) => {
        m.material = crackedMat;
      });
    },
    repairWallPatch(id) {
      if (patchMeshes[id]) {
        patchMeshes[id].material = repairedMat;
      }
    },
    setStormMode(on) {
      stormActive = on;
      rainLines.visible = on;
      if (on) {
        scene.background = stormBg;
        scene.fog = new THREE.Fog('#384857', 16, 95);
        sun.intensity = 0.55;
        hemi.intensity = 0.5;
        scene.environmentIntensity = 0.28;
      } else {
        scene.background = normalBg;
        scene.fog = new THREE.Fog('#c6d9e8', 58, 220);
        sun.intensity = 2.25;
        hemi.intensity = 0.95;
        scene.environmentIntensity = 0.72;
      }
    },
    triggerLightningFlash() {
      sun.intensity = 4.2;
      hemi.intensity = 1.8;
      setTimeout(() => {
        if (stormActive) {
          sun.intensity = 0.55;
          hemi.intensity = 0.5;
        }
      }, 140);
    },
    update(dt) {
      movingCars.forEach((c) => {
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > 80) c.mesh.position.x = -80;
        if (c.mesh.position.x < -80) c.mesh.position.x = 80;
      });

      if (stormActive) {
        const attr = rainGeo.attributes.position;
        const arr = attr.array;
        for (let i = 0; i < rainCount; i++) {
          arr[i * 6 + 1] -= 18 * dt;
          arr[i * 6 + 4] -= 18 * dt;
          arr[i * 6 + 0] -= 2.4 * dt;
          arr[i * 6 + 3] -= 2.4 * dt;
          if (arr[i * 6 + 1] < 13.5) {
            const x = (Math.random() - 0.5) * 16;
            const y = 27 + Math.random() * 4;
            const z = -1.5 + Math.random() * 8;
            arr[i * 6 + 0] = x;
            arr[i * 6 + 1] = y;
            arr[i * 6 + 2] = z;
            arr[i * 6 + 3] = x - 0.14;
            arr[i * 6 + 4] = y - 0.55;
            arr[i * 6 + 5] = z + 0.08;
          }
        }
        attr.needsUpdate = true;

        lightningTimer += dt;
        if (lightningTimer > 5.5) {
          lightningTimer = 0;
          this.triggerLightningFlash();
        }
      }
    },
  };
}
