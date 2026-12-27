import * as THREE from 'three';
import { CIC_MODULE } from './scenarios.js';
import { buildHongKongSite } from './sceneBuilder.js';
import { buildBambooScaffold } from './scaffoldBuilder.js';
import { buildConstructionWorker } from './workerBuilder.js';
import { buildFirstPersonRig } from './firstPersonRig.js';
import { SoundEngine } from './audio.js';
import { saveRecord, flushRecords } from './records.js';
import { createVR } from './vr.js';
flushRecords();

// --- CIC 10-Step ModuleManagerBase State ---
const state = {
  phase: 'menu', // menu | step | consequence | feedback | report
  mode: 'training', // training | assessment
  traineeId: 'S001',
  stepIdx: 0,
  animLineIdx: 0,
  animTimer: 0,
  completedInteractItems: new Set(),
  interactBusy: false,
  selectedMcOption: null,
  consequenceType: null,
  consequenceTimer: 0,
  consequenceStartMs: 0,
  consequenceMeta: null,
  stepLogs: {},
  lookYaw: 0,
  yawCenter: 0,
  lookPitch: -0.05,
  targetFov: 60,
  camBasePos: new THREE.Vector3(0, 19.65, 0.05),
  isDragging: false,
  lastMouseX: 0,
  lastMouseY: 0,
  footstepClock: 0,
};

const stepOf = (kind) => CIC_MODULE.steps.findIndex((s) => s.interactKind === kind);
const ANCHOR_STEP = stepOf('anchor');
const CHECK_STEP = stepOf('inspect');
const EXIT_EYE = [3.08, 19.95, -1.36];
const LIFELINE_CLIP = [1.35, 19.405, -0.708];

const $ = (id) => document.getElementById(id);
const els = {
  loading: $('loading-screen'),
  container: $('canvas-container'),
  vignette: $('fx-vignette'),
  flash: $('fx-flash'),
  fade: $('fx-fade'),
  hotspotLayer: $('hotspot-layer'),
  hudTop: $('hud-top'),
  hudStepLabel: $('hud-step-label'),
  hudModeTag: $('hud-mode-tag'),
  btnVo: $('btn-vo'),
  btnAudio: $('btn-audio'),
  btnResetCam: $('btn-reset-cam'),
  btnXR: $('btn-xr'),
  inputGlb: $('input-glb-file'),
  interactBar: $('interact-bar'),
  interactPrompt: $('interact-prompt'),
  interactExtra: $('interact-extra-actions'),
  subtitleBox: $('subtitle-box'),
  subtitleSpeaker: $('subtitle-speaker'),
  subtitleText: $('subtitle-text'),
  btnSkipStep: $('btn-skip-step'),
  mcCanvas: $('mc-canvas'),
  mcQuestionText: $('mc-question-text'),
  mcOptionsList: $('mc-options-list'),
  btnMcConfirm: $('btn-mc-confirm'),
  feedbackModal: $('feedback-modal'),
  feedbackCard: $('feedback-card'),
  feedbackBanner: $('feedback-banner'),
  feedbackTitle: $('feedback-title'),
  feedbackDesc: $('feedback-desc'),
  feedbackRules: $('feedback-rules'),
  feedbackSource: $('feedback-source'),
  btnFeedbackRetry: $('btn-feedback-retry'),
  btnFeedbackNext: $('btn-feedback-next'),
  screenMenu: $('screen-menu'),
  inputTrainee: $('input-trainee-id'),
  btnStart: $('btn-start'),
  screenReport: $('screen-report'),
  repStamp: $('rep-stamp'),
  repScore: $('rep-score'),
  repCorrect: $('rep-correct'),
  repMeta: $('rep-meta'),
  repStepsList: $('rep-steps-list'),
  btnRestartAll: $('btn-restart-all'),
};

// --- Three.js Renderer & World ---
const sound = new SoundEngine();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.08, 400);
scene.add(camera); // required so camera-mounted FirstPersonRig renders!

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.xr.enabled = true;
els.container.appendChild(renderer.domElement);

const site = buildHongKongSite(scene, renderer);
const scaffold = buildBambooScaffold(scene);
const worker = buildConstructionWorker(scene);
const fpRig = buildFirstPersonRig(camera);

// WebXR (Quest) support
const vr = createVR({
  renderer, scene, camera, fpRig, sound, state,
  steps: CIC_MODULE.steps,
  getHints: () => activeHints,
});

// --- 3D Spatial Hint Markers ---
let activeHints = [];
function clearHints() {
  els.hotspotLayer.innerHTML = '';
  activeHints = [];
  els.hotspotLayer.classList.add('hidden');
}

function addSpatialHint({ id, label, pos, variant = 'normal', standard, action, onClick }) {
  els.hotspotLayer.classList.remove('hidden');
  const el = document.createElement('div');
  el.className = `spatial-hint ${variant}`;
  const rule = standard ? `<small>法例標準：${standard}</small>` : '';
  el.innerHTML = `<div class="hint-pill"><span>${label}</span>${rule}</div><div class="hint-chevron"></div>`;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick(el);
  });
  els.hotspotLayer.appendChild(el);
  activeHints.push({ id, el, action, pos: new THREE.Vector3(...pos) });
  return el;
}

// One large button that always performs the next hands-on action, so nobody has to hunt for it.
const nextActionBtn = $('btn-next-action');
nextActionBtn.addEventListener('click', () => activeHints.find((h) => h.action && !h.el.classList.contains('done'))?.el.click());
function updateNextAction() {
  const next = state.phase === 'step' && activeHints.find((h) => h.action && !h.el.classList.contains('done'));
  const busy = state.interactBusy;
  const text = busy ? '進行中，請稍等…' : next ? `▶ ${next.action}` : '';
  nextActionBtn.classList.toggle('hidden', !text || (!next && !activeHints.some((h) => h.action)));
  if (nextActionBtn.textContent !== text) nextActionBtn.textContent = text;
  nextActionBtn.disabled = busy;
  activeHints.forEach((h) => h.el.classList.toggle('next', !busy && h === next));
}

