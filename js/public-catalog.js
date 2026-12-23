import {
  SITE_CONFIG,
  extractPublishedCatalog,
  matchesNodeQuery,
  buildCatalogUrl,
  createNodeCardElement
} from './site-config.js';

export async function mountPublicCatalog(options = {}) {
  const onOpenViewer = typeof options.onOpenViewer === 'function' ? options.onOpenViewer : null;
  const onOpenHome = typeof options.onOpenHome === 'function' ? options.onOpenHome : null;
  const resolveThumb = typeof options.resolveThumb === 'function' ? options.resolveThumb : (t => `./${t}`);
  const syncUrl = options.syncUrl !== false;

  const loadCatalog = options.loadCatalog || (async () => {
    const res = await fetch('./nodes/catalog.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('catalog.json の読込に失敗しました');
    return res.json();
  });

  // Wire mobile menu toggle
  const menuBtn = document.getElementById('pub-menu-btn');
  const mobileNav = document.getElementById('pub-mobile-nav');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', () => {
      const open = mobileNav.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }

  document.querySelectorAll('[data-brand-name]').forEach(el => {
    el.textContent = SITE_CONFIG.brandName;
  });
  const disclaimerEl = document.getElementById('pub-footer-disclaimer');
  if (disclaimerEl) disclaimerEl.textContent = SITE_CONFIG.disclaimerShort;

  if (onOpenHome) {
    document.querySelectorAll('[data-open-home]').forEach(el => {
      el.addEventListener('click', e => {
        e.preventDefault();
        onOpenHome();
      });
    });
  }

  // Strictly reads ONLY nodes/catalog.json — never fetches model.js or loi.json (scales to 500+ nodes)
  const rawCatalog = await loadCatalog();
  const catalog = extractPublishedCatalog(rawCatalog);
  const validCategories = new Set(catalog.groups.map(g => g.code.toUpperCase()));

  const pillsEl = document.getElementById('cat-pills');
  const searchInput = document.getElementById('cat-search-input');
  const searchClear = document.getElementById('cat-search-clear');
  const resultCountEl = document.getElementById('cat-result-count');
  const resetBtn = document.getElementById('cat-reset-btn');
  const gridEl = document.getElementById('cat-card-grid');
  const emptyEl = document.getElementById('cat-empty');
  const emptyResetBtn = document.getElementById('cat-empty-reset');

  if (searchInput) searchInput.placeholder = SITE_CONFIG.searchPlaceholder;

  function readStateFromUrl() {
    if (!syncUrl) {
      return {
        category: (options.initialState?.category || '').toUpperCase(),
        q: (options.initialState?.q || '').trim()
      };
    }
    const params = new URLSearchParams(window.location.search);
    const rawCat = (params.get('category') || '').trim().toUpperCase();
    return {
      category: validCategories.has(rawCat) ? rawCat : '',
      q: (params.get('q') || '').trim()
    };
  }

  let state = readStateFromUrl();

  function pushUrlState(replace = false) {
    if (!syncUrl) return;
    const nextUrl = buildCatalogUrl({ category: state.category, q: state.q });
    const method = replace ? 'replaceState' : 'pushState';
    try {
      window.history[method]({ ...state }, '', nextUrl);
    } catch (_) {
      // Ignore under restricted history environments (e.g., file:// or sandboxed iframe)
    }
  }

  function renderPills() {
    if (!pillsEl) return;
    pillsEl.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'cat-pill' + (state.category === '' ? ' is-active' : '');
    allBtn.innerHTML = `<span>すべて</span><span class="cat-pill-count">${catalog.totalNodes}</span>`;
    allBtn.addEventListener('click', () => {
      state.category = '';
      pushUrlState(false);
      render();
    });
    pillsEl.appendChild(allBtn);

    for (const grp of catalog.groups) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-pill' + (state.category === grp.code ? ' is-active' : '');
      btn.dataset.category = grp.code;
      btn.innerHTML = `<span>${grp.code}｜${grp.label}</span><span class="cat-pill-count">${grp.count}</span>`;
      btn.addEventListener('click', () => {
        state.category = grp.code;
        pushUrlState(false);
        render();
      });
      pillsEl.appendChild(btn);
    }
  }

  function render() {
    if (searchInput && searchInput.value !== state.q) {
      searchInput.value = state.q;
    }
    if (searchClear) {
      searchClear.classList.toggle('is-visible', state.q.length > 0);
    }

    renderPills();

    const filtered = catalog.nodes.filter(node => {
      if (state.category && node.groupCode !== state.category) return false;
      if (state.q && !matchesNodeQuery(node, state.q)) return false;
      return true;
    });

    const hasFilter = Boolean(state.category || state.q);
    if (resetBtn) {
      resetBtn.style.display = hasFilter ? 'inline-flex' : 'none';
    }

    if (resultCountEl) {
      const parts = [];
      if (state.category) {
        const grp = catalog.groups.find(g => g.code === state.category);
        parts.push(grp ? `${grp.code}｜${grp.label}` : state.category);
      }
      if (state.q) parts.push(`キーワード「${state.q}」`);
      const scopeText = parts.length > 0 ? `${parts.join(' / ')}：` : '';
      resultCountEl.innerHTML = `${scopeText}全 <strong class="arch-mono">${catalog.totalNodes}</strong> 件中 <strong class="arch-mono">${filtered.length}</strong> 件を表示`;
    }

    if (gridEl) {
      gridEl.innerHTML = '';
      if (filtered.length === 0) {
        gridEl.style.display = 'none';
        if (emptyEl) emptyEl.style.display = 'block';
      } else {
        gridEl.style.display = '';
        if (emptyEl) emptyEl.style.display = 'none';
        const frag = document.createDocumentFragment();
        for (const node of filtered) {
          frag.appendChild(createNodeCardElement(node, {
            onOpen: onOpenViewer,
            resolveThumb
          }));
        }
        gridEl.appendChild(frag);
      }
    }
  }

  function clearFilters() {
    state = { category: '', q: '' };
    if (searchInput) searchInput.value = '';
    pushUrlState(false);
    render();
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      state.q = searchInput.value.trim();
      pushUrlState(true);
      render();
    });
  }
  if (searchClear) {
    searchClear.addEventListener('click', () => {
      state.q = '';
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      pushUrlState(true);
      render();
    });
  }
  if (resetBtn) resetBtn.addEventListener('click', clearFilters);
  if (emptyResetBtn) emptyResetBtn.addEventListener('click', clearFilters);

  if (syncUrl) {
    window.addEventListener('popstate', () => {
      state = readStateFromUrl();
      render();
    });
  }

  render();

  return {
    catalog,
    setState(next) {
      const cat = (next?.category || '').trim().toUpperCase();
      state = {
        category: validCategories.has(cat) ? cat : '',
        q: (next?.q || '').trim()
      };
      render();
    }
  };
}

if (typeof document !== 'undefined' && document.body?.dataset?.publicPage === 'catalog') {
  mountPublicCatalog().catch(err => {
    const grid = document.getElementById('cat-card-grid');
    if (grid) {
      grid.innerHTML = `<div class="cat-empty"><p class="cat-empty-title">納まり一覧の読込に失敗しました</p><p class="cat-empty-desc">${err.message}</p></div>`;
    }
  });
}
