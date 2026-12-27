// Offline cache. Network first, so updates arrive whenever the headset is online.
const CACHE = 'scaffold-d278dd22a1';
const FILES = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "css/styles.css",
 "js/assets.js",
 "js/audio.js",
 "js/cityBuilder.js",
 "js/firstPersonRig.js",
 "js/main.js",
 "js/props.js",
 "js/records.js",
 "js/scaffoldBuilder.js",
 "js/scenarios.js",
 "js/sceneBuilder.js",
 "js/textures.js",
 "js/vr.js",
 "js/workerBuilder.js",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "assets/hk_facade_diffuse.jpg",
 "assets/hk_neighbor_facade.jpg",
 "assets/hk_sky_panorama.jpg",
 "assets/models/cement_bag/cement_bag.bin",
 "assets/models/cement_bag/cement_bag.gltf",
 "assets/models/cement_bag/textures/cement_bag_arm_1k.jpg",
 "assets/models/cement_bag/textures/cement_bag_diff_1k.jpg",
 "assets/models/cement_bag/textures/cement_bag_nor_gl_1k.jpg",
 "assets/models/covered_car/covered_car.bin",
 "assets/models/covered_car/covered_car.gltf",
 "assets/models/covered_car/textures/covered_car_arm_1k.jpg",
 "assets/models/covered_car/textures/covered_car_diff_1k.jpg",
 "assets/models/covered_car/textures/covered_car_nor_gl_1k.jpg",
 "assets/models/cross_pein_hammer/cross_pein_hammer.bin",
 "assets/models/cross_pein_hammer/cross_pein_hammer.gltf",
 "assets/models/cross_pein_hammer/textures/cross_pein_hammer_arm_1k.jpg",
 "assets/models/cross_pein_hammer/textures/cross_pein_hammer_diff_1k.jpg",
 "assets/models/cross_pein_hammer/textures/cross_pein_hammer_nor_gl_1k.jpg",
 "assets/models/exterior_aircon_unit/exterior_aircon_unit.bin",
 "assets/models/exterior_aircon_unit/exterior_aircon_unit.gltf",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_01_arm_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_01_diff_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_01_nor_gl_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_01_opacity_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_02_arm_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_02_nor_gl_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_rusted_01_arm_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_rusted_01_diff_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_rusted_01_nor_gl_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_rusted_02_arm_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_rusted_02_nor_gl_1k.jpg",
 "assets/models/exterior_aircon_unit/textures/exterior_aircon_unit_rusted_02_opacity_1k.jpg",
 "assets/models/garden_gloves_01/garden_gloves_01.bin",
 "assets/models/garden_gloves_01/garden_gloves_01.gltf",
 "assets/models/garden_gloves_01/textures/garden_gloves_01_arm_1k.jpg",
 "assets/models/garden_gloves_01/textures/garden_gloves_01_diff_1k.jpg",
 "assets/models/garden_gloves_01/textures/garden_gloves_01_nor_gl_1k.jpg",
 "assets/models/rubber_boots/rubber_boots.bin",
 "assets/models/rubber_boots/rubber_boots.gltf",
 "assets/models/rubber_boots/textures/rubber_boots_arm_1k.jpg",
 "assets/models/rubber_boots/textures/rubber_boots_diff_1k.jpg",
 "assets/models/rubber_boots/textures/rubber_boots_dirty_arm_1k.jpg",
 "assets/models/rubber_boots/textures/rubber_boots_dirty_diff_1k.jpg",
 "assets/models/rubber_boots/textures/rubber_boots_dirty_nor_gl_1k.jpg",
 "assets/models/rubber_boots/textures/rubber_boots_nor_gl_1k.jpg",
 "assets/models/trowel_01/textures/trowel_01_arm_1k.jpg",
 "assets/models/trowel_01/textures/trowel_01_diff_1k.jpg",
 "assets/models/trowel_01/textures/trowel_01_nor_gl_1k.jpg",
 "assets/models/trowel_01/trowel_01.bin",
 "assets/models/trowel_01/trowel_01.gltf",
 "assets/textures/asphalt_02_diff.jpg",
 "assets/textures/asphalt_02_nor.jpg",
 "assets/textures/asphalt_02_rough.jpg",
 "assets/textures/concrete_wall_008_diff.jpg",
 "assets/textures/concrete_wall_008_nor.jpg",
 "assets/textures/concrete_wall_008_rough.jpg",
 "assets/textures/damaged_plaster_diff.jpg",
 "assets/textures/damaged_plaster_nor.jpg",
 "assets/textures/damaged_plaster_rough.jpg",
 "assets/textures/denim_fabric_diff.jpg",
 "assets/textures/denim_fabric_nor.jpg",
 "assets/textures/denim_fabric_rough.jpg",
 "assets/textures/metal_plate_diff.jpg",
 "assets/textures/metal_plate_nor.jpg",
 "assets/textures/metal_plate_rough.jpg",
 "assets/textures/plastered_wall_02_diff.jpg",
 "assets/textures/plastered_wall_02_nor.jpg",
 "assets/textures/plastered_wall_02_rough.jpg",
 "assets/textures/weathered_brown_planks_diff.jpg",
 "assets/textures/weathered_brown_planks_nor.jpg",
 "assets/textures/weathered_brown_planks_rough.jpg",
 "assets/worker.glb",
 "assets/workers/construction-male-01.glb",
 "assets/workers/construction-male-02.glb",
 "assets/workers/construction-male-05.glb",
 "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
 "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js",
 "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js",
 "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/geometries/RoundedBoxGeometry.js",
 "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/meshopt_decoder.module.js"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || request.url.includes('/api/')) return;
  e.respondWith(fetch(request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(request, copy));
    }
    return res;
  }).catch(() => caches.match(request, { ignoreSearch: true })));
});