function updateSpatialHints() {
  updateNextAction();
  if (els.hotspotLayer.classList.contains('hidden')) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const compact = w <= 700 || h <= 500;
  const placed = [];
  activeHints.forEach(({ el, pos, action }) => {
    const p = pos.clone().project(camera);
    // Narrow screens crop the sides, so keep targets that are in front pinned to the edge.
    const limit = compact || action ? 3 : 1.08;
    const onScreen = p.z > -1 && p.z < 1 && Math.abs(p.x) < limit && Math.abs(p.y) < limit;
    if (!onScreen) {
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
      return;
    }
    const bw = el.offsetWidth;
    const bh = el.offsetHeight;
    const clamp = THREE.MathUtils.clamp;
    const x = clamp((p.x * 0.5 + 0.5) * w, bw / 2 + 6, w - bw / 2 - 6);
    const minY = safeArea.top + bh / 2 + 6;
    const maxY = Math.max(minY, h - safeArea.bottom - bh / 2 - 6);
    const wantY = clamp((-p.y * 0.5 + 0.5) * h, minY, maxY);
    // Move vertically to the nearest spot that does not cover an earlier label.
    const hits = (y) => placed.some((o) => Math.abs(o.x - x) < (o.w + bw) / 2 + 4 && Math.abs(o.y - y) < (o.h + bh) / 2 + 2);
    const y = [wantY, ...placed.flatMap((o) => [o.y + (o.h + bh) / 2 + 4, o.y - (o.h + bh) / 2 - 4])]
      .filter((c) => c >= minY && c <= maxY && !hits(c))
      .sort((a, b) => Math.abs(a - wantY) - Math.abs(b - wantY))[0] ?? wantY;
    placed.push({ x, y, w: bw, h: bh });
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.opacity = '1';
    el.style.pointerEvents = 'auto';
  });
}

// Heights taken by the top bars and subtitle, so other UI can stay clear of them.
const safeArea = { top: 0, bottom: 0 };
function updateSafeArea() {
  const root = document.documentElement.style;
  const hudBottom = els.hudTop.getBoundingClientRect().bottom;
  root.setProperty('--hud-bottom', `${hudBottom}px`);
  safeArea.top = Math.max(hudBottom, els.interactBar.getBoundingClientRect().bottom);
  const sub = els.subtitleBox.getBoundingClientRect();
  safeArea.bottom = sub.height ? window.innerHeight - sub.top : 0;
  root.setProperty('--safe-top', `${safeArea.top}px`);
  root.setProperty('--safe-bottom', `${safeArea.bottom}px`);
}
const safeAreaObserver = new ResizeObserver(updateSafeArea);
[els.hudTop, els.interactBar, els.subtitleBox].forEach((el) => safeAreaObserver.observe(el));
window.addEventListener('resize', updateSafeArea);

function showVO(speaker, text, showSkip = false) {
  els.subtitleBox.classList.remove('hidden');
  els.subtitleSpeaker.textContent = speaker;
  els.subtitleText.textContent = text;
  els.btnSkipStep.classList.toggle('hidden', !showSkip);
  sound.speak(text);
}

function hideAllStepUIs() {
  clearHints();
  els.interactBar.classList.add('hidden');
  els.mcCanvas.classList.add('hidden');
  els.feedbackModal.classList.add('hidden');
  els.vignette.style.opacity = '0';
  els.fade.style.opacity = '0';
  els.flash.style.opacity = '0';
  scaffold.setAnchorHintsVisible(false);
  fpRig.clearAction();
  fpRig.setHeldProp(null);
}

// Life-threatening outcomes: training must redo the step, assessment fails outright.
const FATAL_CONSEQUENCES = new Set(['fall', 'bamboo_snap', 'arrested_fall', 'hammer_drop']);

function recordStepLog(step, passedFirstTry, earnedPoints, chosenSummary, fatal = false) {
  const existing = state.stepLogs[step.index];
  const hadFatal = fatal || !!existing?.fatal;
  if (!existing) {
    state.stepLogs[step.index] = {
      stepIndex: step.index,
      category: step.category || step.shortLabel,
      title: step.title,
      firstTryPass: passedFirstTry,
      attempts: 1,
      points: earnedPoints,
      maxPoints: step.maxPoints || 15,
      chosenSummary,
      lawSummary: step.lawSummary || '',
      lawSource: step.lawSource || '',
    };
  } else {
    existing.attempts += 1;
    existing.chosenSummary = chosenSummary;
    if (earnedPoints > existing.points) {
      existing.points =
        state.mode === 'training'
          ? Math.max(existing.points, Math.round((step.maxPoints || 15) * 0.6))
          : existing.points;
    }
  }
  state.stepLogs[step.index].fatal = hadFatal;
}

// --- Core CIC 10-Step Runner ---
function startModule() {
  sound.resume();
  sound.playClick();
  state.traineeId = els.inputTrainee.value.trim() || 'S001';
  state.stepIdx = 0;
  state.completedInteractItems.clear();
  state.stepLogs = {};
  scaffold.resetProps();
  site.resetWallPatches();
  site.setStormMode(false);
  sound.setStormMode(false);

  els.hudModeTag.textContent = state.mode === 'training' ? '訓練模式' : '評核模式';
  els.screenMenu.classList.add('hidden');
  els.screenReport.classList.add('hidden');
  els.hudTop.classList.remove('hidden');

  enterStep(0);
}

function enterStep(idx) {
  const step = CIC_MODULE.steps[idx];
  if (!step) {
    enterReport();
    return;
  }

  state.stepIdx = idx;
  state.phase = 'step';
  state.interactBusy = false;
  hideAllStepUIs();
  state.tailOnLifeline = idx > CHECK_STEP; // the second tail is clipped at the start of the check step

  // Dynamic storm weather toggle
  const stormOn = !!step.storm;
  site.setStormMode(stormOn);
  sound.setStormMode(stormOn);

  const totalSteps = CIC_MODULE.steps.length;
  els.hudStepLabel.textContent = `${step.chapter} • 步驟 ${idx + 1}/${totalSteps}：${step.shortLabel}`;

  state.yawCenter = 0;
  scaffold.hideLanyard();
  state.consequenceType = null;
  // The colleague only goes out once the scaffold has been confirmed safe.
  worker.root.visible = idx > CHECK_STEP;

  if (step.type === 'AnimationStep') {
    fpRig.setVisible(step.animPreset === 'step_out_walk');
    setupAnimationStep(step);
  } else if (step.type === 'InteractStep') {
    fpRig.setVisible(true);
    if (step.interactKind === 'ppe') setupPpeInteractStep(step);
    else if (step.interactKind === 'inspect') setupInspectStep(step);
    else if (step.interactKind === 'anchor') setupAnchorInteractStep(step);
    else if (step.interactKind === 'plaster') setupPlasterInteractStep(step);
  } else if (step.type === 'MCStep') {
    fpRig.setVisible(true);
    setupMcStep(step);
  }
}

