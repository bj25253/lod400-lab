import { createProceduralTextures, buildStudioEnvMap, materialFactory } from './pbr-materials.js';

const tabs = document.getElementById('node-tabs');
const errorBox = document.getElementById('load-error');
const nodeCache = new Map();
let activeNode;
let model;
let requestId = 0;

async function readJSON(response) {
  if (!response.ok) throw new Error(response.url + ' HTTP ' + response.status);
  return response.json();
}

function validateLOI(data) {
  const ids = new Set(data.parts.map(p => p.partId));
  const specs = new Set(data.specs.map(s => s.id));
  if (!ids.size || ids.size !== data.parts.length || !specs.has(data.defaultSpec) ||
      specs.size !== data.specs.length || !data.parts.every(p => p.partId && p.explodeVec?.length === 3) ||
      !data.ngOmit.every(id => ids.has(id)) || data.cameraTarget?.length !== 3) {
    throw new Error('Invalid LOI: ' + data.code);
  }
  return data;
}

async function loadNode(id) {
  if (!nodeCache.has(id)) {
    const [loi, module] = await Promise.all([
      fetch(`./nodes/${id}/loi.json`).then(readJSON),
      import(`../nodes/${id}/model.js`)
    ]);
    if (typeof module.buildModel !== 'function') throw new Error('Missing buildModel: ' + id);
    nodeCache.set(id, { id, loi: validateLOI(loi), buildModel: module.buildModel });
  }
  return nodeCache.get(id);
}

function showError(error) {
  errorBox.hidden = false;
  errorBox.textContent = 'データを読み込めません。通信環境を確認して再読み込みしてください。 ' + error.message;
}

async function switchModel(id) {
  const ticket = ++requestId;
  errorBox.hidden = true;
  if (activeNode?.id === id) return;
  try {
    const node = await loadNode(id);
    if (ticket !== requestId) return;
    activeNode = node;
    state.specId = node.loi.defaultSpec;
    state.selectedPartId = node.loi.parts[0].partId;
    state.explode = 0;
    state.clipValue = 1;
    state.ngMode = false;
    state.layerStates = Object.create(null);
    document.getElementById('slider-explode').value = '0';
    document.getElementById('slider-clip').value = '100';
    orbit.targetTheta = Math.PI * 0.24;
    orbit.targetPhi = Math.PI * 0.35;
    orbit.targetRadius = overviewRadius();
    orbit.target = new THREE.Vector3(...node.loi.cameraTarget);
    orbit.targetTarget = new THREE.Vector3(...node.loi.cameraTarget);
    if (!animFrameId) orbit.radius = orbit.targetRadius;
    rebuildScene();
    if (!animFrameId) {
      bindUIEvents();
      bindViewportEvents();
      startLoop();
    }
  } catch (error) {
    if (ticket === requestId) showError(error);
  }
}

async function initCatalog() {
  const { nodes } = await fetch('./nodes/catalog.json').then(readJSON);
  if (!nodes.length || new Set(nodes.map(n => n.id)).size !== nodes.length ||
      !nodes.every(n => /^[a-z0-9-]+$/.test(n.id) && n.label)) {
    throw new Error('Invalid catalog');
  }
  for (const { id, label } of nodes) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.dataset.node = id;
    tab.textContent = label;
    tab.addEventListener('click', () => switchModel(id));
    tabs.appendChild(tab);
  }
  await switchModel(nodes[0].id);
}

// --- Application State ---
const state = {
  specId: null,
  selectedPartId: null,
  explode: 0,
  clipValue: 1,
  clipAxis: 'x',      // 'x' | 'y' | 'z'
  ngMode: false,
  renderMode: 'pbr',  // 'pbr' | 'teach' | 'xray'
  steelFinish: 'primer', // 'primer' | 'raw'
  layerStates: Object.create(null)
};

// --- Three.js Core Variables ---
let scene, camera, renderer, rootGroup, clipPlane, envMapTex;
let partGroups = Object.create(null);
let ngVisualGroup = null;
let raycaster, pointer;
let hoveredPartId = null;
let animFrameId = null;

// Custom Smooth Orbit Camera State
const orbit = {
  theta: Math.PI * 0.24,
  phi: Math.PI * 0.35,
  radius: 6.4,
  target: null,
  targetTarget: null,
  targetTheta: Math.PI * 0.24,
  targetPhi: Math.PI * 0.35,
  targetRadius: 6.4,
  dragMode: 'rotate',
  isDragging: false,
  isPointerDown: false,
  lastX: 0,
  lastY: 0,
  movedDist: 0
};

