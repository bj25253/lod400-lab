/**
 * Centralized public site configuration for 建築納まり3D図鑑 (Internal codename: LOD400 Lab).
 * Edit this single file to update public branding, copy, featured nodes, or changelog entries.
 */
export const SITE_CONFIG = {
  brandName: '建築納まり3D図鑑',
  brandEn: 'Architectural Detail 3D Atlas',
  internalCodename: 'LOD400 Lab',
  tagline: '日本建築施工ディテール・3D＆断面図アーカイブ',
  heroHeadingLines: [
    '建築の納まりを、',
    'もっと立体的に。'
  ],
  heroLead: '回して、切って、断面図と見比べる。',
  heroDescription: '図面だけでは分かりにくい部材の取り合いを、3Dで確認できます。登録不要・無料。',
  searchPlaceholder: 'キーワード・部材名・納まり番号から検索',
  heroFeaturedNodeIds: ['s07-steel-stair', 'x02-lgs-slab-head', 's01-diaphragm'],
  representativeNodeIds: [
    's01-diaphragm',
    's07-steel-stair',
    'e03-roof-parapet',
    'e05-smoke-fix-window',
    'i02-lgs-wall',
    'i08-ld-door-foot',
    'x01-hydrant-lgs',
    'x02-lgs-slab-head'
  ],
  updates: [
    { date: '2026.12', tag: 'X-02', node: 'x02-lgs-slab-head',
      title: 'LGS壁の上端はどう固定する？',
      detail: 'スラブ直留めから梁下の先行ピースまで、7仕様の納まりを切り替えて確認できます。' },
    { date: '2026.12', tag: 'S-07', node: 's07-steel-stair',
      title: '鉄骨階段の踏板とささら桁を3仕様で見比べる',
      detail: 'ささら桁と土間、柱の位置関係を断面図と平面図で確認できます。' },
    { date: '2026.12', tag: 'E-03', node: 'e03-roof-parapet',
      title: '屋上パラペットの防水納まりを公開しました',
      detail: 'アスファルト防水・シート防水・ウレタン防水の立上りと笠木の取り合いを確認できます。' }
  ],
  aboutPoints: [
    {
      title: '対象となる方',
      body: '日本の建築設計者、現場施工管理者、BIMモデラー、建築専門学生・業界新人の日常的な納まり確認・学習にご利用いただけます。'
    },
    {
      title: '独立・無料・非営利',
      body: '広告や会員登録は設けず、ブラウザのみで3Dモデルと2D断面図を直感的に確認できるオープンな技術アーカイブを目指しています。'
    },
    {
      title: '制作方針と免責事項',
      body: '掲載している3Dモデル・断面図・LOI属性は、JIS・JASS等の公開基準と一般的な施工論理をもとに独自制作したものです。実務施工時は必ず各案件の設計図書・監理者指示を優先してください。'
    }
  ],
  disclaimerShort: '本サイトの3Dモデルおよび断面図はJIS・JASS等の公開基準をもとに独自制作した学習・参考資料です。実務施工は各案件の設計図書に従ってください。'
};

export const DISCIPLINE_META = {
  S: { code: 'S', label: '構造・躯体', accent: '#0369a1', tint: '#f0f9ff', border: '#bae6fd' },
  E: { code: 'E', label: '外装・防水', accent: '#047857', tint: '#ecfdf5', border: '#a7f3d0' },
  I: { code: 'I', label: '内装・仕上', accent: '#b45309', tint: '#fffbeb', border: '#fde68a' },
  X: { code: 'X', label: '異工種・設備取合い', accent: '#4338ca', tint: '#eef2ff', border: '#c7d2fe' }
};

/**
 * Public catalog strictly includes ONLY nodes with explicit status === 'published'.
 */
export function isPublishedNode(item) {
  return Boolean(item && item.status === 'published');
}

/**
 * Unified default spec resolver: prioritizes loi.defaultSpec, falling back to specs[0].
 */
export function resolveDefaultSpec(loi) {
  const specs = Array.isArray(loi?.specs) ? loi.specs : [];
  if (!specs.length) return { id: 'default' };
  if (loi?.defaultSpec) {
    const matched = specs.find(s => s.id === loi.defaultSpec);
    if (matched) return matched;
  }
  return specs[0];
}

/**
 * Unicode NFKC normalization + case folding for Japanese full-width / half-width search compatibility.
 */
export function normalizeSearchText(str) {
  return String(str || '').normalize('NFKC').trim().toLowerCase();
}

/**
 * Flatten published nodes from catalog.json with group metadata attached.
 */
export function extractPublishedCatalog(catalogData) {
  const groups = [];
  const flatNodes = [];
  let totalSpecs = 0;

  for (const grp of (catalogData?.groups || [])) {
    const publishedNodes = (grp.nodes || []).filter(isPublishedNode).map(item => {
      const specCount = typeof item.specCount === 'number' && Number.isFinite(item.specCount)
        ? item.specCount
        : null;
      if (specCount !== null) totalSpecs += specCount;
      const entry = {
        ...item,
        specCount,
        groupId: grp.id,
        groupCode: grp.code,
        groupLabel: grp.label,
        groupSubtitle: grp.subtitle || ''
      };
      flatNodes.push(entry);
      return entry;
    });
    groups.push({
      id: grp.id,
      code: grp.code,
      label: grp.label,
      subtitle: grp.subtitle || '',
      count: publishedNodes.length,
      nodes: publishedNodes
    });
  }

  return { groups, nodes: flatNodes, totalNodes: flatNodes.length, totalSpecs };
}