function checkNextStep() {
  sound.stopSpeech();
  enterStep(state.stepIdx + 1);
}

// AnimationStep (Steps 1 & 4)
function setupAnimationStep(step) {
  state.animLineIdx = 0;
  state.animTimer = 0;
  state.footstepClock = 0;
  const line = step.lines[0];
  showVO(line.speaker, line.text, true);
}

// Step 2: Hands-on 4-Item PPE Equip SAFELY INDOORS before stepping out onto bamboo scaffold!
function setupPpeInteractStep(step) {
  state.completedInteractItems.clear();
  // Step back on portrait screens so all four PPE items fit.
    state.camBasePos.set(2.42, 19.62, window.innerWidth < window.innerHeight ? -1.75 : -2.55);
  state.lookYaw = 0.0; // Facing -Z straight at the indoor PPE workbench (z = -4.25)
  state.lookPitch = -0.26;
  state.targetFov = 64;

  els.interactBar.classList.remove('hidden');
  els.interactPrompt.textContent = `${step.prompt} (0/${step.items.length})`;
  els.interactExtra.innerHTML = '';
  showVO('步驟指引', step.voStart, false);

  step.items.forEach((item) => {
    addSpatialHint({
      id: item.id,
      label: item.label,
      pos: item.pos,
      variant: 'normal',
      action: item.label,
      onClick: (el) => {
        if (state.phase !== 'step' || state.interactBusy || state.completedInteractItems.has(item.id)) return;
        sound.resume();
        state.interactBusy = true;
        sound.playEquip();
        fpRig.playAction(item.handAnim || 'gloves', 1.75);
        state.completedInteractItems.add(item.id);
        scaffold.equipPpeItem(item.id);
        el.classList.add('done');
        el.querySelector('.hint-pill span').textContent = `✓ ${item.label}`;
        els.interactPrompt.textContent = `${step.prompt} (${state.completedInteractItems.size}/${step.items.length})`;
        showVO('裝備穿戴中', item.vo, false);

        setTimeout(() => {
          state.interactBusy = false;
          if (state.completedInteractItems.size >= step.items.length && state.stepIdx === step.index) {
            recordStepLog(step, true, step.maxPoints, '已穿戴安全帽、全身式安全帶、防滑手套並檢查安全鞋');
            sound.playSuccess();
            showVO('現場安全主任', step.voDone, false);
            setTimeout(() => {
              if (state.stepIdx === step.index && state.phase === 'step') checkNextStep();
            }, 2200);
          }
        }, 1600);
      },
    });
  });
}

// Scaffold safety confirmation: a close-up per item, then the trainee chooses to start work.
function setupInspectStep(step) {
  state.completedInteractItems.clear();
  state.camBasePos.set(1.9, 19.65, -0.18);
  const baseView = () => {
    state.lookYaw = state.yawCenter = Math.PI / 2; // along the walkway
    state.lookPitch = -0.3;
    state.targetFov = 70;
  };
  baseView();

  state.lookYaw = state.yawCenter = 1.0;

  els.interactBar.classList.remove('hidden');
  els.interactExtra.innerHTML = '';
  const startChecks = () => {
  baseView();
  els.interactPrompt.textContent = `${step.prompt} (0/${step.items.length})`;
  showVO('開工前確認', step.voStart, false);
  step.items.forEach((item) => {
    addSpatialHint({
      id: item.id,
      label: item.label,
      standard: item.standard,
      action: `${item.label}（未檢查）`,
      pos: item.pos,
      onClick: (el) => {
        if (state.phase !== 'step' || state.interactBusy || state.completedInteractItems.has(item.id)) return;
        sound.resume();
        sound.playClick();
        state.interactBusy = true;
        state.completedInteractItems.add(item.id);
        el.classList.add('done');
        el.querySelector('.hint-pill span').textContent = `✓ ${item.label.replace('檢查', '已確認')}`;
        els.interactPrompt.textContent = `${step.prompt} (${state.completedInteractItems.size}/${step.items.length})`;
        showVO('安全確認', item.vo, false);

        const d = new THREE.Vector3(...item.pos).sub(state.camBasePos);
        state.lookYaw = Math.atan2(-d.x, -d.z);
        state.lookPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
        state.targetFov = item.fov;

        setTimeout(() => {
          if (state.stepIdx !== step.index || state.phase !== 'step') return;
          state.interactBusy = false;
          baseView();
          if (state.completedInteractItems.size < step.items.length) return;
          recordStepLog(step, true, step.maxPoints, step.doneSummary);
          sound.playSuccess();
          els.interactPrompt.textContent = step.voDone;
          const go = document.createElement('button');
          go.className = 'interact-go-btn';
          go.textContent = '開始施工';
          go.addEventListener('click', () => {
            if (state.stepIdx === step.index && state.phase === 'step') checkNextStep();
          });
          els.interactExtra.appendChild(go);
        }, 3500);
      },
    });
  });
  };

  // Step onto the scaffold: clip the second tail to the lifeline's fall arrester before anything else.
  const second = step.secondTail;
  els.interactPrompt.textContent = second.prompt;
  showVO('防墮繫穩操作', second.voStart, false);
  addSpatialHint({
    id: 'clip_second_tail',
    label: second.label,
    action: second.label,
    pos: LIFELINE_CLIP,
    onClick: () => {
      if (state.phase !== 'step' || state.interactBusy) return;
      sound.resume();
      state.interactBusy = true;
      clearHints();
      const d = new THREE.Vector3(...LIFELINE_CLIP).sub(state.camBasePos);
      state.lookYaw = Math.atan2(-d.x, -d.z);
      state.lookPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      state.targetFov = 60;
      fpRig.setHeldProp('carabiner');
      fpRig.playAction('clip', 2.4);
      setTimeout(() => {
        if (state.stepIdx !== step.index || state.phase !== 'step') return;
        state.tailOnLifeline = true;
        sound.playCarabinerLock();
        showVO('安全系統確認', second.voDone, false);
      }, 900);
      setTimeout(() => {
        if (state.stepIdx !== step.index || state.phase !== 'step') return;
        state.interactBusy = false;
        fpRig.setHeldProp(null);
        startChecks();
      }, 5200);
    },
  });
}
// Step 7: Hands-On Carabiner Clip to Lifeline SnapZone (strictly INSIDE outer bamboo rail z=+0.42!)
function setupAnchorInteractStep(step) {
  // Still indoors, facing the exit: clip on before stepping out.
  state.camBasePos.set(2.3, 19.62, window.innerWidth < window.innerHeight ? -3.3 : -2.6);
  state.lookYaw = state.yawCenter = Math.PI;
  state.lookPitch = 0.0;
  state.targetFov = 70;
  scaffold.hideLanyard();
  scaffold.setAnchorHintsVisible(true);
  fpRig.setHeldProp('carabiner');

  els.interactBar.classList.remove('hidden');
  els.interactPrompt.textContent = step.prompt;
  els.interactExtra.innerHTML = '';

  const skipBtn = document.createElement('button');
  skipBtn.className = 'interact-danger-btn';
  skipBtn.textContent = step.skipAction.label;
  skipBtn.addEventListener('click', () =>
    triggerAnchorChoice(step, { ...step.skipAction, isCorrect: false, pos: null })
  );
  els.interactExtra.appendChild(skipBtn);

  showVO('防墮繫穩操作', step.voStart, false);

  step.anchorTargets.forEach((t) => {
    addSpatialHint({
      id: t.id,
      label: t.label,
      pos: t.pos,
      variant: state.mode === 'assessment' ? 'normal' : t.isCorrect ? 'normal' : 'danger',
      onClick: () => triggerAnchorChoice(step, t),
    });
  });
}