const canvas = document.getElementById('viewport-canvas');
const container = document.getElementById('viewport-container');
const tooltip = document.getElementById('hover-tooltip');
const hoverName = document.getElementById('hover-name');
const hoverSpec = document.getElementById('hover-spec');

// --- Init Three.js ---
function initThree() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
  } catch (err) {
    document.getElementById('webgl-fallback').classList.remove('hidden');
    return false;
  }

  createProceduralTextures();
  envMapTex = buildStudioEnvMap(renderer);

  scene = new THREE.Scene();
  scene.environment = envMapTex;

  camera = new THREE.PerspectiveCamera(38, container.clientWidth / Math.max(container.clientHeight, 1), 0.1, 100);

  // Architectural 3-Point Studio Lighting
  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.65);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
  keyLight.position.set(6, 9, 7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
  fillLight.position.set(-7, 4, -5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xfbbf24, 0.35);
  rimLight.position.set(1, -4, -6);
  scene.add(rimLight);

  // Reference Floor Grid
  const grid = new THREE.GridHelper(14, 28, 0x334155, 0x1e293b);
  grid.position.y = -2.25;
  scene.add(grid);

  clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10);

  rootGroup = new THREE.Group();
  scene.add(rootGroup);

  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();

  resizeRenderer();
  window.addEventListener('resize', resizeRenderer);
  new ResizeObserver(resizeRenderer).observe(container);
  return true;
}

// Reserve space for overlays, especially on portrait screens.
function overviewRadius() {
  return Math.max(7.55, 7.1 / camera.aspect, container.clientWidth < 720 ? 9.4 : 0);
}