/**
 * NFKC-normalized, case-insensitive keyword search across node name, code, subtitle, tags, id, and group label.
 */
export function matchesNodeQuery(node, rawQuery) {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  const haystack = normalizeSearchText([
    node.id,
    node.code,
    node.label,
    node.sub,
    node.groupCode,
    node.groupLabel,

    ...(Array.isArray(node.tags) ? node.tags : [])
  ].filter(Boolean).join(' '));
  const aliases = { '軽鉄':'lgs', '軽量鉄骨下地':'lgs', '鉄筋コンクリート':'rc', 'デッキプレート':'デッキ' };
  return tokens.every(tok => {
    if (['rc','rc造','鉄筋コンクリート'].includes(tok)) {
      return /rc|鉄筋コンクリート/.test(normalizeSearchText([node.label, node.sub].join(' ')));
    }
    return haystack.includes(tok) || (Object.prototype.hasOwnProperty.call(aliases, tok) && haystack.includes(aliases[tok]));
  });
}

export function buildViewerUrl({ node, spec, view, capture } = {}) {
  const params = new URLSearchParams();
  if (node) params.set('node', node);
  if (spec) params.set('spec', spec);
  if (view) params.set('view', view);
  if (capture) params.set('capture', capture);
  const qs = params.toString();
  return `./viewer.html${qs ? '?' + qs : ''}`;
}

export function buildCatalogUrl({ category, q } = {}) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (q && q.trim()) params.set('q', q.trim());
  const qs = params.toString();
  return `./catalog.html${qs ? '?' + qs : ''}`;
}

/**
 * Shared architectural detail card markup used on both index.html and catalog.html.
 */
export function createNodeCardElement(node, options = {}) {
  const onOpen = typeof options.onOpen === 'function' ? options.onOpen : null;
  const resolveThumb = typeof options.resolveThumb === 'function' ? options.resolveThumb : (t => `./${t}`);
  const meta = DISCIPLINE_META[node.groupCode] || DISCIPLINE_META.S;

  const card = document.createElement('a');
  card.className = 'arch-card';
  card.href = buildViewerUrl({ node: node.id });
  card.dataset.nodeId = node.id;
  if (onOpen) {
    card.addEventListener('click', e => {
      e.preventDefault();
      onOpen(node.id);
    });
  }

  const thumbWrap = document.createElement('div');
  thumbWrap.className = 'arch-card-thumb';

  if (node.thumb) {
    const img = document.createElement('img');
    img.src = resolveThumb(node.thumb);
    img.alt = `${node.code} ${node.label} 断面図`;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => {
      thumbWrap.innerHTML = `<div class="arch-thumb-fallback"><span class="arch-mono">${node.code}</span><span>3D / 2D 納まり図</span></div>`;
    });
    thumbWrap.appendChild(img);
  } else {
    thumbWrap.innerHTML = `<div class="arch-thumb-fallback"><span class="arch-mono">${node.code}</span><span>3D / 2D 納まり図</span></div>`;
  }

  const badgeOverlay = document.createElement('div');
  badgeOverlay.className = 'arch-card-badges';
  if (node.has3D !== false) {
    const b3 = document.createElement('span');
    b3.className = 'arch-dim-pill';
    b3.textContent = '3D';
    badgeOverlay.appendChild(b3);
  }
  if (node.has2D === true) {
    const b2 = document.createElement('span');
    b2.className = 'arch-dim-pill arch-dim-pill-2d';
    b2.textContent = '2D断面';
    badgeOverlay.appendChild(b2);
  }
  thumbWrap.appendChild(badgeOverlay);

  const body = document.createElement('div');
  body.className = 'arch-card-body';

  const metaRow = document.createElement('div');
  metaRow.className = 'arch-card-meta';
  metaRow.innerHTML = `
    <span class="arch-code-chip" style="color:${meta.accent};background:${meta.tint};border-color:${meta.border}">${node.code}</span>
    <span class="arch-group-tag">${node.groupCode}｜${node.groupLabel}</span>
  `;

  const title = document.createElement('h3');
  title.className = 'arch-card-title';
  title.textContent = node.label;

  const sub = document.createElement('p');
  sub.className = 'arch-card-sub';
  sub.textContent = node.sub || '';

  const foot = document.createElement('div');
  foot.className = 'arch-card-foot';
  const specText = typeof node.specCount === 'number' ? `${node.specCount}仕様` : '仕様確認';
  foot.innerHTML = `
    <span class="arch-mono arch-spec-count">${specText}</span>
    <span class="arch-card-link">詳細を見る →</span>
  `;

  body.append(metaRow, title, sub, foot);
  card.append(thumbWrap, body);
  return card;
}