function triggerAnchorChoice(step, target) {
  if (state.phase !== 'step') return;
  sound.resume();
  clearHints();
  els.interactBar.classList.add('hidden');
  scaffold.setAnchorHintsVisible(false);

  recordStepLog(step, !!target.isCorrect, target.isCorrect ? step.maxPoints : 0, target.label, FATAL_CONSEQUENCES.has(target.consequence));

  state.phase = 'consequence';
  state.consequenceType = target.consequence;
  state.consequenceTimer = 0;
  state.consequenceStartMs = performance.now();
  state.consequenceMeta = { step, target };

  if (target.consequence === 'safe_clip') {
    fpRig.playAction('clip', 2.8);
    setTimeout(() => {
      if (target.pos) scaffold.connectLanyard(target.pos, [2.35, 19.1, -2.0]);
      sound.playCarabinerLock();
    }, 950);
    setTimeout(() => sound.playSuccess(), 1850);
    showVO('安全系統確認', step.voDone, false);
  } else if (target.consequence === 'bamboo_snap') {
    fpRig.playAction('clip', 1.1);
    setTimeout(() => {
      if (target.pos) scaffold.connectLanyard(target.pos);
      sound.playCarabinerLock();
    }, 450);
    setTimeout(() => {
      scaffold.triggerBambooBreak();
      sound.playBambooSnap();
      fpRig.playAction('fall', 4.5);
    }, 1150);
    setTimeout(() => sound.playFallWhoosh(), 1400);
    showVO('緊急意外', '你將安全鉤扣喺竹棚橫竹！踏出一步失足滑倒，橫竹同尼龍蔑瞬間斷裂！', false);
  } else {
    fpRig.playAction('fall', 4.5);
    setTimeout(() => sound.playFallWhoosh(), 450);
    showVO('緊急意外', '未扣安全帶！你踩中濕滑棚板失足跌出 18 米高竹棚！', false);
  }
}

// Step 9: Hands-On 3-Patch Exterior Wall Plastering (strictly INSIDE bamboo walkway!)
function setupPlasterInteractStep(step) {
  state.completedInteractItems.clear();
  // Wide screens see all patches at once; portrait screens turn to the next one.
  const faceNext = () => {
    const left = step.items.filter((i) => !state.completedInteractItems.has(i.id));
    if (!left.length) return;
    const wide = window.innerWidth > window.innerHeight;
    state.camBasePos.set(wide ? left.reduce((sum, i) => sum + i.pos[0], 0) / left.length : left[0].pos[0], 19.55, 0.05);
  };
  faceNext();
  state.lookYaw = 0.0;
  state.lookPitch = -0.04;
  state.targetFov = 66;
  fpRig.setHeldProp('trowel');

  els.interactBar.classList.remove('hidden');
  els.interactPrompt.textContent = `${step.prompt} (0/${step.items.length})`;
  els.interactExtra.innerHTML = '';
  showVO('外牆批盪實作', step.voStart, false);

  step.items.forEach((item) => {
    addSpatialHint({
      id: item.id,
      label: item.label,
      pos: item.pos,
      variant: 'normal',
      action: item.label,
      onClick: (el) => {
        if (state.phase !== 'step' || state.interactBusy || state.completedInteractItems.has(item.id)) return;
        sound.resume();
        state.interactBusy = true;
        if (window.innerWidth <= window.innerHeight) state.camBasePos.x = item.pos[0];
        fpRig.playAction('plaster', 2.0);
        sound.playTrowel();
        setTimeout(() => sound.playTrowel(), 650);
        setTimeout(() => sound.playTrowel(), 1300);

        state.completedInteractItems.add(item.id);
        el.classList.add('done');
        el.querySelector('.hint-pill span').textContent = `✓ ${item.label}`;
        els.interactPrompt.textContent = `${step.prompt} (${state.completedInteractItems.size}/${step.items.length})`;
        showVO('批盪施工中', item.vo, false);

        setTimeout(() => {
          site.repairWallPatch(item.id);
          state.interactBusy = false;
          faceNext();
          if (state.completedInteractItems.size >= step.items.length && state.stepIdx === step.index) {
            recordStepLog(step, true, step.maxPoints, step.doneSummary);
            sound.playSuccess();
            showVO('現場安全主任', step.voDone, false);
            setTimeout(() => {
              if (state.stepIdx === step.index && state.phase === 'step') checkNextStep();
            }, 2400);
          }
        }, 1900);
      },
    });
  });
}

