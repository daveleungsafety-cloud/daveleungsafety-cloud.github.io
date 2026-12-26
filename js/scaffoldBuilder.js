import * as THREE from 'three';
import {
  createBambooTexture,
  createWoodPlankTexture,
  createSafetyNetTexture,
} from './textures.js';
import { applyPbr, mountModel } from './assets.js';
import { createHardHat, createHarness, createCarabiner, createFallArrester } from './props.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const NODE_SPACING = 0.46;

// Tapered culm with swollen nodes; texture v counts internodes so rings line up.
function bambooGeometry(radius, len) {
  const phase = Math.random() * NODE_SPACING;
  const ys = [-len / 2];
  for (let y = -len / 2 + phase; y < len / 2; y += NODE_SPACING) {
    [-0.035, -0.012, 0, 0.012, 0.035].forEach((d) => {
      if (y + d > ys[ys.length - 1] && y + d < len / 2) ys.push(y + d);
    });
  }
  ys.push(len / 2);
  const geo = new THREE.CylinderGeometry(1, 1, len, 12, ys.length - 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let ring = 0; ring < ys.length; ring++) {
    const y = ys[ys.length - 1 - ring]; // cylinder rings run top to bottom
    const k = (y + len / 2 - phase) / NODE_SPACING;
    const node = Math.max(0, 1 - Math.abs(k - Math.round(k)) * NODE_SPACING / 0.022);
    const r = radius * (1 - 0.08 * (y / len + 0.5)) * (1 + 0.13 * node);
    for (let s = 0; s <= 12; s++) {
      const i = ring * 13 + s;
      const a = (s / 12) * Math.PI * 2;
      pos.setXYZ(i, r * Math.sin(a), y, r * Math.cos(a));
      uv.setY(i, k);
    }
  }
  // Vertices after the side wall are the two end caps.
  for (let i = ys.length * 13; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) * radius);
    pos.setZ(i, pos.getZ(i) * radius);
  }
  geo.computeVertexNormals();
  return geo;
}

// Black nylon strip (?紋) wrapped several turns round a joint.
function lashingGeometry() {
  const turns = [-0.026, -0.009, 0.009, 0.026].map((dy, i) =>
    new THREE.TorusGeometry(0.064 + (i % 2) * 0.004, 0.0065, 6, 16).rotateX(Math.PI / 2).rotateZ((i % 2 ? 1 : -1) * 0.12).translate(0, dy, 0)
  );
  turns.push(new THREE.TorusGeometry(0.066, 0.006, 6, 16).rotateY(Math.PI / 2).rotateX(0.7));
  turns.push(new THREE.BoxGeometry(0.012, 0.11, 0.004).rotateZ(0.5).translate(0.04, -0.07, 0.05));
  return mergeGeometries(turns);
}

