import { mountViewer } from './viewer.js';
import { SITE_CONFIG } from './site-config.js';

/**
 * Shared 3-Column Viewer Shell DOM Builder.
 * Keeps index.html, viewer.html, dev/studio.html, and future details/{nodeId}.html
 * completely DRY without duplicating workspace HTML or engine code.
 */
export function renderViewerShell(mountTarget, options = {}) {
  const mode = options.mode === 'dev' ? 'dev' : 'public';
  const isDev = mode === 'dev';

  const devRibbonHTML = isDev ? `
  <!-- Dev-Only Inspector Strip (Never rendered in public mode) -->
  <div id="dev-toolbar" class="border-b border-amber-500/35 bg-[#16120c] px-3 sm:px-4 py-1.5 text-xs">
    <div class="w-full mx-auto flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono-tech text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/45">
          DEV STUDIO
        </span>
        <span class="text-slate-500 font-mono-tech text-[11px]">node:</span>
        <code id="dev-node-id" class="font-mono-tech text-[11px] px-1.5 py-0.5 rounded bg-slate-900 text-sky-300 border border-slate-700/80">--</code>
        <span class="text-slate-500 font-mono-tech text-[11px]">spec:</span>
        <select id="dev-spec-select" aria-label="開発用クイック仕様切替" class="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-slate-900 text-amber-200 border border-slate-700 focus:outline-none focus:border-amber-400"></select>
        <span id="dev-status-badge" class="font-mono-tech text-[10px] px-1.5 py-0.5 rounded border bg-slate-800 text-slate-300 border-slate-700">--</span>
        <span id="dev-2d-badge" class="font-mono-tech text-[10px] px-1.5 py-0.5 rounded border bg-slate-800 text-slate-400 border-slate-700">2D: --</span>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <div class="inline-flex rounded-md bg-slate-900 border border-slate-700/80 p-0.5 text-[10px] font-mono-tech">
          <button type="button" data-dev-filter="all" class="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-semibold">All</button>
          <button type="button" data-dev-filter="published" class="px-1.5 py-0.5 rounded text-slate-400 hover:text-white">Published</button>
          <button type="button" data-dev-filter="wip" class="px-1.5 py-0.5 rounded text-slate-400 hover:text-white">WIP</button>
        </div>
        <button id="dev-btn-reload" type="button" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono-tech bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-200 border border-amber-500/35 transition-colors">
          再読込
        </button>
        <span id="dev-health-badge" class="font-mono-tech text-[10px] px-2 py-0.5 rounded border bg-emerald-500/15 text-emerald-300 border-emerald-500/35">OK</span>
      </div>
    </div>
    <div id="dev-error-panel" class="hidden mt-1.5 rounded-lg border border-rose-500/45 bg-rose-950/70 px-2.5 py-1.5 font-mono-tech text-[11px] text-rose-200 whitespace-pre-wrap"></div>
  </div>` : '';

  const modeBadgeHTML = isDev
    ? `<span class="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] bg-amber-500/15 text-amber-300 border border-amber-500/35">
        <i data-lucide="wrench" class="w-3.5 h-3.5"></i>
        開発環境
      </span>`
    : `<span class="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
        <i data-lucide="shield-check" class="w-3.5 h-3.5"></i>
        閲覧専用
      </span>`;

  mountTarget.innerHTML = `
  <!-- Top Navigation Bar -->
  <header class="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0d1320]/95 backdrop-blur px-3 sm:px-4 py-2">
    <div class="w-full mx-auto flex items-center justify-between gap-2.5">
      <!-- Left: Sidebar Toggle + Brand -->
      <div class="flex items-center gap-2.5 min-w-0">
        <button id="btn-toggle-sidebar" type="button" aria-label="カタログ切替" title="左メニュー開閉" class="p-1.5 rounded-lg text-slate-300 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/70 transition-colors shrink-0">
          <i data-lucide="panel-left" class="w-4 h-4"></i>
        </button>
        ${isDev ? `
        <div class="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center shrink-0">
          <i data-lucide="boxes" class="w-3.5 h-3.5 text-sky-400"></i>
        </div>
        <div class="min-w-0 flex items-center gap-2">
          <span class="font-bold tracking-tight text-sm sm:text-base text-white truncate">LOD 400 LAB</span>
          <span class="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30">WEB3D + PBR + LOI</span>
          <span id="bc-mobile-node" class="md:hidden inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30 truncate max-w-[140px]"></span>
        </div>` : `
        <a href="./index.html" data-viewer-nav="home" class="flex items-center gap-2 min-w-0 group" title="トップページへ戻る">
          <div class="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center shrink-0 group-hover:border-sky-300 transition-colors">
            <i data-lucide="boxes" class="w-3.5 h-3.5 text-sky-400"></i>
          </div>
          <span class="font-bold tracking-tight text-sm sm:text-base text-white group-hover:text-sky-300 transition-colors truncate">${SITE_CONFIG.brandName}</span>
        </a>
        <div class="hidden xl:flex items-center gap-1 pl-2 border-l border-slate-800">
          <a href="./index.html" data-viewer-nav="home" class="px-2 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors">ホーム</a>
          <a href="./catalog.html" data-viewer-nav="catalog" class="px-2 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors">納まり一覧</a>
        </div>
        <span id="bc-mobile-node" class="md:hidden inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30 truncate max-w-[120px]"></span>`}
      </div>

      <!-- Center: Active Node Breadcrumb -->
      <div id="active-breadcrumb" class="hidden md:flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-300 min-w-0 truncate">
        ${isDev
          ? `<span id="bc-group" class="font-mono-tech text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0"></span>`
          : `<a id="bc-group" href="./catalog.html" data-viewer-nav="category" title="この専門分類の一覧を見る" class="font-mono-tech text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 hover:brightness-125 transition-all shrink-0"></a>`
        }
        <span class="text-slate-600">/</span>
        <span id="bc-node" class="truncate font-medium text-slate-100"></span>
      </div>

      <!-- Right Actions -->
      <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button id="btn-mobile-catalog" type="button" class="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/20 text-sky-200 border border-sky-400/45 active:bg-sky-500 active:text-slate-950 transition-colors">
          <i data-lucide="folder-tree" class="w-3.5 h-3.5"></i>
          <span>カタログ</span>
        </button>
        <button id="btn-copy-link" type="button" aria-label="現在のリンクをコピー" title="現在のノード・仕様・表示状態のURLをコピー" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/70 transition-colors">
          <i data-lucide="link" class="w-3.5 h-3.5 text-sky-400"></i>
          <span id="btn-copy-link-label" class="hidden sm:inline">リンクコピー</span>
        </button>
        ${modeBadgeHTML}
        <button aria-label="免責・概要" id="btn-about" type="button" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/70 transition-colors">
          <i data-lucide="info" class="w-3.5 h-3.5"></i>
          <span class="hidden sm:inline">免責・概要</span>
        </button>
      </div>
    </div>
  </header>
  ${devRibbonHTML}
  <p id="load-error" role="alert" hidden></p>

  <!-- Main 3-Column Workspace -->
  <main class="flex-1 flex flex-col lg:flex-row w-full mx-auto overflow-hidden">

    <!-- Mobile Drawer Backdrop -->
    <div id="sidebar-backdrop" class="hidden fixed inset-0 z-30 bg-slate-950/75 backdrop-blur-sm lg:hidden"></div>

    <!-- Left Sidebar: Grouped Discipline Catalog -->
    <aside id="left-sidebar" class="w-full lg:w-[262px] xl:w-[276px] shrink-0 bg-[#0d1320] border-b lg:border-b-0 lg:border-r border-slate-800/80 flex flex-col lg:h-[calc(100vh-50px)] overflow-y-auto custom-scroll">
      <div class="px-3 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-2 sticky top-0 z-10 bg-[#0d1320]/95 backdrop-blur">
        <div class="flex items-center gap-1.5">
          <i data-lucide="folder-tree" class="w-3.5 h-3.5 text-sky-400"></i>
          <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-300">納まりカタログ</span>
        </div>
        <div class="flex items-center gap-1.5">
          <span id="catalog-count" class="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/80"></span>
          <button id="btn-close-sidebar" type="button" aria-label="閉じる" class="lg:hidden p-1 rounded-lg text-slate-400 hover:text-white bg-slate-800/80 border border-slate-700/70">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
      ${isDev ? '' : `
      <div class="px-2.5 pt-2.5 pb-1 grid grid-cols-2 gap-1.5 border-b border-slate-800/70">
        <a href="./index.html" data-viewer-nav="home" class="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-800 transition-colors">
          <i data-lucide="home" class="w-3 h-3 text-sky-400"></i>
          <span>ホーム</span>
        </a>
        <a href="./catalog.html" data-viewer-nav="catalog" class="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-800 transition-colors">
          <i data-lucide="layout-grid" class="w-3 h-3 text-sky-400"></i>
          <span>納まり一覧</span>
        </a>
      </div>`}
      <nav id="node-tabs" class="p-2.5 space-y-2.5" aria-label="モデル切替"></nav>
    </aside>

    <!-- Center: 3D & 2D Interactive Viewport -->
    <section class="relative flex-1 min-w-0 min-h-[420px] h-[54vh] lg:h-[calc(100vh-50px)] studio-bg overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-800/80">
      <div id="viewport-container" class="w-full h-full relative">
        <canvas id="viewport-canvas"></canvas>
        <div id="node-loading" role="status" hidden></div>

        <!-- WebGL Fallback Notice -->
        <div id="webgl-fallback" class="hidden absolute inset-0 z-20 flex items-center justify-center p-6 bg-slate-950/90 text-center">
          <div class="max-w-md space-y-3">
            <p class="text-base font-semibold text-amber-400">WebGL が利用できません</p>
            <p id="webgl-fallback-desc" class="text-xs text-slate-300 leading-relaxed">お使いのブラウザ環境では 3D 表示（WebGL）が無効になっています。ハードウェアアクセラレーションを有効にするか、2D 断面図および LOI 属性表示をご利用ください。</p>
            <button id="btn-fallback-2d" type="button" class="hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors">
              <i data-lucide="drafting-compass" class="w-3.5 h-3.5"></i>
              <span>2D 断面図を表示</span>
            </button>
          </div>
        </div>

        <!-- Top-Left Scene Badge -->
        <div id="scene-info" class="absolute top-3 left-3 right-3 sm:right-auto z-10 pointer-events-none flex flex-wrap items-start gap-2">
          <div class="pointer-events-auto bg-slate-900/85 backdrop-blur-md border border-slate-700/70 rounded-xl px-3.5 py-2.5 shadow-lg max-w-sm">
            <div class="flex items-center gap-2 flex-wrap">
              <span id="scene-code" class="font-mono-tech text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30"></span>
              <span id="scene-lod" class="font-mono-tech text-[10px] text-amber-300"></span>
            </div>
            <h1 id="scene-title" class="text-sm sm:text-base font-bold text-white mt-1"></h1>
            <p id="scene-subtitle" class="text-[11px] text-slate-400 mt-0.5"></p>
          </div>
        </div>

        <!-- 2D CAD Section Drawing Overlay -->
        <div id="viewport-2d" class="hidden absolute inset-0 z-10 bg-[#f8fafc] overflow-hidden cursor-grab">
          <div id="webgl-2d-notice" class="hidden absolute top-3 left-3 z-20 max-w-xs sm:max-w-md px-2.5 py-1.5 rounded-lg bg-amber-950/90 border border-amber-500/50 text-[11px] text-amber-200 shadow-md">
            WebGL 非対応環境のため、2D 断面図・LOI モードで表示しています。
          </div>
          <div id="viewport-2d-stage" class="w-full h-full flex items-center justify-center origin-center"></div>
          <div id="viewport-2d-controls" class="absolute bottom-3 left-3 z-20 flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl p-1.5 shadow-lg">
            <button id="zoom2d-out" type="button" class="px-2 py-1 rounded-lg text-xs font-mono-tech bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-slate-200 transition-colors">−</button>
            <button id="zoom2d-reset" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-mono-tech bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-slate-200 transition-colors">100%</button>
            <button id="zoom2d-in" type="button" class="px-2 py-1 rounded-lg text-xs font-mono-tech bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-slate-200 transition-colors">＋</button>
            <span class="hidden sm:inline text-[10px] text-slate-400 px-1.5">ドラッグ移動 / ホイール拡大</span><span class="sm:hidden text-[10px] text-slate-400 px-1">ピンチ拡大・移動</span>
          </div>
        </div>

        <!-- Top-Right View Controls -->
        <div class="absolute top-3 right-3 z-20 flex items-center gap-1.5">
          <div id="view-dim-toggle" class="hidden items-center bg-slate-900/90 backdrop-blur-md border border-sky-500/45 rounded-xl p-1 gap-1 shadow-lg">
            <button id="view-mode-3d" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all bg-sky-500 text-slate-950">3D モデル</button>
            <button id="view-mode-2d" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all text-slate-300 hover:text-white hover:bg-slate-800">2D 断面図</button>
          </div>
          <div id="render-modes" class="hidden sm:flex items-center bg-slate-900/85 backdrop-blur-md border border-slate-700/70 rounded-xl p-1 gap-1 shadow-lg">
            <button id="render-pbr" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all bg-sky-500 text-slate-950">PBR リアル鋼材</button>
            <button id="render-teach" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all text-slate-300 hover:text-white hover:bg-slate-800">教材カラー</button>
            <button id="render-xray" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all text-slate-300 hover:text-white hover:bg-slate-800">X線透過</button>
          </div>
        </div>

        <!-- Hover Tooltip -->
        <div id="hover-tooltip" class="hidden pointer-events-none absolute z-20 px-2.5 py-1.5 rounded-lg bg-slate-950/95 border border-sky-400/50 text-xs text-white shadow-xl">
          <div id="hover-name" class="font-semibold"></div>
          <div id="hover-spec" class="font-mono-tech text-[10px] text-sky-300"></div>
        </div>

        <!-- Bottom-Left Camera Controls -->
        <div id="camera-tools" class="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-1.5 bg-slate-900/85 backdrop-blur-md border border-slate-700/70 rounded-xl p-1.5 shadow-lg">
          <button id="cam-iso" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-slate-200 transition-colors">ISO 等軸</button>
          <button id="cam-front" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-slate-200 transition-colors">正面</button>
          <button id="cam-side" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-slate-200 transition-colors">側面</button>
          <button id="cam-top" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-slate-200 transition-colors">平面</button>
          <button id="cam-detail" type="button" class="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-amber-300 transition-colors">溶接・ボルト接写</button>
          <button id="cam-reset" type="button" title="リセット" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors">
            <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
          </button>
        </div>

        <!-- Bottom-Right Quick Legend -->
        <div id="quick-legend-3d" class="hidden 2xl:flex absolute bottom-3 right-3 z-10 items-center gap-3 bg-slate-900/80 backdrop-blur-md border border-slate-700/70 rounded-xl px-3 py-1.5 text-[11px] text-slate-400">
          <span>左ドラッグ: 回転</span>
          <span>右 / Shift+左: 移動（パン）</span>
          <span>ホイール: ズーム</span>
          <span>クリック: LOI 属性</span>
        </div>
      </div>
    </section>

    <!-- Right Panel: Configurator & LOI Inspector -->
    <aside id="right-panel" class="w-full lg:w-[376px] xl:w-[404px] shrink-0 bg-[#111827] flex flex-col lg:h-[calc(100vh-50px)] overflow-y-auto custom-scroll">
      <div id="mobile-panel-tabs" class="${isDev ? 'lg:hidden grid-cols-3' : 'grid-cols-4'} sticky top-0 z-20 grid gap-1 p-2 bg-[#0d1320]/95 backdrop-blur border-b border-slate-800">
        <button type="button" data-mobile-tab-btn="controls" class="mobile-tab-btn px-2 py-2 rounded-lg text-xs font-semibold bg-sky-500 text-slate-950 transition-colors">${isDev ? '仕様・断面' : '仕様'}</button>
        ${isDev ? '' : '<button type="button" data-mobile-tab-btn="display" class="mobile-tab-btn px-2 py-2 rounded-lg text-xs font-medium bg-slate-800/80 text-slate-300">断面・表示</button>'}
        <button type="button" data-mobile-tab-btn="loi" class="mobile-tab-btn px-2 py-2 rounded-lg text-xs font-medium bg-slate-800/80 text-slate-300 transition-colors">部材情報</button>
        <button type="button" data-mobile-tab-btn="layers" class="mobile-tab-btn px-2 py-2 rounded-lg text-xs font-medium bg-slate-800/80 text-slate-300 transition-colors">レイヤー</button>
      </div>
      <div class="p-3 sm:p-3.5 space-y-3">

        <!-- 1. Interactive Inspection Controls -->
        <div data-mobile-section="${isDev ? 'controls' : 'display'}"  class="bg-[#172033] border border-slate-800 rounded-xl p-3.5 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <i data-lucide="sliders-horizontal" class="w-3.5 h-3.5 text-sky-400"></i>
              断面と表示の設定
            </h2>
            <button id="btn-reset-controls" type="button" class="text-[11px] text-sky-400 hover:text-sky-300 transition-colors">初期化</button>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-xs">
              <div class="flex items-center gap-2">
                <span class="text-slate-300 font-medium">断面 Box</span>
                <div class="inline-flex rounded-md bg-slate-900 border border-slate-700/80 p-0.5 text-[10px] font-mono-tech">
                  <button id="axis-x" type="button" class="px-1.5 py-0.5 rounded bg-sky-500 text-slate-950 font-semibold">X</button>
                  <button id="axis-y" type="button" class="px-1.5 py-0.5 rounded text-slate-400 hover:text-white">Y</button>
                  <button id="axis-z" type="button" class="px-1.5 py-0.5 rounded text-slate-400 hover:text-white">Z</button>
                </div>
              </div>
              <span id="clip-val" class="font-mono-tech text-amber-400">OFF</span>
            </div>
            <input aria-label="断面 Box" id="slider-clip" type="range" min="0" max="100" value="100" class="w-full" />
          </div>

          <div class="pt-0.5 flex gap-1.5">
            <button id="btn-toggle-style" type="button" class="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-sky-400"></i>
              <span id="style-btn-label">PBR リアル鋼材</span>
            </button>
            <button id="btn-toggle-2d" type="button" class="hidden items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/40 transition-all shrink-0">
              <i data-lucide="drafting-compass" class="w-3.5 h-3.5"></i>
              <span id="btn-toggle-2d-label">2D 断面図</span>
            </button>
          </div>
        </div>

        <!-- 2. Spec & Material Configurator -->
        <div data-mobile-section="controls" class="bg-[#172033] border border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <i data-lucide="wrench" class="w-3.5 h-3.5 text-sky-400"></i>
              仕様を選ぶ
            </h2>
            <span id="spec-mode-badge" class="hidden font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">複合パラメータ</span>
          </div>
          ${isDev ? '' : '<p class="studio-guide">仕様を選ぶと図が切り替わります。部材の説明は「部材情報」で確認できます。</p>'}
          <div id="spec-options" class="space-y-2.5"></div>
          <div id="finish-wrap" class="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-800/80">
            <button id="finish-primer" type="button" class="px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-sky-400/70 bg-sky-500/15 text-sky-200 transition-all">
              さび止め塗装＋摩擦面無塗装
            </button>
            <button id="finish-raw" type="button" class="px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500 transition-all">
              ショットブラスト黒皮鋼材
            </button>
          </div>
        </div>

        <!-- 3. LOI Information Card -->
        <div data-mobile-section="loi" class="bg-[#172033] border border-sky-500/35 rounded-xl p-3.5 space-y-2.5 shadow-md">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <i data-lucide="database" class="w-3.5 h-3.5"></i>
              部材の仕様・施工ポイント
            </h2>
            <span id="loi-tag" class="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">選択中</span>
          </div>

          <div id="loi-content" class="space-y-2">
            <div class="flex items-baseline justify-between gap-2">
              <h3 id="loi-name" class="text-sm font-bold text-white"></h3>
              <span id="loi-jp" class="text-[11px] text-slate-400"></span>
            </div>
            <div class="font-mono-tech text-xs bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-1.5 text-sky-300" id="loi-spec"></div>
            <div class="grid grid-cols-2 gap-2 text-[11px]">
              <div class="bg-slate-900/60 rounded-lg p-2 border border-slate-800/80">
                <div class="text-slate-400 text-[10px]">施工公差 / 逃げ</div>
                <div id="loi-tolerance" class="text-slate-200 font-medium mt-0.5"></div>
              </div>
              <div class="bg-slate-900/60 rounded-lg p-2 border border-slate-800/80">
                <div class="text-slate-400 text-[10px]">準拠基準</div>
                <div id="loi-standard" class="text-slate-200 font-medium mt-0.5"></div>
              </div>
            </div>
            <div class="bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5 text-[11px] text-amber-100/95 leading-relaxed">
              <div class="font-semibold text-amber-300 mb-0.5 flex items-center gap-1">
                <i data-lucide="hard-hat" class="w-3.5 h-3.5"></i>
                現場施工ポイント
              </div>
              <p id="loi-note"></p>
            </div>
          </div>
        </div>

        <!-- 4. Layer Visibility & Quick Part Selector -->
        <div data-mobile-section="layers" class="bg-[#172033] border border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <i data-lucide="layers" class="w-3.5 h-3.5 text-sky-400"></i>
              部材の表示・透過
            </h2>
            <button id="btn-show-all" type="button" class="text-[11px] text-sky-400 hover:text-sky-300 transition-colors">全表示</button>
          </div>
          <div id="layer-list" class="space-y-1.5"></div>
        </div>

        <div class="text-[10px] text-slate-500 leading-relaxed px-1 pb-2">
          ※ 本サイトの 3D モデルは JASS 6 等の公開建築基準をもとに独立モデリングした教育用サンプルです。実際の施工は必ず各案件の設計図書・監理者指示に従ってください。
        </div>
      </div>
    </aside>
  </main>

  <!-- About & Disclaimer Modal -->
  <div role="dialog" aria-modal="true" aria-label="免責・概要" id="about-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
    <div class="bg-[#111827] border border-slate-700 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4">
      <div class="flex items-center justify-between border-b border-slate-800 pb-3">
        <div class="flex items-center gap-2">
          <i data-lucide="boxes" class="w-5 h-5 text-sky-400"></i>
          <h3 class="text-base font-bold text-white">${isDev ? "LOD 400 LAB" : SITE_CONFIG.brandName} について</h3>
        </div>
        <button aria-label="閉じる" id="btn-close-modal" type="button" class="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>
      <div class="space-y-3 text-xs text-slate-300 leading-relaxed">
        <p>
          <strong class="text-white">${isDev ? "LOD 400 LAB" : SITE_CONFIG.brandName}</strong> は、2D 納まり図では空間把握が難しい建築施工ディテールを、ブラウザからプラグイン不要で 360° 回転・断面確認できる Web3D 学習プラットフォームです。
        </p>
        <div class="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
          <div class="font-semibold text-sky-300">LOD 400 深化ディテール ＆ PBR 質感レンダリング</div>
          <ul class="list-disc list-inside space-y-1 text-slate-300">
            <li>通しダイアフラム・柱内裏当て金・改良型スカラップ（R35）・エンドタブを精密再現</li>
            <li>トルシア形高力ボルト（丸頭・座金・六角ナット・ピンテール破断面・白色マーキング線）</li>
            <li>さび止め塗装と高力ボルト摩擦接合面（無塗装ブラスト面）の PBR 質感塗り分け</li>
          </ul>
        </div>
        <div class="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-amber-100/90">
          <div class="font-semibold text-amber-300 mb-1">免責事項・知的財産ポリシー</div>
          <p>
            掲載しているすべての 3D モデルおよび解説データは、JASS 等の公開標準仕様書および一般的な施工論理に基づき独自に制作したものです。特定企業・特定案件の図面データは一切含まれておりません。教育・学習用途としてご利用いただき、実務施工時は必ず該当プロジェクトの設計図書・施工要領書をご優先ください。
          </p>
        </div>
      </div>
      <div class="flex justify-end pt-1">
        <button id="btn-modal-ok" type="button" class="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors">
          閉じる
        </button>
      </div>
    </div>
  </div>`;
}