function resizeRenderer() {
  if (!renderer || !camera || !container) return;
  const w = container.clientWidth;
  const h = Math.max(container.clientHeight, 1);
  const followOverview = !model || orbit.targetRadius === orbit.overview;
  camera.aspect = w / h;
  orbit.overview = overviewRadius();
  if (followOverview) orbit.targetRadius = orbit.overview;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

function clearRoot() {
  const resources = new Set();
  rootGroup.traverse(obj => {
    if (obj.geometry) resources.add(obj.geometry);
    if (obj.material) resources.add(obj.material);
  });
  rootGroup.clear();
  resources.forEach(resource => resource.dispose());
  partGroups = Object.create(null);
  hoveredPartId = null;
  tooltip.classList.add('hidden');
}

function registerPart(partId, group) {
  const partData = model.parts.find(p => p.partId === partId);
  if (!partData || partGroups[partId]) throw new Error('Invalid partId: ' + partId);
  group.name = partId;
  const meshes = [];
  group.traverse(child => {
    if (!child.isMesh) return;
    child.userData.partId = partId;
    child.userData.baseOpacity = child.material.opacity;
    child.castShadow = child.receiveShadow = true;
    meshes.push(child);
  });
  partGroups[partId] = { group, basePos: group.position.clone(), meshes, partData };
  rootGroup.add(group);
}

function rebuildScene() {
  clearRoot();
  const { loi, buildModel } = activeNode;
  const spec = loi.specs.find(s => s.id === state.specId);
  // Apply specification overrides to the view, keeping the cached LOI immutable.
  model = {
    ...loi,
    parts: loi.parts.map(p => ({ ...p, spec: spec.partSpecs?.[p.partId] ?? p.spec }))
  };
  ngVisualGroup = buildModel({
    model, spec, registerPart, clipPlane, createSmartMaterial: materialFactory(state, clipPlane)
  });
  if (ngVisualGroup) rootGroup.add(ngVisualGroup);
  if (Object.keys(partGroups).length !== model.parts.length) throw new Error('Incomplete part registration');
  if (!orbit.target) orbit.target = new THREE.Vector3(...model.cameraTarget);
  if (!orbit.targetTarget) orbit.targetTarget = new THREE.Vector3(...model.cameraTarget);
  applyTransformStates();
  renderUI();
}

// --- Apply Explode, Clipping, Visibility, Highlight & NG Mode ---
function applyTransformStates() {

  // Update Clipping Plane Axis & Constant
  if (state.clipAxis === 'x') clipPlane.normal.set(-1, 0, 0);
  else if (state.clipAxis === 'y') clipPlane.normal.set(0, -1, 0);
  else clipPlane.normal.set(0, 0, -1);

  if (state.clipValue >= 0.99) {
    clipPlane.constant = 10;
  } else {
    const minC = state.clipAxis === 'y' ? -1.8 : -1.2;
    const span = state.clipAxis === 'y' ? 3.8 : 3.6;
    clipPlane.constant = minC + state.clipValue * span;
  }

  const isXray = state.renderMode === 'xray';

  model.parts.forEach(function (part) {
    const entry = partGroups[part.partId];
    if (!entry) return;

    const ev = part.explodeVec;
    entry.group.position.set(
      entry.basePos.x + ev[0] * state.explode,
      entry.basePos.y + ev[1] * state.explode,
      entry.basePos.z + ev[2] * state.explode
    );

    const ls = state.layerStates[part.partId] || 'visible';
    const ngOmit = state.ngMode && model.ngOmit.includes(part.partId);
    entry.group.visible = (ls !== 'hidden') && !ngOmit;

    const isSelected = state.selectedPartId === part.partId;
    const isHovered = hoveredPartId === part.partId;

    entry.meshes.forEach(function (m) {
      if (!m.material) return;
      m.material.opacity = m.userData.baseOpacity * (ls === 'ghost' ? 0.2 : 1);
      m.material.depthWrite = !isXray && ls !== 'ghost';
      if (isSelected) {
        m.material.emissive.setHex(0x0284c7);
        m.material.emissiveIntensity = 0.34;
      } else if (isHovered) {
        m.material.emissive.setHex(0x38bdf8);
        m.material.emissiveIntensity = 0.2;
      } else {
        m.material.emissive.setHex(0x000000);
        m.material.emissiveIntensity = 0;
      }
    });
  });

  if (ngVisualGroup) {
    ngVisualGroup.visible = state.ngMode;
  }
}

// --- Render UI ---
function label(text, classes) {
  const el = document.createElement('div');
  el.className = classes;
  el.textContent = text;
  return el;
}

function renderUI() {
  for (const tab of tabs.children) {
    const active = tab.dataset.node === activeNode.id;
    tab.setAttribute('aria-pressed', String(active));
    tab.className = active
      ? 'px-2.5 sm:px-3.5 py-1.5 rounded-md text-xs font-medium transition-all bg-sky-500 text-slate-950 shadow-sm'
      : 'px-2.5 sm:px-3.5 py-1.5 rounded-md text-xs font-medium transition-all text-slate-300 hover:text-white hover:bg-slate-800';
  }

  ['pbr', 'teach', 'xray'].forEach(function (mode) {
    const el = document.getElementById('render-' + mode);
    if (!el) return;
    el.className = state.renderMode === mode
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all bg-sky-500 text-slate-950'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all text-slate-300 hover:text-white hover:bg-slate-800';
  });

  const modeLabels = { pbr: 'PBR リアル鋼材', teach: '教学カラー', xray: 'X線透過' };
  document.getElementById('style-btn-label').textContent = modeLabels[state.renderMode];

  // Axis buttons
  ['x', 'y', 'z'].forEach(function (ax) {
    const el = document.getElementById('axis-' + ax);
    if (!el) return;
    el.className = state.clipAxis === ax
      ? 'px-1.5 py-0.5 rounded bg-sky-500 text-slate-950 font-semibold'
      : 'px-1.5 py-0.5 rounded text-slate-400 hover:text-white';
  });

  // Finish toggle visibility (only for steel model in PBR mode)
  const finishWrap = document.getElementById('finish-wrap');
  if (model.steelFinish && state.renderMode === 'pbr') {
    finishWrap.classList.remove('hidden');
    document.getElementById('finish-primer').className = state.steelFinish === 'primer'
      ? 'px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-sky-400/70 bg-sky-500/15 text-sky-200 transition-all'
      : 'px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500 transition-all';
    document.getElementById('finish-raw').className = state.steelFinish === 'raw'
      ? 'px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-sky-400/70 bg-sky-500/15 text-sky-200 transition-all'
      : 'px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500 transition-all';
  } else {
    finishWrap.classList.add('hidden');
  }

  // Scene header overlay
  document.getElementById('scene-code').textContent = model.code;
  document.getElementById('scene-lod').textContent = model.lod;
  document.getElementById('scene-title').textContent = model.title;
  document.getElementById('scene-subtitle').textContent = model.subtitle;

  // NG banner
  const ngBanner = document.getElementById('ng-banner');
  const ngBtn = document.getElementById('btn-toggle-ng');
  const ngLabel = document.getElementById('ng-btn-label');
  if (state.ngMode) {
    ngBanner.classList.remove('hidden');
    document.getElementById('ng-title').textContent = model.ngTitle;
    document.getElementById('ng-desc').textContent = model.ngDesc;
    ngBtn.className = 'flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-rose-500/20 text-rose-200 border border-rose-500/60 transition-all';
    ngLabel.textContent = '正常納まりに戻す';
  } else {
    ngBanner.classList.add('hidden');
    ngBtn.className = 'flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all';
    ngLabel.textContent = 'NG施工例を比較';
  }

  // Sliders readout
  document.getElementById('explode-val').textContent = Math.round(state.explode * 100) + '%';
  document.getElementById('clip-val').textContent = state.clipValue >= 0.99 ? 'OFF' : state.clipAxis.toUpperCase() + '軸 ' + Math.round((1 - state.clipValue) * 100) + '%';

  // Spec options
  const specWrap = document.getElementById('spec-options');
  specWrap.innerHTML = '';
  model.specs.forEach(function (sp) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const active = state.specId === sp.id;
    btn.className = active
      ? 'p-2 rounded-lg text-left border border-sky-400 bg-sky-500/15 transition-all'
      : 'p-2 rounded-lg text-left border border-slate-700/80 bg-slate-900/70 hover:border-slate-500 transition-all';
    btn.append(
      label(sp.label, 'font-mono-tech text-[11px] font-semibold ' + (active ? 'text-sky-300' : 'text-slate-200')),
      label(sp.desc, 'text-[10px] text-slate-400 truncate mt-0.5')
    );
    btn.addEventListener('click', function () {
      state.specId = sp.id;
      rebuildScene();
    });
    specWrap.appendChild(btn);
  });

  // LOI Inspector
  const activePart = model.parts.find(function (p) { return p.partId === state.selectedPartId; }) || model.parts[0];
  if (activePart) {
    document.getElementById('loi-name').textContent = activePart.name;
    document.getElementById('loi-jp').textContent = activePart.jp;
    document.getElementById('loi-spec').textContent = activePart.spec;
    document.getElementById('loi-tolerance').textContent = activePart.tolerance;
    document.getElementById('loi-standard').textContent = activePart.standard;
    document.getElementById('loi-note').textContent = activePart.note;
  }

  // Layer List
  const layerList = document.getElementById('layer-list');
  layerList.innerHTML = '';
  model.parts.forEach(function (part) {
    const ls = state.layerStates[part.partId] || 'visible';
    const isSel = state.selectedPartId === part.partId;
    const colorHex = '#' + part.teachColor.toString(16).padStart(6, '0');

    const row = document.createElement('div');
    row.className = 'flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border transition-colors ' +
      (isSel ? 'bg-sky-500/15 border-sky-500/50' : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700');

    const leftBtn = document.createElement('button');
    leftBtn.type = 'button';
    leftBtn.className = 'flex items-center gap-2 min-w-0 flex-1 text-left';
    const dot = document.createElement('span');
    dot.className = 'w-2.5 h-2.5 rounded-full shrink-0 border border-white/20';
    dot.style.background = colorHex;
    const title = document.createElement('div');
    title.className = 'min-w-0';
    title.append(
      label(part.name, 'text-xs font-medium text-slate-100 truncate'),
      label(part.jp, 'text-[10px] text-slate-400 truncate font-mono-tech')
    );
    leftBtn.append(dot, title);
    leftBtn.addEventListener('click', function () {
      state.selectedPartId = part.partId;
      applyTransformStates();
      renderUI();
    });

    const controls = document.createElement('div');
    controls.className = 'flex items-center gap-1 shrink-0';

    const ghostBtn = document.createElement('button');
    ghostBtn.type = 'button';
    ghostBtn.title = '透過表示';
    ghostBtn.className = 'px-1.5 py-1 rounded text-[10px] font-medium transition-colors ' +
      (ls === 'ghost' ? 'bg-amber-500/25 text-amber-300 border border-amber-500/40' : 'bg-slate-800 text-slate-400 hover:text-white');
    ghostBtn.textContent = '透過';
    ghostBtn.addEventListener('click', function () {
      state.layerStates[part.partId] = ls === 'ghost' ? 'visible' : 'ghost';
      applyTransformStates();
      renderUI();
    });

    const visBtn = document.createElement('button');
    visBtn.type = 'button';
    visBtn.title = '表示/非表示';
    visBtn.className = 'px-1.5 py-1 rounded text-[10px] font-medium transition-colors ' +
      (ls === 'hidden' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-slate-800 text-slate-300 hover:text-white');
    visBtn.textContent = ls === 'hidden' ? '非表示' : '表示';
    visBtn.addEventListener('click', function () {
      state.layerStates[part.partId] = ls === 'hidden' ? 'visible' : 'hidden';
      applyTransformStates();
      renderUI();
    });

    const solo = document.createElement('button');
    solo.type = 'button';
    solo.title = 'この部材のみ表示';
    solo.textContent = '単独';
    solo.className = 'px-1.5 py-1 rounded text-[10px] bg-slate-800 text-slate-300 hover:text-white';
    solo.addEventListener('click', () => {
      state.selectedPartId = part.partId;
      state.ngMode = false;
      for (const { partId } of model.parts) {
        state.layerStates[partId] = partId === part.partId ? 'visible' : 'hidden';
      }
      applyTransformStates();
      renderUI();
    });
    controls.appendChild(solo);
    controls.appendChild(ghostBtn);
    controls.appendChild(visBtn);
    row.appendChild(leftBtn);
    row.appendChild(controls);
    layerList.appendChild(row);
  });
}

// --- Viewport Pointer & Raycasting ---
function bindViewportEvents() {
  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    return rect;
  }

  const panRight = new THREE.Vector3();
  const panUp = new THREE.Vector3();
  const activePointers = new Map();
  let lastPinchDist = 0;

  function applyPan(dx, dy) {
    if (!orbit.targetTarget || !camera) return;
    camera.updateMatrixWorld();
    panRight.setFromMatrixColumn(camera.matrixWorld, 0);
    panUp.setFromMatrixColumn(camera.matrixWorld, 1);
    const panScale = orbit.radius * 0.00145;
    orbit.targetTarget.addScaledVector(panRight, -dx * panScale);
    orbit.targetTarget.addScaledVector(panUp, dy * panScale);
    orbit.targetTarget.x = Math.max(-4.5, Math.min(4.5, orbit.targetTarget.x));
    orbit.targetTarget.y = Math.max(-4.5, Math.min(4.5, orbit.targetTarget.y));
    orbit.targetTarget.z = Math.max(-4.5, Math.min(4.5, orbit.targetTarget.z));
  }

  canvas.addEventListener('pointerdown', function (e) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    orbit.isPointerDown = true;
    orbit.isDragging = true;
    orbit.dragMode = (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey)) ? 'pan' : 'rotate';
    orbit.lastX = e.clientX;
    orbit.lastY = e.clientY;
    orbit.movedDist = 0;
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
    canvas.style.cursor = orbit.dragMode === 'pan' ? 'move' : 'grabbing';
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', function (e) {
    const rect = setPointer(e);

    if (activePointers.has(e.pointerId)) {
      const prev = activePointers.get(e.pointerId);
      if (activePointers.size === 2) {
        const prevPts = Array.from(activePointers.values());
        const prevCx = (prevPts[0].x + prevPts[1].x) * 0.5;
        const prevCy = (prevPts[0].y + prevPts[1].y) * 0.5;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const curPts = Array.from(activePointers.values());
        const curCx = (curPts[0].x + curPts[1].x) * 0.5;
        const curCy = (curPts[0].y + curPts[1].y) * 0.5;
        const curDist = Math.hypot(curPts[1].x - curPts[0].x, curPts[1].y - curPts[0].y);
        applyPan(curCx - prevCx, curCy - prevCy);
        if (lastPinchDist > 0) {
          orbit.targetRadius = Math.max(1.25, Math.min(12.0, orbit.targetRadius - (curDist - lastPinchDist) * 0.012));
        }
        lastPinchDist = curDist;
        orbit.movedDist += 10;
        tooltip.classList.add('hidden');
        return;
      }
      prev.x = e.clientX;
      prev.y = e.clientY;
    }

    if (orbit.isDragging) {
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.movedDist += Math.hypot(dx, dy);
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      if (orbit.dragMode === 'pan' || e.shiftKey) {
        applyPan(dx, dy);
        canvas.style.cursor = 'move';
      } else {
        orbit.targetTheta -= dx * 0.0085;
        orbit.targetPhi = Math.max(0.14, Math.min(Math.PI - 0.16, orbit.targetPhi - dy * 0.0085));
      }
      tooltip.classList.add('hidden');
      return;
    }

    const hitId = pickPartAtPointer();
    if (hitId !== hoveredPartId) {
      hoveredPartId = hitId;
      applyTransformStates();
    }
    if (hitId && partGroups[hitId]) {
      const pd = partGroups[hitId].partData;
      hoverName.textContent = pd.name;
      hoverSpec.textContent = pd.spec;
      tooltip.style.left = Math.min(e.clientX - rect.left + 14, rect.width - 230) + 'px';
      tooltip.style.top = Math.max(e.clientY - rect.top - 44, 12) + 'px';
      tooltip.classList.remove('hidden');
      canvas.style.cursor = 'pointer';
    } else {
      tooltip.classList.add('hidden');
      canvas.style.cursor = 'grab';
    }
  });

  canvas.addEventListener('pointerup', function (e) {
    if (e.button === 0 && orbit.isPointerDown && orbit.movedDist < 6) {
      setPointer(e);
      const hitId = pickPartAtPointer();
      if (hitId) {
        state.selectedPartId = hitId;
        applyTransformStates();
        renderUI();
      }
    }
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) lastPinchDist = 0;
    if (activePointers.size === 0) {
      orbit.isDragging = false;
      orbit.isPointerDown = false;
      canvas.style.cursor = 'grab';
    }
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
  });

  function clearPointer() {
    activePointers.clear();
    lastPinchDist = 0;
    orbit.isDragging = false;
    orbit.isPointerDown = false;
    hoveredPartId = null;
    tooltip.classList.add('hidden');
    applyTransformStates();
  }
  canvas.addEventListener('pointerleave', clearPointer);
  canvas.addEventListener('pointercancel', clearPointer);

  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    orbit.targetRadius = Math.max(1.25, Math.min(12.0, orbit.targetRadius + e.deltaY * 0.0045));
  }, { passive: false });
}

