import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createFallArrester } from './props.js';

// Lowers the arms of a Microsoft Rocketbox (Bip01) avatar from its T/A bind pose.
function relaxArms(model) {
  [['L', 1], ['R', -1]].forEach(([side]) => {
    const upper = model.getObjectByName(`Bip01_${side}_UpperArm`);
    const fore = model.getObjectByName(`Bip01_${side}_Forearm`);
    if (!upper || !fore) return;
    model.updateMatrixWorld(true);
    const from = fore.getWorldPosition(new THREE.Vector3()).sub(upper.getWorldPosition(new THREE.Vector3())).normalize();
    const to = new THREE.Vector3(Math.sign(from.x) * 0.13, -1, 0.04).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(from, to);
    const world = upper.getWorldQuaternion(new THREE.Quaternion());
    const parent = upper.parent.getWorldQuaternion(new THREE.Quaternion());
    upper.quaternion.copy(parent.invert().multiply(turn.multiply(world)));
  });
}

// Paints a hi-vis vest and full-body harness straight onto the clothing, using each
// vertex's bind-pose position so they follow the body instead of floating around it.
function dressSiteWorker(model) {
  model.updateMatrixWorld(true);
  const height = new THREE.Box3().setFromObject(model).max.y;
  const v = new THREE.Vector3();
  model.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const rest = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).multiplyScalar(1.84 / height);
      let body = 1;
      for (let k = 0; k < 4; k++) {
        const bone = mesh.skeleton.bones[skinIndex.getComponent(i, k)]?.name || '';
        if (/UpperArm|Forearm|Hand|Finger|Head|Neck/i.test(bone)) body -= skinWeight.getComponent(i, k);
      }
      rest.set([v.x, v.y, v.z, body], i * 4);
    }
    mesh.geometry.setAttribute('aRest', new THREE.BufferAttribute(rest, 4));
    mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      m.onBeforeCompile = (shader) => {
        shader.vertexShader = 'attribute vec4 aRest;\nvarying vec4 vRest;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;');
        shader.fragmentShader = 'varying vec4 vRest;\n' + shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            float x = abs(vRest.x), y = vRest.y;
            float shade = clamp(0.45 + dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * 6.0, 0.45, 1.15);
            if (vRest.w > 0.55 && x < 0.21 && y > 1.04 && y < 1.53) {
              diffuseColor.rgb = vec3(0.95, 0.23, 0.01) * shade;
              if (abs(y - 1.13) < 0.024 || abs(y - 1.21) < 0.012) diffuseColor.rgb = vec3(0.62, 0.64, 0.66) * shade;
            }
            bool shoulder = abs(x - 0.085) < 0.019 && y > 1.0 && y < 1.6;
            bool chest = abs(y - 1.34) < 0.017 && x < 0.085;
            bool belt = abs(y - 1.01) < 0.028 && x < 0.23;
            bool leg = abs(y - 0.80) < 0.022 && x < 0.23;
            if (vRest.w > 0.55 && (shoulder || chest || belt || leg)) {
              diffuseColor.rgb = vec3(0.012, 0.014, 0.018) * (0.8 + shade * 0.4);
              if (shoulder && abs(x - 0.085) < 0.005) diffuseColor.rgb = vec3(0.75, 0.48, 0.02) * shade;
              if (x < 0.028 && chest) diffuseColor.rgb = vec3(0.45, 0.47, 0.5);
            }
          }`
        );
      };
      m.customProgramCacheKey = () => 'site-worker';
      m.needsUpdate = true;
    });
  });
}

// Fastened chin strap: rays find the face surface from ear to chin, so the strap sits on the skin.
function addChinStrap(model) {
  const headBone = model.getObjectByName('Bip01_Head');
  if (!headBone) return;
  model.updateMatrixWorld(true);
  const head = headBone.getWorldPosition(new THREE.Vector3());
  const facing = model.getWorldQuaternion(new THREE.Quaternion()); // directions below are relative to the face
  const centre = head.clone().add(new THREE.Vector3(0, 0.055, 0.015).applyQuaternion(facing));
  const skins = [];
  model.traverse((o) => o.isSkinnedMesh && skins.push(o));
  const ray = new THREE.Raycaster();
  const surface = (dir) => {
    ray.set(centre.clone().addScaledVector(dir, 0.14), dir.clone().negate());
    const hit = ray.intersectObjects(skins, false)[0];
    return (hit ? hit.point : centre.clone().addScaledVector(dir, 0.09)).clone().addScaledVector(dir, 0.004);
  };
  const half = [[1, 0.62, 0.02], [1, 0.12, 0.16], [0.82, -0.36, 0.42], [0.55, -0.68, 0.62], [0.26, -0.8, 0.72]];
  const dirs = [...half, [0, -0.82, 0.74], ...[...half].reverse().map(([x, y, z]) => [-x, y, z])];
  const points = dirs.map((d) => surface(new THREE.Vector3(...d).normalize().applyQuaternion(facing)));
  const material = new THREE.MeshStandardMaterial({ color: '#0b0d10', roughness: 0.75 });
  const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 80, 0.0042, 8), material);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.012), material);
  buckle.position.copy(points[3]);
  // Points are in world space; attach() converts them into head-bone space so the strap follows the head.
  headBone.attach(strap);
  headBone.attach(buckle);
}

// Colleague Worker on far left bay (gives authentic site scale without cartoon close-up;
// supports 1-click custom photorealistic .glb swap via HUD button or assets/worker.glb)
export function buildConstructionWorker(scene) {
  const root = new THREE.Group();
  // Positioned naturally further down the bamboo scaffold inspecting the exterior wall
  root.position.set(-3.35, 18.09, -0.22);
  root.rotation.y = Math.PI * 0.42;
  scene.add(root);

  // His own independent lifeline, lanyard and back D-ring.
  root.updateMatrixWorld(true);
  const local = (x, y, z) => root.worldToLocal(new THREE.Vector3(x, y, z));
  const steel = new THREE.MeshStandardMaterial({ color: '#d5dade', metalness: 0.75, roughness: 0.3 });
  const tube = (curve, radius, color) =>
    new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
  const eye = local(-3.9, 20.3, -1.12);
  const arrest = local(-3.9, 19.62, -0.9);
  const dRing = new THREE.Vector3(0, 1.36, -0.17);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.01, 8, 16), steel);
  ring.position.copy(dRing);
  const anchor = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 10, 20), steel);
  anchor.position.copy(eye);
  const arrestor = createFallArrester();
  arrestor.position.copy(arrest);
  arrestor.quaternion.copy(root.quaternion).invert(); // lever faces the walkway
  const sag = arrest.clone().add(dRing).multiplyScalar(0.5);
  sag.y -= 0.22;
  root.add(
    ring,
    anchor,
    arrestor,
    tube(new THREE.LineCurve3(eye, local(-3.9, 18.2, -0.9)), 0.016, '#f8fafc'),
    tube(new THREE.QuadraticBezierCurve3(arrest, sag, dRing), 0.018, '#f5b301')
  );

  let gltfModel = null;  let mixer = null;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

  function mountGltf(gltf) {
    if (gltfModel) root.remove(gltfModel);

    const model = gltf.scene;
    if (model.getObjectByName('Bip01_Spine')) {
      dressSiteWorker(model);
      relaxArms(model);
    }
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.01 ? 1.75 / size.y : 1.0;
    model.scale.setScalar(scale);

    model.rotation.y = 0.08;
    box.setFromObject(model);
    const center = new THREE.Vector3();
    box.getCenter(center);
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= box.min.y;

    addChinStrap(model);

    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    const wrapper = new THREE.Group();
    wrapper.add(model);
    wrapper.userData.baseY = 0;
    wrapper.userData.baseRotY = 0;

    root.add(wrapper);
    gltfModel = wrapper;

    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      const idle = gltf.animations.find((a) => /idle|stand|breath/i.test(a.name)) || gltf.animations[0];
      mixer.clipAction(idle).play();
    } else {
      mixer = null;
    }
  }

  loader.load('./assets/workers/construction-male-05.glb', mountGltf, undefined, () => {});

  return {
    root,
    loadCustomGlbFile(file) {
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        loader.load(
          url,
          (gltf) => {
            mountGltf(gltf);
            URL.revokeObjectURL(url);
            resolve(true);
          },
          undefined,
          (err) => {
            URL.revokeObjectURL(url);
            reject(err);
          }
        );
      });
    },
    update(t, dt = 0.016) {
      if (mixer) {
        mixer.update(dt);
      } else if (gltfModel) {
        gltfModel.position.y = Math.sin(t * 2.0) * 0.004;
        gltfModel.rotation.y = Math.sin(t * 0.55) * 0.02;
      }
    },
  };
}
