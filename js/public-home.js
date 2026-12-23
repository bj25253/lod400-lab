import {
  SITE_CONFIG,
  DISCIPLINE_META,
  resolveDefaultSpec,
  extractPublishedCatalog,
  matchesNodeQuery,
  buildViewerUrl,
  buildCatalogUrl,
  createNodeCardElement
} from './site-config.js';
import {
  createProceduralTextures,
  buildStudioEnvMap,
  materialFactory
} from './pbr-materials.js';

function disposeObject3D(root) {
  if (!root) return;
  root.traverse(obj => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && typeof m.dispose === 'function') m.dispose();
      }
    }
  });
}

/**
 * Builds a complete, normalized 3D hero scene group following js/viewer.js rebuildScene() & registerPart() contract.
 * Exported so automated tests and runtime share identical assembly & validation logic.
 */
export function buildHeroModelSceneGroup({ loi, modelModule, clipPlane, state, THREE: threeLib }) {
  const THREE = threeLib || (typeof window !== 'undefined' ? window.THREE : globalThis.THREE);
  if (!THREE) throw new Error('THREE is not available');

  const spec = resolveDefaultSpec(loi);
  const model = {
    ...loi,
    parts: (loi.parts || []).map(p => ({ ...p, spec: spec.partSpecs?.[p.partId] ?? p.spec }))
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = `hero-root-${loi.code || 'node'}`;
  const partGroups = {};
  let meshCount = 0;

  function registerPart(partId, group) {
    const partData = model.parts.find(p => p.partId === partId);
    if (!partData || partGroups[partId]) {
      throw new Error(`Invalid or duplicate partId: ${partId}`);
    }
    group.name = partId;
    const meshes = [];
    group.traverse(child => {
      if (!child.isMesh) return;
      child.userData.partId = partId;
      child.castShadow = true;
      child.receiveShadow = true;
      meshes.push(child);
      meshCount++;
    });
    partGroups[partId] = { group, meshes, partData };
    rootGroup.add(group);
  }

  const renderState = state || { renderMode: 'pbr', steelFinish: 'primer' };
  const createSmartMaterial = materialFactory(renderState, clipPlane);

  // buildModel() return value is strictly optional auxiliary geometry (may be null)
  const auxGroup = modelModule.buildModel({
    model,
    spec,
    registerPart,
    clipPlane,
    createSmartMaterial
  });
  if (auxGroup && auxGroup !== rootGroup) {
    auxGroup.traverse(child => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        meshCount++;
      }
    });
    rootGroup.add(auxGroup);
  }

  const registeredCount = Object.keys(partGroups).length;
  if (registeredCount !== model.parts.length) {
    throw new Error(`Incomplete part registration (${registeredCount}/${model.parts.length})`);
  }

  // Compute bounding box from complete rootGroup (all registered parts + optional aux)
  rootGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rootGroup);
  if (box.isEmpty()) {
    throw new Error(`Empty bounding box for ${loi.code || 'node'}`);
  }

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.5);
  const scale = 2.15 / maxDim;

  const wrapper = new THREE.Group();
  rootGroup.scale.setScalar(scale);
  rootGroup.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale
  );
  wrapper.add(rootGroup);

  const scaledHeight = size.y * scale;
  return {
    wrapper,
    rootGroup,
    spec,
    registeredPartIds: Object.keys(partGroups),
    meshCount,
    box,
    size,
    scaledHeight
  };
}