function wireDevToolbar(viewer) {
  const nodeIdEl = document.getElementById('dev-node-id');
  const specSel = document.getElementById('dev-spec-select');
  const statusEl = document.getElementById('dev-status-badge');
  const badge2DEl = document.getElementById('dev-2d-badge');
  const healthEl = document.getElementById('dev-health-badge');
  const errPanel = document.getElementById('dev-error-panel');
  const reloadBtn = document.getElementById('dev-btn-reload');
  const filterBtns = document.querySelectorAll('[data-dev-filter]');

  const STATUS_STYLES = {
    published: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    approved:  'bg-sky-500/15 text-sky-300 border-sky-500/35',
    review:    'bg-amber-500/15 text-amber-300 border-amber-500/35',
    draft:     'bg-rose-500/15 text-rose-300 border-rose-500/35'
  };

  specSel?.addEventListener('change', () => {
    viewer.setSpec(specSel.value);
  });

  reloadBtn?.addEventListener('click', () => {
    viewer.reloadCurrentNode();
  });

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const f = btn.getAttribute('data-dev-filter') || 'all';
      viewer.setDevStatusFilter(f);
      filterBtns.forEach(b => {
        const active = b.getAttribute('data-dev-filter') === f;
        b.className = active
          ? 'px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-semibold'
          : 'px-1.5 py-0.5 rounded text-slate-400 hover:text-white';
      });
    });
  });

  return {
    update(info) {
      if (nodeIdEl) nodeIdEl.textContent = info.nodeId || '--';
      if (specSel) {
        const curKey = info.specs.map(s => s.id).join('|');
        if (specSel.dataset.specKey !== curKey) {
          specSel.innerHTML = '';
          for (const sp of info.specs) {
            const opt = document.createElement('option');
            opt.value = sp.id;
            opt.textContent = `${sp.id} (${sp.label})`;
            specSel.appendChild(opt);
          }
          specSel.dataset.specKey = curKey;
        }
        if (info.specId) specSel.value = info.specId;
      }
      if (statusEl) {
        statusEl.textContent = info.status || 'unknown';
        statusEl.className = 'font-mono-tech text-[10px] px-1.5 py-0.5 rounded border ' + (STATUS_STYLES[info.status] || 'bg-slate-800 text-slate-300 border-slate-700');
      }
      if (badge2DEl) {
        badge2DEl.textContent = info.has2D ? '2D: READY' : '2D: 3D-ONLY';
        badge2DEl.className = 'font-mono-tech text-[10px] px-1.5 py-0.5 rounded border ' + (info.has2D
          ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
          : 'bg-slate-800 text-slate-400 border-slate-700');
      }
      if (info.lastError) {
        if (healthEl) {
          healthEl.textContent = 'ERR: ' + info.lastError.stage;
          healthEl.className = 'font-mono-tech text-[10px] px-2 py-0.5 rounded border bg-rose-500/20 text-rose-300 border-rose-500/45';
        }
        if (errPanel) {
          errPanel.classList.remove('hidden');
          errPanel.textContent = `[${info.lastError.stage}] node=${info.lastError.nodeId || '-'} | ${info.lastError.message}`;
        }
      } else {
        if (healthEl) {
          healthEl.textContent = 'OK';
          healthEl.className = 'font-mono-tech text-[10px] px-2 py-0.5 rounded border bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
        }
        if (errPanel) errPanel.classList.add('hidden');
      }
    }
  };
}

