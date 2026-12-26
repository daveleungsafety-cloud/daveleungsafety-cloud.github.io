import * as THREE from 'three';
import { applyPbr, mountModel } from './assets.js';
import { createCarabiner } from './props.js';

// Camera-mounted First-Person VR Hands, Gloves, Carabiner Hook & Plastering Trowel Rig
export function buildFirstPersonRig(camera) {
  const rig = new THREE.Group();
  camera.add(rig);

  const sleeveMat = new THREE.MeshStandardMaterial({ color: '#1b2e46', roughness: 0.86 });
  const glovePalmMat = new THREE.MeshStandardMaterial({ color: '#272c33', roughness: 0.85 });
  const gloveBackMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.2 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#f5b301', roughness: 0.62 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.75 });
  const mortarMat = new THREE.MeshStandardMaterial({ color: '#8a9199', roughness: 0.95 });

  applyPbr(sleeveMat, 'denim_fabric', { repeat: [1.5, 2], color: '#5f7391' });
  applyPbr(glovePalmMat, 'denim_fabric', { repeat: [1, 1], color: '#3a3f47' });
  const limb = (r, length, mat) => new THREE.Mesh(new THREE.CapsuleGeometry(r, length, 4, 14), mat);

  function makeHand(side) {
    const g = new THREE.Group();
    // Forearm sleeve
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.42, 12), sleeveMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, 0, 0.24);
    g.add(forearm);

    // Glove wrist cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.06, 12), glovePalmMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, 0.03);
    g.add(cuff);

    // Gloved palm
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), glovePalmMat);
    palm.scale.set(0.95, 0.46, 1.12);
    palm.position.set(0, 0, -0.04);
    g.add(palm);

    // High-vis glove knuckle guard
    const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.056, 4, 10), gloveBackMat);
    knuckle.rotation.z = Math.PI / 2;
    knuckle.position.set(0, 0.02, -0.045);
    g.add(knuckle);

    // 4 curled work-glove fingers + thumb
    for (let f = 0; f < 4; f++) {
      const fx = (-0.03 + f * 0.02) * (side === 1 ? 1 : -1);
      const finger = new THREE.Mesh(limb(0.0105, 0.055, glovePalmMat).geometry, glovePalmMat);
      finger.rotation.x = Math.PI / 2 + 0.35;
      finger.position.set(fx, -0.01, -0.11);
      g.add(finger);
    }
    const thumb = new THREE.Mesh(limb(0.0125, 0.042, glovePalmMat).geometry, glovePalmMat);
    thumb.rotation.z = side * 0.65;
    thumb.rotation.x = Math.PI / 2 + 0.15;
    thumb.position.set(-side * 0.052, 0.005, -0.06);
    g.add(thumb);

    return g;
  }

  const leftHand = makeHand(-1);
  const rightHand = makeHand(1);
  rig.add(leftHand);
  rig.add(rightHand);

  // Upper arms join each forearm's elbow to a shoulder below the view, so arms never end in mid-air.
  const arms = [[leftHand, -1], [rightHand, 1]].map(([hand, side]) => {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 1, 12, 1, true), sleeveMat);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), sleeveMat);
    rig.add(upper, elbow);
    return { hand, upper, elbow, shoulder: new THREE.Vector3(side * 0.3, -0.62, 0.02) };
  });
  const up = new THREE.Vector3(0, 1, 0);
  function updateArms() {
    arms.forEach(({ hand, upper, elbow, shoulder }) => {
      elbow.position.set(0, 0, 0.45).applyQuaternion(hand.quaternion).add(hand.position);
      const along = shoulder.clone().sub(elbow.position);
      upper.scale.y = along.length();
      upper.position.copy(elbow.position).addScaledVector(along, 0.5);
      upper.quaternion.setFromUnitVectors(up, along.normalize());
    });
  }
  // Held Prop 1: Steel Carabiner + Yellow Safety Lanyard (for Step 7 Clip-in!)
  const carabinerGroup = new THREE.Group();
  carabinerGroup.add(createCarabiner());  const lanyardTail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 8), ropeMat);
  lanyardTail.position.set(0, -0.26, 0.1);
  lanyardTail.rotation.x = 0.4;
  carabinerGroup.add(lanyardTail);
  carabinerGroup.position.set(0, 0.02, -0.14);
  carabinerGroup.rotation.x = -0.35;
  carabinerGroup.visible = false;
  rightHand.add(carabinerGroup);

  // Held Prop 2: Steel Plastering Trowel (批盪鏝刀 for Step 9 Wall Repair!)
  const trowelGroup = new THREE.Group();
  const trowelModel = new THREE.Group();
  trowelGroup.add(trowelModel);
  mountModel(trowelModel, 'trowel_01', { size: 0.34, center: true, offset: [0, -0.025, -0.09] });  const mortar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, 0.14), mortarMat);
  mortar.position.set(0, -0.04, -0.17);
  trowelGroup.add(mortar);
  trowelGroup.position.set(0, -0.01, -0.1);
  trowelGroup.visible = false;
  rightHand.add(trowelGroup);

  // Held Prop 3: Helmet Visor Rim (briefly drops over top of FOV when equipping helmet!)
  const helmetRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.045, 10, 24, Math.PI),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.28 })
  );
  helmetRim.position.set(0, 0.42, -0.26);
  helmetRim.rotation.x = 0.45;
  helmetRim.visible = false;
  rig.add(helmetRim);

  // Default relaxed first-person pose
  const baseLeft = new THREE.Vector3(-0.34, -0.32, -0.44);
  const baseRight = new THREE.Vector3(0.34, -0.32, -0.44);
  leftHand.position.copy(baseLeft);
  rightHand.position.copy(baseRight);

  let anim = null; // { type, t, duration }
  rig.visible = false;

  return {
    rig,
    setVisible(on) {
      if (!on) rig.visible = false;
    },
    setHeldProp(propName) {
      carabinerGroup.visible = propName === 'carabiner';
      trowelGroup.visible = propName === 'trowel';
    },
    playAction(type, duration = 2.0) {
      // Hands stay out of view during accidents.
      if (type === 'fall') {
        anim = null;
        rig.visible = false;
        return;
      }
      anim = { type, t: 0, duration };
      rig.visible = true;
      if (type === 'helmet') helmetRim.visible = true;
      if (type === 'clip') carabinerGroup.visible = true;
      if (type === 'plaster') trowelGroup.visible = true;
    },
    clearAction() {
      anim = null;
      rig.visible = false;
      helmetRim.visible = false;
    },
    update(t, dt, isWalking = false) {
      if (!rig.visible) return;

      const bobFreq = isWalking ? 8.5 : 2.0;
      const bobAmp = isWalking ? 0.022 : 0.006;
      const bobY = Math.sin(t * bobFreq) * bobAmp;
      const bobX = Math.cos(t * bobFreq * 0.5) * bobAmp * 0.6;

      // Reset to relaxed base first
      leftHand.position.set(baseLeft.x + bobX, baseLeft.y + bobY, baseLeft.z);
      leftHand.rotation.set(0.12, 0.25, -0.1);
      rightHand.position.set(baseRight.x - bobX, baseRight.y - bobY, baseRight.z);
      rightHand.rotation.set(0.12, -0.25, 0.1);

      if (!anim) {
        updateArms();
        return;
      }
      anim.t += dt;
      const p = Math.min(anim.t / anim.duration, 1);

      if (anim.type === 'helmet') {
        // Both hands raise yellow helmet up over head, then settle
        const lift = Math.sin(p * Math.PI);
        leftHand.position.set(-0.22, -0.18 + lift * 0.42, -0.36);
        rightHand.position.set(0.22, -0.18 + lift * 0.42, -0.36);
        leftHand.rotation.set(-0.5 * lift, 0.4, 0.3);
        rightHand.rotation.set(-0.5 * lift, -0.4, -0.3);
        helmetRim.position.y = 0.55 - lift * 0.32;
        if (p >= 1) helmetRim.visible = false;
      } else if (anim.type === 'harness') {
        // Both hands pull harness shoulder straps inward & buckle at chest center
        const pull = Math.sin(p * Math.PI);
        leftHand.position.set(-0.32 + pull * 0.22, -0.24 + pull * 0.08, -0.36);
        rightHand.position.set(0.32 - pull * 0.22, -0.24 + pull * 0.08, -0.36);
        leftHand.rotation.set(0.2, 0.7 * pull, -0.3);
        rightHand.rotation.set(0.2, -0.7 * pull, 0.3);
      } else if (anim.type === 'gloves') {
        // Inspect & flex both gloved hands in front of face
        const flex = Math.sin(p * Math.PI);
        leftHand.position.set(-0.18, -0.2 + flex * 0.16, -0.36);
        rightHand.position.set(0.18, -0.2 + flex * 0.16, -0.36);
        leftHand.rotation.set(-0.5 * flex, 0.2, Math.sin(p * 12) * 0.15);
        rightHand.rotation.set(-0.5 * flex, -0.2, -Math.sin(p * 12) * 0.15);
      } else if (anim.type === 'clip') {
        // Right hand extends steel carabiner forward -> clips onto lifeline -> firm tug test!
        const reach = p < 0.55 ? p / 0.55 : 1 - (p - 0.55) / 0.45;
        const tug = p > 0.45 && p < 0.78 ? Math.sin((p - 0.45) * 30) * 0.045 : 0;
        rightHand.position.set(0.2 - reach * 0.08, -0.24 + reach * 0.14 + tug, -0.44 - reach * 0.26);
        rightHand.rotation.set(0.12 + reach * 0.65, -0.25 + reach * 0.6, 0.1); // elbow stays low and out to the side
        leftHand.position.set(-0.28, -0.28 + reach * 0.1, -0.44);
      } else if (anim.type === 'plaster') {
        // Right hand sweeps plastering trowel across exterior wall patch 3 smooth strokes (clean lower-right framing)
        const sweepX = Math.sin(p * Math.PI * 4) * 0.14;
        const sweepY = Math.cos(p * Math.PI * 2) * 0.06;
        rightHand.position.set(0.24 + sweepX, -0.22 + sweepY, -0.52);
        rightHand.rotation.set(-0.22, -0.2 + sweepX * 0.5, -0.15 + sweepX * 0.6);
      }

      updateArms();
      if (p >= 1) {
        anim = null;
        rig.visible = false;
      }
    },
  };
}