function createHero3DStage(viewportEl, fallbackEl, hintEl, options = {}) {
  const resolveThumb = typeof options.resolveThumb === 'function' ? options.resolveThumb : (t => `./${t}`);
  const loadNodeAssets = options.loadNodeAssets;
  const THREE = window.THREE;

  let renderer = null;
  let scene = null;
  let camera = null;
  let envMap = null;
  let activeGroup = null;
  let rafId = null;
  let webglAvailable = false;
  let loadToken = 0;

  let yaw = 0.68;
  let pitch = 0.38;
  let radius = 3.55;
  let target = THREE ? new THREE.Vector3(0, 0.55, 0) : null;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let userInteracted = false;
  const format = document.getElementById('tour-format');

  function showFallback(node, reasonText) {
    if (format) format.textContent = '2D 断面図';
    if (fallbackEl) {
      fallbackEl.classList.add('is-visible');
      const img = fallbackEl.querySelector('img');
      if (img && node?.thumb) {
        img.src = resolveThumb(node.thumb);
        img.alt = `${node.code} ${node.label} 2D断面図`;
      }
    }
    if (hintEl && reasonText) hintEl.textContent = reasonText;
  }

  function hideFallback() {
    if (format) format.textContent = 'LIVE 3D';
    if (fallbackEl) fallbackEl.classList.remove('is-visible');
  }

  function updateCamera() {
    if (!camera || !target) return;
    const clampedPitch = Math.max(-0.35, Math.min(1.25, pitch));
    const cp = Math.cos(clampedPitch);
    camera.position.set(
      target.x + radius * cp * Math.sin(yaw),
      target.y + radius * Math.sin(clampedPitch),
      target.z + radius * cp * Math.cos(yaw)
    );
    camera.lookAt(target);
  }

  function initWebGL() {
    if (!THREE || !viewportEl) return false;
    try {
      const canvas = viewportEl.querySelector('canvas');
      if (!canvas) return false;
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(viewportEl.clientWidth || 560, viewportEl.clientHeight || 380, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.localClippingEnabled = true;
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf3f6fa);

      const w = viewportEl.clientWidth || 560;
      const h = viewportEl.clientHeight || 380;
      camera = new THREE.PerspectiveCamera(36, w / h, 0.05, 80);

      const grid = new THREE.GridHelper(10, 20, 0xcbd5e1, 0xe2e8f0);
      grid.position.y = -0.002;
      scene.add(grid);

      const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.95);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xffffff, 1.05);
      key.position.set(4.5, 7.5, 5.5);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xdbeafe, 0.45);
      fill.position.set(-4.5, 3.5, -4.0);
      scene.add(fill);

      // Initialize procedural PBR textures (populates PBR_TEXTURES used by materialFactory)
      createProceduralTextures();
      envMap = buildStudioEnvMap(renderer);
      scene.environment = envMap;

      const onDown = e => {
        dragging = true;
        userInteracted = true;
        const pt = e.touches ? e.touches[0] : e;
        lastX = pt.clientX;
        lastY = pt.clientY;
      };
      const onMove = e => {
        if (!dragging) return;
        const pt = e.touches ? e.touches[0] : e;
        const dx = pt.clientX - lastX;
        const dy = pt.clientY - lastY;
        lastX = pt.clientX;
        lastY = pt.clientY;
        yaw -= dx * 0.0085;
        pitch += dy * 0.0065;
        pitch = Math.max(-0.35, Math.min(1.25, pitch));
        updateCamera();
      };
      const onUp = () => { dragging = false; };

      canvas.addEventListener('mousedown', onDown);
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      canvas.addEventListener('touchstart', onDown, { passive: true });
      window.addEventListener('touchmove', onMove, { passive: true });
      window.addEventListener('touchend', onUp);

      const handleResize = () => {
        if (!renderer || !camera || !viewportEl) return;
        const cw = viewportEl.clientWidth;
        const ch = viewportEl.clientHeight;
        if (cw > 0 && ch > 0) {
          camera.aspect = cw / ch;
          camera.updateProjectionMatrix();
          renderer.setSize(cw, ch, false);
        }
      };
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(handleResize).observe(viewportEl);
      } else {
        window.addEventListener('resize', handleResize);
      }

      const tick = () => {
        rafId = requestAnimationFrame(tick);
        if (!dragging && !userInteracted && activeGroup && !viewportEl.closest('[data-paused]')) {
          yaw += 0.0022;
          updateCamera();
        }
        renderer.render(scene, camera);
      };
      tick();
      return true;
    } catch (_) {
      return false;
    }
  }

  webglAvailable = initWebGL();

  async function loadNode(node) {
    if (!node) return;
    const token = ++loadToken;
    if (!webglAvailable) {
      showFallback(node, '2D断面図プレビュー（WebGL非対応環境）');
      return;
    }

    showFallback(node, '3Dモデル読込中…');
    try {
      const { loi, modelModule } = await loadNodeAssets(node.id);
      if (token !== loadToken) return;

      if (activeGroup) {
        scene.remove(activeGroup);
        disposeObject3D(activeGroup);
        activeGroup = null;
      }

      const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 999);
      const built = buildHeroModelSceneGroup({
        loi,
        modelModule,
        clipPlane,
        state: { renderMode: 'pbr', steelFinish: 'primer' },
        THREE
      });

      scene.add(built.wrapper);
      activeGroup = built.wrapper;

      target.set(0, built.scaledHeight * 0.46, 0);
      radius = 3.55;
      yaw = 0.68;
      pitch = 0.38;
      userInteracted = false;
      updateCamera();
      hideFallback();
      if (hintEl) hintEl.textContent = 'ドラッグで360°回転プレビュー';
    } catch (_) {
      if (token !== loadToken) return;
      showFallback(node, '2D断面図プレビュー（3D読込代替表示）');
    }
  }

  return {
    loadNode,
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      if (activeGroup) {
        scene?.remove(activeGroup);
        disposeObject3D(activeGroup);
      }
      renderer?.dispose();
    }
  };
}