// MCStep (Steps 3, 6, 8, 10)
function setupMcStep(step) {
  state.selectedMcOption = null;
  els.btnMcConfirm.disabled = true;

  if (step.camPreset === 'form5') {
    // Still SAFELY INDOORS beside the scaffold exit doorway, inspecting Form 5 on left wall!
    state.camBasePos.set(2.8, 19.6, -2.05);
    state.lookYaw = state.yawCenter = Math.PI / 2; // square on to the Form 5 board
    state.lookPitch = 0;
    state.targetFov = Math.max(55, THREE.MathUtils.radToDeg(2 * Math.atan(0.57 / (window.innerWidth / window.innerHeight) / 1.16)));
  } else if (step.camPreset === 'reach') {
    state.camBasePos.set(-0.6, 19.65, -0.18);
    state.lookYaw = 0.75;
    state.lookPitch = -0.08;
    state.targetFov = 66;
  } else if (step.camPreset === 'hammer_edge') {
    state.camBasePos.set(0.35, 19.55, -0.2);
    state.lookYaw = -0.58;
    state.lookPitch = -0.52;
    state.targetFov = 60;
  } else if (step.camPreset === 'storm_evac') {
    state.camBasePos.set(0.0, 19.65, -0.18);
    state.lookYaw = 0.15;
    state.lookPitch = 0.08;
    state.targetFov = 66;
  }

  showVO(step.storm ? '緊急天氣警報' : '安全測驗', step.voStart, false);

  els.mcQuestionText.textContent = step.question;
  els.mcOptionsList.innerHTML = '';

  step.options.forEach((opt) => {
    const btn = document.createElement('button');
    btn.className = 'mc-opt-btn';
    btn.innerHTML = `
      <div class="mc-letter-cube">
        <span class="l-side">${opt.letter}</span>
        <span class="l-front">${opt.letter}</span>
      </div>
      <span>${opt.text}</span>
    `;
    btn.addEventListener('click', () => {
      sound.resume();
      sound.playClick();
      document.querySelectorAll('.mc-opt-btn').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      state.selectedMcOption = opt;
      els.btnMcConfirm.disabled = false;
    });
    els.mcOptionsList.appendChild(btn);
  });

  if (step.camPreset !== 'form5') {
    els.mcCanvas.classList.remove('hidden');
    return;
  }
  els.interactBar.classList.remove('hidden');
  els.interactPrompt.textContent = '先睇清楚牆上嘅表格五告示。';
  els.interactExtra.innerHTML = '';
  const read = document.createElement('button');
  read.className = 'interact-go-btn';
  read.textContent = '睇完，開始作答';
  read.addEventListener('click', () => {
    els.interactBar.classList.add('hidden');
    els.mcCanvas.classList.remove('hidden');
  });
  els.interactExtra.appendChild(read);
}

function submitMcOption() {
  const step = CIC_MODULE.steps[state.stepIdx];
  const opt = state.selectedMcOption;
  if (!step || !opt || state.phase !== 'step') return;

  els.mcCanvas.classList.add('hidden');
  recordStepLog(step, opt.isCorrect, opt.isCorrect ? step.maxPoints : 0, `[${opt.letter}] ${opt.text}`, FATAL_CONSEQUENCES.has(opt.consequence));

  if (opt.consequence === 'hammer_secure') {
    scaffold.secureHammer();
    sound.playSuccess();
    showVO('安全主任', opt.voDone || opt.explanation, false);
    openFeedbackModal(true, opt.title, opt.explanation, step.rules, step.lawSource, false);
  } else if (opt.consequence === 'pass') {
    sound.playSuccess();
    showVO('安全主任', opt.voDone || opt.explanation, false);
    openFeedbackModal(true, opt.title, opt.explanation, step.rules, step.lawSource, false);
  } else if (opt.consequence === 'safe_retreat') {
    // 3.5-second first-person safe walk back indoors!
    state.phase = 'consequence';
    state.consequenceType = 'safe_retreat';
    state.consequenceTimer = 0;
    state.consequenceStartMs = performance.now();
    state.consequenceMeta = { step, opt };
    worker.root.visible = false;
    sound.playSuccess();
    showVO('安全撤離中', opt.voDone || opt.explanation, false);
  } else if (opt.consequence === 'hammer_drop') {
    state.phase = 'consequence';
    state.consequenceType = 'hammer_drop';
    state.consequenceTimer = 0;
    state.consequenceStartMs = performance.now();
    state.consequenceMeta = { step, opt };
    scaffold.triggerHammerDrop();
    sound.playToolDrop();
    showVO('危險警告', '唔好！把鐵鎚跌咗落 18 米下嘅旺角馬路！', false);
  } else if (opt.consequence === 'fall') {
    state.phase = 'consequence';
    state.consequenceType = 'fall';
    state.consequenceTimer = 0;
    state.consequenceStartMs = performance.now();
    state.consequenceMeta = { step, target: opt };
    fpRig.playAction('fall', 4.5);
    setTimeout(() => sound.playFallWhoosh(), 350);
    showVO('緊急意外', opt.vo, false);
  } else if (opt.consequence === 'bamboo_snap' || opt.consequence === 'arrested_fall') {
    state.phase = 'consequence';
    state.consequenceType = opt.consequence;
    state.consequenceStartMs = performance.now();
    state.consequenceMeta = { step, target: opt };
    if (opt.consequence === 'bamboo_snap') {
      setTimeout(() => {
        scaffold.triggerBambooBreak();
        sound.playBambooSnap();
        fpRig.playAction('fall', 4.5);
      }, 1150);
      setTimeout(() => sound.playFallWhoosh(), 1400);
    } else {
      fpRig.playAction('fall', 3.2);
      setTimeout(() => sound.playFallWhoosh(), 500);
      setTimeout(() => sound.playCarabinerLock(), 1500);
    }
    showVO('緊急意外', opt.vo, false);
  } else {
    sound.playWarning();
    els.vignette.style.opacity = '0.55';
    showVO('危險警告', opt.explanation, false);
    openFeedbackModal(false, opt.title, opt.explanation, step.rules, step.lawSource, state.mode === 'training');
  }
}

