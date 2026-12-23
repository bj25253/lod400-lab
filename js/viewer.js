import { createProceduralTextures, buildStudioEnvMap, materialFactory } from './pbr-materials.js';

// --- Asset Root Resolution (Decoupled from repo subpath, domain root, or nested static entry) ---
export const APP_ROOT = new URL('../', import.meta.url);
export function resolveAsset(relPath) {
  return new URL(relPath, APP_ROOT).href;
}

const VALID_STATUSES = new Set(['draft', 'review', 'approved', 'published']);

const GROUP_ACCENTS = {
  sky:     { badge: 'bg-sky-500/20 text-sky-300 border-sky-500/40',         bar: 'border-sky-400 bg-sky-500/15 text-white',         code: 'bg-sky-500/25 text-sky-200 border-sky-400/50' },
  emerald: { badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', bar: 'border-emerald-400 bg-emerald-500/15 text-white', code: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50' },
  amber:   { badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',     bar: 'border-amber-400 bg-amber-500/15 text-white',     code: 'bg-amber-500/25 text-amber-200 border-amber-400/50' },
  violet:  { badge: 'bg-violet-500/20 text-violet-300 border-violet-500/40',  bar: 'border-violet-400 bg-violet-500/15 text-white',   code: 'bg-violet-500/25 text-violet-200 border-violet-400/50' }
};

const STATUS_BADGE_MAP = {
  published: { label: 'published', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' },
  approved:  { label: 'approved',  cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35' },
  review:    { label: 'review',    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35' },
  draft:     { label: 'draft',     cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35' }
};

function normalizeDisplayCode(groupCode, itemCode) {
  if (!itemCode) return '--';
  if (/^[A-Z]+-\d+/i.test(itemCode)) return itemCode.toUpperCase();
  if (groupCode && /^\d+$/.test(itemCode)) return `${groupCode}-${itemCode}`;
  return itemCode;
}

function label(text, classes) {
  const el = document.createElement('div');
  el.className = classes;
  el.textContent = text;
  return el;
}

async function readJSON(response) {
  if (!response.ok) throw new Error(response.url + ' HTTP ' + response.status);
  return response.json();
}

function validateLOI(data) {
  if (!data || !Array.isArray(data.parts) || !Array.isArray(data.specs)) {
    throw new Error('Invalid LOI structure');
  }
  const ids = new Set(data.parts.map(p => p.partId));
  const specs = new Set(data.specs.map(s => s.id));
  if (!ids.size || ids.size !== data.parts.length || !specs.has(data.defaultSpec) ||
      specs.size !== data.specs.length || !data.parts.every(p => p.partId) ||
      data.cameraTarget?.length !== 3) {
    throw new Error('Invalid LOI: ' + (data.code || 'unknown'));
  }
  if (data.status && !VALID_STATUSES.has(data.status)) {
    throw new Error('Invalid LOI status: ' + data.status);
  }
  return data;
}

function mergeCatalogOverlay(baseCatalog, overlayCatalog) {
  if (!overlayCatalog || !Array.isArray(overlayCatalog.groups)) return baseCatalog;
  const groups = (baseCatalog.groups || []).map(g => ({
    ...g,
    nodes: [...(g.nodes || [])],
    reserved: [...(g.reserved || [])]
  }));
  const byId = new Map(groups.map(g => [g.id, g]));
  for (const og of overlayCatalog.groups) {
    if (!og || !Array.isArray(og.nodes) || !og.nodes.length) continue;
    let target = byId.get(og.id);
    if (!target) {
      target = {
        id: og.id || 'dev-sandbox',
        code: og.code || 'DEV',
        label: og.label || '開発中ノード',
        subtitle: og.subtitle || 'Dev Overlay',
        accent: og.accent || 'violet',
        nodes: [],
        reserved: []
      };
      groups.push(target);
      byId.set(target.id, target);
    }
    const existingIds = new Set(target.nodes.map(n => n.id));
    for (const item of og.nodes) {
      if (!item?.id || existingIds.has(item.id)) continue;
      target.nodes.push({ ...item, status: item.status || 'draft', _devOverlay: true });
      existingIds.add(item.id);
    }
  }
  return { ...baseCatalog, groups };
}

/**
 * Mount the single shared LOD 400 LAB viewer core (3D WebGL + 2D SVG + LOI + URL Routing).
 * Used identically by public entries (index.html, viewer.html, details/*.html) and dev/studio.html.
 */
export function mountViewer(options = {}) {
  const mode = options.mode === 'dev' ? 'dev' : 'public';
  const isDevMode = mode === 'dev';
  const defaultNodeId = options.defaultNode || document.body?.dataset?.defaultNode || '';
  const catalogPath = options.catalogPath || 'nodes/catalog.json';
  const devOverlayPath = isDevMode ? (options.devOverlayPath || 'dev/dev-catalog.json') : null;
  const dataProvider = options.dataProvider || null; // Optional inline bundle provider for offline Canvas previews
  const onStateChange = typeof options.onStateChange === 'function' ? options.onStateChange : null;
  const onError = typeof options.onError === 'function' ? options.onError : null;

  const initialSearchParams = new URLSearchParams(window.location.search);
  const isCaptureMode = initialSearchParams.get('capture') === '1';

  const tabs = document.getElementById('node-tabs');
  const errorBox = document.getElementById('load-error');
  const canvas = document.getElementById('viewport-canvas');
  const container = document.getElementById('viewport-container');
  const tooltip = document.getElementById('hover-tooltip');
  const hoverName = document.getElementById('hover-name');
  const hoverSpec = document.getElementById('hover-spec');

  const loading = document.getElementById('node-loading');
  function showLoading(id, message, retry) {
    if (!loading || isDevMode || isCaptureMode) return;
    const item = nodeGroupMap.get(id)?.item;
    loading.replaceChildren();
    loading.hidden = false;
    if (retry && item?.thumb) {
      const image = document.createElement('img');
      image.src = resolveAsset(item.thumb);
      image.alt = item.label + ' 断面図';
      image.onerror = () => image.remove();
      loading.append(image);
    }
    const title = document.createElement('strong');
    title.textContent = [item?.code, item?.label].filter(Boolean).join(' ');
    const info = document.createElement('span');
    info.textContent = message;
    loading.append(title, info);
    if (retry) {
      const button = document.createElement('button');
      button.textContent = 'もう一度読み込む';
      button.onclick = retry;
      loading.append(button);
    }
  }
  const nodeCache = new Map();
  const nodeGroupMap = new Map();
  let catalogNodes = [];
  let rawCatalogData = null;
  let activeNode = null;
  let model = null;
  let requestId = 0;
  let webglReady = false;
  let uiBound = false;
  let viewportBound = false;
  let lastErrorRecord = null;
  let devStatusFilter = 'all'; // 'all' | 'published' | 'wip'

  // --- Application State ---
  const state = {
    specId: null,
    selectedPartId: null,
    explode: 0,
    clipValue: 1,
    clipAxis: 'x',
    ngMode: false,
    renderMode: 'pbr',
    viewMode: '3d',
    steelFinish: 'primer',
    layerStates: Object.create(null)
  };

  // --- Three.js Core Variables ---
  let scene, camera, renderer, rootGroup, clipPlane, envMapTex;
  let partGroups = Object.create(null);
  let ngVisualGroup = null;
  let raycaster, pointer;
  let hoveredPartId = null;
  let animFrameId = null;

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

  function getActiveStatus() {
    if (!activeNode) return 'unknown';
    const meta = nodeGroupMap.get(activeNode.id);
    return meta?.item?.status || activeNode.loi?.status || 'published';
  }

  function emitStateChange() {
    if (!onStateChange) return;
    onStateChange({
      mode,
      nodeId: activeNode?.id || null,
      displayCode: nodeGroupMap.get(activeNode?.id)?.displayCode || activeNode?.loi?.code || '',
      title: activeNode?.loi?.title || '',
      specId: state.specId,
      specs: activeNode?.loi?.specs || [],
      status: getActiveStatus(),
      viewMode: state.viewMode,
      has2D: Boolean(activeNode?.build2DSection),
      webglReady,
      isCaptureMode,
      lastError: lastErrorRecord,
      devStatusFilter,
      catalogCount: catalogNodes.length
    });
  }

  function reportError(stage, error, contextNodeId = null) {
    const message = error?.message || String(error);
    lastErrorRecord = {
      stage,
      nodeId: contextNodeId || activeNode?.id || null,
      message,
      time: new Date().toISOString()
    };
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.textContent = isDevMode
        ? `[DEV:${stage}] ${lastErrorRecord.nodeId ? lastErrorRecord.nodeId + ' — ' : ''}${message}`
        : '表示できませんでした。通信環境を確認して再読み込みしてください。';
    }
    if (onError) onError(lastErrorRecord);
    emitStateChange();
  }

  function clearError() {
    lastErrorRecord = null;
    if (loading) loading.hidden = true;
    if (errorBox) errorBox.hidden = true;
  }

  async function fetchCatalogData() {
    if (dataProvider?.getCatalog) {
      return dataProvider.getCatalog(mode);
    }
    const base = await fetch(resolveAsset(catalogPath)).then(readJSON);
    if (!isDevMode || !devOverlayPath) return base;
    try {
      const overlayRes = await fetch(resolveAsset(devOverlayPath));
      if (overlayRes.ok) {
        const overlay = await overlayRes.json();
        return mergeCatalogOverlay(base, overlay);
      }
    } catch (_) {
      // Optional dev overlay not present; continue cleanly with base catalog.
    }
    return base;
  }

  async function loadNode(id, { bypassCache = false } = {}) {
    if (bypassCache) nodeCache.delete(id);
    if (!nodeCache.has(id)) {
      const meta = nodeGroupMap.get(id);
      const basePath = meta?.item?.path || `nodes/${id}`;
      let loi;
      let mod;
      try {
        loi = dataProvider?.getLOI
          ? await dataProvider.getLOI(id)
          : await fetch(resolveAsset(`${basePath}/loi.json`), {cache: bypassCache ? "reload" : "default"}).then(readJSON);
      } catch (err) {
        err._stage = 'loi.json';
        throw err;
      }
      try {
        const cacheBust = bypassCache && !dataProvider ? `?t=${Date.now()}` : '';
        mod = dataProvider?.getModel
          ? await dataProvider.getModel(id)
          : await import(resolveAsset(`${basePath}/model.js`) + cacheBust);
      } catch (err) {
        err._stage = 'model.js';
        throw err;
      }
      if (!mod || typeof mod.buildModel !== 'function') {
        const err = new Error('Missing buildModel: ' + id);
        err._stage = 'model.js';
        throw err;
      }
      let validated;
      try {
        validated = validateLOI(loi);
      } catch (err) {
        err._stage = 'loi.validate';
        throw err;
      }
      nodeCache.set(id, {
        id,
        loi: validated,
        buildModel: mod.buildModel,
        build2DSection: typeof mod.build2DSection === 'function' ? mod.build2DSection : null
      });
    }
    return nodeCache.get(id);
  }

  // --- URL Routing & History Sync ---
  function parseRouteFromURL() {
    const params = new URLSearchParams(window.location.search);
    const rawNode = params.get('node') || defaultNodeId || '';
    const rawSpec = params.get('spec') || '';
    const rawView = (params.get('view') || '').toLowerCase();
    const view = rawView === '2d' || rawView === '3d' ? rawView : null;
    return { nodeId: rawNode.trim() || null, specId: rawSpec.trim() || null, view };
  }

  function buildCanonicalURL(nodeId, specId, viewMode) {
    try {
      const url = new URL(window.location.href);
      if (nodeId) url.searchParams.set('node', nodeId);
      if (specId) url.searchParams.set('spec', specId);
      if (viewMode === '2d' || viewMode === '3d') url.searchParams.set('view', viewMode);
      if (isCaptureMode) url.searchParams.set('capture', '1');
      return url.toString();
    } catch (_) {
      const qs = new URLSearchParams();
      if (nodeId) qs.set('node', nodeId);
      if (specId) qs.set('spec', specId);
      if (viewMode === '2d' || viewMode === '3d') qs.set('view', viewMode);
      if (isCaptureMode) qs.set('capture', '1');
      return '?' + qs.toString();
    }
  }

  function syncURL(historyMode = 'replace') {
    if (!activeNode || historyMode === 'none') return;
    const nextUrl = buildCanonicalURL(activeNode.id, state.specId, state.viewMode);
    const historyState = { node: activeNode.id, spec: state.specId, view: state.viewMode };
    try {
      if (historyMode === 'push') {
        if (window.location.href !== nextUrl) {
          window.history.pushState(historyState, '', nextUrl);
        }
      } else {
        window.history.replaceState(historyState, '', nextUrl);
      }
    } catch (_) {
      // Sandboxed iframes (e.g., about:srcdoc preview) disallow history mutations.
    }
  }

  function updateDocumentTitle() {
    if (!activeNode) return;
    const meta = nodeGroupMap.get(activeNode.id);
    const code = meta?.displayCode || activeNode.loi.code || '';
    const prefix = isDevMode ? '[DEV] ' : '';
    document.title = `${prefix}${code ? code + ' ' : ''}${activeNode.loi.title} | LOD 400 LAB`;
  }

  function resolveInitialCamera(loi) {
    const pc = loi.previewCamera;
    const theta = typeof pc?.theta === 'number' ? pc.theta : Math.PI * 0.24;
    const phi = typeof pc?.phi === 'number' ? pc.phi : Math.PI * 0.35;
    const radius = typeof pc?.radius === 'number' ? pc.radius : overviewRadius();
    const targetArr = Array.isArray(pc?.target) && pc.target.length === 3 ? pc.target : loi.cameraTarget;
    return { theta, phi, radius, targetArr };
  }

  function applyCameraInstant(cfg) {
    if (!webglReady || !camera || typeof THREE === 'undefined') return;
    orbit.theta = orbit.targetTheta = cfg.theta;
    orbit.phi = orbit.targetPhi = cfg.phi;
    orbit.radius = orbit.targetRadius = cfg.radius;
    orbit.target = new THREE.Vector3(...cfg.targetArr);
    orbit.targetTarget = new THREE.Vector3(...cfg.targetArr);
    camera.position.set(
      orbit.target.x + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta)
    );
    camera.lookAt(orbit.target);
    if (renderer && scene) renderer.render(scene, camera);
  }

  function signalCaptureReady() {
    if (!isCaptureMode) return;
    window.__LOD400_CAPTURE_READY = true;
    window.dispatchEvent(new CustomEvent('lod400:capture-ready', {
      detail: { node: activeNode?.id, spec: state.specId, view: state.viewMode }
    }));
  }

  async function switchModel(id, opts = {}) {
    const {
      specId = null,
      view = null,
      historyMode = 'push',
      force = false,
      bypassCache = false
    } = opts;

    const validId = nodeGroupMap.has(id) ? id : catalogNodes[0]?.id;
    if (!validId) return;

    const ticket = ++requestId;
    clearError();
    if (isCaptureMode) window.__LOD400_CAPTURE_READY = false;

    // Same-node route update (e.g., popstate or quick spec change)
    if (activeNode?.id === validId && !force && !bypassCache) {
      const validSpec = activeNode.loi.specs.some(s => s.id === specId) ? specId : state.specId;
      let nextView = view || state.viewMode;
      if (nextView === '2d' && !activeNode.build2DSection) nextView = '3d';
      if (!webglReady && activeNode.build2DSection && !view) nextView = '2d';
      const specChanged = validSpec !== state.specId;
      const viewChanged = nextView !== state.viewMode;
      state.specId = validSpec;
      state.viewMode = nextView;
      if (specChanged) {
        rebuildScene();
      } else if (viewChanged) {
        renderUI();
        if (state.viewMode === '3d' && webglReady) setTimeout(resizeRenderer, 20);
      }
      syncURL(historyMode);
      signalCaptureReady();
      emitStateChange();
      return;
    }

    try {
      let node;
      if (!nodeCache.has(validId) || bypassCache) showLoading(validId, '図面を読み込んでいます…');
      try {
        node = await loadNode(validId, { bypassCache });
      } catch (err) {
        if (ticket !== requestId) return;
        if (isDevMode || dataProvider || !['model.js','loi.json'].includes(err._stage)) throw err;
        showLoading(validId, '再接続しています…');
        await new Promise(resolve => setTimeout(resolve, 650));
        if (ticket !== requestId) return;
        node = await loadNode(validId, { bypassCache: true });
      }
      if (ticket !== requestId) return;

      if (loading) loading.hidden = true;
      activeNode = node;
      const matchedSpec = specId && node.loi.specs.some(s => s.id === specId)
        ? specId
        : node.loi.defaultSpec;
      state.specId = matchedSpec;
      state.selectedPartId = node.loi.parts[0].partId;
      state.explode = 0;
      state.clipValue = 1;
      state.ngMode = false;
      state.layerStates = Object.create(null);

      if (view === '2d' && node.build2DSection) {
        state.viewMode = '2d';
      } else if (view === '3d') {
        state.viewMode = '3d';
      } else if (!webglReady && node.build2DSection) {
        state.viewMode = '2d';
      } else {
        state.viewMode = '3d';
      }

      const clipSlider = document.getElementById('slider-clip');
      if (clipSlider) clipSlider.value = '100';

      if (webglReady && typeof THREE !== 'undefined') {
        const camCfg = resolveInitialCamera(node.loi);
        if (isCaptureMode || !animFrameId) {
          applyCameraInstant(camCfg);
        } else {
          orbit.targetTheta = camCfg.theta;
          orbit.targetPhi = camCfg.phi;
          orbit.targetRadius = camCfg.radius;
          orbit.target = new THREE.Vector3(...camCfg.targetArr);
          orbit.targetTarget = new THREE.Vector3(...camCfg.targetArr);
        }
      }

      rebuildScene();
      updateDocumentTitle();
      syncURL(historyMode);

      if (!uiBound) {
        bindUIEvents();
        uiBound = true;
      }
      if (webglReady) {
        if (!viewportBound) {
          bindViewportEvents();
          viewportBound = true;
        }
        if (isCaptureMode) {
          applyCameraInstant(resolveInitialCamera(node.loi));
        } else if (!animFrameId) {
          startLoop();
        }
      }
      signalCaptureReady();
      emitStateChange();
    } catch (error) {
      if (ticket !== requestId) return;
      reportError(error._stage || 'loadNode', error, validId);
      if (!isDevMode && !isCaptureMode && loading) {
        if (errorBox) errorBox.hidden = true;
        showLoading(validId, '読み込みに失敗しました。プレビューは標準仕様の断面図です。', () =>
          switchModel(validId, { ...opts, force: true, bypassCache: true }));
      }
    }
  }

  function bindSidebarToggle() {
    const btn = document.getElementById('btn-toggle-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const closeBtn = document.getElementById('btn-close-sidebar');
    const closeDrawer = () => document.body.classList.remove('mobile-drawer-open');
    if (btn) {
      btn.addEventListener('click', () => {
        if (window.innerWidth < 1024) {
          document.body.classList.toggle('mobile-drawer-open');
        } else {
          document.body.classList.toggle('sidebar-collapsed');
          if (webglReady) setTimeout(resizeRenderer, 30);
        }
      });
    }
    document.getElementById('btn-mobile-catalog')?.addEventListener('click', () => document.body.classList.toggle('mobile-drawer-open'));
    backdrop?.addEventListener('click', closeDrawer);
    closeBtn?.addEventListener('click', closeDrawer);

    const tabBtns = document.querySelectorAll('[data-mobile-tab-btn]');
    tabBtns.forEach(tb => {
      tb.setAttribute('aria-pressed', String(tb.dataset.mobileTabBtn === (document.body.dataset.mobileTab || 'controls')));
      tb.addEventListener('click', () => {
        const target = tb.getAttribute('data-mobile-tab-btn') || 'controls';
        document.body.dataset.mobileTab = target;
        const panel = document.getElementById('right-panel');
        if (panel) panel.scrollTop = 0;
        tabBtns.forEach(b => {
          const active = b.getAttribute('data-mobile-tab-btn') === target;
          b.setAttribute('aria-pressed', String(active));
          b.className = active
            ? 'mobile-tab-btn px-2 py-2 rounded-lg text-xs font-semibold bg-sky-500 text-slate-950 transition-colors'
            : 'mobile-tab-btn px-2 py-2 rounded-lg text-xs font-medium bg-slate-800/80 text-slate-300 transition-colors';
        });
      });
    });
  }

  function bindCopyLinkButton() {
    const btn = document.getElementById('btn-copy-link');
    const labelEl = document.getElementById('btn-copy-link-label');
    if (!btn) return;
    let resetTimer = null;
    btn.addEventListener('click', async () => {
      if (!activeNode) return;
      const shareUrl = buildCanonicalURL(activeNode.id, state.specId, state.viewMode);
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(shareUrl);
          copied = true;
        }
      } catch (_) {
        copied = false;
      }
      if (!copied) {
        try {
          const ta = document.createElement('textarea');
          ta.value = shareUrl;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          copied = document.execCommand('copy');
          document.body.removeChild(ta);
        } catch (_) {
          copied = false;
        }
      }
      if (labelEl) {
        labelEl.textContent = copied ? 'コピーしました' : 'コピー失敗';
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => { labelEl.textContent = 'リンクコピー'; }, 1800);
      }
    });
  }

  function renderCatalogSidebar(data) {
    if (!tabs) return;
    const groups = Array.isArray(data.groups)
      ? data.groups
      : [{ id: 'all', code: 'ALL', label: '全ノード', subtitle: '', accent: 'sky', nodes: data.nodes || [], reserved: [] }];

    catalogNodes = [];
    nodeGroupMap.clear();
    let totalReserved = 0;
    tabs.innerHTML = '';

    for (const grp of groups) {
      const accent = GROUP_ACCENTS[grp.accent] || GROUP_ACCENTS.sky;
      const rawNodes = grp.nodes || [];
      // Public mode STRICTLY surfaces only published nodes; Dev mode surfaces all statuses with optional filter
      const gNodes = rawNodes.filter(item => {
        const st = item.status || 'published';
        if (!isDevMode) return item.status === 'published';
        if (devStatusFilter === 'published') return st === 'published';
        if (devStatusFilter === 'wip') return st !== 'published';
        return true;
      });
      const gReserved = grp.reserved || [];
      totalReserved += gReserved.length;

      const section = document.createElement('div');
      section.className = 'rounded-xl border border-slate-800/90 bg-slate-900/55 overflow-hidden';

      const header = document.createElement('button');
      header.type = 'button';
      header.className = 'catalog-group-header w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-800/60 transition-colors';
      header.setAttribute('aria-expanded', 'true');

      const left = document.createElement('div');
      left.className = 'flex items-center gap-2 min-w-0';
      const badge = document.createElement('span');
      badge.className = 'font-mono-tech text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ' + accent.badge;
      badge.textContent = grp.code;
      const titles = document.createElement('div');
      titles.className = 'min-w-0';
      titles.append(
        label(grp.label, 'text-xs font-bold text-slate-100 truncate'),
        grp.subtitle ? label(grp.subtitle, 'text-[10px] text-slate-400 truncate') : document.createTextNode('')
      );
      left.append(badge, titles);

      const right = document.createElement('div');
      right.className = 'flex items-center gap-1.5 shrink-0';
      const count = document.createElement('span');
      count.className = 'font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-300';
      count.textContent = gNodes.length + '/' + (gNodes.length + gReserved.length);
      const chev = document.createElement('span');
      chev.className = 'catalog-chevron text-slate-400 text-[10px]';
      chev.textContent = '▾';
      right.append(count, chev);

      header.append(left, right);

      const body = document.createElement('div');
      body.className = 'catalog-group-body p-1.5 pt-0 space-y-1';

      header.addEventListener('click', () => {
        const expanded = header.getAttribute('aria-expanded') === 'true';
        header.setAttribute('aria-expanded', String(!expanded));
        body.classList.toggle('is-collapsed', expanded);
      });

      for (const item of gNodes) {
        if (!/^[a-z0-9-]+$/.test(item.id) || !item.label) throw new Error('Invalid catalog node: ' + item.id);
        const displayCode = normalizeDisplayCode(grp.code, item.code);
        const status = item.status || 'published';
        catalogNodes.push(item);
        nodeGroupMap.set(item.id, { group: grp, item: { ...item, status }, accent, displayCode });

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.node = item.id;
        btn.className = 'catalog-node-btn w-full px-2 py-1.5 rounded-lg border text-left transition-all flex items-start gap-2';

        const num = document.createElement('span');
        num.className = 'catalog-node-code font-mono-tech text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0 mt-0.5';
        num.textContent = displayCode;

        const info = document.createElement('div');
        info.className = 'min-w-0 flex-1';
        const topRow = document.createElement('div');
        topRow.className = 'flex items-center justify-between gap-1';
        topRow.append(label(item.label, 'text-[11px] font-semibold leading-snug truncate'));
        if (isDevMode && status !== 'published') {
          const stMeta = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.draft;
          const stPill = document.createElement('span');
          stPill.className = 'font-mono-tech text-[9px] px-1 py-0.2 rounded border shrink-0 ' + stMeta.cls;
          stPill.textContent = stMeta.label;
          topRow.append(stPill);
        }
        info.append(
          topRow,
          item.sub ? label(item.sub, 'text-[10px] text-slate-400 truncate mt-0.5') : document.createTextNode('')
        );

        btn.append(num, info);
        btn.addEventListener('click', () => {
          document.body.classList.remove('mobile-drawer-open');
          switchModel(item.id, { view: state.viewMode === '2d' ? '2d' : null, historyMode: 'push' });
        });
        body.appendChild(btn);
      }

      for (const slot of gReserved) {
        const placeholder = document.createElement('div');
        placeholder.className = 'w-full px-2 py-1.5 rounded-lg border border-dashed border-slate-800 bg-slate-950/35 flex items-center justify-between gap-2 opacity-65';
        const pLeft = document.createElement('div');
        pLeft.className = 'flex items-center gap-1.5 min-w-0';
        const pCode = document.createElement('span');
        pCode.className = 'font-mono-tech text-[9px] text-slate-500 px-1 py-0.5 rounded bg-slate-900 border border-slate-800 shrink-0';
        pCode.textContent = slot.code;
        const pName = document.createElement('span');
        pName.className = 'text-[10px] text-slate-500 truncate';
        pName.textContent = slot.label;
        pLeft.append(pCode, pName);

        const pTag = document.createElement('span');
        pTag.className = 'font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-500 border border-slate-800 shrink-0';
        pTag.textContent = slot.tag || '予定';
        placeholder.append(pLeft, pTag);
        body.appendChild(placeholder);
      }

      section.append(header, body);
      tabs.appendChild(section);
    }

    if (new Set(catalogNodes.map(n => n.id)).size !== catalogNodes.length) {
      throw new Error('Duplicate node IDs in catalog');
    }
    const countEl = document.getElementById('catalog-count');
    if (countEl) countEl.textContent = catalogNodes.length + ' / ' + (catalogNodes.length + totalReserved) + ' 収録';
  }

  async function initCatalog() {
    try {
      rawCatalogData = await fetchCatalogData();
      renderCatalogSidebar(rawCatalogData);
      if (!catalogNodes.length) throw new Error('Catalog has 0 visible nodes');

      const initialRoute = parseRouteFromURL();
      const targetId = initialRoute.nodeId && nodeGroupMap.has(initialRoute.nodeId)
        ? initialRoute.nodeId
        : catalogNodes[0].id;
      await switchModel(targetId, {
        specId: initialRoute.specId,
        view: initialRoute.view,
        historyMode: 'replace',
        force: true
      });

      window.addEventListener('popstate', () => {
        const route = parseRouteFromURL();
        const id = route.nodeId && nodeGroupMap.has(route.nodeId) ? route.nodeId : catalogNodes[0].id;
        switchModel(id, { specId: route.specId, view: route.view, historyMode: 'none' });
      });
    } catch (err) {
      reportError('catalog', err, null);
    }
  }

  // --- Init Three.js (Graceful WebGL Failure Without Blocking 2D/LOI) ---
  function initThree() {
    if (typeof THREE === 'undefined' || !canvas || !container) return false;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: isCaptureMode
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.localClippingEnabled = true;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
    } catch (_) {
      renderer = null;
      return false;
    }

    createProceduralTextures();
    envMapTex = buildStudioEnvMap(renderer);

    scene = new THREE.Scene();
    scene.environment = envMapTex;

    camera = new THREE.PerspectiveCamera(38, container.clientWidth / Math.max(container.clientHeight, 1), 0.1, 100);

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
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(resizeRenderer).observe(container);
    }
    return true;
  }

  function overviewRadius() {
    if (!camera || !container) return 7.55;
    return Math.max(7.55, 7.1 / Math.max(camera.aspect, 0.4), container.clientWidth < 720 ? 9.4 : 0);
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
    if (!rootGroup) return;
    const resources = new Set();
    rootGroup.traverse(obj => {
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => { if (m && typeof m.dispose === 'function') resources.add(m); });
      }
    });
    rootGroup.clear();
    resources.forEach(resource => { if (typeof resource.dispose === 'function') resource.dispose(); });
    partGroups = Object.create(null);
    hoveredPartId = null;
    tooltip?.classList.add('hidden');
  }

  function registerPart(partId, group) {
    const partData = model.parts.find(p => p.partId === partId);
    if (!partData || partGroups[partId]) throw new Error('Invalid partId: ' + partId);
    group.name = partId;
    const meshes = [];
    group.traverse(child => {
      if (!child.isMesh) return;
      child.userData.partId = partId;
      child.userData.baseOpacity = Array.isArray(child.material) ? (child.material[0]?.opacity ?? 1) : child.material.opacity;
      child.castShadow = child.receiveShadow = true;
      meshes.push(child);
    });
    partGroups[partId] = { group, basePos: group.position.clone(), meshes, partData };
    rootGroup.add(group);
  }

  function rebuildScene() {
    if (!activeNode) return;
    const { loi, buildModel } = activeNode;
    const spec = loi.specs.find(s => s.id === state.specId) || loi.specs[0];
    state.specId = spec.id;
    model = {
      ...loi,
      parts: loi.parts.map(p => ({ ...p, spec: spec.partSpecs?.[p.partId] ?? p.spec }))
    };

    if (webglReady && rootGroup) {
      clearRoot();
      try {
        ngVisualGroup = buildModel({
          model, spec, registerPart, clipPlane, createSmartMaterial: materialFactory(state, clipPlane)
        });
        if (ngVisualGroup) rootGroup.add(ngVisualGroup);
        if (Object.keys(partGroups).length !== model.parts.length) {
          throw new Error(`Incomplete part registration (${Object.keys(partGroups).length}/${model.parts.length})`);
        }
        if (!orbit.target) orbit.target = new THREE.Vector3(...model.cameraTarget);
        if (!orbit.targetTarget) orbit.targetTarget = new THREE.Vector3(...model.cameraTarget);
        applyTransformStates();
      } catch (err) {
        reportError('buildModel', err, activeNode.id);
      }
    }
    renderUI();
    emitStateChange();
  }

  function applyTransformStates() {
    if (!webglReady || !clipPlane || !model) return;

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

    model.parts.forEach(part => {
      const entry = partGroups[part.partId];
      if (!entry) return;

      entry.group.position.copy(entry.basePos);
      const ls = state.layerStates[part.partId] || 'visible';
      entry.group.visible = (ls !== 'hidden');

      const isSelected = state.selectedPartId === part.partId;
      const isHovered = hoveredPartId === part.partId;

      entry.meshes.forEach(m => {
        if (!m.material) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach(mat => {
          if (!mat) return;
          const finalOpacity = m.userData.baseOpacity * (ls === 'ghost' ? 0.2 : 1);
          mat.opacity = finalOpacity;
          const needTrans = isXray || ls === 'ghost' || finalOpacity < 0.99;
          if (mat.transparent !== needTrans) {
            mat.transparent = needTrans;
            mat.needsUpdate = true;
          }
          mat.depthWrite = !needTrans;
          if (mat.emissive) {
            if (isSelected) {
              mat.emissive.setHex(0x0284c7);
              mat.emissiveIntensity = 0.34;
            } else if (isHovered) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = 0.2;
            } else {
              mat.emissive.setHex(0x000000);
              mat.emissiveIntensity = 0;
            }
          }
        });
      });
    });

    if (ngVisualGroup) ngVisualGroup.visible = false;
  }

  // --- 2D CAD SVG Viewport (Single Shared Invocation Mechanism) ---
  const view2D = { scale: 1, x: 0, y: 0, dragging: false, sx: 0, sy: 0, bound: false };

  function apply2DTransform() {
    const stage = document.getElementById('viewport-2d-stage');
    if (stage) stage.style.transform = `translate(${view2D.x}px, ${view2D.y}px) scale(${view2D.scale})`;
    const resetBtn = document.getElementById('zoom2d-reset');
    if (resetBtn) resetBtn.textContent = Math.round(view2D.scale * 100) + '%';
  }

  function setViewMode(m, historyMode = 'replace') {
    if (m === '2d' && !activeNode?.build2DSection) return;
    state.viewMode = m;
    if (m === '2d') { view2D.scale = 1; view2D.x = 0; view2D.y = 0; }
    renderUI();
    syncURL(historyMode);
    if (m === '3d' && webglReady) setTimeout(resizeRenderer, 20);
    emitStateChange();
  }

  function bind2DViewportEvents() {
    if (view2D.bound) return;
    view2D.bound = true;
    const vp2d = document.getElementById('viewport-2d');
    if (!vp2d) return;

    const pointers2D = new Map();
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let pinchMidX = 0;
    let pinchMidY = 0;
    let lastTapTime = 0;

    vp2d.addEventListener('wheel', e => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.9 : 1.11;
      view2D.scale = Math.max(0.5, Math.min(4.0, view2D.scale * factor));
      apply2DTransform();
    }, { passive: false });

    vp2d.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      vp2d.setPointerCapture?.(e.pointerId);
      pointers2D.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers2D.size === 1) {
        const now = Date.now();
        if (e.pointerType === 'touch' && now - lastTapTime < 280) {
          view2D.scale = 1; view2D.x = 0; view2D.y = 0;
          apply2DTransform();
          lastTapTime = 0;
          return;
        }
        lastTapTime = now;
        view2D.dragging = true;
        view2D.sx = e.clientX - view2D.x;
        view2D.sy = e.clientY - view2D.y;
        vp2d.style.cursor = 'grabbing';
      } else if (pointers2D.size === 2) {
        view2D.dragging = false;
        const pts = [...pointers2D.values()];
        pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        pinchStartScale = view2D.scale;
        pinchMidX = (pts[0].x + pts[1].x) / 2;
        pinchMidY = (pts[0].y + pts[1].y) / 2;
      }
    });

    vp2d.addEventListener('pointermove', e => {
      if (!pointers2D.has(e.pointerId)) return;
      pointers2D.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers2D.size === 2) {
        const pts = [...pointers2D.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        view2D.scale = Math.max(0.5, Math.min(4.0, pinchStartScale * (dist / pinchStartDist)));
        view2D.x += (midX - pinchMidX);
        view2D.y += (midY - pinchMidY);
        pinchMidX = midX;
        pinchMidY = midY;
        apply2DTransform();
      } else if (pointers2D.size === 1 && view2D.dragging) {
        view2D.x = e.clientX - view2D.sx;
        view2D.y = e.clientY - view2D.sy;
        apply2DTransform();
      }
    });

    const end2DPointer = e => {
      pointers2D.delete(e.pointerId);
      if (pointers2D.size === 1) {
        const [rem] = pointers2D.values();
        view2D.dragging = true;
        view2D.sx = rem.x - view2D.x;
        view2D.sy = rem.y - view2D.y;
      } else if (pointers2D.size === 0) {
        view2D.dragging = false;
        vp2d.style.cursor = 'grab';
      }
    };
    vp2d.addEventListener('pointerup', end2DPointer);
    vp2d.addEventListener('pointercancel', end2DPointer);

    document.getElementById('zoom2d-in')?.addEventListener('click', () => {
      view2D.scale = Math.min(4.0, view2D.scale * 1.2);
      apply2DTransform();
    });
    document.getElementById('zoom2d-out')?.addEventListener('click', () => {
      view2D.scale = Math.max(0.5, view2D.scale / 1.2);
      apply2DTransform();
    });
    document.getElementById('zoom2d-reset')?.addEventListener('click', () => {
      view2D.scale = 1; view2D.x = 0; view2D.y = 0;
      apply2DTransform();
    });

    document.getElementById('view-mode-3d')?.addEventListener('click', () => setViewMode('3d', 'replace'));
    document.getElementById('view-mode-2d')?.addEventListener('click', () => setViewMode('2d', 'replace'));
    document.getElementById('btn-toggle-2d')?.addEventListener('click', () => setViewMode(state.viewMode === '2d' ? '3d' : '2d', 'replace'));
    document.getElementById('btn-fallback-2d')?.addEventListener('click', () => setViewMode('2d', 'replace'));
  }

  function sync2DView() {
    const has2D = Boolean(activeNode?.build2DSection);
    const toggleWrap = document.getElementById('view-dim-toggle');
    const panelBtn = document.getElementById('btn-toggle-2d');
    const panelBtnLabel = document.getElementById('btn-toggle-2d-label');
    const vp2d = document.getElementById('viewport-2d');
    const stage = document.getElementById('viewport-2d-stage');
    const renderModes = document.getElementById('render-modes');
    const camTools = document.getElementById('camera-tools');
    const sceneInfo = document.getElementById('scene-info');
    const fallbackBox = document.getElementById('webgl-fallback');
    const fallback2dBtn = document.getElementById('btn-fallback-2d');
    const notice2d = document.getElementById('webgl-2d-notice');

    if (!has2D) state.viewMode = '3d';
    const is2D = has2D && state.viewMode === '2d';

    if (toggleWrap) {
      toggleWrap.classList.toggle('hidden', !has2D);
      toggleWrap.classList.toggle('flex', has2D);
    }
    if (panelBtn) {
      panelBtn.classList.toggle('hidden', !has2D);
      panelBtn.classList.toggle('inline-flex', has2D);
      if (panelBtnLabel) panelBtnLabel.textContent = is2D ? '3D に戻す' : '2D 断面図';
    }

    const b3 = document.getElementById('view-mode-3d');
    const b2 = document.getElementById('view-mode-2d');
    if (b3 && b2) {
      b3.className = !is2D
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all bg-sky-500 text-slate-950'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all text-slate-300 hover:text-white hover:bg-slate-800';
      b2.className = is2D
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all bg-sky-500 text-slate-950'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all text-slate-300 hover:text-white hover:bg-slate-800';
    }

    if (vp2d) vp2d.classList.toggle('hidden', !is2D);
    if (fallbackBox) fallbackBox.classList.toggle('hidden', webglReady || is2D);
    if (fallback2dBtn) {
      fallback2dBtn.classList.toggle('hidden', !has2D);
      fallback2dBtn.classList.toggle('inline-flex', has2D);
    }
    if (notice2d) notice2d.classList.toggle('hidden', webglReady || !is2D);

    if (canvas) canvas.style.display = (is2D || !webglReady) ? 'none' : 'block';
    const hoverTip = document.getElementById('hover-tooltip');
    if (hoverTip && (is2D || !webglReady)) hoverTip.classList.add('hidden');
    const legend3d = document.getElementById('quick-legend-3d');
    if (legend3d) legend3d.style.display = (is2D || !webglReady) ? 'none' : '';
    if (renderModes) renderModes.style.display = (is2D || !webglReady) ? 'none' : '';
    if (camTools) camTools.style.display = (is2D || !webglReady) ? 'none' : '';
    if (sceneInfo) sceneInfo.style.display = (is2D || !webglReady) ? 'none' : '';

    if (is2D && stage) {
      try {
        const sp = model.specs.find(s => s.id === state.specId) || model.specs[0];
        stage.innerHTML = activeNode.build2DSection({ model, spec: sp });
        apply2DTransform();
      } catch (err) {
        reportError('build2DSection', err, activeNode.id);
      }
    }
  }

  function renderUI() {
    if (!activeNode || !model) return;
    const meta = nodeGroupMap.get(activeNode.id);
    const displayCode = meta?.displayCode || model.code;
    const bcGroup = document.getElementById('bc-group');
    const bcNode = document.getElementById('bc-node');
    if (meta && bcGroup && bcNode) {
      bcGroup.textContent = meta.group.code + '｜' + meta.group.label;
      bcGroup.className = 'font-mono-tech text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0 ' + meta.accent.badge + (bcGroup.tagName === 'A' ? ' hover:brightness-125 transition-all' : '');
      if (bcGroup.tagName === 'A') {
        bcGroup.href = './catalog.html?category=' + encodeURIComponent(meta.group.code);
        bcGroup.dataset.category = meta.group.code;
      }
      bcNode.textContent = (displayCode ? displayCode + ' ' : '') + meta.item.label;
      const bcMob = document.getElementById('bc-mobile-node');
      if (bcMob) bcMob.textContent = (displayCode ? displayCode + ' ' : '') + meta.item.label;
    }

    if (tabs) {
      for (const tab of tabs.querySelectorAll('.catalog-node-btn')) {
        const active = tab.dataset.node === activeNode.id;
        const m = nodeGroupMap.get(tab.dataset.node);
        const acc = m ? m.accent : GROUP_ACCENTS.sky;
        tab.setAttribute('aria-pressed', String(active));
        tab.className = 'catalog-node-btn w-full px-2 py-1.5 rounded-lg border text-left transition-all flex items-start gap-2 ' + (active
          ? acc.bar + ' shadow-sm'
          : 'border-transparent bg-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white');
        const codeEl = tab.querySelector('.catalog-node-code');
        if (codeEl) {
          codeEl.className = 'catalog-node-code font-mono-tech text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0 mt-0.5 ' + (active
            ? acc.code
            : 'bg-slate-800/90 text-slate-400 border-slate-700/80');
        }
      }
    }

    sync2DView();

    ['pbr', 'teach', 'xray'].forEach(rm => {
      const el = document.getElementById('render-' + rm);
      if (!el) return;
      el.className = state.renderMode === rm
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all bg-sky-500 text-slate-950'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all text-slate-300 hover:text-white hover:bg-slate-800';
    });

    const modeLabels = { pbr: 'PBR リアル鋼材', teach: '教材カラー', xray: 'X線透過' };
    const styleBtnLabel = document.getElementById('style-btn-label');
    if (styleBtnLabel) styleBtnLabel.textContent = webglReady ? modeLabels[state.renderMode] : '3D 無効（WebGL非対応）';

    const clipSlider = document.getElementById('slider-clip');
    const styleBtn = document.getElementById('btn-toggle-style');
    if (clipSlider) clipSlider.disabled = !webglReady;
    if (styleBtn) styleBtn.disabled = !webglReady;

    ['x', 'y', 'z'].forEach(ax => {
      const el = document.getElementById('axis-' + ax);
      if (!el) return;
      el.disabled = !webglReady;
      el.className = state.clipAxis === ax
        ? 'px-1.5 py-0.5 rounded bg-sky-500 text-slate-950 font-semibold'
        : 'px-1.5 py-0.5 rounded text-slate-400 hover:text-white';
    });

    const finishWrap = document.getElementById('finish-wrap');
    if (finishWrap) {
      if (webglReady && model.steelFinish && state.renderMode === 'pbr') {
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
    }

    const scCode = document.getElementById('scene-code');
    const scLod = document.getElementById('scene-lod');
    const scTitle = document.getElementById('scene-title');
    const scSub = document.getElementById('scene-subtitle');
    if (scCode) scCode.textContent = displayCode;
    if (scLod) scLod.textContent = model.lod;
    if (scTitle) scTitle.textContent = model.title;
    if (scSub) scSub.textContent = model.subtitle;

    const clipValEl = document.getElementById('clip-val');
    if (clipValEl) {
      clipValEl.textContent = !webglReady
        ? '3D専用'
        : (state.clipValue >= 0.99 ? 'OFF' : state.clipAxis.toUpperCase() + '軸 ' + Math.round((1 - state.clipValue) * 100) + '%');
    }

    const specWrap = document.getElementById('spec-options');
    const specModeBadge = document.getElementById('spec-mode-badge');
    if (specWrap) {
      specWrap.innerHTML = '';
      const currentSpec = model.specs.find(s => s.id === state.specId) || model.specs[0];

      if (Array.isArray(model.specAxes) && model.specAxes.length && currentSpec?.axes) {
        if (specModeBadge) specModeBadge.classList.remove('hidden');
        specWrap.className = 'space-y-2.5';
        const curAxes = currentSpec.axes;

        model.specAxes.forEach((axis, axisIdx) => {
          const row = document.createElement('div');
          row.className = 'space-y-1';

          const hdr = document.createElement('div');
          hdr.className = 'flex items-center justify-between text-[10px] text-slate-400 font-medium';
          hdr.append(label((axisIdx + 1) + '. ' + axis.label, 'text-slate-300'));
          row.appendChild(hdr);

          const grid = document.createElement('div');
          const cols = axis.options.length === 2 ? 'grid-cols-2' : (axis.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2');
          grid.className = 'grid ' + cols + ' gap-1.5';

          let hasDisabled = false;
          axis.options.forEach(opt => {
            const isActive = curAxes[axis.key] === opt.value;
            const exactMatch = model.specs.find(sp => {
              if (!sp.axes) return false;
              return model.specAxes.every(a => {
                const want = a.key === axis.key ? opt.value : curAxes[a.key];
                return sp.axes[a.key] === want;
              });
            });
            const fallbackMatch = axisIdx === 0 ? model.specs.find(sp => sp.axes && sp.axes[axis.key] === opt.value) : null;
            const targetSpec = exactMatch || fallbackMatch;
            const disabled = !targetSpec;
            if (disabled) hasDisabled = true;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.disabled = disabled;
            btn.setAttribute('aria-pressed', String(isActive));
            if (disabled) {
              btn.title = axis.disabledHint || '現在の条件では未対応';
              btn.className = 'px-2 py-1.5 rounded-lg text-center border border-dashed border-slate-800 bg-slate-950/40 text-slate-600 text-[11px] font-mono-tech cursor-not-allowed';
            } else {
              btn.className = isActive
                ? 'px-2 py-1.5 rounded-lg text-center border border-sky-400 bg-sky-500/20 text-sky-200 text-[11px] font-mono-tech font-semibold shadow-sm transition-all'
                : 'px-2 py-1.5 rounded-lg text-center border border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-slate-500 hover:text-white text-[11px] font-mono-tech transition-all';
            }
            btn.textContent = opt.label;
            if (!disabled) {
              btn.addEventListener('click', () => {
                if (state.specId !== targetSpec.id) {
                  state.specId = targetSpec.id;
                  rebuildScene();
                  syncURL('replace');
                }
              });
            }
            grid.appendChild(btn);
          });

          row.appendChild(grid);
          if (hasDisabled && axis.disabledHint) {
            row.appendChild(label(axis.disabledHint, 'text-[10px] text-amber-400/80 pt-0.5'));
          }
          specWrap.appendChild(row);
        });

        const summary = document.createElement('div');
        summary.className = 'rounded-lg bg-slate-900/85 border border-slate-800 px-2.5 py-1.5 space-y-0.5';
        summary.append(
          label(currentSpec.label, 'font-mono-tech text-[11px] font-semibold text-sky-300'),
          label(currentSpec.desc, 'text-[10px] text-slate-400 leading-snug')
        );
        specWrap.appendChild(summary);
      } else {
        if (specModeBadge) specModeBadge.classList.add('hidden');
        specWrap.className = 'grid grid-cols-3 gap-1.5';
        model.specs.forEach(sp => {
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
          btn.addEventListener('click', () => {
            if (state.specId !== sp.id) {
              state.specId = sp.id;
              rebuildScene();
              syncURL('replace');
            }
          });
          specWrap.appendChild(btn);
        });
      }
    }

    const activePart = model.parts.find(p => p.partId === state.selectedPartId) || model.parts[0];
    if (activePart) {
      const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
      setTxt('loi-name', activePart.name);
      setTxt('loi-jp', activePart.jp);
      setTxt('loi-spec', activePart.spec);
      setTxt('loi-tolerance', activePart.tolerance);
      setTxt('loi-standard', activePart.standard);
      setTxt('loi-note', activePart.note);
    }

    const layerList = document.getElementById('layer-list');
    if (layerList) {
      layerList.innerHTML = '';
      model.parts.forEach(part => {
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
        leftBtn.addEventListener('click', () => {
          state.selectedPartId = part.partId;
          applyTransformStates();
          renderUI();
        });

        const controls = document.createElement('div');
        controls.className = 'flex items-center gap-1 shrink-0';

        const ghostBtn = document.createElement('button');
        ghostBtn.type = 'button';
        ghostBtn.disabled = !webglReady;
        ghostBtn.title = '透過表示';
        ghostBtn.className = 'px-1.5 py-1 rounded text-[10px] font-medium transition-colors ' +
          (ls === 'ghost' ? 'bg-amber-500/25 text-amber-300 border border-amber-500/40' : 'bg-slate-800 text-slate-400 hover:text-white');
        ghostBtn.textContent = '透過';
        ghostBtn.addEventListener('click', () => {
          state.layerStates[part.partId] = ls === 'ghost' ? 'visible' : 'ghost';
          applyTransformStates();
          renderUI();
        });

        const visBtn = document.createElement('button');
        visBtn.type = 'button';
        visBtn.disabled = !webglReady;
        visBtn.title = '表示/非表示';
        visBtn.className = 'px-1.5 py-1 rounded text-[10px] font-medium transition-colors ' +
          (ls === 'hidden' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-slate-800 text-slate-300 hover:text-white');
        visBtn.textContent = ls === 'hidden' ? '非表示' : '表示';
        visBtn.addEventListener('click', () => {
          state.layerStates[part.partId] = ls === 'hidden' ? 'visible' : 'hidden';
          applyTransformStates();
          renderUI();
        });

        const solo = document.createElement('button');
        solo.type = 'button';
        solo.disabled = !webglReady;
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
        controls.append(solo, ghostBtn, visBtn);
        row.append(leftBtn, controls);
        layerList.appendChild(row);
      });
    }
  }

  // --- Viewport Pointer & Raycasting ---
  function bindViewportEvents() {
    if (!webglReady || !canvas || typeof THREE === 'undefined') return;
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

    canvas.addEventListener('pointerdown', e => {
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

    canvas.addEventListener('pointermove', e => {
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
          tooltip?.classList.add('hidden');
          return;
        }
        prev.x = e.clientX;
        prev.y = e.clientY;
      }

      if (orbit.isDragging && e.pointerType === 'mouse' && e.buttons === 0) {
        clearPointer();
        return;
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
        tooltip?.classList.add('hidden');
        return;
      }

      const hitId = pickPartAtPointer();
      if (hitId !== hoveredPartId) {
        hoveredPartId = hitId;
        applyTransformStates();
      }
      if (hitId && partGroups[hitId]) {
        const pd = partGroups[hitId].partData;
        if (hoverName) hoverName.textContent = pd.name;
        if (hoverSpec) hoverSpec.textContent = pd.spec;
        if (tooltip) {
          tooltip.style.left = Math.min(e.clientX - rect.left + 14, rect.width - 230) + 'px';
          tooltip.style.top = Math.max(e.clientY - rect.top - 44, 12) + 'px';
          tooltip.classList.remove('hidden');
        }
        canvas.style.cursor = 'pointer';
      } else {
        tooltip?.classList.add('hidden');
        canvas.style.cursor = 'grab';
      }
    });

    canvas.addEventListener('pointerup', e => {
      const wasClick = (e.button === 0 && orbit.isPointerDown && orbit.movedDist < 6);
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = 0;
      if (activePointers.size === 0 || e.pointerType === 'mouse') {
        activePointers.clear();
        orbit.isDragging = false;
        orbit.isPointerDown = false;
        canvas.style.cursor = 'grab';
      }
      try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      if (wasClick) {
        setPointer(e);
        const hitId = pickPartAtPointer();
        if (hitId) {
          state.selectedPartId = hitId;
          if (!isDevMode) document.querySelector('[data-mobile-tab-btn="loi"]')?.click();
          applyTransformStates();
          renderUI();
        }
      }
    });

    function clearPointer() {
      activePointers.clear();
      lastPinchDist = 0;
      orbit.isDragging = false;
      orbit.isPointerDown = false;
      canvas.style.cursor = 'grab';
      hoveredPartId = null;
      tooltip?.classList.add('hidden');
      applyTransformStates();
    }
    canvas.addEventListener('pointerleave', clearPointer);
    canvas.addEventListener('pointercancel', clearPointer);
    window.addEventListener('pointerup', () => {
      if (orbit.isDragging || orbit.isPointerDown) clearPointer();
    });
    window.addEventListener('blur', clearPointer);

    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      orbit.targetRadius = Math.max(1.25, Math.min(12.0, orbit.targetRadius + e.deltaY * 0.0045));
    }, { passive: false });
  }

  function pickPartAtPointer() {
    if (!raycaster || !camera || !rootGroup) return null;
    rootGroup.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, camera);
    const targetMeshes = [];
    Object.keys(partGroups).forEach(id => {
      const entry = partGroups[id];
      if (entry.group.visible) {
        entry.meshes.forEach(m => targetMeshes.push(m));
      }
    });
    const hits = raycaster.intersectObjects(targetMeshes, false);
    const hit = hits.find(h => clipPlane.distanceToPoint(h.point) >= 0);
    return hit?.object.userData.partId ?? null;
  }

  function startLoop() {
    if (!webglReady) return;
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
        ngVisualGroup.children.forEach(c => {
          if (c.material) c.material.opacity = pulse;
        });
      }

      renderer.render(scene, camera);
    }
    tick(0);
  }

  function bindUIEvents() {
    function setRenderMode(rm) {
      if (!webglReady) return;
      state.renderMode = rm;
      rebuildScene();
    }

    document.getElementById('render-pbr')?.addEventListener('click', () => setRenderMode('pbr'));
    document.getElementById('render-teach')?.addEventListener('click', () => setRenderMode('teach'));
    document.getElementById('render-xray')?.addEventListener('click', () => setRenderMode('xray'));

    document.getElementById('btn-toggle-style')?.addEventListener('click', () => {
      if (!webglReady) return;
      const order = ['pbr', 'teach', 'xray'];
      setRenderMode(order[(order.indexOf(state.renderMode) + 1) % order.length]);
    });

    document.getElementById('finish-primer')?.addEventListener('click', () => {
      if (!webglReady) return;
      state.steelFinish = 'primer';
      rebuildScene();
    });
    document.getElementById('finish-raw')?.addEventListener('click', () => {
      if (!webglReady) return;
      state.steelFinish = 'raw';
      rebuildScene();
    });

    ['x', 'y', 'z'].forEach(ax => {
      document.getElementById('axis-' + ax)?.addEventListener('click', () => {
        if (!webglReady) return;
        state.clipAxis = ax;
        if (state.clipValue >= 0.99) {
          state.clipValue = 0.55;
          const sl = document.getElementById('slider-clip');
          if (sl) sl.value = '55';
        }
        applyTransformStates();
        renderUI();
      });
    });

    document.getElementById('slider-clip')?.addEventListener('input', e => {
      if (!webglReady) return;
      state.clipValue = Number(e.target.value) / 100;
      const cv = document.getElementById('clip-val');
      if (cv) cv.textContent = state.clipValue >= 0.99 ? 'OFF' : state.clipAxis.toUpperCase() + '軸 ' + Math.round((1 - state.clipValue) * 100) + '%';
      applyTransformStates();
    });

    document.getElementById('btn-reset-controls')?.addEventListener('click', () => {
      state.explode = 0;
      state.clipValue = 1;
      state.ngMode = false;
      const clipSlider = document.getElementById('slider-clip');
      if (clipSlider) clipSlider.value = '100';
      Object.keys(state.layerStates).forEach(k => { state.layerStates[k] = 'visible'; });
      applyTransformStates();
      renderUI();
    });

    document.getElementById('btn-show-all')?.addEventListener('click', () => {
      if (!model) return;
      model.parts.forEach(p => { state.layerStates[p.partId] = 'visible'; });
      applyTransformStates();
      renderUI();
    });

    function resetTarget() {
      if (orbit.targetTarget && model?.cameraTarget) orbit.targetTarget.set(...model.cameraTarget);
    }
    document.getElementById('cam-iso')?.addEventListener('click', () => {
      resetTarget(); orbit.targetTheta = Math.PI * 0.24; orbit.targetPhi = Math.PI * 0.35; orbit.targetRadius = overviewRadius();
    });
    document.getElementById('cam-front')?.addEventListener('click', () => {
      resetTarget(); orbit.targetTheta = 0; orbit.targetPhi = Math.PI * 0.5; orbit.targetRadius = 5.4;
    });
    document.getElementById('cam-side')?.addEventListener('click', () => {
      resetTarget(); orbit.targetTheta = Math.PI * 0.5; orbit.targetPhi = Math.PI * 0.5; orbit.targetRadius = 5.4;
    });
    document.getElementById('cam-top')?.addEventListener('click', () => {
      resetTarget(); orbit.targetTheta = Math.PI * 0.24; orbit.targetPhi = 0.2; orbit.targetRadius = 6.5;
    });
    document.getElementById('cam-detail')?.addEventListener('click', () => {
      resetTarget(); orbit.targetTheta = Math.PI * 0.16; orbit.targetPhi = Math.PI * 0.44; orbit.targetRadius = 2.6;
    });
    document.getElementById('cam-reset')?.addEventListener('click', () => {
      resetTarget(); orbit.targetTheta = Math.PI * 0.24; orbit.targetPhi = Math.PI * 0.35; orbit.targetRadius = overviewRadius();
    });
  }

  function bindAbout() {
    const modal = document.getElementById('about-modal');
    if (!modal) return;
    document.getElementById('btn-about')?.addEventListener('click', () => modal.classList.remove('hidden'));
    document.getElementById('btn-close-modal')?.addEventListener('click', () => modal.classList.add('hidden'));
    document.getElementById('btn-modal-ok')?.addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', e => {
      if (e.target === modal) modal.classList.add('hidden');
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') modal.classList.add('hidden');
    });
  }

  // --- Controller API (Exposed to Viewer Shell & Read-Only Public Capture Hook) ---
  const controller = {
    mode,
    getState: () => ({
      mode,
      nodeId: activeNode?.id || null,
      specId: state.specId,
      status: getActiveStatus(),
      viewMode: state.viewMode,
      webglReady,
      isCaptureMode
    }),
    isCaptureReady: () => Boolean(window.__LOD400_CAPTURE_READY),
    getCanonicalURL: () => activeNode ? buildCanonicalURL(activeNode.id, state.specId, state.viewMode) : window.location.href,
    setCameraInstant: cfg => applyCameraInstant(cfg),
    switchNode: (id, opts) => switchModel(id, opts),
    setSpec: specId => {
      if (!activeNode || !activeNode.loi.specs.some(s => s.id === specId)) return;
      if (state.specId !== specId) {
        state.specId = specId;
        rebuildScene();
        syncURL('replace');
      }
    },
    setViewMode: (m) => setViewMode(m, 'replace'),
    reloadCurrentNode: () => activeNode ? switchModel(activeNode.id, { specId: state.specId, view: state.viewMode, historyMode: 'none', force: true, bypassCache: true }) : Promise.resolve(),
    setDevStatusFilter: (filter) => {
      if (!isDevMode || !rawCatalogData) return;
      devStatusFilter = filter;
      renderCatalogSidebar(rawCatalogData);
      renderUI();
      emitStateChange();
    }
  };

  window.__LOD400_VIEWER = {
    getState: controller.getState,
    isCaptureReady: controller.isCaptureReady,
    getCanonicalURL: controller.getCanonicalURL,
    setCameraInstant: controller.setCameraInstant
  };

  if (isCaptureMode) document.body.classList.add('capture-mode');
  if (isDevMode) document.body.classList.add('dev-mode');
  canvas?.addEventListener('contextmenu', event => event.preventDefault());
  bindAbout();
  bindCopyLinkButton();
  window.lucide?.createIcons();
  bindSidebarToggle();
  bind2DViewportEvents();
  webglReady = initThree();
  const ready = initCatalog();

  return { ...controller, ready };
}