function pickPartAtPointer() {
  if (!raycaster || !camera || !rootGroup) return null;
  rootGroup.updateMatrixWorld(true);
  raycaster.setFromCamera(pointer, camera);
  const targetMeshes = [];
  Object.keys(partGroups).forEach(function (id) {
    const entry = partGroups[id];
    if (entry.group.visible) {
      entry.meshes.forEach(function (m) { targetMeshes.push(m); });
    }
  });
  const hits = raycaster.intersectObjects(targetMeshes, false);
  const hit = hits.find(h => clipPlane.distanceToPoint(h.point) >= 0);
  return hit?.object.userData.partId ?? null;
}

// --- Render Loop ---
function startLoop() {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  function tick(time) {
    animFrameId = requestAnimationFrame(tick);
    orbit.theta += (orbit.targetTheta - orbit.theta) * 0.12;
    orbit.phi += (orbit.targetPhi - orbit.phi) * 0.12;
    orbit.radius += (orbit.targetRadius - orbit.radius) * 0.12;
    if (orbit.target && orbit.targetTarget) orbit.target.lerp(orbit.targetTarget, 0.16);

    camera.position.set(
      orbit.target.x + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta)
    );
    camera.lookAt(orbit.target);

    if (ngVisualGroup && ngVisualGroup.visible) {
      const pulse = 0.62 + 0.35 * Math.sin(time * 0.006);
      ngVisualGroup.children.forEach(function (c) {
        if (c.material) c.material.opacity = pulse;
      });
    }

    renderer.render(scene, camera);
  }
  tick(0);
}