/**
 * Bootstraps any LOD 400 LAB viewer page (index.html, viewer.html, dev/studio.html, details/*.html).
 */
export function bootViewerPage(options = {}) {
  const mode = options.mode || document.body?.dataset?.viewerMode || 'public';
  const mountEl = options.mountEl || document.getElementById('viewer-app-root') || document.body;
  renderViewerShell(mountEl, { mode });

  let devUI = null;
  const viewer = mountViewer({
    ...options,
    mode,
    onStateChange: info => {
      if (devUI) devUI.update(info);
      if (typeof options.onStateChange === 'function') options.onStateChange(info);
    },
    onError: err => {
      if (typeof options.onError === 'function') options.onError(err);
    }
  });

  if (mode === 'dev') {
    devUI = wireDevToolbar(viewer);
  } else {
    if (typeof options.onNavigateHome === 'function') {
      mountEl.querySelectorAll('[data-viewer-nav="home"]').forEach(el => {
        el.addEventListener('click', e => {
          e.preventDefault();
          options.onNavigateHome();
        });
      });
    }
    if (typeof options.onNavigateCatalog === 'function') {
      mountEl.querySelectorAll('[data-viewer-nav="catalog"]').forEach(el => {
        el.addEventListener('click', e => {
          e.preventDefault();
          options.onNavigateCatalog({});
        });
      });
      mountEl.querySelectorAll('[data-viewer-nav="category"]').forEach(el => {
        el.addEventListener('click', e => {
          e.preventDefault();
          options.onNavigateCatalog({ category: el.dataset.category || '' });
        });
      });
    }
  }
  return viewer;
}

// Auto-boot when loaded directly by an HTML shell with <body data-viewer-autoboot="true">
if (typeof document !== 'undefined' && document.body?.dataset?.viewerAutoboot === 'true') {
  bootViewerPage();
}
