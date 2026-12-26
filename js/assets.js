// Photo-scanned CC0 textures & models from Poly Haven. Every helper keeps the
// existing procedural look as a fallback if a file fails to load.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
const imageCache = new Map();
const modelCache = new Map();

function loadTexture(file) {
  if (!imageCache.has(file)) imageCache.set(file, texLoader.loadAsync(`./assets/textures/${file}`));
  return imageCache.get(file);
}

// Swap a material over to a PBR set (diffuse + normal + roughness).
export function applyPbr(mat, id, { repeat = [1, 1], color = '#ffffff', normalScale = 1, metalness } = {}) {
  Promise.all(['diff', 'nor', 'rough'].map((kind) => loadTexture(`${id}_${kind}.jpg`)))
    .then((sources) => {
      const [map, normalMap, roughnessMap] = sources.map((src) => {
        const t = src.clone();
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(...repeat);
        t.anisotropy = 8;
        t.needsUpdate = true;
        return t;
      });
      map.colorSpace = THREE.SRGBColorSpace;
      Object.assign(mat, { map, normalMap, roughnessMap, bumpMap: null, roughness: 1 });
      mat.color.set(color);
      mat.normalScale.setScalar(normalScale);
      if (metalness !== undefined) mat.metalness = metalness;
      mat.needsUpdate = true;
    })
    .catch((err) => console.warn(`Texture ${id} unavailable`, err));
  return mat;
}

function loadModel(id) {
  if (!modelCache.has(id)) modelCache.set(id, gltfLoader.loadAsync(`./assets/models/${id}/${id}.gltf`));
  return modelCache.get(id);
}

/**
 * Put a scanned model inside `holder`, replacing its placeholder children.
 * The picked nodes are centred on x/z, sit on y=0 (or are centred when
 * `center` is set) and are scaled so their longest side equals `size`.
 */
export function mountModel(holder, id, { nodes, size, rotation = [0, 0, 0], center = false, offset = [0, 0, 0], shadow = true } = {}) {
  return loadModel(id)
    .then((gltf) => {
      const inner = new THREE.Group();
      const picked = nodes
        ? nodes.map((n) => gltf.scene.getObjectByName(n)).filter(Boolean)
        : [...gltf.scene.children];
      picked.forEach((node) => inner.add(node.clone(true)));
      inner.rotation.set(...rotation);

      const box = new THREE.Box3().setFromObject(inner);
      const dims = box.getSize(new THREE.Vector3());
      const scale = size ? size / Math.max(dims.x, dims.y, dims.z) : 1;
      const mid = box.getCenter(new THREE.Vector3());

      const fitted = new THREE.Group();
      inner.position.set(-mid.x, center ? -mid.y : -box.min.y, -mid.z);
      fitted.add(inner);
      fitted.scale.setScalar(scale);
      fitted.position.set(...offset);
      fitted.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = shadow;
          o.receiveShadow = true;
        }
      });
      holder.clear();
      holder.add(fitted);
    })
    .catch((err) => console.warn(`Model ${id} unavailable`, err));
}
