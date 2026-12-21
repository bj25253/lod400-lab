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
  const S = 0.0015;               // Scale: 100mm = 0.15, 400mm = 0.60, 1200mm = 1.80
  const showTopMashi = Boolean(spec.showTopMashi);
  const sideFukMm = spec.sideFukMm || 0;
  const botFukMm = spec.botFukMm || 0;
  const hl = spec.highlight || 'all';

  // Core structural beam FG-400×1200 (X ∈ [-B/2, +B/2], -X = Exterior/Earth, +X = Interior/Slab)
  const B = 400 * S;              // 0.60
  const H = 1200 * S;             // 1.80
  const L = 1200 * S;             // 1.80 (Z ∈ [-L/2, +L/2] — Unified Cut Plane!)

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

  // Side & Bottom Fukashi
  const sideFukT = sideFukMm * S;
  const botFukT = botFukMm * S;
  const actualBotY = beamBotY - botFukT;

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
    ctx.fillStyle = baseHex || '#808080';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = lineHex || '#111827';
    ctx.lineWidth = 7;
    const offsets = [-24, 0, 24];
    for (let base = -size; base <= size * 2; base += size) {
      offsets.forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(base + off, size);
        ctx.lineTo(base + off + size, 0);
        ctx.stroke();
      });
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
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
    map: createRCHatchTexture(1, 1, '#808080', '#111827'),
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
    map: createRCHatchTexture(1, 1, '#808080', '#111827'),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.18
  });
  const rcCutSlabX = makeMat('beam-core', {
    realColor: 0xffffff,
    map: createRCHatchTexture(1, 1, '#808080', '#111827'),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.18
  });
  const slabMesh = makeWorldHatchBox(
    slabW, slabT, L, B / 2 + slabW / 2, slabTopY - slabT / 2, 0,
    [rcCutSlabX, rcSolidMat, rcSolidMat, rcSolidMat, rcCutSlabZ, rcCutSlabZ]
  );
  beamGroup.add(slabMesh);

  // Crisp structural boundary hairline on front cut face (+Z) distinguishing FG-400×1200 from add-on zones
  const frameZ = L / 2 + 0.0025;
  const framePts = [
    new THREE.Vector3(-B / 2, beamBotY, frameZ),
    new THREE.Vector3(B / 2, beamBotY, frameZ),
    new THREE.Vector3(B / 2, beamTopY, frameZ),
    new THREE.Vector3(-B / 2, beamTopY, frameZ),
    new THREE.Vector3(-B / 2, beamBotY, frameZ)
  ];
  beamGroup.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(framePts),
    new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.88 })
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

  // Lean concrete (捨てコンクリート t=50mm) + Crushed gravel bed (砕石地業 t=100mm) — flush at Z = ±L/2!
  const leanW = B + sideFukT + 0.42;
  const leanCenterX = -sideFukT / 2;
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
  const mainXs = [
    mainX0,
    mainX0 + (mainX1 - mainX0) / 3,
    mainX0 + (mainX1 - mainX0) * 2 / 3,
    mainX1
  ];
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
  // Mid-height belly bars (腹筋 D16)
  addLongBar(mainX0, stMidY, 8 * S, mainBarMat);
  addLongBar(mainX1, stMidY, 8 * S, mainBarMat);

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
