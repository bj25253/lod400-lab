// --- Build Model 6: RC Perimeter Foundation Beam (基礎外周梁 FG-400×1200 + 1F RC Slab) ---
// Authentic Japanese 躯体図 (Structural Working Drawing) differentiation:
//   1. かぶり厚さ (Concrete Cover): Inside structural FG-400×1200 from outermost stirrup face
//                                   (Earth/Bottom = 70mm [min 60+10], Interior/Top = 50mm [min 40+10])
//   2. 天端増し打ち (+100mm)      : Structural beam top is SL-100; 1F RC slab top is SL±0.
//                                   Monolithic +100mm top build-up with internal D10@200 tie bars (40mm+ cover!)
//   3. 側ふかし・下ふかし (+20mm) : Standard +10~20mm exterior/bottom construction margin (no extra rebar),
//                                   plus optional t=100mm large side fukashi with properly covered internal D10@200 bars!
// Permanent CAD visual rules:
// - Unified Cut Plane: all elements terminate flush at Z = ±L/2
// - Solid opaque concrete (no hollow depth-sorting artifacts) with 45° triple-line wide-interval RC cut hatch
// - Every rebar strictly enclosed inside concrete with proper cover (zero protrusion!)
export function buildModel({ model, spec, createSmartMaterial, registerPart, clipPlane }) {
  const S = 0.00115;               // Scale: 100mm = 0.15, 400mm = 0.60, 1200mm = 1.80
  const showTopMashi = Boolean(spec.showTopMashi);
  const sideFukMm = spec.sideFukMm || 0;
  const botFukMm = spec.botFukMm || 0;
  const hl = spec.highlight || 'all';

  // Core structural beam FG-400×1200 (X ∈ [-B/2, +B/2], -X = Exterior/Earth, +X = Interior/Slab)
  const B = 800 * S;              // 1.20 (FG-800×2000 foundation girder)
  const H = 2000 * S;             // 2.30 (FG-800×2000 deep foundation girder)
  const L = 1400 * S;             // 1.80 (Z ∈ [-L/2, +L/2] — Unified Cut Plane!)

  // Vertical coordinates anchored to SL ±0 (1F RC slab top)
  const topMashiH = 100 * S;      // +100mm top mashiuchi (SL-100 -> SL±0)
  const slabT = 150 * S;          // 1F RC slab thickness t=150mm
  const slabW = 520 * S;          // Visible slab stub width on interior (+X) side

  const beamMidY = -0.06;         // Slight downward shift so beam + top mashiuchi is visually centered
  const beamTopY = beamMidY + H / 2;       // Structural beam top = SL - 100mm
  const beamBotY = beamMidY - H / 2;       // Structural beam soffit = SL - 1300mm
  const slabTopY = beamTopY + topMashiH;   // SL ±0 (1F RC slab top)
  const slabBotY = slabTopY - slabT;       // SL - 150mm

  // Exact JASS 5 Design Covers inside structural FG-400×1200
  const covExt = 70 * S;          // Earth-contact exterior (-X) & bottom (-Y): 70mm
  const covInt = 50 * S;          // Interior (+X) & structural top (+Y): 50mm

  // Side & Bottom Fukashi + Optional Lower Mat Slab (下部耐圧版)
  const hasMatSlab = Boolean(spec.hasMatSlab);
  const matSlabMm = spec.matSlabT || 350;
  const matDropMm = spec.matDropMm || 100;
  const matSlabT = matSlabMm * S;
  const matDrop = matDropMm * S;
  const sideFukT = sideFukMm * S;
  const botFukT = hasMatSlab ? 0 : botFukMm * S;
  const actualBotY = hasMatSlab ? (beamBotY - matDrop) : (beamBotY - botFukT);

  const leanH = 50 * S;           // 捨てコンクリート t=50mm
  const gravelH = 100 * S;        // 砕石地業 t=100mm

  const makeMat = function (id, extra) {
    const p = model.parts.find(function (x) { return x.partId === id; });
    return createSmartMaterial('generic', p.teachColor, Object.assign({ realColor: p.realColor }, extra || {}));
  };

  // --- Permanent CAD Standard: RC 45° Triple-Line Wide-Interval Hatch ---
  function createRCHatchTexture(repeatX, repeatY, baseHex, lineHex) {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseHex || '#c0c0c0';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = lineHex || '#000000';
    ctx.lineWidth = 4.2;
    const P = 256;
    const d = P / 12;
    for (let base = -size; base <= size * 2; base += P) {
      for (const off of [0, d, 2 * d]) {
        ctx.beginPath();
        ctx.moveTo(base + off, size);
        ctx.lineTo(base + off + size, 0);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.anisotropy = 4;
    return tex;
  }

  function createGravelTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#57534e';
    ctx.fillRect(0, 0, size, size);
    const cols = ['#78716c', '#a8a29e', '#44403c', '#292524'];
    for (let i = 0; i < 360; i++) {
      ctx.fillStyle = cols[i % cols.length];
      const x = (i * 67) % size;
      const y = (i * 113) % size;
      ctx.beginPath();
      ctx.arc(x, y, 4 + (i % 5), 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.needsUpdate = true;
    return tex;
  }

  function createCallout(anchorVec, labelVec, title, sub, accentHex) {
    const grp = new THREE.Group();
    const accent = accentHex || '#38bdf8';

    const dotMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      clippingPlanes: [clipPlane]
    });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), dotMat);
    dot.position.copy(anchorVec);
    grp.add(dot);

    const elbowX = anchorVec.x + (labelVec.x - anchorVec.x) * 0.42;
    const elbow = new THREE.Vector3(elbowX, labelVec.y, (anchorVec.z + labelVec.z) * 0.5);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([anchorVec.clone(), elbow, labelVec.clone()]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.72 });
    grp.add(new THREE.Line(lineGeo, lineMat));

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.40)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 10, 492, 108, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(18, 22, 8, 84, 4);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 25px "Noto Sans JP", "Noto Sans SC", sans-serif';
    ctx.fillText(title, 40, 56);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 19px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(sub, 40, 94);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    const isLeft = labelVec.x < 0;
    spr.scale.set(1.28, 0.32, 1);
    spr.position.set(labelVec.x + (isLeft ? -0.62 : 0.62), labelVec.y, labelVec.z);
    grp.add(spr);
    return grp;
  }

  // =========================================================================
  // 1. Core Structural Foundation Beam (FG-400×1200 @ SL-100) + 1F RC Slab (SL±0) + Lean/Gravel
  // =========================================================================
  const beamGroup = new THREE.Group();
  const rcTile = 0.42;

  // World-space UV projection so ALL RC cut faces (beam core, slab, top mashiuchi, side/bottom fukashi)
  // share ONE exact hatch origin (0, 0) — triple diagonal lines flow seamlessly across every seam!
  function makeWorldHatchBox(w, h, d, cx, cy, cz, matArray) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    if (pos && norm && uv) {
      for (let i = 0; i < pos.count; i++) {
        const nx = Math.abs(norm.getX(i));
        const ny = Math.abs(norm.getY(i));
        const wx = pos.getX(i) + cx;
        const wy = pos.getY(i) + cy;
        const wz = pos.getZ(i) + cz;
        if (nx > 0.5) {
          uv.setXY(i, wz / rcTile, wy / rcTile);
        } else if (ny > 0.5) {
          uv.setXY(i, wx / rcTile, wz / rcTile);
        } else {
          uv.setXY(i, wx / rcTile, wy / rcTile);
        }
      }
      uv.needsUpdate = true;
    }
    const m = new THREE.Mesh(geo, matArray);
    m.position.set(cx, cy, cz);
    return m;
  }
  const rcSolidMat = makeMat('beam-core', { realColor: 0x808080, metalness: 0.0, roughness: 0.95, xrayOpacity: 0.14 });
  const rcCutBeamZ = makeMat('beam-core', {
    realColor: 0xffffff,
    map: createRCHatchTexture(1, 1, '#c0c0c0', '#000000'),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.18
  });
  const coreMesh = makeWorldHatchBox(
    B, H, L, 0, beamMidY, 0,
    [rcSolidMat, rcSolidMat, rcSolidMat, rcSolidMat, rcCutBeamZ, rcCutBeamZ]
  );
  beamGroup.add(coreMesh);

  // 1F RC Slab stub on interior (+X) side with top at SL ±0 (t=150mm)
  const rcCutSlabZ = makeMat('beam-core', {
    realColor: 0xffffff,
    map: createRCHatchTexture(1, 1, '#c0c0c0', '#000000'),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.18
  });
  const rcCutSlabX = makeMat('beam-core', {
    realColor: 0xffffff,
    map: createRCHatchTexture(1, 1, '#c0c0c0', '#000000'),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.18
  });
  const slabMesh = makeWorldHatchBox(
    slabW, slabT, L, B / 2 + slabW / 2, slabTopY - slabT / 2, 0,
    [rcCutSlabX, rcSolidMat, rcSolidMat, rcSolidMat, rcCutSlabZ, rcCutSlabZ]
  );
  beamGroup.add(slabMesh);

  // Common RC Rule on front cut face (+Z): exposed structural edges = SOLID, internal edges (against fukashi/mashiuchi/slab/mat) = DASHED
  const frameZ = L / 2 + 0.0025;
  const solidEdgeMat = new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.92 });
  const dashEdgeMat = new THREE.LineDashedMaterial({ color: 0xe2e8f0, dashSize: 0.04, gapSize: 0.025, transparent: true, opacity: 0.82 });
  function addBoundaryEdge(x1, y1, x2, y2, isInternal) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x1, y1, frameZ),
      new THREE.Vector3(x2, y2, frameZ)
    ]);
    const ln = new THREE.Line(geo, isInternal ? dashEdgeMat : solidEdgeMat);
    if (isInternal) ln.computeLineDistances();
    beamGroup.add(ln);
  }
  // Top edge: dashed if showTopMashi, else solid
  addBoundaryEdge(-B / 2, beamTopY, B / 2, beamTopY, showTopMashi);
  // Left (exterior) edge: dashed if sideFukMm > 0, else solid
  addBoundaryEdge(-B / 2, beamBotY, -B / 2, beamTopY, sideFukMm > 0);
  // Bottom edge: dashed if botFukMm > 0 or hasMatSlab, else solid
  addBoundaryEdge(-B / 2, beamBotY, B / 2, beamBotY, botFukMm > 0 || hasMatSlab);
  // Right (interior) edge split into slab contact (dashed), pit exposed (solid), and mat slab contact (dashed)
  addBoundaryEdge(B / 2, slabBotY, B / 2, beamTopY, true);
  const matTopY3D = hasMatSlab ? (actualBotY + matSlabT) : beamBotY;
  addBoundaryEdge(B / 2, matTopY3D, B / 2, slabBotY, false);
  if (hasMatSlab) addBoundaryEdge(B / 2, beamBotY, B / 2, matTopY3D, true);

  // Exterior / Interior orientation callouts in 3D
  beamGroup.add(createCallout(
    new THREE.Vector3(-B / 2 - sideFukT, beamTopY + 0.08, L / 2),
    new THREE.Vector3(-B / 2 - sideFukT - 0.30, slabTopY + 0.30, L * 0.2),
    '外部（屋外・土側）',
    '設計かぶり 70mm 側',
    '#38bdf8'
  ));

  // SL ±0 reference dashed hairline across top on front cut face
  const slLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-B / 2 - sideFukT - 0.12, slabTopY, frameZ),
    new THREE.Vector3(B / 2 + slabW + 0.08, slabTopY, frameZ)
  ]);
  const slLine = new THREE.Line(slLineGeo, new THREE.LineDashedMaterial({
    color: 0x38bdf8, dashSize: 0.04, gapSize: 0.025, transparent: true, opacity: 0.85
  }));
  slLine.computeLineDistances();
  beamGroup.add(slLine);

  // Optional Lower Mat Slab (下部耐圧版 t=350, bottom 100mm below beam soffit) — same unified RC triple-line hatch!
  if (hasMatSlab) {
    const matUnderBeam = makeWorldHatchBox(
      B, matDrop, L, 0, beamBotY - matDrop / 2, 0,
      [rcSolidMat, rcSolidMat, rcSolidMat, rcSolidMat, rcCutBeamZ, rcCutBeamZ]
    );
    const matInterior = makeWorldHatchBox(
      slabW, matSlabT, L, B / 2 + slabW / 2, actualBotY + matSlabT / 2, 0,
      [rcCutSlabX, rcSolidMat, rcSolidMat, rcSolidMat, rcCutSlabZ, rcCutSlabZ]
    );
    beamGroup.add(matUnderBeam, matInterior);
    beamGroup.add(createCallout(
      new THREE.Vector3(B / 2 + slabW * 0.55, actualBotY + matSlabT * 0.5, L / 2),
      new THREE.Vector3(B / 2 + slabW + 0.24, actualBotY + matSlabT * 0.72, L * 0.25),
      `④ 下部耐圧版 t=${matSlabMm}mm（梁底-${matDropMm}）`,
      'D16@200 W配筋（下端かぶり70・上向きL定着）',
      '#38bdf8'
    ));
  }

  // Lean concrete (捨てコンクリート t=50mm) + Crushed gravel bed (砕石地業 t=100mm) — flush at Z = ±L/2!
  const leanLeftX = -B / 2 - sideFukT - 0.18;
  const leanRightX = hasMatSlab ? (B / 2 + slabW + 0.14) : (B / 2 + 0.22);
  const leanW = leanRightX - leanLeftX;
  const leanCenterX = (leanLeftX + leanRightX) / 2;
  const leanMat = createSmartMaterial('generic', 0x64748b, { realColor: 0x6b7280, metalness: 0.0, roughness: 0.96 });
  const gravelMat = createSmartMaterial('generic', 0x57534e, { realColor: 0xffffff, map: createGravelTexture(), metalness: 0.0, roughness: 0.98 });

  const leanMesh = new THREE.Mesh(new THREE.BoxGeometry(leanW, leanH, L), leanMat);
  leanMesh.position.set(leanCenterX, actualBotY - leanH / 2, 0);
  const gravelMesh = new THREE.Mesh(new THREE.BoxGeometry(leanW + 0.22, gravelH, L), gravelMat);
  gravelMesh.position.set(leanCenterX, actualBotY - leanH - gravelH / 2, 0);
  beamGroup.add(leanMesh, gravelMesh);

  beamGroup.add(createCallout(
    new THREE.Vector3(B / 2 + slabW * 0.6, slabTopY, L / 2),
    new THREE.Vector3(B / 2 + slabW + 0.22, slabTopY + 0.22, L * 0.25),
    '1F RCスラブ天端 SL±0',
    '構造梁天端(SL-100)より100mm上',
    '#cbd5e1'
  ));
  beamGroup.add(createCallout(
    new THREE.Vector3(B / 2 + 0.06, actualBotY - leanH / 2, L / 2),
    new THREE.Vector3(B / 2 + slabW + 0.22, actualBotY - 0.14, L * 0.25),
    '捨てコンt=50＋砕石t=100',
    '均し・墨出し下地（統一平切断面）',
    '#94a3b8'
  ));
  registerPart('beam-core', beamGroup);

  // =========================================================================
  // 2. Rebar Cage (Main D25 + Stirrups D13@200 + Internal Top Mashiuchi / Large Fukashi Bars)
  //    ALL rebars strictly inside concrete with proper cover — ZERO surface protrusion!
  // =========================================================================
  const rebarGroup = new THREE.Group();
  const mainBarMat = makeMat('rebar', { realColor: 0x3b4252, metalness: 0.78, roughness: 0.34 });
  const stirrupMat = createSmartMaterial('diaphragm', 0xf97316, { realColor: 0x64748b, metalness: 0.76, roughness: 0.36 });
  const topAuxMat = createSmartMaterial('bolt', 0xf59e0b, { realColor: 0xd97706, metalness: 0.76, roughness: 0.32 });
  const sideAuxMat = createSmartMaterial('bolt', 0x38bdf8, { realColor: 0x0284c7, metalness: 0.76, roughness: 0.32 });

  const stR = 6.5 * S;            // Stirrup D13 radius
  const mainR = 12.5 * S;         // Main bar D25 radius
  // Stirrup centerline coordinates (respecting exact outer cover: 70mm ext/bot, 50mm int/top)
  const stLeftX = -B / 2 + covExt + stR;
  const stRightX = B / 2 - covInt - stR;
  const stBotY = beamBotY + covExt + stR;
  const stTopY = beamTopY - covInt - stR;
  const stW = stRightX - stLeftX;
  const stH = stTopY - stBotY;
  const stMidX = (stLeftX + stRightX) / 2;
  const stMidY = (stBotY + stTopY) / 2;

  // Longitudinal Main Rebars (4 Top + 4 Bottom + 2 Belly Bars) — flush at Z = ±L/2, with crisp cut-end cap disks!
  const mainX0 = stLeftX + stR + mainR;
  const mainX1 = stRightX - stR - mainR;
  const mainXs = [];
  for (let mi = 0; mi < 6; mi++) mainXs.push(mainX0 + (mainX1 - mainX0) * (mi / 5));
  const mainTopY = stTopY - stR - mainR;
  const mainBotY = stBotY + stR + mainR;

  function addLongBar(bx, by, rad, mat) {
    // Strictly L - 0.002 so body stays inside concrete, plus flush cut-section dot at +L/2
    const geo = new THREE.CylinderGeometry(rad, rad, L - 0.002, 10);
    geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(bx, by, 0);
    rebarGroup.add(m);

    // Flush 2D cross-section end cap right on +Z cut plane (only 0.0015 proud so section reads like CAD!)
    const capGeo = new THREE.CylinderGeometry(rad, rad, 0.002, 12);
    capGeo.rotateX(Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, mat);
    cap.position.set(bx, by, L / 2 + 0.0012);
    rebarGroup.add(cap);
  }

  mainXs.forEach(function (mx) {
    addLongBar(mx, mainTopY, mainR, mainBarMat);
    addLongBar(mx, mainBotY, mainR, mainBarMat);
  });
  // 4 rows of belly/waist bars (腹筋 D16@~360) for 2000mm deep foundation girder
  for (let bi = 1; bi <= 4; bi++) {
    const by = stBotY + (stTopY - stBotY) * (bi / 5);
    addLongBar(mainX0, by, 8 * S, mainBarMat);
    addLongBar(mainX1, by, 8 * S, mainBarMat);
  }

  // Slab rebar stub (D13 double mesh inside 1F RC slab, flush at Z=±L/2)
  const slabBarR = 6.5 * S;
  const slabTopBarY = slabTopY - 35 * S;
  const slabBotBarY = slabBotY + 35 * S;
  for (let sx = B / 2 + 70 * S; sx <= B / 2 + slabW - 40 * S; sx += 150 * S) {
    addLongBar(sx, slabTopBarY, slabBarR, mainBarMat);
    addLongBar(sx, slabBotBarY, slabBarR, mainBarMat);
  }

  // Stirrups (あばら筋 D13 @200mm) strictly INSIDE [-L/2 + 0.14, +L/2 - 0.14]
  function addStirrupAt(sz) {
    const topB = new THREE.Mesh(new THREE.BoxGeometry(stW + stR * 2, stR * 2, stR * 2), stirrupMat);
    topB.position.set(stMidX, stTopY, sz);
    const botB = new THREE.Mesh(new THREE.BoxGeometry(stW + stR * 2, stR * 2, stR * 2), stirrupMat);
    botB.position.set(stMidX, stBotY, sz);
    const leftB = new THREE.Mesh(new THREE.BoxGeometry(stR * 2, stH, stR * 2), stirrupMat);
    leftB.position.set(stLeftX, stMidY, sz);
    const rightB = new THREE.Mesh(new THREE.BoxGeometry(stR * 2, stH, stR * 2), stirrupMat);
    rightB.position.set(stRightX, stMidY, sz);
    rebarGroup.add(topB, botB, leftB, rightB);
  }
  for (let sz = -L / 2 + 0.15; sz <= L / 2 - 0.15; sz += 200 * S) {
    addStirrupAt(sz);
  }
  // Flat section-plane stirrup reference outline on +Z cut face (shows exact outermost cover boundary without 3D protrusion)
  const stOutlineZ = L / 2 + 0.0022;
  const stOutlinePts = [
    new THREE.Vector3(stLeftX - stR, stBotY - stR, stOutlineZ),
    new THREE.Vector3(stRightX + stR, stBotY - stR, stOutlineZ),
    new THREE.Vector3(stRightX + stR, stTopY + stR, stOutlineZ),
    new THREE.Vector3(stLeftX - stR, stTopY + stR, stOutlineZ),
    new THREE.Vector3(stLeftX - stR, stBotY - stR, stOutlineZ)
  ];
  rebarGroup.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(stOutlinePts),
    new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.95 })
  ));

  // Internal Top Mashiuchi Reinforcement (天端増し打ち補強筋 D10@200) — ONLY when showTopMashi is true
  // Strictly inside concrete: top cover 40mm from slabTopY, X strictly within [stLeftX, stRightX]
  if (showTopMashi) {
    const auxR = 5 * S;
    const auxTopY = slabTopY - 40 * S;          // 40mm clear cover below SL±0
    const auxAnchorBotY = beamTopY - 160 * S;   // Anchored 160mm down into structural core
    const legH = auxTopY - auxAnchorBotY;
    const legMidY = (auxTopY + auxAnchorBotY) / 2;

    // 2 longitudinal distribution bars inside top mashiuchi
    addLongBar(stLeftX + auxR * 2, auxTopY - auxR * 2, auxR, topAuxMat);
    addLongBar(stRightX - auxR * 2, auxTopY - auxR * 2, auxR, topAuxMat);

    // Inverted U-shaped tie bars @200mm strictly inside [-L/2+0.15, +L/2-0.15]
    for (let mz = -L / 2 + 0.15; mz <= L / 2 - 0.15; mz += 200 * S) {
      const topSpan = new THREE.Mesh(new THREE.BoxGeometry(stW, auxR * 2, auxR * 2), topAuxMat);
      topSpan.position.set(stMidX, auxTopY, mz);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(auxR * 2, legH, auxR * 2), topAuxMat);
      legL.position.set(stLeftX, legMidY, mz);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(auxR * 2, legH, auxR * 2), topAuxMat);
      legR.position.set(stRightX, legMidY, mz);
      rebarGroup.add(topSpan, legL, legR);
    }
  }

  // Internal Side Fukashi Reinforcement (ふかし筋 D10@200) — ONLY when sideFukMm >= 70mm (large architectural fukashi)!
  // Strictly inside concrete: 45mm cover from outer fukashi face, anchored 140mm into structural core!
  if (sideFukMm >= 70) {
    const fukR = 5 * S;
    const outerFaceX = -B / 2 - sideFukT;
    const fukBarX = outerFaceX + 45 * S;        // 45mm clear cover from outer concrete face — NEVER protrudes!
    const fukTopLim = (showTopMashi ? slabTopY : beamTopY) - 65 * S;
    const fukBotLim = beamBotY + 80 * S;
    const fukBarH = fukTopLim - fukBotLim;
    const fukBarMidY = (fukTopLim + fukBotLim) / 2;

    // 3 longitudinal D10 bars strictly inside fukashi
    [fukBotLim + 50 * S, fukBarMidY, fukTopLim - 50 * S].forEach(function (fy) {
      addLongBar(fukBarX, fy, fukR, sideAuxMat);
    });

    // Horizontal L-ties anchored from fukBarX inward to (-B/2 + 130*S) — strictly inside on BOTH ends!
    const tieEndX = -B / 2 + 130 * S;
    const tieLen = tieEndX - fukBarX;
    const tieMidX = (fukBarX + tieEndX) / 2;

    for (let fz = -L / 2 + 0.15; fz <= L / 2 - 0.15; fz += 200 * S) {
      const vBar = new THREE.Mesh(new THREE.CylinderGeometry(fukR, fukR, fukBarH, 8), sideAuxMat);
      vBar.position.set(fukBarX, fukBarMidY, fz);
      const tieTop = new THREE.Mesh(new THREE.BoxGeometry(tieLen, fukR * 2, fukR * 2), sideAuxMat);
      tieTop.position.set(tieMidX, fukTopLim - 50 * S, fz);
      const tieMid = new THREE.Mesh(new THREE.BoxGeometry(tieLen, fukR * 2, fukR * 2), sideAuxMat);
      tieMid.position.set(tieMidX, fukBarMidY, fz);
      const tieBot = new THREE.Mesh(new THREE.BoxGeometry(tieLen, fukR * 2, fukR * 2), sideAuxMat);
      tieBot.position.set(tieMidX, fukBotLim + 50 * S, fz);
      rebarGroup.add(vBar, tieTop, tieMid, tieBot);
    }
  }

  rebarGroup.add(createCallout(
    new THREE.Vector3(mainX1, mainTopY, L / 2 + 0.004),
    new THREE.Vector3(B / 2 + slabW + 0.22, beamTopY - 0.25, L * 0.25),
    '主筋 D25＋あばら筋 D13',
    'かぶりはあばら筋外縁から計測（表面露出厳禁）',
    '#f97316'
  ));
  // Lower Mat Slab Double Rebar (耐圧版ダブル配筋 D16@200 + 梁内90° L字定着)
  if (hasMatSlab) {
    const matBarR = 8 * S; // D16
    const matBotBarY = actualBotY + 70 * S;           // 70mm cover from soil bottom (30mm below beamBotY)
    const matTopBarY = actualBotY + matSlabT - 50 * S;// 50mm cover from pit top
    const matBarMat = createSmartMaterial('bolt', 0x38bdf8, { realColor: 0x0284c7, metalness: 0.78, roughness: 0.32 });
    const anchorBotX = stLeftX + 10 * S;
    const anchorTopX = stLeftX + 24 * S;
    const barEndX = B / 2 + slabW - 18 * S;

    for (let mz = -L / 2 + 0.16; mz <= L / 2 - 0.16; mz += 200 * S) {
      // Bottom mat bar (horizontal under beam + 90° UPWARD L-hook inside exterior stirrup)
      const bLen = barEndX - anchorBotX;
      const bHoriz = new THREE.Mesh(new THREE.BoxGeometry(bLen, matBarR * 2, matBarR * 2), matBarMat);
      bHoriz.position.set((anchorBotX + barEndX) / 2, matBotBarY, mz);
      const bHookH = 320 * S;
      const bHook = new THREE.Mesh(new THREE.BoxGeometry(matBarR * 2, bHookH, matBarR * 2), matBarMat);
      bHook.position.set(anchorBotX, matBotBarY + bHookH / 2, mz);

      // Top mat bar (horizontal into beam + 90° DOWNWARD L-hook inside exterior stirrup)
      const tLen = barEndX - anchorTopX;
      const tHoriz = new THREE.Mesh(new THREE.BoxGeometry(tLen, matBarR * 2, matBarR * 2), matBarMat);
      tHoriz.position.set((anchorTopX + barEndX) / 2, matTopBarY, mz);
      const tHookH = 260 * S;
      const tHook = new THREE.Mesh(new THREE.BoxGeometry(matBarR * 2, tHookH, matBarR * 2), matBarMat);
      tHook.position.set(anchorTopX, matTopBarY - tHookH / 2, mz);

      rebarGroup.add(bHoriz, bHook, tHoriz, tHook);
    }
    // Perpendicular distribution bars along Z
    for (let mx = B / 2 + 70 * S; mx <= B / 2 + slabW - 40 * S; mx += 160 * S) {
      addLongBar(mx, matTopBarY - matBarR * 2.1, 6.5 * S, matBarMat);
      addLongBar(mx, matBotBarY + matBarR * 2.1, 6.5 * S, matBarMat);
    }
  }

  registerPart('rebar', rebarGroup);

  // =========================================================================
  // 3. ① かぶり厚さ (Subtle Translucent Cover Overlay Bands right on +Z Cut Face)
  // =========================================================================
  const kaburiGroup = new THREE.Group();
  const kabOp = hl === 'kaburi' ? 0.56 : 0.32;
  const kabMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: hl === 'kaburi' ? 0.45 : 0.25,
    transparent: true,
    opacity: kabOp,
    depthWrite: false,
    roughness: 0.4,
    clippingPlanes: [clipPlane]
  });
  const bandZ = L / 2 + 0.0020;
  const bandT = 0.0012;

  // Exterior earth-contact cover band (70mm)
  const kExt = new THREE.Mesh(new THREE.BoxGeometry(covExt, H, bandT), kabMat);
  kExt.position.set(-B / 2 + covExt / 2, beamMidY, bandZ);
  // Bottom earth-contact cover band (70mm)
  const kBot = new THREE.Mesh(new THREE.BoxGeometry(B - covExt - covInt, covExt, bandT), kabMat);
  kBot.position.set((covExt - covInt) / 2, beamBotY + covExt / 2, bandZ);
  // Interior pit cover band (50mm)
  const kInt = new THREE.Mesh(new THREE.BoxGeometry(covInt, H, bandT), kabMat);
  kInt.position.set(B / 2 - covInt / 2, beamMidY, bandZ);
  // Structural top cover band (50mm)
  const kTop = new THREE.Mesh(new THREE.BoxGeometry(B - covExt - covInt, covInt, bandT), kabMat);
  kTop.position.set((covExt - covInt) / 2, beamTopY - covInt / 2, bandZ);
  kaburiGroup.add(kExt, kBot, kInt, kTop);

  kaburiGroup.add(createCallout(
    new THREE.Vector3(B / 2 - covInt / 2, beamMidY - 0.25, bandZ),
    new THREE.Vector3(B / 2 + slabW + 0.22, beamMidY - 0.35, L * 0.25),
    '① かぶり厚さ（構造断面内）',
    '土側・底70mm(最小60)／屋内・上50mm(最小40)',
    '#34d399'
  ));
  registerPart('kaburi', kaburiGroup);

  // =========================================================================
  // 4. ② 天端増し打ち (SL-100 → SL±0, t=100mm Monolithic Top Build-Up)
  // =========================================================================
  const mashiGroup = new THREE.Group();
  if (showTopMashi) {
    const mSolidMat = createSmartMaterial('generic', 0xf59e0b, { realColor: 0xb89668, metalness: 0.0, roughness: 0.94, xrayOpacity: 0.22 });
    const mCutZ = createSmartMaterial('generic', 0xf59e0b, {
      realColor: 0xffffff,
      map: createRCHatchTexture(1, 1, '#bfa074', '#1c1917'),
      metalness: 0.0,
      roughness: 0.94,
      xrayOpacity: 0.24
    });
    const mMesh = makeWorldHatchBox(
      B, topMashiH, L, 0, beamTopY + topMashiH / 2, 0,
      [mSolidMat, mSolidMat, mSolidMat, mSolidMat, mCutZ, mCutZ]
    );
    mashiGroup.add(mMesh);

    mashiGroup.add(createCallout(
      new THREE.Vector3(0, beamTopY + topMashiH / 2, L / 2),
      new THREE.Vector3(-B / 2 - sideFukT - 0.34, slabTopY + 0.24, L * 0.25),
      '② 天端増し打ち +100mm',
      'SL-100→SL±0揃え（内部補強筋D10@200付）',
      '#f59e0b'
    ));
  }
  registerPart('mashiuchi', mashiGroup);

  // =========================================================================
  // 5. ③ 側ふかし・下ふかし (Standard +20mm Construction Margin OR Large t=100mm)
  // =========================================================================
  const fukashiGroup = new THREE.Group();
  const fukSolidMat = createSmartMaterial('generic', 0x38bdf8, { realColor: 0x6ea4bf, metalness: 0.0, roughness: 0.92, xrayOpacity: 0.22 });

  if (sideFukT > 0) {
    const sideTopY = showTopMashi ? slabTopY : beamTopY;
    const sideH = sideTopY - actualBotY;
    const fukCutSideZ = createSmartMaterial('generic', 0x38bdf8, {
      realColor: 0xffffff,
      map: createRCHatchTexture(1, 1, '#7aa7bd', '#0f172a'),
      metalness: 0.0,
      roughness: 0.92,
      xrayOpacity: 0.24
    });
    const sideMesh = makeWorldHatchBox(
      sideFukT, sideH, L, -B / 2 - sideFukT / 2, actualBotY + sideH / 2, 0,
      [fukSolidMat, fukSolidMat, fukSolidMat, fukSolidMat, fukCutSideZ, fukCutSideZ]
    );
    fukashiGroup.add(sideMesh);

    fukashiGroup.add(createCallout(
      new THREE.Vector3(-B / 2 - sideFukT / 2, beamMidY + 0.15, L / 2),
      new THREE.Vector3(-B / 2 - sideFukT - 0.34, beamMidY + 0.20, L * 0.25),
      sideFukMm >= 70 ? `③ 側ふかし大 t=${sideFukMm}mm` : `③ 側ふかし t=${sideFukMm}mm（施工余裕）`,
      sideFukMm >= 70 ? '外壁ツラ合わせ（70mm超→ふかし筋D10付）' : '構造外+10〜20mm打増し（薄層のため無筋）',
      '#38bdf8'
    ));
  }

  if (botFukT > 0) {
    const fukCutBotZ = createSmartMaterial('generic', 0x38bdf8, {
      realColor: 0xffffff,
      map: createRCHatchTexture(1, 1, '#7aa7bd', '#0f172a'),
      metalness: 0.0,
      roughness: 0.92,
      xrayOpacity: 0.24
    });
    const botMesh = makeWorldHatchBox(
      B, botFukT, L, 0, beamBotY - botFukT / 2, 0,
      [fukSolidMat, fukSolidMat, fukSolidMat, fukSolidMat, fukCutBotZ, fukCutBotZ]
    );
    fukashiGroup.add(botMesh);

    fukashiGroup.add(createCallout(
      new THREE.Vector3(-B * 0.15, beamBotY - botFukT / 2, L / 2),
      new THREE.Vector3(-B / 2 - sideFukT - 0.34, beamBotY - 0.24, L * 0.25),
      `③ 下ふかし t=${botFukMm}mm（施工余裕）`,
      '底面+10〜20mm打増し（余掘り・かぶり安全代）',
      '#38bdf8'
    ));
  }

  registerPart('fukashi', fukashiGroup);

  return new THREE.Group();
}

