// Immersive VR layer for Quest. The game logic keeps driving the flat `camera`; this module
// turns that into a comfortable headset pose, redraws the HTML interface as 3D panels and
// lets the controllers (or hand pinch) press the same buttons.
import * as THREE from 'three';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const shown = (el) => el && !el.closest('.hidden');
const txt = (sel) => $(sel)?.textContent.replace(/\s+/g, ' ').trim() || '';
const UP = new THREE.Vector3(0, 1, 0);
const INDOOR = new THREE.Vector3(2.42, 19.62, -2.4);

export function createVR({ renderer, scene, camera, fpRig, sound, state, steps, getHints }) {
  const rig = new THREE.Group();
  const head = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
  rig.add(head);
  scene.add(rig);
  renderer.xr.setReferenceSpaceType('local');

  // ---------- Comfort fade ----------
  const fade = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#000', side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false })
  );
  fade.renderOrder = 900;
  head.add(fade);

  // ---------- Canvas helpers ----------
  const makeSurface = () => {
    const canvas = document.createElement('canvas');
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
    );
    mesh.renderOrder = 1000;
    return { canvas, g: canvas.getContext('2d'), mesh, key: '' };
  };
  const resize = (s, w, h) => {
    if (s.canvas.width === w && s.canvas.height === h && s.mesh.material.map) return;
    s.canvas.width = w;
    s.canvas.height = h;
    s.mesh.material.map?.dispose();
    s.mesh.material.map = new THREE.CanvasTexture(s.canvas);
    s.mesh.material.map.colorSpace = THREE.SRGBColorSpace;
    s.mesh.material.needsUpdate = true;
  };
  const font = (size, bold) => `${bold ? 700 : 500} ${size}px "Noto Sans TC", sans-serif`;
  const wrap = (g, text, max) => {
    const lines = [];
    let line = '';
    for (const ch of text) {
      if (line && g.measureText(line + ch).width > max) {
        lines.push(line);
        line = ch;
      } else line += ch;
    }
    if (line) lines.push(line);
    return lines;
  };
  const box = (g, x, y, w, h, r, fill, stroke) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = fill;
    g.fill();
    if (stroke) {
      g.lineWidth = 6;
      g.strokeStyle = stroke;
      g.stroke();
    }
  };

  // ---------- Main panel, mirrored from the HTML interface ----------
  const panel = makeSurface();
  scene.add(panel.mesh);
  let buttons = []; // { x, y, w, h, el }

  function collect() {
    const b = [];
    const text = (t, o = {}) => t && b.push({ t, size: 32, ...o });
    const btn = (el, t, o = {}) => shown(el) && b.push({ t: t || el.textContent.replace(/\s+/g, ' ').trim(), el, size: 34, ...o });
    let modal = true;

    if (shown($('#screen-menu'))) {
      text('高空竹棚安全訓練', { size: 52, bold: true });
      text(`學員：${$('#input-trainee-id').value || 'S001'}`);
      $$('.cic-mode-btn').forEach((el) => btn(el, el.querySelector('strong').textContent, { sel: el.classList.contains('active') }));
      btn($('#btn-start'), '開始訓練', { go: true });
      text('用手掣指住按鈕，再扣扳機。', { size: 28, color: '#475569' });
    } else if (shown($('#screen-report'))) {
      text(`成績報告：${txt('#rep-stamp')}`, { size: 46, bold: true });
      text(`總得分 ${txt('#rep-score')}　一次正確 ${txt('#rep-correct')}`, { bold: true });
      text(txt('#rep-meta'), { size: 28 });
      $$('.rep-step-item').forEach((el) =>
        text(`${el.querySelector('.rep-step-badge').textContent} ${el.querySelector('.rep-step-title').textContent}`, { size: 26, left: true })
      );
      text(txt('#rep-save-status'), { size: 26, color: '#475569' });
      btn($('#btn-restart-all'), null, { go: true });
    } else if (shown($('#feedback-modal'))) {
      const good = $('#feedback-card').classList.contains('correct');
      text(txt('#feedback-banner'), { size: 44, bold: true, color: good ? '#2f7d0e' : '#c81e1e' });
      text(txt('#feedback-title'), { size: 36, bold: true });
      text(txt('#feedback-desc'), { size: 30, left: true });
      $$('#feedback-rules li').forEach((li) => text(`• ${li.textContent}`, { size: 26, left: true }));
      text(txt('#feedback-source'), { size: 22, color: '#64748b' });
      btn($('#btn-feedback-retry'));
      btn($('#btn-feedback-next'), null, { go: true });
    } else if (shown($('#mc-canvas'))) {
      text(txt('#mc-question-text'), { size: 36, bold: true });
      $$('.mc-opt-btn').forEach((el) =>
        btn(el, `${el.querySelector('.l-front').textContent}. ${el.querySelector(':scope > span').textContent}`, { sel: el.classList.contains('selected'), size: 30 })
      );
      btn($('#btn-mc-confirm'), null, { go: true, dis: $('#btn-mc-confirm').disabled });
    } else {
      modal = false;
      if (shown($('#hud-top'))) text(txt('#hud-step-label'), { size: 26, color: '#475569' });
      if (shown($('#interact-bar'))) {
        text(txt('#interact-prompt'), { bold: true });
        const next = $('#btn-next-action');
        btn(next, null, { go: true, dis: next.disabled });
        // Choices that only exist as scene markers (e.g. where to hook the lanyard).
        getHints().filter((h) => !h.action).forEach((h) => btn(h.el, h.el.querySelector('.hint-pill span').textContent));
        $$('#interact-extra-actions button').forEach((el) => btn(el, null, { go: el.classList.contains('interact-go-btn') }));
      }
      if (state.consequenceType === 'hammer_drop') text('向下望，睇住鐵鎚跌落街面', { size: 40, bold: true, color: '#c81e1e' });
      if (shown($('#subtitle-box'))) {
        text(`${txt('#subtitle-speaker')}：${txt('#subtitle-text')}`, { size: 30, left: true });
        btn($('#btn-skip-step'), '跳過');
      }
    }
    return { b, modal };
  }

  let modalPanel = true;
  let hover = null;
  function drawPanel() {
    const { b, modal } = collect();
    modalPanel = modal;
    const key = JSON.stringify([b.map(({ el, ...rest }) => rest), buttons.indexOf(hover)]);
    if (key === panel.key) return;
    panel.key = key;
    const W = 1024;
    const g = panel.g;
    const PAD = 36;
    const rows = b.map((r) => {
      g.font = font(r.size, r.bold || r.el);
      const lines = wrap(g, r.t, W - PAD * 2 - (r.el ? 40 : 0));
      const h = lines.length * r.size * 1.35 + (r.el ? 30 : 4);
      return { ...r, lines, h };
    });
    const H = Math.max(120, Math.ceil(rows.reduce((a, r) => a + r.h + 12, PAD * 2)));
    resize(panel, W, H);
    g.clearRect(0, 0, W, H);
    box(g, 4, 4, W - 8, H - 8, 34, 'rgba(255,255,255,0.95)', '#4c9118');
    const hoverEl = hover?.el;
    buttons = [];
    hover = null;
    let y = PAD;
    g.textBaseline = 'middle';
    for (const r of rows) {
      if (r.el) {
        const rect = { x: PAD, y, w: W - PAD * 2, h: r.h, el: r.el, dis: r.dis };
        buttons.push(rect);
        if (r.el === hoverEl) hover = rect;
        const fill = r.dis ? '#d1d5db' : r.go ? '#ffd43b' : r.sel ? '#a7f3d0' : '#e6f4ea';
        box(g, rect.x, y, rect.w, r.h, 22, fill, r.el === hoverEl ? '#1d4ed8' : r.sel ? '#059669' : null);
      }
      g.font = font(r.size, r.bold || r.el);
      g.fillStyle = r.color || '#0f172a';
      g.textAlign = r.left ? 'left' : 'center';
      r.lines.forEach((line, i) => g.fillText(line, r.left ? PAD : W / 2, y + (r.el ? 15 : 2) + r.size * 1.35 * (i + 0.5)));
      y += r.h + 12;
    }
    panel.mesh.material.map.needsUpdate = true;
  }

  // ---------- Scene markers ----------
  const markers = [];
  function drawMarkers() {
    const hints = state.phase === 'step' ? getHints() : [];
    while (markers.length < hints.length) {
      const m = makeSurface();
      scene.add(m.mesh);
      markers.push(m);
    }
    const eye = head.getWorldPosition(new THREE.Vector3());
    const placed = []; // angular boxes already taken, so labels never cover each other
    markers.forEach((m, i) => {
      const hint = hints[i];
      m.mesh.visible = !!hint && !modalPanel;
      if (!hint) return;
      const label = hint.el.querySelector('.hint-pill span').textContent;
      const rule = hint.el.querySelector('.hint-pill small')?.textContent || '';
      const done = hint.el.classList.contains('done');
      const key = label + rule + done;
      if (m.key !== key) {
        m.key = key;
        const g = m.g;
        g.font = font(28, false);
        const small = rule ? wrap(g, rule, 520) : [];
        const H = 90 + small.length * 36;
        resize(m, 560, H);
        g.clearRect(0, 0, 560, H);
        box(g, 4, 4, 552, H - 8, 30, done ? '#bbf7d0' : '#fff3bf', done ? '#15803d' : '#b7791f');
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#111827';
        g.font = font(40, true);
        g.fillText(label, 280, 46, 530);
        g.font = font(28, false);
        small.forEach((line, n) => g.fillText(line, 280, 96 + n * 36));
        m.mesh.material.map.needsUpdate = true;
        m.ratio = H / 560;
      }
      m.hint = hint;
      const width = Math.max(0.3, hint.pos.distanceTo(eye) * 0.28);
      m.mesh.scale.set(width, width * m.ratio, 1);
      const d = hint.pos.clone().sub(eye);
      const dist = d.length();
      const spot = { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y / dist), w: width / dist, h: (width * m.ratio) / dist };
      for (let moved = true; moved; ) {
        moved = false;
        for (const o of placed) {
          if (Math.abs(angle(spot.yaw - o.yaw)) < (spot.w + o.w) / 2 && Math.abs(spot.pitch - o.pitch) < (spot.h + o.h) / 2) {
            spot.pitch = o.pitch + (spot.h + o.h) / 2 + 0.01;
            moved = true;
          }
        }
      }
      placed.push(spot);
      const flat = Math.cos(spot.pitch) * dist;
      m.mesh.position.set(eye.x + Math.sin(spot.yaw) * flat, eye.y + Math.sin(spot.pitch) * dist, eye.z + Math.cos(spot.yaw) * flat);
      m.mesh.lookAt(eye);
      m.mesh.renderOrder = 990;
    });
  }

  // ---------- Controllers ----------
  const ray = new THREE.Raycaster();
  const controllers = [0, 1].map((i) => {
    const c = renderer.xr.getController(i);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
      new THREE.LineBasicMaterial({ color: '#38bdf8', depthTest: false, transparent: true })
    );
    line.renderOrder = 1001;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), new THREE.MeshBasicMaterial({ color: '#1d4ed8', depthTest: false, transparent: true }));
    dot.renderOrder = 1002;
    c.add(line, dot);
    c.userData = { line, dot };
    c.addEventListener('selectstart', () => press(c));
    rig.add(c);
    return c;
  });

  function pick(c) {
    c.updateMatrixWorld();
    ray.ray.origin.setFromMatrixPosition(c.matrixWorld);
    ray.ray.direction.set(0, 0, -1).transformDirection(c.matrixWorld);
    const onPanel = ray.intersectObject(panel.mesh)[0];
    if (onPanel) {
      const x = onPanel.uv.x * panel.canvas.width;
      const y = (1 - onPanel.uv.y) * panel.canvas.height;
      const button = buttons.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
      return { distance: onPanel.distance, button };
    }
    const hit = ray.intersectObjects(markers.filter((m) => m.mesh.visible).map((m) => m.mesh))[0];
    if (!hit) return null;
    return { distance: hit.distance, marker: markers.find((m) => m.mesh === hit.object) };
  }

  function press(c) {
    sound.resume();
    const hit = pick(c);
    if (hit?.button && !hit.button.dis) hit.button.el.click();
    else if (hit?.marker) hit.marker.hint.el.click();
  }

  // ---------- Head placement ----------
  const base = new THREE.Vector3();
  let snapKey = '';
  let rigYaw = 0;
  let dip = 0;
  let frames = 0;
  let panelYaw = 0;
  const headYaw = () => new THREE.Euler().setFromQuaternion(head.quaternion, 'YXZ').y;
  const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // Put the player's head at `pos`, facing `yaw`, whatever way they are physically standing.
  function snap(pos, yaw) {
    rigYaw = yaw;
    rig.rotation.y = yaw - headYaw();
    base.copy(pos).sub(head.position.clone().applyAxisAngle(UP, rig.rotation.y));
    rig.position.copy(base);
    panelYaw = yaw;
    dip = 1;
  }
  const follow = (pos) => rig.position.copy(pos).sub(head.position.clone().applyAxisAngle(UP, rig.rotation.y));

  function place() {
    const phase = state.phase;
    const step = steps[state.stepIdx];
    let black = 0;
    if (phase === 'feedback' || phase === 'report') {
      const falling = ['fall', 'bamboo_snap', 'arrested_fall'].includes(state.consequenceType);
      if (phase === 'feedback' && falling) black = 0.94;
      snapKey = phase;
      return black;
    }
    const key = `${phase}|${state.stepIdx}|${state.consequenceType}|${frames < 15 ? frames : ''}`;
    const fresh = key !== snapKey;
    snapKey = key;
    const walking =
      (phase === 'step' && step.animPreset === 'step_out_walk') || (phase === 'consequence' && state.consequenceType === 'safe_retreat');

    if (phase === 'menu') {
      if (fresh) snap(INDOOR, 0);
    } else if (walking) {
      const d = camera.getWorldDirection(new THREE.Vector3());
      const yaw = Math.hypot(d.x, d.z) > 0.35 ? Math.atan2(-d.x, -d.z) : rigYaw;
      if (fresh || Math.abs(angle(yaw - rigYaw)) > 0.6) snap(camera.position, yaw);
      else follow(camera.position);
    } else if (phase === 'step') {
      if (fresh) {
        if (step.animPreset === 'case_intro') snap(INDOOR, Math.PI);
        else snap(state.camBasePos, state.lookYaw);
      }
    } else if (state.consequenceType === 'hammer_drop') {
      // Stay on the platform: the player looks down instead of being flown after the hammer.
      if (fresh) snap(new THREE.Vector3(0.55, 19.8, 0.62), Math.PI); // head over the rail, clear of the braces
    } else if (state.consequenceType === 'safe_clip') {
      follow(state.camBasePos);
    } else {
      // Accidents: a short real drop, then black, to limit motion sickness.
      const limit = state.consequenceType === 'bamboo_snap' ? 2.0 : 1.3;
      const t = state.consequenceTimer;
      if (t < limit) follow(camera.position);
      black = THREE.MathUtils.clamp((t - limit + 0.35) / 0.35, 0, 0.94);
    }
    return black;
  }

  // ---------- Session ----------
  let shadowTick = 0;
  renderer.xr.addEventListener('sessionstart', () => {
    frames = 0;
    snapKey = '';
    head.add(fpRig.rig);
    fpRig.rig.position.set(0, -0.14, -0.04); // headset view is wider: keep sleeves out of the face
    renderer.shadowMap.autoUpdate = false;
    renderer.xr.setFoveation(1);
  });
  renderer.xr.addEventListener('sessionend', () => {
    camera.add(fpRig.rig);
    fpRig.rig.position.set(0, 0, 0);
    renderer.shadowMap.autoUpdate = true;
  });

  async function enter() {
    sound.resume();
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['hand-tracking'] });
    await renderer.xr.setSession(session);
  }
  const entry = ['#btn-xr', '#btn-xr-menu'].map($);
  entry.forEach((el) => el.addEventListener('click', () => enter().catch(() => (el.textContent = '未能進入 VR，請再試'))));
  // Immersive Quest app: the browser grants a session on launch, so go straight into VR.
  navigator.xr?.addEventListener('sessiongranted', () => enter().catch(() => {}));
  navigator.xr?.isSessionSupported('immersive-vr').then((ok) => ok && entry.forEach((el) => el.classList.remove('hidden')));

  return {
    get active() {
      return renderer.xr.isPresenting;
    },
    render(dt) {
      frames++;
      const black = place();
      dip = Math.max(0, dip - dt * 3.5);
      fade.material.opacity = Math.max(black, dip);
      fade.visible = fade.material.opacity > 0.01;
      if (shadowTick++ % 20 === 0) renderer.shadowMap.needsUpdate = true;

      rig.updateMatrixWorld(true);
      drawPanel();

      // Panel trails the gaze; low during hands-on work so the scene stays visible.
      const eye = head.getWorldPosition(new THREE.Vector3());
      const gaze = rig.rotation.y + headYaw();
      if (Math.abs(angle(gaze - panelYaw)) > (modalPanel ? 0.8 : 0.55)) panelYaw += angle(gaze - panelYaw) * Math.min(1, dt * 4);
      const width = modalPanel ? 1.4 : 1.2;
      const height = (width * panel.canvas.height) / panel.canvas.width;
      panel.mesh.scale.set(width, height, 1);
      // Keep the Form 5 board readable: its cards sit below it.
      const belowBoard = steps[state.stepIdx]?.camPreset === 'form5' && state.phase !== 'menu' && state.phase !== 'report';
      const drop = belowBoard ? -0.42 - height / 2 : modalPanel ? Math.min(-0.05, 0.55 - height / 2) : -0.62 - height / 2;
      panel.mesh.position.set(eye.x - Math.sin(panelYaw) * 1.5, eye.y + drop, eye.z - Math.cos(panelYaw) * 1.5);
      panel.mesh.lookAt(eye);
      panel.mesh.updateMatrixWorld();

      drawMarkers();

      let aimed = null;
      for (const c of controllers) {
        const hit = pick(c);
        const length = hit ? hit.distance : 1.5;
        c.userData.line.scale.z = length;
        c.userData.dot.position.z = -length;
        c.userData.dot.visible = !!hit;
        if (hit?.button) aimed = hit.button;
      }
      hover = aimed;

      renderer.render(scene, head);
    },
  };
}