// Layout follows the Labour Department's Form 5 (CSSR-F5); the filled-in entries are training samples.
function createForm5Texture() {
  const c = document.createElement('canvas');
  c.width = 1620;
  c.height = 1200;
  const g = c.getContext('2d');
  g.fillStyle = '#fdfdfa';
  g.fillRect(0, 0, c.width, c.height);
  g.scale(2, 2);
  g.translate(-135, -80);

  const serif = '"Times New Roman", "PMingLiU", "MingLiU", serif';
  const text = (str, x, y, size, { align = 'center', weight = '', color = '#111111', font = serif } = {}) => {
    g.font = `${weight} ${size}px ${font}`;
    g.strokeStyle = color;
    g.lineWidth = 0.3;
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(str, x, y);
    g.strokeText(str, x, y); // thicken thin serif strokes
  };
  const line = (x1, y1, x2, y2, w = 1.2) => {
    g.strokeStyle = '#111111';
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };
  const ink = { align: 'left', color: '#1d3fa8', font: '"DFKai-SB", "KaiTi", cursive' };

  // Title block
  text('表 格 五', 540, 113, 17, { weight: 'bold' });
  text('F O R M   5', 540, 129, 13, { weight: 'bold' });
  text('[規例第38F(1)條]', 920, 112, 12, { align: 'right' });
  text('[reg. 38F(1)]', 910, 129, 12, { align: 'right' });
  text('建築地盤(安全)規例', 540, 166, 15, { weight: 'bold' });
  text('棚　架', 540, 185, 15, { weight: 'bold' });
  text('每十四日一次或在其他場合執行的檢查結果報告', 540, 204, 15, { weight: 'bold' });
  text('本表格乃由勞工處處長爲施行建築地盤(安全)規例第38F(1)條而認可', 540, 222, 12);
  text('Construction Sites (Safety) Regulations', 540, 257, 12, { weight: 'bold' });
  text('SCAFFOLDS', 540, 290, 14, { weight: 'bold' });
  text('REPORTS OF RESULTS OF FORTNIGHTLY OR OTHER INSPECTIONS', 540, 308, 13.5, { weight: 'bold' });
  text('Form approved by the Commissioner for Labour for the purposes of', 540, 328, 10, { weight: 'italic' });
  text('regulation 38F(1) of the Construction Sites (Safety) Regulations', 540, 341, 10, { weight: 'italic' });

  // Employer, site and commencement date
  const left = { align: 'left' };
  text('僱主或承建商姓名或名稱', 157, 119, 12, left);
  text('Name or Title of Employer', 157, 135, 12, left);
  text('or Contractor', 157, 149, 12, left);
  text('訓練樣本工程有限公司', 157, 171, 14, ink);
  line(157, 175, 290, 175, 0.6);
  text('建築地盤地址', 157, 198, 12, left);
  text('Address of Site', 157, 213, 12, left);
  text('九龍旺角訓練大廈外牆', 157, 236, 14, ink);
  line(157, 240, 290, 240, 0.6);
  text('開始施工日期', 157, 260, 12, left);
  text('Work Commenced Date', 157, 276, 12, left);
  const day = (ago) => new Date(Date.now() - ago * 864e5).toLocaleDateString('en-GB');
  text(day(12), 157, 292, 14, ink);
  line(157, 295, 290, 295, 0.6);

  // Four-column table
  [368, 471, 494, 517, 541, 564, 588].forEach((y) => line(157, y, 921, y));
  [323, 447, 710].forEach((x) => line(x, 368, x, 588));
  [
    [240, 395, ['有關棚架的說明或所在地點', 'Description or location'], '(1)'],
    [385, 395, ['檢查日期', 'Date of', 'inspection'], '(2)'],
    [578, 380, ['檢查結果', '註明該座棚架是否處於安全操作狀態', 'Result of inspection', 'State whether the scaffold', 'is in safe working order'], '(3)'],
    [815, 395, ['檢查者簽署及職階', 'Signature and designation of', 'person who made the inspection'], '(4)'],
  ].forEach(([x, y, rows, no]) => {
    rows.forEach((row, i) => text(row, x, y + i * 14.6, 12));
    text(no, x, 467, 12);
  });
  text('外牆雙行竹棚（6樓）', 163, 488, 14, ink);
  text(day(3), 352, 488, 14, ink);
  text('是，棚架處於安全操作狀態', 455, 488, 14, ink);
  text('陳大文　合資格的人', 718, 488, 14, ink);

  // Statutory warning
  text('任何合資格檢驗員或合資格的人，如向承建商交付他明知有任何要項屬虛假的證明書或報告，即屬犯罪；一經定罪，可處罰款二十萬元及監禁十二個月。', 157, 616, 10.4, left);
  text('Any competent examiner or competent person who delivers to a contractor a certificate or makes a report which is to his knowledge false as to a material', 157, 631, 10.4, left);
  text('particular shall be guilty of an offence and shall be liable on conviction to a fine of $200,000 and to imprisonment for 12 months.', 157, 645, 10.4, left);
  text('CSSR-F5', 157, 662, 10, left);
  text('訓練樣本', 870, 666, 20, { color: 'rgba(200, 30, 30, 0.75)', weight: 'bold' });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}