function openFeedbackModal(isCorrect, title, desc, rules, source, allowRetry) {
  state.phase = 'feedback';
  els.feedbackCard.className = `cic-feedback-card ${isCorrect ? 'correct' : 'wrong'}`;
  els.feedbackBanner.textContent = isCorrect ? '✓ 正確安全操作' : '✗ 危險操作警告';
  els.feedbackTitle.textContent = title;
  els.feedbackDesc.textContent = desc;
  els.feedbackRules.innerHTML = (rules || []).map((r) => `<li>${r}</li>`).join('');
  els.feedbackSource.textContent = source || '';
  els.btnFeedbackRetry.classList.toggle('hidden', !allowRetry);
  const mustRetry = !isCorrect && allowRetry && !!state.stepLogs[state.stepIdx]?.fatal;
  els.btnFeedbackNext.classList.toggle('hidden', mustRetry);
  els.btnFeedbackNext.textContent = state.stepIdx >= CIC_MODULE.steps.length - 1 ? '查看完整成績報告' : '繼續下一步';
  els.feedbackModal.classList.remove('hidden');
}

function enterReport() {
  state.phase = 'report';
  hideAllStepUIs();
  fpRig.setVisible(false);
  site.setStormMode(false);
  sound.setStormMode(false);
  els.hudTop.classList.add('hidden');
  els.subtitleBox.classList.add('hidden');
  sound.stopSpeech();

  const logs = Object.values(state.stepLogs).sort((a, b) => a.stepIndex - b.stepIndex);
  const totalScore = logs.reduce((acc, l) => acc + l.points, 0);
  const maxTotal = logs.reduce((acc, l) => acc + l.maxPoints, 0) || 100;
  const firstPassCount = logs.filter((l) => l.firstTryPass).length;
  const fatalCount = logs.filter((l) => l.fatal).length;
  const failedByFatal = state.mode === 'assessment' && fatalCount > 0;
  const passed = !failedByFatal && totalScore >= Math.round(maxTotal * 0.75);

  els.repScore.textContent = `${totalScore} / ${maxTotal}`;
  els.repCorrect.textContent = `${firstPassCount} / ${logs.length}`;
  els.repMeta.replaceChildren(...[state.traineeId, state.mode === 'training' ? '訓練' : '評核', ...(failedByFatal ? [`致命錯誤 ${fatalCount} 項，評核不合格`] : [])].map((s, i) => Object.assign(document.createElement('span'), { textContent: i ? ` • ${s}` : s })));
  els.repStamp.textContent = passed ? '合格' : '需重溫';
  els.repStamp.className = `rep-stamp ${passed ? 'pass' : 'fail'}`;

  els.repStepsList.innerHTML = '';
  logs.forEach((log) => {
    const item = document.createElement('div');
    item.className = 'rep-step-item';
    item.innerHTML = `
      <div class="rep-step-top">
        <span class="rep-step-badge ${log.firstTryPass ? 'ok' : 'err'}">${log.fatal ? '✗ 致命錯誤' : log.firstTryPass ? '✓ 合格' : '✗ 曾犯錯'}</span>
        <span class="rep-step-title">${log.category}：${log.title}</span>
        <strong style="color:#4c9118;font-size:13px;">${log.points}/${log.maxPoints} 分 ▾</strong>
      </div>
      <div class="rep-step-extra hidden">
        <div><strong>你的操作：</strong>${log.chosenSummary}（嘗試 ${log.attempts} 次）</div>
        <div style="margin-top:4px;"><strong>安全重點：</strong>${log.lawSummary}</div>
        <div style="margin-top:3px;color:#64748b;font-size:11.5px;">${log.lawSource}</div>
      </div>
    `;
    item.querySelector('.rep-step-top').addEventListener('click', () => {
      item.querySelector('.rep-step-extra').classList.toggle('hidden');
    });
    els.repStepsList.appendChild(item);
  });

  els.screenReport.classList.remove('hidden');

  saveReport({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    time: new Date().toISOString(),
    traineeId: state.traineeId,
    mode: state.mode === 'training' ? '訓練' : '評核',
    score: totalScore,
    maxScore: maxTotal,
    passed,
    steps: logs.map((l) => ({
      category: l.category,
      title: l.title,
      chosen: l.chosenSummary,
      firstTry: l.firstTryPass,
      fatal: !!l.fatal,
      attempts: l.attempts,
      points: l.points,
      max: l.maxPoints,
    })),
  });
}

async function saveReport(record) {
  const status = $('rep-save-status');
  status.textContent = '正在儲存成績…';
  const result = await saveRecord(record);
  status.textContent = {
    saved: '✓ 成績已自動存入導師電腦，毋須下載。',
    pending: '暫時連唔到導師電腦：成績已存喺呢部裝置，下次連上會自動補傳。',
    failed: '未能儲存成績，請通知導師記低分數。',
  }[result];
}

// --- UI Events ---
document.querySelectorAll('.cic-mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.cic-mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.mode = btn.dataset.mode;
  });
});

els.btnStart.addEventListener('click', startModule);
els.btnSkipStep.addEventListener('click', () => {
  if (state.phase === 'step' && CIC_MODULE.steps[state.stepIdx]?.type === 'AnimationStep') {
    checkNextStep();
  }
});
els.btnMcConfirm.addEventListener('click', submitMcOption);
els.btnFeedbackRetry.addEventListener('click', () => {
  scaffold.resetConsequences();
  enterStep(state.stepIdx);
});
els.btnFeedbackNext.addEventListener('click', checkNextStep);
els.btnRestartAll.addEventListener('click', () => {
  state.phase = 'menu';
  hideAllStepUIs();
  fpRig.setVisible(false);
  site.setStormMode(false);
  sound.setStormMode(false);
  els.screenReport.classList.add('hidden');
  els.screenMenu.classList.remove('hidden');
  scaffold.resetProps();
  site.resetWallPatches();
});

els.btnVo.addEventListener('click', () => {
  sound.setVoEnabled(!sound.voEnabled);
  els.btnVo.classList.toggle('active', sound.voEnabled);
  els.btnVo.textContent = sound.voEnabled ? '🗣️ 語音開' : '🔇 語音關';
});

els.btnAudio.addEventListener('click', () => {
  sound.resume();
  sound.setEnabled(!sound.enabled);
  els.btnAudio.textContent = sound.enabled ? '🔊' : '🔇';
});