// --- Bind UI Events ---
function bindUIEvents() {
  function setRenderMode(mode) {
    state.renderMode = mode;
    rebuildScene();
  }

  document.getElementById('render-pbr').addEventListener('click', function () { setRenderMode('pbr'); });
  document.getElementById('render-teach').addEventListener('click', function () { setRenderMode('teach'); });
  document.getElementById('render-xray').addEventListener('click', function () { setRenderMode('xray'); });

  document.getElementById('btn-toggle-style').addEventListener('click', function () {
    const order = ['pbr', 'teach', 'xray'];
    const next = order[(order.indexOf(state.renderMode) + 1) % order.length];
    setRenderMode(next);
  });

  document.getElementById('finish-primer').addEventListener('click', function () {
    state.steelFinish = 'primer';
    rebuildScene();
  });
  document.getElementById('finish-raw').addEventListener('click', function () {
    state.steelFinish = 'raw';
    rebuildScene();
  });

  ['x', 'y', 'z'].forEach(function (ax) {
    document.getElementById('axis-' + ax).addEventListener('click', function () {
      state.clipAxis = ax;
      if (state.clipValue >= 0.99) {
        state.clipValue = 0.55;
        document.getElementById('slider-clip').value = '55';
      }
      applyTransformStates();
      renderUI();
    });
  });

  document.getElementById('slider-explode').addEventListener('input', function (e) {
    state.explode = Number(e.target.value) / 100;
    document.getElementById('explode-val').textContent = e.target.value + '%';
    applyTransformStates();
  });

  document.getElementById('slider-clip').addEventListener('input', function (e) {
    state.clipValue = Number(e.target.value) / 100;
    document.getElementById('clip-val').textContent = state.clipValue >= 0.99 ? 'OFF' : state.clipAxis.toUpperCase() + '軸 ' + Math.round((1 - state.clipValue) * 100) + '%';
    applyTransformStates();
  });

  document.getElementById('btn-toggle-ng').addEventListener('click', function () {
    state.ngMode = !state.ngMode;
    applyTransformStates();
    renderUI();
  });

  document.getElementById('btn-reset-controls').addEventListener('click', function () {
    state.explode = 0;
    state.clipValue = 1;
    state.ngMode = false;
    document.getElementById('slider-explode').value = '0';
    document.getElementById('slider-clip').value = '100';
    Object.keys(state.layerStates).forEach(function (k) { state.layerStates[k] = 'visible'; });
    applyTransformStates();
    renderUI();
  });

  document.getElementById('btn-show-all').addEventListener('click', function () {
    model.parts.forEach(function (p) { state.layerStates[p.partId] = 'visible'; });
    applyTransformStates();
    renderUI();
  });

  function resetTarget() {
    if (orbit.targetTarget && model?.cameraTarget) orbit.targetTarget.set(...model.cameraTarget);
  }
  // Camera Presets
  document.getElementById('cam-iso').addEventListener('click', function () {
    resetTarget(); orbit.targetTheta = Math.PI * 0.24; orbit.targetPhi = Math.PI * 0.35; orbit.targetRadius = overviewRadius();
  });
  document.getElementById('cam-front').addEventListener('click', function () {
    resetTarget(); orbit.targetTheta = 0; orbit.targetPhi = Math.PI * 0.5; orbit.targetRadius = 5.4;
  });
  document.getElementById('cam-side').addEventListener('click', function () {
    resetTarget(); orbit.targetTheta = Math.PI * 0.5; orbit.targetPhi = Math.PI * 0.5; orbit.targetRadius = 5.4;
  });
  document.getElementById('cam-top').addEventListener('click', function () {
    resetTarget(); orbit.targetTheta = Math.PI * 0.24; orbit.targetPhi = 0.2; orbit.targetRadius = 6.5;
  });
  document.getElementById('cam-detail').addEventListener('click', function () {
    resetTarget(); orbit.targetTheta = Math.PI * 0.16; orbit.targetPhi = Math.PI * 0.44; orbit.targetRadius = 2.6;
  });
  document.getElementById('cam-reset').addEventListener('click', function () {
    resetTarget(); orbit.targetTheta = Math.PI * 0.24; orbit.targetPhi = Math.PI * 0.35; orbit.targetRadius = overviewRadius();
  });

}

function bindAbout() {
  // About Modal
  const modal = document.getElementById('about-modal');
  document.getElementById('btn-about').addEventListener('click', function () { modal.classList.remove('hidden'); });
  document.getElementById('btn-close-modal').addEventListener('click', function () { modal.classList.add('hidden'); });
  document.getElementById('btn-modal-ok').addEventListener('click', function () { modal.classList.add('hidden'); });
  modal.addEventListener('click', function (e) {
    if (e.target === modal) modal.classList.add('hidden');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') modal.classList.add('hidden');
  });
}

canvas.addEventListener('contextmenu', event => event.preventDefault());
bindAbout();
window.lucide?.createIcons();
if (initThree()) initCatalog().catch(showError);