export function buildBambooScaffold(scene) {
  const scaffoldGroup = new THREE.Group();
  scene.add(scaffoldGroup);

  const bambooTex = createBambooTexture();
  // A few tints so neighbouring poles do not look identical.
  const bambooMats = ['#ffffff', '#e4d9c0', '#d6dcbc', '#cdbb9d'].map(
    (color) => new THREE.MeshStandardMaterial({ map: bambooTex, bumpMap: bambooTex, bumpScale: 0.6, color, roughness: 0.56 })
  );
  const bambooMat = bambooMats[0];
  const bambooHorizMat = bambooMats[1];
  const lashingMat = new THREE.MeshStandardMaterial({
    color: '#11161c',
    roughness: 0.65,
    metalness: 0.12,
  });

  const plankTex = createWoodPlankTexture();
  plankTex.repeat.set(2, 1);
  const plankMat = new THREE.MeshStandardMaterial({
    map: plankTex,
    bumpMap: plankTex,
    bumpScale: 0.02,
    roughness: 0.85,
  });
  applyPbr(plankMat, 'weathered_brown_planks', { repeat: [4, 0.19], color: '#e8dccb' });

  const netTex = createSafetyNetTexture();
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    roughness: 0.9,
    depthWrite: false,
  });

  function addBambooPole(p1, p2, radius = 0.045, mat = bambooMat) {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    const len = v1.distanceTo(v2);
    const tinted = bambooMats.includes(mat) ? bambooMats[Math.floor(Math.random() * bambooMats.length)] : mat;
    const pole = new THREE.Mesh(bambooGeometry(radius, len), tinted);
    pole.position.copy(v1).add(v2).multiplyScalar(0.5);
    pole.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      v2.clone().sub(v1).normalize()
    );
    pole.castShadow = true;
    pole.receiveShadow = true;
    scaffoldGroup.add(pole);
    return pole;
  }

  const tieGeo = lashingGeometry();
  function addLashing(x, y, z, scale = 1) {
    const tie = new THREE.Mesh(tieGeo, lashingMat);
    tie.position.set(x, y, z);
    tie.scale.setScalar(scale);
    tie.rotation.y = Math.random() * 0.6 - 0.3;
    scaffoldGroup.add(tie);
    return tie;
  }
  const deckY = 18.0;
  const minY = 0;
  const maxY = 23.0;
  const xs = [-4.2, -2.8, -1.45, 0.0, 1.45, 3.3, 4.2]; // no standard inside the exit doorway (x = 1.5..3.2)
  const zInner = -0.78;
  const zOuter = 0.42;

  xs.forEach((x) => {
    addBambooPole([x, minY, zInner], [x, maxY, zInner], 0.048);
    addBambooPole([x, minY, zOuter], [x, maxY, zOuter], 0.048);
  });

  let breakableRail = null;
  // Deck surface is y = 18.09: intermediate rail +0.53 m, top rail +1.05 m (Cap 59I Sch 3).
  const ledgerLevels = [11.2, 13.0, 14.8, 16.4, 18.0, 18.62, 19.14, 20.6, 22.2];
  ledgerLevels.forEach((y) => {
    const isGuardrail = y === 18.62 || y === 19.14;
    if (isGuardrail) {
      // Leave clean open access gap at the indoor doorway (x = 1.5..3.2) on the inner bamboo row!
      addBambooPole([-4.5, y, zInner], [1.48, y, zInner], 0.038, bambooHorizMat);
      addBambooPole([3.2, y, zInner], [4.5, y, zInner], 0.038, bambooHorizMat);
    } else {
      addBambooPole([-4.5, y, zInner], [4.5, y, zInner], 0.042, bambooHorizMat);
    }
    const outerPole = addBambooPole([-4.5, y, zOuter], [4.5, y, zOuter], isGuardrail ? 0.038 : 0.042, bambooHorizMat);
    if (y === 19.14) breakableRail = outerPole;

    if (y >= 16.0 && y <= 21.0) {
      xs.forEach((x) => {
        addLashing(x, y, zOuter);
        if (!(isGuardrail && x > 1.5 && x < 3.1)) {
          addLashing(x, y, zInner);
        }
      });
    }
  });

  // Transoms (針竹) sit under deck planks & overhead — NEVER blocking chest height across the walkway!
  [14.8, 16.4, 18.0, 20.6].forEach((y) => {
    xs.forEach((x) => {
      addBambooPole([x, y, -1.16], [x, y, zOuter + 0.14], 0.036, bambooHorizMat);
    });
  });

  addBambooPole([-4.2, 16.4, zOuter + 0.05], [-1.45, 20.6, zOuter + 0.05], 0.038);
  addBambooPole([-1.45, 16.4, zOuter + 0.05], [1.45, 20.6, zOuter + 0.05], 0.038);
  addBambooPole([1.45, 16.4, zOuter + 0.05], [4.2, 20.6, zOuter + 0.05], 0.038);
  addBambooPole([4.2, 16.4, zOuter + 0.05], [1.45, 20.6, zOuter + 0.05], 0.038);

  // End guard-rails and end toe-boards close both ends of the walkway.
  [-4.2, 4.2].forEach((x) => {
    [18.62, 19.14].forEach((y) => {
      addBambooPole([x, y, zInner - 0.1], [x, y, zOuter + 0.1], 0.038, bambooHorizMat);
      addLashing(x, y, zInner);
      addLashing(x, y, zOuter);
    });
  });

  // Wall ties (連牆器): wall anchor, steel wire and a bamboo strut, within 3 m across.
  const steelMat = new THREE.MeshStandardMaterial({ color: '#d5dade', metalness: 0.72, roughness: 0.34 });
  [-2.8, 0.0, 1.45, 4.2].forEach((x) => {
    [6.4, 12.8, 18.85].forEach((y) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.03), steelMat);
      plate.position.set(x, y, -1.14);
      scaffoldGroup.add(plate);
      const sx = x === 1.45 ? x - 0.07 : x + 0.07; // keep the strut clear of the doorway
      addBambooPole([sx, y - 0.04, -1.15], [sx, y - 0.04, zInner + 0.03], 0.024, bambooHorizMat);
      [-0.012, 0.012].forEach((dy) => {
        const from = new THREE.Vector3(x - 0.04, y + dy, -1.13);
        const to = new THREE.Vector3(x, y + 0.05 + dy, zInner);
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, from.distanceTo(to), 6), steelMat);
        wire.position.copy(from).add(to).multiplyScalar(0.5);
        wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
        scaffoldGroup.add(wire);
      });
      addLashing(x, y, zInner, 0.9);
    });
  });
  // Form 5 Certificate Board (表格五合格證明書) mounted SAFELY INDOORS beside the scaffold exit doorway!
  const form5Tex = createForm5Texture();
  const form5Board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 0.8),
    new THREE.MeshBasicMaterial({ map: form5Tex, color: '#d9d9d9', toneMapped: false }) // unlit so the small print stays legible
  );
  form5Board.rotation.y = Math.PI / 2;
  form5Board.position.set(1.64, 19.6, -2.05);
  scaffoldGroup.add(form5Board);


  // Structural eye bolt on the right jamb of the exit doorway: the first lanyard tail clips here before stepping out.
  const exitMetal = new THREE.MeshStandardMaterial({ color: '#d5dade', metalness: 0.72, roughness: 0.34 });
  const exitPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.2), exitMetal);
  exitPlate.position.set(3.155, 19.95, -1.36);
  const exitEye = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.017, 12, 22), exitMetal);
  exitEye.position.set(3.08, 19.95, -1.36);
  scaffoldGroup.add(exitPlate, exitEye);
  // Close-boarded platform: planks butt together between the inner and outer rows (not flush to the wall).
  const deckInner = zInner;
  const deckOuter = zOuter - 0.02;
  const plankCount = 4;
  const plankWidth = (deckOuter - deckInner) / plankCount;
  [[deckY + 0.06, true], [14.86, false]].forEach(([y, isWorkDeck]) => {
    for (let n = 0; n < plankCount; n++) {
      const geo = new RoundedBoxGeometry(8.6, 0.055, plankWidth - 0.001, 1, 0.005);
      const shift = Math.random();
      for (let i = 0; i < geo.attributes.uv.count; i++) {
        geo.attributes.uv.setXY(i, geo.attributes.uv.getX(i) + shift, geo.attributes.uv.getY(i) + shift * 7);
      }
      const plank = new THREE.Mesh(geo, plankMat);
      plank.position.set(0, y, deckInner + plankWidth * (n + 0.5));
      plank.castShadow = plank.receiveShadow = isWorkDeck;
      scaffoldGroup.add(plank);
    }
  });

  // Close-boarded landing bridging the doorway threshold to the deck, with a toe-board on each side.
  for (let n = 0; n < 2; n++) {
    const landing = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.055, 0.169, 1, 0.005), plankMat);
    landing.position.set(2.35, deckY + 0.06, deckInner - 0.085 - n * 0.17);
    landing.receiveShadow = true;
    scaffoldGroup.add(landing);
  }
  // Toe-boards (220 mm) on all four sides; the inner board leaves the exit doorway (x = 1.5..3.2) open.
  const toeEdgeMat = new THREE.MeshStandardMaterial({ color: '#e8b004', roughness: 0.6 });
  const endDepth = zOuter - 0.02 - deckInner;
  [
    [0, zOuter - 0.04, 8.38, 0.04],
    [-1.345, zInner + 0.06, 5.69, 0.04],
    [3.695, zInner + 0.06, 0.99, 0.04],
    [-4.17, deckInner + endDepth / 2, 0.04, endDepth],
    [4.17, deckInner + endDepth / 2, 0.04, endDepth],
    [1.52, deckInner - 0.13, 0.04, 0.42],
    [3.18, deckInner - 0.13, 0.04, 0.42],
  ].forEach(([x, z, w, d]) => {
    const toe = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), plankMat);
    toe.position.set(x, deckY + 0.19, z);
    toe.castShadow = true;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.004, 0.025, d + 0.006), toeEdgeMat);
    edge.position.set(x, deckY + 0.31, z);
    scaffoldGroup.add(toe, edge);
  });
  // --- STEP 2: INDOOR PPE Equipment Workbench (SAFELY INSIDE building room at z = -4.25!) ---
  const ppeGroup = new THREE.Group();
  scaffoldGroup.add(ppeGroup);

  const tableZ = -4.25;
  const tableMat = new THREE.MeshStandardMaterial({ color: '#4a5563', roughness: 0.6, metalness: 0.5 });
  applyPbr(tableMat, 'metal_plate', { repeat: [2, 1], color: '#e4e9ee', metalness: 0.55 });
  const benchTopMat = applyPbr(new THREE.MeshStandardMaterial({ color: '#8a6a48' }), 'weathered_brown_planks', { repeat: [0.8, 0.35], color: '#f3e6d2' });
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 0.62), benchTopMat);
  tableTop.position.set(2.4, deckY + 0.85, tableZ);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  ppeGroup.add(tableTop);

  [[-0.7, -0.25], [0.7, -0.25], [-0.7, 0.25], [0.7, 0.25]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 8), tableMat);
    leg.position.set(2.4 + lx, deckY + 0.44, tableZ + lz);
    ppeGroup.add(leg);
  });

  // 1) Helmet
  const benchY = deckY + 0.877;
  const ppeHelmet = createHardHat();
  ppeHelmet.scale.setScalar(1.08);
  ppeHelmet.position.set(1.86, benchY, tableZ);
  ppeGroup.add(ppeHelmet);

  // 2) Full-Body Harness
  const ppeHarness = createHarness();
  ppeHarness.scale.setScalar(0.95);
  ppeHarness.position.set(2.24, benchY, tableZ);
  ppeGroup.add(ppeHarness);

  // 3) Work Gloves
  const ppeGloves = new THREE.Group();
  ppeGloves.position.set(2.65, benchY, tableZ);
  ppeGroup.add(ppeGloves);
  mountModel(ppeGloves, 'garden_gloves_01', { size: 0.34 });

  // 4) Safety Boots
  const ppeBoots = new THREE.Group();
  ppeBoots.position.set(2.99, benchY, tableZ);
  ppeGroup.add(ppeBoots);
  mountModel(ppeBoots, 'rubber_boots', { nodes: ['rubber_boots_l', 'rubber_boots_r'], size: 0.36, rotation: [0, -0.5, 0] });
  const ppeMeshes = {
    ppe_helmet: ppeHelmet,
    ppe_harness: ppeHarness,
    ppe_gloves: ppeGloves,
    ppe_boots: ppeBoots,
  };

  // --- Loose Hammer near edge ---
  const hammerGroup = new THREE.Group();
  const hammerModel = new THREE.Group();
  hammerGroup.add(hammerModel);
  // Lies flat on the deck with the handle along x, head towards +x.
  mountModel(hammerModel, 'cross_pein_hammer', { size: 0.36, rotation: [-Math.PI / 2, 0, -Math.PI / 2], center: true });  const hammerInitPos = new THREE.Vector3(1.15, deckY + 0.11, 0.06);
  hammerGroup.position.copy(hammerInitPos);
  scaffoldGroup.add(hammerGroup);

  // Dust ring where a dropped tool hits the street.
  const impactRing = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.3, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#f3d9a4', transparent: true, depthWrite: false, side: THREE.DoubleSide })
  );
  impactRing.visible = false;
  scaffoldGroup.add(impactRing);
  let impactAge = 0;

  let hammerDropping = false;
  let hammerDropTime = 0;

  // Green safety mesh: full height on the outer face and both ends (the wall closes the fourth side).
  const netBottom = 2.6;
  const netHeight = maxY - netBottom;
  [
    [9.0, 0, zOuter + 0.11, 0],
    [1.4, -4.36, -0.18, Math.PI / 2],
    [1.4, 4.36, -0.18, Math.PI / 2],
  ].forEach(([width, x, z, yaw]) => {
    const map = netTex.clone();
    map.repeat.set(width * 0.7, netHeight * 0.6);
    const material = netMat.clone();
    material.map = map;
    const net = new THREE.Mesh(new THREE.PlaneGeometry(width, netHeight), material);
    net.rotation.y = yaw;
    net.position.set(x, netBottom + netHeight / 2, z);
    scaffoldGroup.add(net);
  });
  // Structural Eyebolt Anchor + Independent Vertical Lifeline
  const anchorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.04), steelMat);
  anchorPlate.position.set(1.35, 20.15, -1.12);
  scaffoldGroup.add(anchorPlate);

  [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]].forEach(([bx, by]) => {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 6), steelMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(1.35 + bx, 20.15 + by, -1.11);
    scaffoldGroup.add(bolt);
  });

  const eyebolt = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.02, 12, 22), steelMat);
  eyebolt.position.set(1.35, 20.15, -1.0);
  eyebolt.rotation.y = Math.PI / 2;
  scaffoldGroup.add(eyebolt);

  const ropeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.8 });
  const lifeline = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 6.2, 10), ropeMat);
  lifeline.position.set(1.35, 19.65, -0.82);
  lifeline.castShadow = true;
  scaffoldGroup.add(lifeline);

  addBambooPole([1.35, 20.15, -1.0], [1.35, 20.15, -0.82], 0.018, new THREE.MeshStandardMaterial({ color: '#2563eb' }));

  const arrestor = createFallArrester();
  arrestor.position.set(1.35, 19.45, -0.82);
  scaffoldGroup.add(arrestor);

  const anchorGoodRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.018, 8, 24),
    new THREE.MeshBasicMaterial({ color: '#69b82a', transparent: true, opacity: 0.88 })
  );
  anchorGoodRing.position.set(3.05, 19.95, -1.36);
  anchorGoodRing.rotation.y = Math.PI / 2;
  anchorGoodRing.visible = false;
  scaffoldGroup.add(anchorGoodRing);

  const anchorBadRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.018, 8, 24),
    new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.88 })
  );
  anchorBadRing.position.set(1.85, 19.14, zOuter + 0.05);
  anchorBadRing.visible = false;
  scaffoldGroup.add(anchorBadRing);

  // Twin-tail lanyard: one rope and hook per tail.
  const lanyardMat = new THREE.MeshStandardMaterial({ color: '#f5b301', roughness: 0.65 });
  const tails = [0, 1].map(() => {
    const hook = createCarabiner();
    hook.visible = false;
    scaffoldGroup.add(hook);
    return { mesh: null, hook };
  });
  function hideTail(tail) {
    if (tail.mesh) {
      scaffoldGroup.remove(tail.mesh);
      tail.mesh.geometry.dispose();
      tail.mesh = null;
    }
    tail.hook.visible = false;
  }
  const breakableRailOrigPos = breakableRail ? breakableRail.position.clone() : new THREE.Vector3();
  const breakableRailOrigQuat = breakableRail ? breakableRail.quaternion.clone() : new THREE.Quaternion();

  return {
    scaffoldGroup,
    anchorGoodRing,
    anchorBadRing,
    deckY,
    resetProps() {
      Object.values(ppeMeshes).forEach((m) => (m.visible = true));
      anchorGoodRing.visible = false;
      anchorBadRing.visible = false;
      this.resetConsequences();
    },
    // Undo only the damage from a wrong choice; keeps PPE and repair progress.
    resetConsequences() {
      hammerDropping = false;
      hammerDropTime = 0;
      hammerGroup.visible = true;
      hammerGroup.position.copy(hammerInitPos);
      hammerGroup.rotation.set(0, 0, 0);
      hammerGroup.scale.setScalar(1);
      impactRing.visible = false;
      if (breakableRail) {
        breakableRail.position.copy(breakableRailOrigPos);
        breakableRail.quaternion.copy(breakableRailOrigQuat);
      }
      this.hideLanyard();
    },
    equipPpeItem(id) {
      if (ppeMeshes[id]) ppeMeshes[id].visible = false;
    },
    setAnchorHintsVisible(show) {
      anchorGoodRing.visible = show;
      anchorBadRing.visible = show;
    },
    triggerBambooBreak() {
      if (breakableRail) {
        breakableRail.position.y -= 0.45;
        breakableRail.rotation.z += 0.28;
      }
    },
    hammer: hammerGroup,
    triggerHammerDrop() {
      hammerGroup.visible = true;
      hammerGroup.position.copy(hammerInitPos);
      hammerDropping = true;
      hammerDropTime = 0;
      impactAge = 0;
      impactRing.visible = false;
      hammerGroup.scale.setScalar(2.2); // keep it readable while it falls
    },
    secureHammer() {
      hammerDropping = false;
      hammerGroup.visible = false;
    },
    connectLanyard(targetPos, from = [0.0, 19.05, -0.05], slot = 0) {
      const tail = tails[slot];
      hideTail(tail);
      const p0 = new THREE.Vector3(...from);
      const p2 = new THREE.Vector3(...targetPos);
      const mid = p0.clone().add(p2).multiplyScalar(0.5);
      mid.y -= 0.42;
      const geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p2), 28, 0.011, 8, false);
      tail.mesh = new THREE.Mesh(geo, lanyardMat);
      tail.mesh.castShadow = true;
      scaffoldGroup.add(tail.mesh);
      tail.hook.position.copy(p2);
      tail.hook.visible = true;
    },
    hideLanyard(slot) {
      (slot === undefined ? tails : [tails[slot]]).forEach(hideTail);
    },
    update(t, dt) {
      const s = 1 + Math.sin(t * 4.0) * 0.13;
      anchorGoodRing.scale.setScalar(s);
      anchorBadRing.scale.setScalar(s);

      Object.values(ppeMeshes).forEach((m, idx) => {
        if (m.visible) m.rotation.y = Math.sin(t * 1.1 + idx) * 0.25;
      });

      if (impactRing.visible) {
        impactAge += dt;
        impactRing.scale.setScalar(1 + Math.min(impactAge, 1.2) * 2.5);
        impactRing.material.opacity = Math.max(0, 1 - impactAge * 0.45);
      }

      if (hammerDropping) {
        hammerDropTime += dt;
        const drop = 0.5 * 9.8 * hammerDropTime * hammerDropTime;
        hammerGroup.position.y = Math.max(0.1, hammerInitPos.y - drop);
        hammerGroup.position.z = hammerInitPos.z + hammerDropTime * 1.9; // clears the hoarding, lands on the public pavement
        hammerGroup.rotation.x += dt * 7;
        hammerGroup.rotation.z += dt * 4;
        if (hammerGroup.position.y <= 0.1) {
          hammerDropping = false;
          hammerGroup.rotation.set(0, 0.6, 0);
          impactRing.position.set(hammerGroup.position.x, 0.16, hammerGroup.position.z);
          impactRing.visible = true;
        }      }
    },
  };
}