// --- 2D CAD Architectural Section Drawing (躯体断面詳細図) synced 1:1 with 3D spec ---
// Common RC Drafting Rule:
//   - Exposed structural edges = SOLID line (実線)
//   - Internal structural edges touching ふかし / 増し打ち / monolithic スラブ / 耐圧版 = DASHED line (破線)
export function build2DSection({ model, spec }) {
  const showTopMashi = Boolean(spec.showTopMashi);
  const sideFukMm = spec.sideFukMm || 0;
  const hasMatSlab = Boolean(spec.hasMatSlab);
  const matSlabMm = spec.matSlabT || 350;
  const matDropMm = spec.matDropMm || 100;
  const botFukMm = hasMatSlab ? 0 : (spec.botFukMm || 0);

  // True-to-scale metric projection: 1mm = 0.25px so FG-800x1200 + 1F slab + mat slab + dimensions fit cleanly
  const k = 0.20;
  const svgW = 980;
  const svgH = hasMatSlab ? 720 : 695;
  const y0 = 120;                                                      // FL ±0 (SL ±0)
  const yBeamTop = y0 + 100 * k;                                       // FL -100 (structural beam top)
  const ySlabBot = y0 + 150 * k;                                       // FL -150 (1F slab soffit)
  const yBeamBot = yBeamTop + 2000 * k;                                // FL -1300 (structural beam soffit)
  const yActBot  = hasMatSlab ? (yBeamBot + matDropMm * k) : (yBeamBot + botFukMm * k);
  const yMatTop  = hasMatSlab ? (yActBot - matSlabMm * k) : yBeamBot;  // FL -1050 (mat slab top)
  const yLeanBot = yActBot + 50 * k;                                   // 捨てコン t=50
  const yGravBot = yLeanBot + 100 * k;                                 // 砕石地業 t=100

  const beamWMm = 800;                                                 // Doubled girder width: FG-800×2000
  const xBeamL = 325;
  const xBeamR = xBeamL + beamWMm * k;                                 // 310 + 200 = 510
  const xFukL  = xBeamL - sideFukMm * k;                               // 310, 305, or 285
  const xSlabR = xBeamR + 580 * k;                                     // 510 + 145 = 655
  const xLeanL = xFukL - 100 * k;
  const xLeanR = hasMatSlab ? (xSlabR + 50 * k) : (xBeamR + 100 * k);
  const xGravL = xLeanL - 50 * k;
  const xGravR = xLeanR + 40 * k;

  // Cover offsets inside structural core FG-800x1200
  const covExt = 70 * k;
  const covInt = 50 * k;
  const stL = xBeamL + covExt;
  const stR = xBeamR - covInt;
  const stT = yBeamTop + covInt;
  const stB = yBeamBot - covExt;

  function dimH(x1, x2, y, text, extY1, extY2, labelOffset = -6) {
    const mid = (x1 + x2) / 2;
    const dir1 = extY1 !== undefined ? (y < extY1 ? -1 : 1) : 0;
    const dir2 = extY2 !== undefined ? (y < extY2 ? -1 : 1) : 0;
    let s = '';
    if (extY1 !== undefined) s += `<line x1="${x1}" y1="${extY1}" x2="${x1}" y2="${y + dir1 * 5}" stroke="#64748b" stroke-width="0.75"/>`;
    if (extY2 !== undefined) s += `<line x1="${x2}" y1="${extY2}" x2="${x2}" y2="${y + dir2 * 5}" stroke="#64748b" stroke-width="0.75"/>`;
    s += `<line x1="${x1 - 5}" y1="${y}" x2="${x2 + 5}" y2="${y}" stroke="#334155" stroke-width="0.9"/>`;
    s += `<line x1="${x1 - 3.5}" y1="${y + 3.5}" x2="${x1 + 3.5}" y2="${y - 3.5}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<line x1="${x2 - 3.5}" y1="${y + 3.5}" x2="${x2 + 3.5}" y2="${y - 3.5}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<text x="${mid}" y="${y + labelOffset}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600" fill="#0f172a">${text}</text>`;
    return s;
  }

  function dimV(x, y1, y2, text, extX1, extX2, side = 'left') {
    const mid = (y1 + y2) / 2;
    const dir = side === 'left' ? -1 : 1;
    let s = '';
    if (extX1 !== undefined) s += `<line x1="${extX1}" y1="${y1}" x2="${x + dir * 5}" y2="${y1}" stroke="#64748b" stroke-width="0.75"/>`;
    if (extX2 !== undefined) s += `<line x1="${extX2}" y1="${y2}" x2="${x + dir * 5}" y2="${y2}" stroke="#64748b" stroke-width="0.75"/>`;
    s += `<line x1="${x}" y1="${y1 - 5}" x2="${x}" y2="${y2 + 5}" stroke="#334155" stroke-width="0.9"/>`;
    s += `<line x1="${x - 3.5}" y1="${y1 + 3.5}" x2="${x + 3.5}" y2="${y1 - 3.5}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<line x1="${x - 3.5}" y1="${y2 + 3.5}" x2="${x + 3.5}" y2="${y2 - 3.5}" stroke="#0f172a" stroke-width="1.3"/>`;
    const tx = x + (side === 'left' ? -8 : 8);
    const anchor = side === 'left' ? 'end' : 'start';
    s += `<text x="${tx}" y="${mid + 4}" text-anchor="${anchor}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600" fill="#0f172a">${text}</text>`;
    return s;
  }

  function levelMark(x, y, labelText, align = 'left', datumToX = null) {
    const s = 9;
    let out = '';
    if (datumToX !== null) {
      out += `<line x1="${x}" y1="${y}" x2="${datumToX}" y2="${y}" stroke="#0284c7" stroke-width="0.85" stroke-dasharray="6 3"/>`;
    }
    out += `<polygon points="${x},${y} ${x - s * 0.65},${y - s} ${x + s * 0.65},${y - s}" fill="#ffffff" stroke="#0f172a" stroke-width="1.25"/>`;
    out += `<polygon points="${x},${y} ${x},${y - s} ${x + s * 0.65},${y - s}" fill="#0f172a"/>`;
    const lineEnd = align === 'left' ? x - 78 : x + 78;
    out += `<line x1="${x - s * 0.65}" y1="${y - s}" x2="${lineEnd}" y2="${y - s}" stroke="#0f172a" stroke-width="1.0"/>`;
    const tx = align === 'left' ? x - 10 : x + 10;
    const anchor = align === 'left' ? 'end' : 'start';
    out += `<text x="${tx}" y="${y - s - 3}" text-anchor="${anchor}" font-family="JetBrains Mono, Noto Sans JP, sans-serif" font-size="10" font-weight="700" fill="#0f172a">${labelText}</text>`;
    return out;
  }

  function callout(ax, ay, bx, by, cx, title, sub, color = '#0f172a') {
    const isRight = cx >= bx;
    const anchor = isRight ? 'start' : 'end';
    const tx = isRight ? bx + 5 : bx - 5;
    return `
      <g>
        <circle cx="${ax}" cy="${ay}" r="2.5" fill="${color}"/>
        <polyline points="${ax},${ay} ${bx},${by} ${cx},${by}" fill="none" stroke="${color}" stroke-width="0.95"/>
        <text x="${tx}" y="${by - 4}" text-anchor="${anchor}" font-family="Noto Sans JP, Noto Sans SC, sans-serif" font-size="11" font-weight="700" fill="${color}">${title}</text>
        ${sub ? `<text x="${tx}" y="${by + 11}" text-anchor="${anchor}" font-family="JetBrains Mono, Noto Sans JP, sans-serif" font-size="9.5" fill="#475569">${sub}</text>` : ''}
      </g>`;
  }

  function zigzagBreak(x, yTop, yBot) {
    const mid = (yTop + yBot) / 2;
    return `M ${x},${yTop - 7} L ${x},${mid - 7} L ${x - 6},${mid - 3} L ${x + 6},${mid + 3} L ${x},${mid + 7} L ${x},${yBot + 7}`;
  }

  // Common RC Rule edge helper: exposed = thick solid (#0f172a, 2.3px), internal = crisp dashed (#334155, 1.35px)
  function rcEdge(x1, y1, x2, y2, isInternal) {
    return isInternal
      ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#334155" stroke-width="1.35" stroke-dasharray="6 3.5"/>`
      : `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#0f172a" stroke-width="2.3" stroke-linecap="square"/>`;
  }

  // --- Rebar Drawing ---
  let rebarSvg = '';
  // Beam Stirrup + 135° seismic hook
  rebarSvg += `<rect x="${stL}" y="${stT}" width="${stR - stL}" height="${stB - stT}" rx="4" fill="none" stroke="#1e293b" stroke-width="2.0"/>`;
  rebarSvg += `<path d="M ${stR - 10},${stT + 3} L ${stR - 3},${stT + 10} M ${stR - 13},${stT + 6} L ${stR - 6},${stT + 13}" stroke="#1e293b" stroke-width="1.5"/>`;

  // 6-D25 Top & Bottom Main Bars (for 800mm wide foundation girder) + 2-D16 Waist Bars
  const barX0 = stL + 6;
  const barX1 = stR - 6;
  for (let i = 0; i < 6; i++) {
    const bx = barX0 + (barX1 - barX0) * (i / 5);
    rebarSvg += `<circle cx="${bx.toFixed(1)}" cy="${(stT + 6).toFixed(1)}" r="3.2" fill="#0f172a"/>`;
    rebarSvg += `<circle cx="${bx.toFixed(1)}" cy="${(stB - 6).toFixed(1)}" r="3.2" fill="#0f172a"/>`;
  }
  for (let wi = 1; wi <= 4; wi++) {
    const my = stT + (stB - stT) * (wi / 5);
    rebarSvg += `<circle cx="${(stL + 5.2).toFixed(1)}" cy="${my.toFixed(1)}" r="2.4" fill="#0f172a"/>`;
    rebarSvg += `<circle cx="${(stR - 5.2).toFixed(1)}" cy="${my.toFixed(1)}" r="2.4" fill="#0f172a"/>`;
  }

  // 1F RC Slab Double Rebar (D13@200 W + L-hook anchorage + distribution bar dots)
  const slTopY = y0 + 30 * k;
  const slBotY = ySlabBot - 30 * k;
  const anchorX = xBeamL + covExt + 12;
  rebarSvg += `<path d="M ${xSlabR - 6},${slTopY} L ${anchorX},${slTopY} L ${anchorX},${slTopY + 30}" fill="none" stroke="#0f172a" stroke-width="1.75" stroke-linejoin="round"/>`;
  rebarSvg += `<path d="M ${xSlabR - 6},${slBotY} L ${xBeamL + covExt + 24},${slBotY} L ${xBeamL + covExt + 24},${slBotY - 15}" fill="none" stroke="#0f172a" stroke-width="1.75" stroke-linejoin="round"/>`;
  for (let sx = xBeamR + 20; sx <= xSlabR - 16; sx += 26) {
    rebarSvg += `<circle cx="${sx}" cy="${slTopY + 3.8}" r="1.9" fill="#0f172a"/>`;
    rebarSvg += `<circle cx="${sx}" cy="${slBotY - 3.8}" r="1.9" fill="#0f172a"/>`;
  }

  // Top Mashiuchi tie bar (D10@200)
  if (showTopMashi) {
    const mTopY = y0 + 40 * k;
    const mL = stL + 10;
    const mR = stR - 10;
    rebarSvg += `<path d="M ${mL},${yBeamTop + 22} L ${mL},${mTopY} L ${mR},${mTopY} L ${mR},${yBeamTop + 22}" fill="none" stroke="#b45309" stroke-width="1.65" stroke-linejoin="round"/>`;
    [mL + 8, mL + (mR - mL) * 0.35, mL + (mR - mL) * 0.65, mR - 8].forEach(mx => {
      rebarSvg += `<circle cx="${mx.toFixed(1)}" cy="${(mTopY + 3.2).toFixed(1)}" r="1.9" fill="#b45309"/>`;
    });
  }

  // Large Side Fukashi rebar (D10@200)
  if (sideFukMm >= 70) {
    const fBarX = xFukL + 45 * k;
    rebarSvg += `<path d="M ${stL + 16},${stT + 16} L ${fBarX},${stT + 16} L ${fBarX},${stB - 16} L ${stL + 16},${stB - 16}" fill="none" stroke="#0369a1" stroke-width="1.65" stroke-linejoin="round"/>`;
    for (let fy = stT + 28; fy <= stB - 28; fy += 52) {
      rebarSvg += `<circle cx="${(fBarX + 3.2).toFixed(1)}" cy="${fy.toFixed(1)}" r="1.9" fill="#0369a1"/>`;
    }
  }

  // Lower Mat Slab Double Rebar (耐圧版ダブル配筋 D16@200 + 梁内90° L字定着 + ウマ)
  if (hasMatSlab) {
    const matBotBarY = yActBot - 70 * k;
    const matTopBarY = yMatTop + 50 * k;
    const mAnchBotX = stL + 7;
    const mAnchTopX = stL + 15;
    rebarSvg += `<path d="M ${xSlabR - 6},${matBotBarY} L ${mAnchBotX},${matBotBarY} L ${mAnchBotX},${matBotBarY - 84}" fill="none" stroke="#0369a1" stroke-width="2.0" stroke-linejoin="round"/>`;
    rebarSvg += `<path d="M ${xSlabR - 6},${matTopBarY} L ${mAnchTopX},${matTopBarY} L ${mAnchTopX},${matTopBarY + 70}" fill="none" stroke="#0284c7" stroke-width="2.0" stroke-linejoin="round"/>`;
    for (let mx = xBeamR + 20; mx <= xSlabR - 16; mx += 26) {
      rebarSvg += `<circle cx="${mx}" cy="${matTopBarY + 4}" r="2.1" fill="#0284c7"/>`;
      rebarSvg += `<circle cx="${mx}" cy="${matBotBarY - 4}" r="2.1" fill="#0369a1"/>`;
    }
    [xBeamR + 48, xBeamR + 108].forEach(ux => {
      rebarSvg += `<path d="M ${ux - 9},${matBotBarY - 1} L ${ux - 5},${matTopBarY + 2} L ${ux + 5},${matTopBarY + 2} L ${ux + 9},${matBotBarY - 1}" fill="none" stroke="#64748b" stroke-width="1.1" stroke-dasharray="3 2"/>`;
    });
  }

  // --- Concrete Fills (All borderless first, then draw exact solid/dashed outlines per Common RC Rule!) ---
  let fillsSvg = '';
  // 1F RC Slab fill
  fillsSvg += `<rect x="${xBeamR}" y="${y0}" width="${xSlabR - xBeamR}" height="${ySlabBot - y0}" fill="#f1f5f9"/>`;
  fillsSvg += `<rect x="${xBeamR}" y="${y0}" width="${xSlabR - xBeamR}" height="${ySlabBot - y0}" fill="url(#s06-rc-triple)"/>`;

  // Lower Mat Slab fill (under-beam drop + interior mat slab)
  if (hasMatSlab) {
    fillsSvg += `<rect x="${xBeamL}" y="${yBeamBot}" width="${xBeamR - xBeamL}" height="${yActBot - yBeamBot}" fill="#f1f5f9"/>`;
    fillsSvg += `<rect x="${xBeamL}" y="${yBeamBot}" width="${xBeamR - xBeamL}" height="${yActBot - yBeamBot}" fill="url(#s06-rc-triple)"/>`;
    fillsSvg += `<rect x="${xBeamR}" y="${yMatTop}" width="${xSlabR - xBeamR}" height="${yActBot - yMatTop}" fill="#f1f5f9"/>`;
    fillsSvg += `<rect x="${xBeamR}" y="${yMatTop}" width="${xSlabR - xBeamR}" height="${yActBot - yMatTop}" fill="url(#s06-rc-triple)"/>`;
  }

  // Side & Bottom Fukashi fills
  const fukTopY = showTopMashi ? y0 : yBeamTop;
  if (sideFukMm > 0) {
    fillsSvg += `<rect x="${xFukL}" y="${fukTopY}" width="${xBeamL - xFukL}" height="${yActBot - fukTopY}" fill="#f1f5f9"/>`;
    fillsSvg += `<rect x="${xFukL}" y="${fukTopY}" width="${xBeamL - xFukL}" height="${yActBot - fukTopY}" fill="url(#s06-rc-triple)"/>`;
  }
  if (botFukMm > 0) {
    fillsSvg += `<rect x="${xBeamL}" y="${yBeamBot}" width="${xBeamR - xBeamL}" height="${yActBot - yBeamBot}" fill="#f1f5f9"/>`;
    fillsSvg += `<rect x="${xBeamL}" y="${yBeamBot}" width="${xBeamR - xBeamL}" height="${yActBot - yBeamBot}" fill="url(#s06-rc-triple)"/>`;
  }

  // Structural Beam Core FG-800x1200 fill
  fillsSvg += `<rect x="${xBeamL}" y="${yBeamTop}" width="${xBeamR - xBeamL}" height="${yBeamBot - yBeamTop}" fill="#f1f5f9"/>`;
  fillsSvg += `<rect x="${xBeamL}" y="${yBeamTop}" width="${xBeamR - xBeamL}" height="${yBeamBot - yBeamTop}" fill="url(#s06-rc-triple)"/>`;

  // Top Mashiuchi (+100mm) fill (lighter top-right-to-bottom-left gray diagonal hatch)
  if (showTopMashi) {
    fillsSvg += `<rect x="${xBeamL}" y="${y0}" width="${xBeamR - xBeamL}" height="${yBeamTop - y0}" fill="#fffbeb" fill-opacity="0.65"/>`;
    fillsSvg += `<rect x="${xBeamL}" y="${y0}" width="${xBeamR - xBeamL}" height="${yBeamTop - y0}" fill="url(#s06-mashi-hatch)"/>`;
  }

  // --- Exact Concrete Outlines (Common RC Rule: Exposed = SOLID, Internal against fukashi/mashiuchi/slab/mat = DASHED) ---
  let edgesSvg = '';

  // 1) Structural Beam Core FG-800x1200 4 edges
  edgesSvg += rcEdge(xBeamL, yBeamTop, xBeamR, yBeamTop, showTopMashi);                  // Beam Top
  edgesSvg += rcEdge(xBeamL, yBeamTop, xBeamL, yBeamBot, sideFukMm > 0);                 // Beam Left (Ext)
  edgesSvg += rcEdge(xBeamL, yBeamBot, xBeamR, yBeamBot, botFukMm > 0 || hasMatSlab);    // Beam Bottom
  edgesSvg += rcEdge(xBeamR, yBeamTop, xBeamR, ySlabBot, true);                          // Beam Right touching 1F slab (internal -> dashed)
  edgesSvg += rcEdge(xBeamR, ySlabBot, xBeamR, hasMatSlab ? yMatTop : yBeamBot, false);  // Beam Right exposed to pit air (exposed -> solid)
  if (hasMatSlab) {
    edgesSvg += rcEdge(xBeamR, yMatTop, xBeamR, yBeamBot, true);                         // Beam Right touching mat slab (internal -> dashed)
  }

  // 2) Top Mashiuchi exposed top + left/right boundaries
  if (showTopMashi) {
    edgesSvg += rcEdge(xBeamL, y0, xBeamR, y0, false);                                   // Top exposed -> solid
    edgesSvg += rcEdge(xBeamL, y0, xBeamL, yBeamTop, sideFukMm > 0);                     // Left touching side fukashi -> dashed, else solid
    edgesSvg += rcEdge(xBeamR, y0, xBeamR, yBeamTop, true);                              // Right touching 1F slab -> dashed
  }

  // 3) Side Fukashi exposed outer boundaries
  if (sideFukMm > 0) {
    edgesSvg += rcEdge(xFukL, fukTopY, xFukL, yActBot, false);                           // Outer left face -> solid
    edgesSvg += rcEdge(xFukL, fukTopY, xBeamL, fukTopY, false);                          // Top face -> solid
    edgesSvg += rcEdge(xFukL, yActBot, xBeamL, yActBot, false);                          // Bottom face -> solid
    if (botFukMm > 0 || hasMatSlab) {
      edgesSvg += rcEdge(xBeamL, yBeamBot, xBeamL, yActBot, true);                       // Internal vertical seam -> dashed
    }
  }

  // 4) Bottom Fukashi exposed outer boundaries
  if (botFukMm > 0) {
    edgesSvg += rcEdge(xBeamL, yActBot, xBeamR, yActBot, false);
    edgesSvg += rcEdge(xBeamR, yBeamBot, xBeamR, yActBot, false);
    if (sideFukMm === 0) edgesSvg += rcEdge(xBeamL, yBeamBot, xBeamL, yActBot, false);
  }

  // 5) 1F RC Slab exposed top/bottom + zigzag break line
  edgesSvg += rcEdge(xBeamR, y0, xSlabR, y0, false);
  edgesSvg += rcEdge(xBeamR, ySlabBot, xSlabR, ySlabBot, false);
  edgesSvg += `<path d="${zigzagBreak(xSlabR, y0, ySlabBot)}" fill="none" stroke="#0f172a" stroke-width="1.4"/>`;
  if (!showTopMashi) {
    edgesSvg += rcEdge(xBeamR, y0, xBeamR, yBeamTop, false);                             // Exposed step drop from SL±0 to SL-100
  }

  // 6) Lower Mat Slab exposed top/bottom + zigzag break line
  if (hasMatSlab) {
    edgesSvg += rcEdge(xBeamR, yMatTop, xSlabR, yMatTop, false);                         // Pit floor top -> solid
    edgesSvg += rcEdge(xBeamL, yActBot, xSlabR, yActBot, false);                         // Continuous bottom -> solid
    if (sideFukMm === 0) edgesSvg += rcEdge(xBeamL, yBeamBot, xBeamL, yActBot, false);
    edgesSvg += `<path d="${zigzagBreak(xSlabR, yMatTop, yActBot)}" fill="none" stroke="#0f172a" stroke-width="1.4"/>`;
  }

  // --- CAD Dimension Chains ---
  let dimsSvg = '';
  if (sideFukMm > 0) {
    dimsSvg += dimH(xFukL, xBeamL, 94, String(sideFukMm), fukTopY, yBeamTop, -6);
    dimsSvg += dimH(xBeamL, xBeamR, 94, String(beamWMm), yBeamTop, y0, -6);
    dimsSvg += dimH(xFukL, xBeamR, 66, String(beamWMm + sideFukMm), 94, 94, -6);
  } else {
    dimsSvg += dimH(xBeamL, xBeamR, 84, String(beamWMm), yBeamTop, y0, -6);
  }

  const dimXIn = 224;
  const dimXOut = 172;
  if (showTopMashi) dimsSvg += dimV(dimXIn, y0, yBeamTop, '100', xFukL, xBeamL, 'left');
  dimsSvg += dimV(dimXIn, yBeamTop, yBeamBot, '2000', xBeamL, xBeamL, 'left');
  if (hasMatSlab) {
    dimsSvg += dimV(dimXIn, yBeamBot, yActBot, String(matDropMm), xBeamL, xFukL, 'left');
  } else if (botFukMm > 0) {
    dimsSvg += dimV(dimXIn, yBeamBot, yActBot, String(botFukMm), xBeamL, xFukL, 'left');
  }
  dimsSvg += dimV(dimXIn, yActBot, yLeanBot, '50', xLeanL, xLeanL, 'left');
  dimsSvg += dimV(dimXIn, yLeanBot, yGravBot, '100', xGravL, xGravL, 'left');

  const totalBeamH = (showTopMashi ? 100 : 0) + 2000 + (hasMatSlab ? matDropMm : botFukMm);
  dimsSvg += dimV(dimXOut, showTopMashi ? y0 : yBeamTop, yActBot, String(totalBeamH), dimXIn - 16, dimXIn - 16, 'left');

  const dimXRight = xSlabR + 34;
  dimsSvg += dimV(dimXRight, y0, ySlabBot, '150', xSlabR + 6, xSlabR + 6, 'right');
  if (hasMatSlab) {
    const pitClearMm = (100 + 2000 + matDropMm) - 150 - matSlabMm; // 1700mm
    dimsSvg += dimV(dimXRight, ySlabBot, yMatTop, String(pitClearMm), xSlabR + 6, xSlabR + 6, 'right');
    dimsSvg += dimV(dimXRight, yMatTop, yActBot, String(matSlabMm), xSlabR + 6, xSlabR + 6, 'right');
  } else {
    dimsSvg += dimV(dimXRight, ySlabBot, yActBot, String(1950 + botFukMm), xSlabR + 6, xBeamR + 4, 'right');
  }

  // Cover thickness local annotations
  dimsSvg += `
    <g font-family="JetBrains Mono, Noto Sans JP, sans-serif" font-size="9.5" font-weight="600" fill="#047857">
      <line x1="${xFukL - 4}" y1="${yBeamTop + 150}" x2="${stL}" y2="${yBeamTop + 150}" stroke="#059669" stroke-width="1.2"/>
      <circle cx="${xBeamL}" cy="${yBeamTop + 150}" r="2" fill="#059669"/>
      <circle cx="${stL}" cy="${yBeamTop + 150}" r="2" fill="#059669"/>
      <text x="${xFukL - 8}" y="${yBeamTop + 153}" text-anchor="end">かぶり70</text>
      <line x1="${stR}" y1="${yBeamTop + 150}" x2="${xBeamR}" y2="${yBeamTop + 150}" stroke="#059669" stroke-width="1.2"/>
      <text x="${xBeamR + 6}" y="${yBeamTop + 153}" text-anchor="start">かぶり50</text>
    </g>`;

  // Level Markers (FL inverted triangle ▽)
  let levelsSvg = '';
  levelsSvg += levelMark(112, y0, 'FL ±0 (SL ±0)', 'left', xFukL - 6);
  levelsSvg += levelMark(112, yBeamTop, '構造天端 -100', 'left', xFukL - 6);
  levelsSvg += levelMark(112, yBeamBot, '梁底 -2100', 'left', xFukL - 6);
  if (hasMatSlab) {
    levelsSvg += levelMark(112, yActBot, `耐圧版底 -${2100 + matDropMm}`, 'left', xFukL - 6);
  }

  // Callouts
  let calloutsSvg = '';
  if (showTopMashi) {
    calloutsSvg += callout((xBeamL + xBeamR) / 2, y0 + 12, 575, 68, 760, '天端増し打ち t=100', '右上→左下 浅灰斜線 / 補強筋 D10@200', '#b45309');
  }
  if (sideFukMm > 0) {
    calloutsSvg += callout(xFukL + (xBeamL - xFukL) / 2, yBeamTop + 80, 130, 240, 20, `側ふかし t=${sideFukMm}mm`, sideFukMm >= 70 ? '大ふかし：ふかし筋 D10@200' : '施工余裕（無筋・内部線破線）', '#0369a1');
  }
  if (botFukMm > 0) {
    calloutsSvg += callout(xBeamL + 90, yBeamBot + botFukMm * k / 2, 560, 520, 745, `下ふかし t=${botFukMm}mm`, '底面打増し（内部線破線）', '#0369a1');
  }
  calloutsSvg += callout(xBeamR + 75, y0 + 18, 748, 114, 952, '1F RCスラブ t=150', 'D13@200 ダブル配筋（定着付）', '#0f172a');
  calloutsSvg += callout(stR - 6, stT + 6, 560, 232, 795, '基礎大梁 FG-800×2000', '主筋 6-D25 / 腹筋 D16 / あばら筋 D13@200', '#0f172a');

  if (hasMatSlab) {
    calloutsSvg += callout(xBeamR + 65, yMatTop + 50 * k, 710, 468, 956, `下部耐圧版 t=${matSlabMm} (梁底-${matDropMm})`, '上端筋 D16@200: かぶり50・下向きL定着', '#0284c7');
    calloutsSvg += callout(stL + 7, yActBot - 70 * k, 710, 520, 956, '耐圧版下端筋（梁下-30通過）', '底面かぶり70・外周で90°上向きL定着', '#0369a1');
    calloutsSvg += callout(xLeanR - 12, (yActBot + yLeanBot) / 2, 710, 568, 938, '捨てコンクリート t=50', 'JIS 無筋・捨てコン標準ハッチ', '#475569');
    calloutsSvg += callout(xGravR - 14, (yLeanBot + yGravBot) / 2, 710, 608, 938, '砕石地業 t=100 (C-40)', 'JIS 砕石・割栗標準ハッチ', '#475569');
  } else {
    calloutsSvg += callout(xLeanR - 12, (yActBot + yLeanBot) / 2, 560, 560, 755, '捨てコンクリート t=50', 'JIS 無筋・捨てコン標準ハッチ', '#475569');
    calloutsSvg += callout(xGravR - 16, (yLeanBot + yGravBot) / 2, 560, 600, 755, '砕石地業 t=100 (C-40)', 'JIS 砕石・割栗標準ハッチ', '#475569');
  }

  return `
<svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" class="block select-none">
  <defs>
    <!-- 1. Unified Origin 45° RC Triple-Line Hatch -->
    <pattern id="s06-rc-triple" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>

    <!-- 2. Top Mashiuchi Lighter Top-Right-to-Bottom-Left Gray Diagonal Hatch -->
    <pattern id="s06-mashi-hatch" patternUnits="userSpaceOnUse" width="11" height="11">
      <path d="M 0,11 L 11,0 M -2,2 L 2,-2 M 9,13 L 13,9" stroke="#94a3b8" stroke-width="0.95" opacity="0.82"/>
    </pattern>

    <!-- 3. JIS Standard Lean Concrete Hatch (捨てコンクリート) -->
    <pattern id="s06-sutekon" patternUnits="userSpaceOnUse" width="28" height="16">
      <rect width="28" height="16" fill="#e2e8f0"/>
      <polygon points="5,11 8,5 11,11" fill="none" stroke="#64748b" stroke-width="0.85"/>
      <polygon points="19,13 22,8 25,13" fill="none" stroke="#64748b" stroke-width="0.85"/>
      <circle cx="14" cy="4" r="0.9" fill="#475569"/>
      <circle cx="2" cy="5" r="0.8" fill="#475569"/>
      <circle cx="15" cy="13" r="0.85" fill="#475569"/>
      <circle cx="25" cy="4" r="0.8" fill="#475569"/>
    </pattern>

    <!-- 4. JIS Standard Crushed Stone / Gravel Hatch (砕石地業) -->
    <pattern id="s06-saiseki" patternUnits="userSpaceOnUse" width="26" height="18">
      <rect width="26" height="18" fill="#d6d3d1"/>
      <polygon points="2,14 6,6 11,12 7,16" fill="#f5f5f4" stroke="#57534e" stroke-width="0.9"/>
      <polygon points="13,15 17,7 23,11 20,16" fill="#e7e5e4" stroke="#57534e" stroke-width="0.9"/>
      <polygon points="9,6 13,2 17,6" fill="#fafaf9" stroke="#57534e" stroke-width="0.8"/>
      <circle cx="23" cy="4" r="1.2" fill="#78716c"/>
    </pattern>

    <!-- 5. Subgrade Earth Hatch (地山・転圧地盤) -->
    <pattern id="s06-earth" patternUnits="userSpaceOnUse" width="32" height="16">
      <path d="M 2,2 L 10,10 M 7,2 L 15,10 M 12,2 L 20,10 M 22,10 L 30,2 M 17,10 L 25,2" stroke="#94a3b8" stroke-width="0.75"/>
    </pattern>
  </defs>

  <!-- Drafting Paper Background -->
  <rect x="0" y="0" width="${svgW}" height="${svgH}" fill="#f8fafc"/>
  <rect x="10" y="10" width="${svgW - 20}" height="${svgH - 20}" fill="none" stroke="#cbd5e1" stroke-width="1.2"/>

  <!-- Exterior (外部) / Interior (内部) Architectural Orientation Badges -->
  <g transform="translate(36, 26)">
    <rect x="0" y="0" width="128" height="24" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.1"/>
    <text x="64" y="16" text-anchor="middle" font-family="Noto Sans JP, Noto Sans SC, sans-serif" font-size="11.5" font-weight="700" fill="#0369a1">◀ 外部（屋外・土側）</text>
  </g>
  <g transform="translate(566, 26)">
    <rect x="0" y="0" width="144" height="24" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="1.1"/>
    <text x="72" y="16" text-anchor="middle" font-family="Noto Sans JP, Noto Sans SC, sans-serif" font-size="11.5" font-weight="700" fill="#b45309">内部（屋内・ピット） ▶</text>
  </g>

  <!-- Subgrade Earth Strip under Gravel -->
  <rect x="${xGravL - 40}" y="${yGravBot}" width="${(xGravR - xGravL) + 80}" height="18" fill="url(#s06-earth)"/>
  <line x1="${xGravL - 45}" y1="${yGravBot}" x2="${xGravR + 45}" y2="${yGravBot}" stroke="#334155" stroke-width="1.5"/>

  <!-- Crushed Stone Bed (砕石地業 t=100) -->
  <rect x="${xGravL}" y="${yLeanBot}" width="${xGravR - xGravL}" height="${yGravBot - yLeanBot}" fill="url(#s06-saiseki)" stroke="#334155" stroke-width="1.3"/>

  <!-- Lean Concrete (捨てコンクリート t=50) -->
  <rect x="${xLeanL}" y="${yActBot}" width="${xLeanR - xLeanL}" height="${yLeanBot - yActBot}" fill="url(#s06-sutekon)" stroke="#334155" stroke-width="1.3"/>

  <!-- Concrete Hatched Fills -->
  ${fillsSvg}

  <!-- Structural Beam Core Diagonal Centerlines (一点鎖線 ×) -->
  <line x1="${xBeamL + 2}" y1="${yBeamTop + 2}" x2="${xBeamR - 2}" y2="${yBeamBot - 2}" stroke="#475569" stroke-width="1.0" stroke-dasharray="14 3.5 2 3.5"/>
  <line x1="${xBeamR - 2}" y1="${yBeamTop + 2}" x2="${xBeamL + 2}" y2="${yBeamBot - 2}" stroke="#475569" stroke-width="1.0" stroke-dasharray="14 3.5 2 3.5"/>

  <!-- Concrete Outlines (Exposed = SOLID, Internal against fukashi/mashiuchi/slab/mat = DASHED) -->
  ${edgesSvg}

  <!-- All Rebars -->
  ${rebarSvg}

  <!-- Level Markers (FL inverted triangle) -->
  ${levelsSvg}

  <!-- CAD Dimension Chains -->
  ${dimsSvg}

  <!-- Callouts -->
  ${calloutsSvg}

  <!-- Bottom-Right Architectural Drawing Title Block + Line Legend -->
  <g transform="translate(702, ${svgH - 82})">
    <rect x="0" y="0" width="258" height="64" fill="#ffffff" stroke="#0f172a" stroke-width="1.2"/>
    <line x1="0" y1="22" x2="258" y2="22" stroke="#cbd5e1" stroke-width="0.9"/>
    <text x="10" y="15" font-family="Noto Sans JP, Noto Sans SC, sans-serif" font-size="11" font-weight="700" fill="#0f172a">S06 RC基礎大梁 FG-800×2000 断面図</text>
    <text x="10" y="36" font-family="JetBrains Mono, Noto Sans JP, sans-serif" font-size="9.2" fill="#334155">${spec.label}</text>
    <text x="10" y="50" font-family="Noto Sans JP, sans-serif" font-size="8.8" fill="#475569">凡例：実線＝外露躯体線 ／ 破線＝内部構造境界線</text>
    <text x="10" y="60" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#64748b">UNIT: mm / SCALE: 1:15 / JASS 5</text>
  </g>
</svg>`;
}