els.btnResetCam.addEventListener('click', () => {
  state.lookYaw = state.yawCenter + 0.05;
  state.lookPitch = -0.05;
  state.targetFov = 60;
});

if (els.inputGlb) {
  els.inputGlb.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await worker.loadCustomGlbFile(file);
      showVO('系統', `已成功載入自訂 3D 工人模型：${file.name}`, false);
    } catch {
      showVO('系統', '模型載入失敗，請確認檔案為有效 .glb / .gltf。', false);
    }
    e.target.value = '';
  });
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (state.phase !== 'step') return;
  state.isDragging = true;
  state.lastMouseX = e.clientX;
  state.lastMouseY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!state.isDragging) return;
  const dx = e.clientX - state.lastMouseX;
  const dy = e.clientY - state.lastMouseY;
  state.lastMouseX = e.clientX;
  state.lastMouseY = e.clientY;
  state.lookYaw = THREE.MathUtils.clamp(state.lookYaw - dx * 0.0045, state.yawCenter - 1.45, state.yawCenter + 1.45);
  state.lookPitch = THREE.MathUtils.clamp(state.lookPitch - dy * 0.0038, -1.15, 0.72);
});

window.addEventListener('pointerup', () => (state.isDragging = false));
window.addEventListener('wheel', (e) => {
  if (state.phase !== 'step' || e.target !== renderer.domElement) return;
  state.targetFov = THREE.MathUtils.clamp(state.targetFov + e.deltaY * 0.03, 38, 76);
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (state.phase === 'step' && e.code === 'Space' && CIC_MODULE.steps[state.stepIdx]?.type === 'AnimationStep') {
    e.preventDefault();
    checkNextStep();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Main Render Loop ---
const clock = new THREE.Clock();
let impactPlayed = false;

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  worker.update(t, dt);
  site.update(dt);
  scaffold.update(t, dt);
  site.craneJib.parent.rotation.y = -0.35 + Math.sin(t * 0.08) * 0.08;

  let isWalking = false;

  camera.fov = THREE.MathUtils.lerp(camera.fov, state.targetFov, 0.12);
  camera.updateProjectionMatrix();

  if (state.phase === 'menu') {
    camera.position.set(
      4.4 + Math.sin(t * 0.16) * 2.1,
      19.75 + Math.sin(t * 0.22) * 0.45,
      6.6 + Math.cos(t * 0.16) * 1.1
    );
    camera.lookAt(-0.35, 19.1, -0.3);
  } else if (state.phase === 'step') {
    const step = CIC_MODULE.steps[state.stepIdx];
    if (step.type === 'AnimationStep') {
      const line = step.lines[state.animLineIdx];
      state.animTimer += dt;
      if (line && state.animTimer >= line.duration) {
        state.animTimer = 0;
        state.animLineIdx++;
        const nextLine = step.lines[state.animLineIdx];
        if (nextLine) {
          showVO(nextLine.speaker, nextLine.text, true);
        } else {
          checkNextStep();
        }
      }

      if (step.animPreset === 'case_intro') {
        // Multi-angle cinematic sweep from street elevation up to the building facade & indoor staging room
        const totalDur = step.lines.reduce((a, l) => a + l.duration, 0);
        const elapsed = step.lines.slice(0, state.animLineIdx).reduce((a, l) => a + l.duration, 0) + state.animTimer;
        const p = Math.min(elapsed / totalDur, 1);
        camera.position.set(
          THREE.MathUtils.lerp(5.8, 2.4, p),
          THREE.MathUtils.lerp(13.5, 19.55, p),
          THREE.MathUtils.lerp(10.5, 2.2, p)
        );
        camera.lookAt(
          THREE.MathUtils.lerp(-0.4, 2.4, p),
          THREE.MathUtils.lerp(18.2, 19.2, p),
          -1.2
        );
      } else if (step.animPreset === 'step_out_walk') {
        // TRUE 9-second first-person walk FROM INDOOR SAFE ROOM -> THROUGH DOORWAY -> ONTO 18m BAMBOO PLANKS -> LOOK DOWN!
        isWalking = true;
        const totalDur = step.lines.reduce((a, l) => a + l.duration, 0);
        const elapsed = step.lines.slice(0, state.animLineIdx).reduce((a, l) => a + l.duration, 0) + state.animTimer;
        const p = Math.min(elapsed / totalDur, 1);

        let cx = 2.4;
        let cz = -2.4;
        if (p < 0.35) {
          // Walk straight out of indoor room (z=-2.4) through doorway (z=-1.2) onto bamboo planks (z=-0.18)
          const sp = p / 0.35;
          cx = 2.4;
          cz = THREE.MathUtils.lerp(-2.4, -0.18, sp);
        } else if (p < 0.72) {
          // Turn left and walk along the center of the 1.2m wooden bamboo walkway toward x = 0.05
          const sp = (p - 0.35) / 0.37;
          cx = THREE.MathUtils.lerp(2.4, 1.9, sp);
          cz = -0.18;
        } else {
          cx = 1.9;
          cz = -0.18;
        }
        const headBob = p < 0.72 ? Math.abs(Math.sin(elapsed * 5.2)) * 0.055 : 0;
        camera.position.set(cx, 19.65 + headBob, cz);

        if (p < 0.72) {
          state.footstepClock += dt;
          if (state.footstepClock > 0.55) {
            state.footstepClock = 0;
            sound.playFootstep();
          }
        }

        if (p < 0.35) {
          camera.lookAt(2.4, 19.3, 4.0);
        } else if (p < 0.68) {
          camera.lookAt(-1.2, 19.2, -0.18);
        } else if (p < 0.9) {
          const dp = (p - 0.68) / 0.22;
          camera.lookAt(0.2, THREE.MathUtils.lerp(19.2, 1.5, Math.sin(dp * Math.PI)), 3.2);
        } else {
          camera.lookAt(-0.4, 19.0, -0.18);
        }
      }
    } else {
      camera.position.copy(state.camBasePos);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = state.lookYaw;
      camera.rotation.x = state.lookPitch;
      camera.rotation.z = 0;
      updateSpatialHints();
    }
  } else if (state.phase === 'consequence') {
    const ot = (performance.now() - state.consequenceStartMs) / 1000;
    state.consequenceTimer = ot;
    const { step, target, opt } = state.consequenceMeta;

    if (state.consequenceType === 'safe_clip') {
      // Smooth first-person focus on right hand clipping steel carabiner + tug test (INSIDE scaffold!)
      camera.position.copy(state.camBasePos);
      camera.lookAt(...target.pos);
      if (ot > 3.1) {
        openFeedbackModal(true, target.title, target.explanation, step.rules, step.lawSource, false);
      }
    } else if (state.consequenceType === 'arrested_fall') {
      // Drop over the outer rail until the lanyard catches, then swing.
      const out = Math.min(ot / 0.7, 1);
      const ft = Math.max(0, ot - 0.5);
      const drop = Math.min(3.4 * ft * ft, 1.9);
      const swing = ft > 0.75 ? Math.sin((ft - 0.75) * 3.2) * Math.exp(-(ft - 0.75) * 0.7) : 0;
      camera.position.set(swing * 0.35, 19.65 - drop + Math.abs(swing) * 0.12, -0.18 + out * 1.15 + swing * 0.12);
      camera.rotation.set(ft < 0.75 ? -0.25 - ft * 1.2 : -1.05 + Math.min(ft - 0.75, 1) * 0.5, swing * 0.4, swing * 0.3);
      els.vignette.style.opacity = String(Math.min(0.6, ft * 0.6));
      if (ot > 4.6) openFeedbackModal(false, target.title, target.explanation, step.rules, step.lawSource, state.mode === 'training');
    } else if (state.consequenceType === 'safe_retreat') {
      // 3.8-second safe first-person walk along wet planks -> turn into doorway -> step BACK INDOORS!
      isWalking = true;
      const p = Math.min(ot / 3.6, 1);
      let rx = 0.0;
      let rz = -0.18;
      if (p < 0.58) {
        const sp = p / 0.58;
        rx = THREE.MathUtils.lerp(0.0, 2.4, sp);
        rz = -0.18;
        camera.lookAt(3.6, 19.45, -0.25);
      } else {
        const sp = (p - 0.58) / 0.42;
        rx = 2.4;
        rz = THREE.MathUtils.lerp(-0.18, -2.5, sp);
        camera.lookAt(2.5, 19.45, -4.5);
      }
      const bob = Math.abs(Math.sin(ot * 5.6)) * 0.045;
      camera.position.set(rx, 19.65 + bob, rz);
      state.footstepClock += dt;
      if (state.footstepClock > 0.5) {
        state.footstepClock = 0;
        sound.playFootstep();
      }
      if (ot > 3.8) {
        openFeedbackModal(true, opt.title, opt.explanation, step.rules, step.lawSource, false);
      }
    } else if (state.consequenceType === 'hammer_drop') {
      // Watch from the platform, then follow the hammer down and hold on the impact.
      const h = scaffold.hammer.position;
      if (ot < 0.5) {
        camera.position.set(0.55, 19.55, 0.06);
        impactPlayed = false;
      } else {
        camera.position.set(h.x + 0.7, Math.max(3.6, h.y + 2.4), h.z + 0.9); // high enough to see over the water barriers
      }
      camera.lookAt(h);
      camera.fov = 52;
      camera.updateProjectionMatrix();
      if (h.y <= 0.11 && !impactPlayed) {
        impactPlayed = true;
        state.impactAt = ot;
        sound.playImpactThud();
        showVO('危險警告', '鐵鎚由 18 米墮落街面，路過嘅人隨時會被擊中喪命。', false);
      }
      if (impactPlayed && ot > state.impactAt + 2.4) {
        openFeedbackModal(false, opt.title, opt.explanation, step.rules, step.lawSource, state.mode === 'training');
      }    } else {
      // Extended 4.6-second dramatic first-person stumble + bamboo snap + 18m plummet!
      const delay = state.consequenceType === 'bamboo_snap' ? 1.35 : 0.65;
      if (ot < delay) {
        camera.position.set(Math.sin(ot * 42) * 0.08, 19.65 - ot * 0.14, 0.15 + ot * 0.42);
        camera.rotation.set(-0.2 - ot * 0.35, 0.12, Math.sin(ot * 32) * 0.09);
        impactPlayed = false;
      } else {
        const ft = ot - delay;
        const drop = Math.min(0.5 * 6.8 * ft * ft, 17.5);
        camera.position.set(
          Math.sin(ft * 6.5) * 0.2,
          Math.max(1.1, 19.5 - drop),
          0.95 + ft * 0.65
        );
        camera.rotation.set(
          THREE.MathUtils.clamp(-0.6 - ft * 0.72, -1.48, 0),
          Math.sin(ft * 2.8) * 0.42,
          Math.sin(ft * 4.5) * 0.46
        );
        els.vignette.style.opacity = String(Math.min(0.92, ft * 0.65));

        if (drop >= 17.0 && !impactPlayed) {
          impactPlayed = true;
          sound.playImpactThud();
          els.flash.style.opacity = '0.82';
          setTimeout(() => (els.flash.style.opacity = '0'), 160);
          els.fade.style.opacity = '0.96';
        }
        if (ft > 3.15) {
          els.fade.style.opacity = '0';
          openFeedbackModal(false, target.title, target.explanation, step.rules, step.lawSource, state.mode === 'training');
        }
      }
    }
  }

  const unclipped = state.consequenceType === 'fall' || state.consequenceType === 'bamboo_snap';
  if (state.stepIdx > ANCHOR_STEP && state.phase !== 'menu' && state.phase !== 'report') {
    if (unclipped || state.consequenceType === 'hammer_drop') scaffold.hideLanyard();
    else {
      // First tail: indoor eye bolt. Second tail: lifeline on the scaffold. One is always connected.
      const onLifeline = state.tailOnLifeline && camera.position.z >= -1.2;
      const body = [camera.position.x, camera.position.y - 0.68, camera.position.z];
      scaffold.connectLanyard(onLifeline ? LIFELINE_CLIP : EXIT_EYE, body, onLifeline ? 1 : 0);
      scaffold.hideLanyard(onLifeline ? 0 : 1);
    }
  }

  fpRig.update(t, dt, isWalking);
  if (vr.active) vr.render(dt);
  else renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);

setTimeout(() => {
  els.loading.style.opacity = '0';
  setTimeout(() => els.loading.classList.add('hidden'), 480);
}, 380);