export async function mountPublicHome(options = {}) {
  const onOpenViewer = typeof options.onOpenViewer === 'function' ? options.onOpenViewer : null;
  const onOpenCatalog = typeof options.onOpenCatalog === 'function' ? options.onOpenCatalog : null;
  const resolveThumb = typeof options.resolveThumb === 'function' ? options.resolveThumb : (t => `./${t}`);

  const loadCatalog = options.loadCatalog || (async () => {
    const res = await fetch('./nodes/catalog.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('catalog.json の読込に失敗しました');
    return res.json();
  });

  const loadNodeAssets = options.loadNodeAssets || (async nodeId => {
    const [loiRes, modelModule] = await Promise.all([
      fetch(`./nodes/${nodeId}/loi.json`, { cache: 'no-cache' }),
      import(`../nodes/${nodeId}/model.js`)
    ]);
    if (!loiRes.ok) throw new Error(`${nodeId} loi.json load failed`);
    const loi = await loiRes.json();
    return { loi, modelModule };
  });

  const menuBtn = document.getElementById('pub-menu-btn');
  const mobileNav = document.getElementById('pub-mobile-nav');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', () => {
      const open = mobileNav.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    mobileNav.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        mobileNav.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  document.querySelectorAll('[data-brand-name]').forEach(el => {
    el.textContent = SITE_CONFIG.brandName;
  });

  const updatesEl = document.getElementById('pub-updates-list');
  if (updatesEl) {
    updatesEl.innerHTML = SITE_CONFIG.updates.map(item => `
      <a class="pub-update-row" href="${buildViewerUrl({ node: item.node })}">
        <div class="pub-update-date">
          <span>${item.date}</span>
          <span class="pub-update-tag">${item.tag}</span>
        </div>
        <div>
          <h3 class="pub-update-title">${item.title} →</h3>
          <p class="pub-update-detail">${item.detail}</p>
        </div>
      </a>
    `).join('');
  }

  const aboutEl = document.getElementById('pub-about-grid');
  if (aboutEl) {
    aboutEl.innerHTML = SITE_CONFIG.aboutPoints.map(pt => `
      <article class="pub-about-card">
        <h3>${pt.title}</h3>
        <p>${pt.body}</p>
      </article>
    `).join('');
  }

  const disclaimerEl = document.getElementById('pub-footer-disclaimer');
  if (disclaimerEl) disclaimerEl.textContent = SITE_CONFIG.disclaimerShort;

  const rawCatalog = await loadCatalog();
  const catalog = extractPublishedCatalog(rawCatalog);

  const statNodes = document.getElementById('stat-nodes');
  const statSpecs = document.getElementById('stat-specs');
  const statGroups = document.getElementById('stat-groups');
  if (statNodes) statNodes.textContent = `${catalog.totalNodes}`;
  if (statSpecs) statSpecs.textContent = `${catalog.totalSpecs}`;
  if (statGroups) statGroups.textContent = `${catalog.groups.length}`;

  const heroTabsEl = document.getElementById('hero-stage-tabs');
  const heroViewportEl = document.getElementById('hero-stage-viewport');
  const heroFallbackEl = document.getElementById('hero-stage-fallback');
  const heroHintEl = document.getElementById('hero-stage-hint');
  const heroCodeEl = document.getElementById('hero-stage-code');
  const heroNameEl = document.getElementById('hero-stage-name');
  const heroOpenLink = document.getElementById('hero-stage-open');
  const heroCta3d = document.getElementById('hero-cta-3d');

  const nodeById = new Map(catalog.nodes.map(n => [n.id, n]));
  const featuredNodes = SITE_CONFIG.heroFeaturedNodeIds
    .map(id => nodeById.get(id))
    .filter(Boolean);
  if (featuredNodes.length === 0 && catalog.nodes.length > 0) {
    featuredNodes.push(catalog.nodes[0]);
  }

  const stage = createHero3DStage(heroViewportEl, heroFallbackEl, heroHintEl, {
    resolveThumb,
    loadNodeAssets
  });

  let activeHeroNode = featuredNodes[0] || null;

  const tour = heroViewportEl?.closest('.hero-stage-card');
  const toggle = document.getElementById('tour-toggle');
  let timer;
  let paused = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
  let visible = true;
  let ready = false;
  function schedule() {
    clearTimeout(timer);
    if (paused || !ready || !visible || document.hidden || featuredNodes.length < 2) return;
    timer = setTimeout(() => {
      selectHeroNode(featuredNodes[(featuredNodes.indexOf(activeHeroNode) + 1) % featuredNodes.length]);
    }, 8500);
  }
  function setPaused(value) {
    paused = value;
    tour?.toggleAttribute('data-paused', paused);
    if (toggle) toggle.textContent = paused ? '▶ 自動切替を再開' : 'Ⅱ 自動切替を停止';
    schedule();
  }
  toggle?.addEventListener('click', () => setPaused(!paused));
  heroViewportEl?.addEventListener('pointerdown', () => setPaused(true));
  for (const link of [heroCta3d, heroOpenLink]) {
    link?.addEventListener('focus', () => setPaused(true));
    link?.addEventListener('pointerenter', () => setPaused(true));
  }
  document.addEventListener('visibilitychange', schedule);
  if (tour && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(tour);
  }
  setPaused(paused);
  async function selectHeroNode(node) {
    if (!node) return;
    activeHeroNode = node;
    if (heroCodeEl) heroCodeEl.textContent = node.code;
    if (heroNameEl) heroNameEl.textContent = node.label;
    const url = buildViewerUrl({ node: node.id });
    if (heroOpenLink) heroOpenLink.href = url;
    if (heroCta3d) heroCta3d.href = url;
    if (heroTabsEl) {
      heroTabsEl.querySelectorAll('.hero-stage-tab').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.dataset.nodeId === node.id));
        btn.classList.toggle('is-active', btn.dataset.nodeId === node.id);
      });
    }
    ready = false;
    clearTimeout(timer);
    await stage.loadNode(node);
    if (activeHeroNode === node) { ready = true; schedule(); }
  }

  if (heroOpenLink && onOpenViewer) {
    heroOpenLink.addEventListener('click', e => {
      e.preventDefault();
      if (activeHeroNode) onOpenViewer(activeHeroNode.id);
    });
  }
  if (heroCta3d && onOpenViewer) {
    heroCta3d.addEventListener('click', e => {
      e.preventDefault();
      if (activeHeroNode) onOpenViewer(activeHeroNode.id);
    });
  }

  if (heroTabsEl) {
    heroTabsEl.innerHTML = '';
    for (const node of featuredNodes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hero-stage-tab';
      btn.dataset.nodeId = node.id;
      btn.textContent = node.code + ' ' + (node.label.includes('LGS') ? 'LGS壁上端' : node.label.split('（')[0].replace('S造 現場','').replace('S造 ',''));
      btn.addEventListener('click', () => { setPaused(true); selectHeroNode(node); });
      heroTabsEl.appendChild(btn);
    }
  }
  if (activeHeroNode) selectHeroNode(activeHeroNode);

  const searchForm = document.getElementById('home-search-form');
  const searchInput = document.getElementById('home-search-input');
  const searchClear = document.getElementById('home-search-clear');
  const searchPop = document.getElementById('home-search-pop');

  function goToCatalog(params) {
    if (onOpenCatalog) {
      onOpenCatalog(params);
    } else {
      window.location.href = buildCatalogUrl(params);
    }
  }

  function renderSearchDropdown(query) {
    if (!searchPop) return;
    const q = (query || '').trim();
    if (searchClear) searchClear.classList.toggle('is-visible', q.length > 0);
    if (!q) {
      searchPop.classList.remove('is-open');
      searchPop.innerHTML = '';
      return;
    }

    const matches = catalog.nodes.filter(n => matchesNodeQuery(n, q));
    searchPop.innerHTML = '';
    if (matches.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'pub-search-pop-empty';
      empty.textContent = `「${q}」に一致する納まりは見つかりませんでした。`;
      searchPop.appendChild(empty);
    } else {
      for (const n of matches.slice(0, 6)) {
        const meta = DISCIPLINE_META[n.groupCode] || DISCIPLINE_META.S;
        const row = document.createElement('a');
        row.className = 'pub-search-pop-item';
        row.href = buildViewerUrl({ node: n.id });
        row.innerHTML = `
          <span class="arch-code-chip" style="color:${meta.accent};background:${meta.tint};border-color:${meta.border}">${n.code}</span>
          <span style="flex:1;min-width:0">
            <strong style="display:block;font-size:13.5px;color:#0f172a">${n.label}</strong>
            <span style="display:block;font-size:11.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${n.sub || ''}</span>
          </span>
          <span class="arch-mono" style="font-size:11px;color:#1d4ed8;white-space:nowrap">3D/2D →</span>
        `;
        if (onOpenViewer) {
          row.addEventListener('click', e => {
            e.preventDefault();
            searchPop.classList.remove('is-open');
            onOpenViewer(n.id);
          });
        }
        searchPop.appendChild(row);
      }

      const more = document.createElement('a');
      more.className = 'pub-search-pop-item';
      more.style.justifyContent = 'space-between';
      more.style.background = '#f8fafc';
      more.style.fontWeight = '600';
      more.style.fontSize = '12.5px';
      more.style.color = '#1d4ed8';
      more.href = buildCatalogUrl({ q });
      more.innerHTML = `<span>「${q}」の検索結果を一覧で見る（${matches.length}件）</span><span>→</span>`;
      if (onOpenCatalog) {
        more.addEventListener('click', e => {
          e.preventDefault();
          searchPop.classList.remove('is-open');
          onOpenCatalog({ q });
        });
      }
      searchPop.appendChild(more);
    }
    searchPop.classList.add('is-open');
  }

  if (searchInput) {
    searchInput.placeholder = SITE_CONFIG.searchPlaceholder;
    searchInput.addEventListener('input', () => renderSearchDropdown(searchInput.value));
    searchInput.addEventListener('focus', () => {
      if (searchInput.value.trim()) renderSearchDropdown(searchInput.value);
    });
  }
  if (searchClear && searchInput) {
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      renderSearchDropdown('');
      searchInput.focus();
    });
  }
  if (searchForm && searchInput) {
    searchForm.addEventListener('submit', e => {
      e.preventDefault();
      if (searchPop) searchPop.classList.remove('is-open');
      goToCatalog({ q: searchInput.value.trim() });
    });
  }
  document.addEventListener('click', e => {
    if (searchPop && !searchPop.contains(e.target) && e.target !== searchInput) {
      searchPop.classList.remove('is-open');
    }
  });

  const catGridEl = document.getElementById('home-category-grid');
  if (catGridEl) {
    catGridEl.innerHTML = '';
    for (const grp of catalog.groups) {
      const meta = DISCIPLINE_META[grp.code] || DISCIPLINE_META.S;
      const card = document.createElement('a');
      card.className = 'pub-cat-card';
      card.style.borderTopColor = meta.accent;
      card.href = buildCatalogUrl({ category: grp.code });
      card.innerHTML = `
        <div class="pub-cat-top">
          <span class="pub-cat-code" style="color:${meta.accent}">${grp.code}</span>
          <span class="pub-cat-count">${grp.count} 納まり</span>
        </div>
        <div>
          <h3 class="pub-cat-label">${grp.code}｜${grp.label}</h3>
          <p class="pub-cat-sub">${grp.subtitle || ''}</p>
        </div>
      `;
      if (onOpenCatalog) {
        card.addEventListener('click', e => {
          e.preventDefault();
          onOpenCatalog({ category: grp.code });
        });
      }
      catGridEl.appendChild(card);
    }
  }

  const repGridEl = document.getElementById('home-representative-grid');
  if (repGridEl) {
    repGridEl.innerHTML = '';
    const reps = SITE_CONFIG.representativeNodeIds
      .map(id => nodeById.get(id))
      .filter(Boolean);
    const list = reps.length > 0 ? reps : catalog.nodes.slice(0, 8);
    for (const node of list) {
      repGridEl.appendChild(createNodeCardElement(node, {
        onOpen: onOpenViewer,
        resolveThumb
      }));
    }
  }

  if (onOpenCatalog) {
    document.querySelectorAll('[data-open-catalog]').forEach(el => {
      el.addEventListener('click', e => {
        e.preventDefault();
        onOpenCatalog({ category: el.dataset.openCategory || '', q: '' });
      });
    });
  }

  return { catalog, stage };
}

if (typeof document !== 'undefined' && document.body?.dataset?.publicPage === 'home') {
  mountPublicHome().catch(err => {
    const repGrid = document.getElementById('home-representative-grid');
    if (repGrid) {
      repGrid.innerHTML = `<div class="cat-empty"><p class="cat-empty-title">カタログの読込に失敗しました</p><p class="cat-empty-desc">${err.message}</p></div>`;
    }
  });
}
