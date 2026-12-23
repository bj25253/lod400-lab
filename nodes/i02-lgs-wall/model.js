// --- Build Model 3 (V6): Self-Explanatory Architectural Axonometric LGS Partition Wall ---
// Restrained drafting break line + 3D functional leader callouts + visual mechanics (10mm slip gap,
// stud web knockout penetration & spacer clamp, staggered 2-layer PB with drywall screws,
// PVC 廻縁［縁ビ/塩ビ］, bottom moisture seal & baseboard, optional slab-underside insulation).
export function buildModel({ model, spec, createSmartMaterial, registerPart, clipPlane }) {
  const MM = 0.0036;              // True metric scale: 1mm = 0.0036 units
  const depthMm = spec.depthMm || 65;
  const boardMm = spec.boardMm || 12.5;
  const hasTopIns = Boolean(spec.hasTopInsulation);

  const D = depthMm * MM;         // LGS web depth (65 / 90 / 100mm)
  const boardT = boardMm * MM;    // Single PB thickness (12.5mm -> 2 layers = 25mm per side)
  const t = 0.009;                // 0.8mm galvanized steel visual thickness
  const topFlange = 40 * MM;      // Upper deep-flange runner: 40mm
  const botFlange = 30 * MM;      // Lower standard runner: 30mm
  const studFlangeW = 45 * MM;    // Vertical stud flange: 45mm
  const studLipH = 10 * MM;       // Vertical stud lip: 10mm
  const topGap = 10 * MM;         // 10mm deflection clearance (逃げ) at top of studs
  const botBoardGap = 10 * MM;    // 10mm bottom moisture clearance for PB
  const topBoardGap = 10 * MM;    // 10mm top sealant gap for PB
  const insT = 35 * MM;           // Optional upper-slab underside insulation thickness (35mm XPS)
  const braceH = 19 * MM;         // Horizontal bracing channel height: 19mm (C-19×10×1.2)
  const braceW = 10 * MM;         // Horizontal bracing channel flange: 10mm
  const holeH = 28 * MM;          // Stud web knockout hole height
  const holeD = 22 * MM;          // Stud web knockout hole depth

  const pitch = 303 * MM;         // Exact @303mm stud pitch
  const studXs = [-pitch, 0, pitch];
  const W = 960 * MM;             // Sample wall width (960mm)

  // Abbreviated height layout with understated middle architectural break gap
  const H = 3.0;
  const halfH = H / 2;            // ±1.50
  const gapHalf = 0.16;           // Compact, balanced break gap: y = -0.16 .. +0.16
  const braceY = -0.70;           // Horizontal bracing elevation in lower section

  const makeMat = function (id, extra) {
    const p = model.parts.find(function (x) { return x.partId === id; });
    return createSmartMaterial('generic', p.teachColor, Object.assign({ realColor: p.realColor }, extra || {}));
  };

  // --- Helper 1: Understated Architectural Drafting Break Line (細線破断線・控えめ表現) ---
  function createSubtleBreakLine(yBase, zPos, width) {
    const halfW = width / 2 + 0.10;
    const amp = 0.048;
    const pts = [
      new THREE.Vector3(-halfW, yBase, zPos),
      new THREE.Vector3(-0.20, yBase, zPos),
      new THREE.Vector3(-0.12, yBase + amp, zPos),
      new THREE.Vector3(0.0, yBase - amp, zPos),
      new THREE.Vector3(0.12, yBase + amp, zPos),
      new THREE.Vector3(0.20, yBase, zPos),
      new THREE.Vector3(halfW, yBase, zPos)
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.72 });
    return new THREE.Line(geo, mat);
  }

  // --- Helper 2: Whisper-quiet "— 中略 —" drafting watermark ---
  function createQuietBreakNote() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
    ctx.font = '500 22px "Noto Sans JP", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('— 中略（高さ省略）—', 128, 38);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    spr.scale.set(0.68, 0.17, 1);
    return spr;
  }

  // --- Helper 3: Clean Architectural Leader Callout (引出線＋機能ラベル) ---
  // Attached to each part's group so it moves on explode & hides when layer is toggled off!
  function createCallout(anchorVec, labelVec, title, sub, accentHex) {
    const grp = new THREE.Group();
    const accent = accentHex || '#38bdf8';

    // Tiny anchor dot on the physical detail
    const dotMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.4, roughness: 0.3, clippingPlanes: [clipPlane] });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), dotMat);
    dot.position.copy(anchorVec);
    grp.add(dot);

    // Bent hairline leader (anchor -> elbow -> label edge)
    const elbowX = anchorVec.x + (labelVec.x - anchorVec.x) * 0.42;
    const elbow = new THREE.Vector3(elbowX, labelVec.y, (anchorVec.z + labelVec.z) * 0.5);
    const linePts = [anchorVec.clone(), elbow, labelVec.clone()];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.65 });
    grp.add(new THREE.Line(lineGeo, lineMat));

    // Crisp dark-glass pill tag
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(9, 13, 22, 0.84)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 10, 492, 108, 18);
    ctx.fill();
    ctx.stroke();

    // Left vertical functional color accent bar
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(18, 22, 8, 84, 4);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 30px "Noto Sans JP", "Noto Sans SC", sans-serif';
    ctx.fillText(title, 40, 56);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 22px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(sub, 40, 94);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const sprMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const spr = new THREE.Sprite(sprMat);
    const isLeft = labelVec.x < 0;
    spr.scale.set(1.12, 0.28, 1);
    spr.position.set(labelVec.x + (isLeft ? -0.54 : 0.54), labelVec.y, labelVec.z);
    grp.add(spr);

    return grp;
  }

  // Helper: U-Channel Runner (WR-xx)
  function buildRunnerGroup(yPos, flangeH, isTop, mat, pinMat) {
    const grp = new THREE.Group();
    const web = new THREE.Mesh(new THREE.BoxGeometry(W, t, D + t * 2), mat);
    web.position.set(0, isTop ? yPos - t / 2 : yPos + t / 2, 0);

    const flgY = isTop ? yPos - flangeH / 2 : yPos + flangeH / 2;
    const flgF = new THREE.Mesh(new THREE.BoxGeometry(W, flangeH, t), mat);
    flgF.position.set(0, flgY, D / 2 + t / 2);
    const flgB = new THREE.Mesh(new THREE.BoxGeometry(W, flangeH, t), mat);
    flgB.position.set(0, flgY, -(D / 2 + t / 2));
    grp.add(web, flgF, flgB);

    const pinXs = [-W / 2 + 120 * MM, 0, W / 2 - 120 * MM];
    const washerGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.012, 14);
    const pinHeadGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.028, 10);
    const pinShaftGeo = new THREE.CylinderGeometry(0.011, 0.008, 0.16, 8);

    pinXs.forEach(function (px) {
      const wMesh = new THREE.Mesh(washerGeo, pinMat);
      const hMesh = new THREE.Mesh(pinHeadGeo, pinMat);
      const sMesh = new THREE.Mesh(pinShaftGeo, pinMat);
      if (isTop) {
        wMesh.position.set(px, yPos - t - 0.006, 0);
        hMesh.position.set(px, yPos - t - 0.02, 0);
        sMesh.position.set(px, yPos + 0.065, 0);
      } else {
        wMesh.position.set(px, yPos + t + 0.006, 0);
        hMesh.position.set(px, yPos + t + 0.02, 0);
        sMesh.position.set(px, yPos - 0.065, 0);
      }
      grp.add(wMesh, hMesh, sMesh);
    });
    return grp;
  }

  // Helper: C-Channel Stud Segment with optional real Web Knockout Hole (貫通孔)
  function buildStudSegment(sx, yBottom, yTop, mat, holeY) {
    const segH = yTop - yBottom;
    const cy = (yBottom + yTop) / 2;
    const innerD = D - 0.004;
    const sUnit = new THREE.Group();

    const fF = new THREE.Mesh(new THREE.BoxGeometry(studFlangeW, segH, t), mat);
    fF.position.set(sx + studFlangeW / 2 - t / 2, cy, innerD / 2 - t / 2);
    const fB = new THREE.Mesh(new THREE.BoxGeometry(studFlangeW, segH, t), mat);
    fB.position.set(sx + studFlangeW / 2 - t / 2, cy, -(innerD / 2 - t / 2));
    const lipF = new THREE.Mesh(new THREE.BoxGeometry(t, segH, studLipH), mat);
    lipF.position.set(sx + studFlangeW - t / 2, cy, innerD / 2 - studLipH / 2);
    const lipB = new THREE.Mesh(new THREE.BoxGeometry(t, segH, studLipH), mat);
    lipB.position.set(sx + studFlangeW - t / 2, cy, -(innerD / 2 - studLipH / 2));
    sUnit.add(fF, fB, lipF, lipB);

    if (typeof holeY === 'number' && holeY > yBottom + holeH && holeY < yTop - holeH) {
      const belowH = (holeY - holeH / 2) - yBottom;
      const aboveH = yTop - (holeY + holeH / 2);
      const cheekD = Math.max(0.015, (innerD - holeD) / 2);

      const webBot = new THREE.Mesh(new THREE.BoxGeometry(t, belowH, innerD), mat);
      webBot.position.set(sx, yBottom + belowH / 2, 0);
      const webTop = new THREE.Mesh(new THREE.BoxGeometry(t, aboveH, innerD), mat);
      webTop.position.set(sx, holeY + holeH / 2 + aboveH / 2, 0);
      const cheekF = new THREE.Mesh(new THREE.BoxGeometry(t, holeH, cheekD), mat);
      cheekF.position.set(sx, holeY, (holeD + cheekD) / 2);
      const cheekB = new THREE.Mesh(new THREE.BoxGeometry(t, holeH, cheekD), mat);
      cheekB.position.set(sx, holeY, -(holeD + cheekD) / 2);

      sUnit.add(webBot, webTop, cheekF, cheekB);
    } else {
      const web = new THREE.Mesh(new THREE.BoxGeometry(t, segH, innerD), mat);
      web.position.set(sx, cy, 0);
      sUnit.add(web);
    }
    return sUnit;
  }

  // --- Procedural Architectural Drafting Hatch Textures (CAD ACI Color 8 & Color 9) ---
  // RC Cut Face: Crisp 45-deg Triple-Line Wide-Interval Hatch over Color 8 Gray (#808080)
  function createRCHatchTexture(repeatX, repeatY) {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#808080'; // AutoCAD Color 8 gray base
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#111827'; // High-contrast drafting triple-line
    ctx.lineWidth = 7;
    // 1 triple-line group per 512px tile (generous wide interval, sharp at all zoom levels)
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

  // Insulation Cut/Surface: Crisp AutoCAD Color 9 Gray (#C0C0C0) 45°×45° X-Cross Hatch (叉叉ハッチング)
  function createInsCrossHatchTexture(repeatX, repeatY) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#3f444d'; // Clean dark-gray backing so Color 9 (#C0C0C0) X-hatch pops crisply
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#C0C0C0'; // Exact AutoCAD Color 9 gray
    ctx.lineWidth = 8;
    const step = 64;
    for (let x = -size; x <= size * 2; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, size);
      ctx.lineTo(x + size, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + size, size);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  // 1. Upper & Lower RC Slabs (Color 8 Solid Non-Cut + 45° Triple-Line Wide Hatch Cut) + Optional Insulation (Color 9 X-Hatch)
  const slabGroup = new THREE.Group();
  const totalWallHalfZ = D / 2 + t + boardT * 2;
  const slabW = W; // Unified cut plane: 躯体切断面 ≡ 内装切断面
  const slabH = 0.28;
  const slabDepth = totalWallHalfZ * 2 + 0.92;
  const rcTile = 0.42; // Wide interval tile size in world units (exact 45° angle on every face)

  // Non-cut RC faces (+Y, -Y): Solid AutoCAD Color 8 Gray (#808080)
  const slabSolidMat = makeMat('slab', { realColor: 0x808080, metalness: 0.0, roughness: 0.95, xrayOpacity: 0.14 });
  // Cut RC faces (+X/-X and +Z/-Z): 45° Triple-Line Wide-Interval Hatch
  const slabCutMatX = makeMat('slab', {
    realColor: 0xffffff,
    map: createRCHatchTexture(slabDepth / rcTile, slabH / rcTile),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.18
  });
  const slabCutMatZ = makeMat('slab', {
    realColor: 0xffffff,
    map: createRCHatchTexture(slabW / rcTile, slabH / rcTile),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.18
  });
  const slabMats = [slabCutMatX, slabCutMatX, slabSolidMat, slabSolidMat, slabCutMatZ, slabCutMatZ];

  const slabGeo = new THREE.BoxGeometry(slabW, slabH, slabDepth);
  const topSlab = new THREE.Mesh(slabGeo, slabMats); topSlab.position.set(0, halfH + slabH / 2, 0);
  const botSlab = new THREE.Mesh(slabGeo, slabMats); botSlab.position.set(0, -halfH - slabH / 2, 0);
  slabGroup.add(topSlab, botSlab);

  if (hasTopIns) {
    const runnerHalfZ = D / 2 + t + 0.004;
    const sideDepth = (slabDepth / 2) - runnerHalfZ;
    const insTile = 0.16; // Crisp 45°×45° square X-cross hatch
    const insMatX = createSmartMaterial('generic', 0xc0c0c0, {
      realColor: 0xffffff,
      map: createInsCrossHatchTexture(sideDepth / insTile, insT / insTile),
      metalness: 0.0,
      roughness: 0.95,
      xrayOpacity: 0.26
    });
    const insMatZ = createSmartMaterial('generic', 0xc0c0c0, {
      realColor: 0xffffff,
      map: createInsCrossHatchTexture(slabW / insTile, insT / insTile),
      metalness: 0.0,
      roughness: 0.95,
      xrayOpacity: 0.26
    });
    const insMatY = createSmartMaterial('generic', 0xc0c0c0, {
      realColor: 0xffffff,
      map: createInsCrossHatchTexture(slabW / insTile, sideDepth / insTile),
      metalness: 0.0,
      roughness: 0.95,
      xrayOpacity: 0.22
    });
    const insMats = [insMatX, insMatX, insMatY, insMatY, insMatZ, insMatZ];
    const insGeo = new THREE.BoxGeometry(slabW, insT, sideDepth);
    const insF = new THREE.Mesh(insGeo, insMats);
    insF.position.set(0, halfH - insT / 2, runnerHalfZ + sideDepth / 2);
    const insB = new THREE.Mesh(insGeo, insMats);
    insB.position.set(0, halfH - insT / 2, -(runnerHalfZ + sideDepth / 2));
    slabGroup.add(insF, insB);
  }

  // Understated hairline drafting break lines (recedes visually so upper/lower details own focus)
  const zLineF = totalWallHalfZ + 0.025;
  const zLineB = -(totalWallHalfZ + 0.025);
  slabGroup.add(
    createSubtleBreakLine(gapHalf - 0.015, zLineF, W),
    createSubtleBreakLine(-gapHalf + 0.015, zLineF, W),
    createSubtleBreakLine(gapHalf - 0.015, zLineB, W),
    createSubtleBreakLine(-gapHalf + 0.015, zLineB, W)
  );
  // Subtle translucent section-cut whisper band + quiet "— 中略 —" note tucked on far left margin
  const cutNote = createQuietBreakNote();
  cutNote.position.set(0, 0, zLineF + 0.04);
  slabGroup.add(cutNote);
  registerPart('slab', slabGroup);

  // 2. Upper Runner & Concrete Pins (WR-xx 深溝 40mm) + Left-Top Functional Callout
  const topMat = makeMat('top-runner', { realColor: 0xcbd5e1, metalness: 0.74, roughness: 0.30 });
  const pinMat = createSmartMaterial('bolt', 0xf43f5e, { realColor: 0xe11d48, metalness: 0.78, roughness: 0.28 });
  const topRunnerGroup = buildRunnerGroup(halfH, topFlange, true, topMat, pinMat);
  topRunnerGroup.add(createCallout(
    new THREE.Vector3(-W / 2 + 120 * MM, halfH - 0.02, 0.02),
    new THREE.Vector3(-W / 2 - 0.32, halfH + 0.16, 0.08),
    '上端ランナー固定',
    hasTopIns ? `WR-${depthMm} 断熱欠き込み・直打ち@900` : `WR-${depthMm} 深溝40mm・直打ち@900`,
    '#f59e0b'
  ));
  registerPart('top-runner', topRunnerGroup);

  // 3. Lower Runner & Drive Pins (WR-xx 標準 30mm + Side Drilling Screws) + Left-Bottom Callout
  const botMat = makeMat('bottom-runner', { realColor: 0x94a3b8, metalness: 0.74, roughness: 0.32 });
  const botRunnerGroup = buildRunnerGroup(-halfH, botFlange, false, botMat, pinMat);
  const screwGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.038, 8);
  screwGeo.rotateX(Math.PI / 2);
  studXs.forEach(function (sx) {
    const scF = new THREE.Mesh(screwGeo, pinMat); scF.position.set(sx + studFlangeW * 0.45, -halfH + botFlange * 0.5, D / 2 + t + 0.009);
    const scB = new THREE.Mesh(screwGeo, pinMat); scB.position.set(sx + studFlangeW * 0.45, -halfH + botFlange * 0.5, -(D / 2 + t + 0.009));
    botRunnerGroup.add(scF, scB);
  });
  botRunnerGroup.add(createCallout(
    new THREE.Vector3(studXs[0] + studFlangeW * 0.45, -halfH + botFlange * 0.5, D / 2 + t + 0.02),
    new THREE.Vector3(-W / 2 - 0.32, -halfH - 0.08, 0.12),
    '下端剛固定（着座）',
    `WR-${depthMm} 標準30mm＋側面ビス＋ピン`,
    '#22c55e'
  ));
  registerPart('bottom-runner', botRunnerGroup);

  // 4. Vertical C-Channel Studs + Visible 10mm Deflection Clearance Indicator (↕ 10mm 逃げ)
  const studGroup = new THREE.Group();
  const studMat = makeMat('studs', { realColor: 0xdbeafe, metalness: 0.76, roughness: 0.28 });
  const studTopY = halfH - t - topGap;
  const studBotY = -halfH + t;

  studXs.forEach(function (sx) {
    studGroup.add(buildStudSegment(sx, gapHalf, studTopY, studMat, null));
    studGroup.add(buildStudSegment(sx, studBotY, -gapHalf, studMat, braceY));
  });

  // Translucent amber clearance shim visual inside the 10mm top gap of the exposed left stud
  // Makes the 10mm deflection allowance self-evident without reading text!
  const gapGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.42,
    clippingPlanes: [clipPlane]
  });
  const gapViz = new THREE.Mesh(new THREE.BoxGeometry(studFlangeW, topGap, D * 0.85), gapGlowMat);
  gapViz.position.set(studXs[0] + studFlangeW / 2 - t / 2, halfH - t - topGap / 2, 0);
  studGroup.add(gapViz);

  studGroup.add(createCallout(
    new THREE.Vector3(studXs[0], halfH - t - topGap / 2, D / 2 + 0.01),
    new THREE.Vector3(-W / 2 - 0.32, halfH - 0.48, 0.12),
    '↕ 上端 10mm 逃げ',
    `WS-${depthMm} 無ビス差込（たわみ吸収）`,
    '#38bdf8'
  ));
  registerPart('studs', studGroup);

  // 5. Horizontal Bracing Channel (C-19×10×1.2, U-opening UP) + Amber Spacer Clamps + Callout
  const braceGroup = new THREE.Group();
  const braceMat = makeMat('bracing', { realColor: 0x475569, metalness: 0.78, roughness: 0.32 });
  const clipMat = createSmartMaterial('diaphragm', 0xd97706, { realColor: 0xd97706, metalness: 0.72, roughness: 0.30 });
  const bLen = W;
  const bt = 0.008;

  const bBotWeb = new THREE.Mesh(new THREE.BoxGeometry(bLen, bt, braceH), braceMat);
  bBotWeb.position.set(0, braceY - braceW / 2 + bt / 2, 0);
  const bFrontFlg = new THREE.Mesh(new THREE.BoxGeometry(bLen, braceW, bt), braceMat);
  bFrontFlg.position.set(0, braceY, braceH / 2 - bt / 2);
  const bBackFlg = new THREE.Mesh(new THREE.BoxGeometry(bLen, braceW, bt), braceMat);
  bBackFlg.position.set(0, braceY, -(braceH / 2 - bt / 2));
  braceGroup.add(bBotWeb, bFrontFlg, bBackFlg);

  studXs.forEach(function (sx) {
    const spUnit = new THREE.Group();
    spUnit.position.set(sx, braceY, 0);
    const saddleL = new THREE.Mesh(new THREE.BoxGeometry(0.012, holeH + 0.036, holeD + 0.026), clipMat);
    saddleL.position.set(-0.014, 0, 0);
    const saddleR = new THREE.Mesh(new THREE.BoxGeometry(0.012, holeH + 0.036, holeD + 0.026), clipMat);
    saddleR.position.set(0.014, 0, 0);
    const clawTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.014, braceH + 0.018), clipMat);
    clawTop.position.set(0.004, braceW / 2 + 0.010, 0);
    const clawBot = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.014, braceH + 0.018), clipMat);
    clawBot.position.set(0.004, -braceW / 2 - 0.010, 0);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.044, holeH + 0.02, 0.012), clipMat);
    bridge.position.set(0.012, 0, holeD / 2 + 0.012);
    spUnit.add(saddleL, saddleR, clawTop, clawBot, bridge);
    braceGroup.add(spUnit);
  });

  braceGroup.add(createCallout(
    new THREE.Vector3(studXs[0] + 0.01, braceY, holeD / 2 + 0.02),
    new THREE.Vector3(-W / 2 - 0.32, braceY + 0.05, 0.14),
    '貫通振れ止め＋金具',
    'C-19×10 貫通孔＋スペーサー挟込',
    '#f97316'
  ));
  registerPart('bracing', braceGroup);

  // 6. Double-Layer Staggered PB + Drywall Screws + 廻縁［縁ビ/塩ビ］+ Baseboard + Right Callouts
  const boardGroup = new THREE.Group();
  const baseBoardMat = makeMat('board', { realColor: 0xd6c3a5, metalness: 0.03, roughness: 0.88 }); // 下張り: warm kraft beige
  const finishBoardMat = createSmartMaterial('generic', 0x38bdf8, { realColor: 0xf4f4f5, metalness: 0.03, roughness: 0.82 }); // 上張り: crisp white
  const seamMat = createSmartMaterial('generic', 0x475569, { realColor: 0x64748b, roughness: 0.9 });
  const boardScrewMat = createSmartMaterial('bolt', 0x334155, { realColor: 0x334155, metalness: 0.65, roughness: 0.4 });
  const sealMat = createSmartMaterial('generic', 0xfbbf24, { realColor: 0xe2e8f0, roughness: 0.55 });
  const trimMat = createSmartMaterial('diaphragm', 0x94a3b8, { realColor: 0xcbd5e1, metalness: 0.78, roughness: 0.28 });
  const pvcMoldingMat = createSmartMaterial('generic', 0x2dd4bf, { realColor: 0xf8fafc, metalness: 0.06, roughness: 0.32 });
  const baseboardMat = createSmartMaterial('generic', 0x1e293b, { realColor: 0x334155, metalness: 0.08, roughness: 0.72 });

  const zF1 = D / 2 + t + boardT / 2 + 0.002;
  const zF2 = zF1 + boardT + 0.002;
  const zB1 = -(D / 2 + t + boardT / 2 + 0.002);
  const zB2 = zB1 - boardT - 0.002;

  const topCeilingY = hasTopIns ? (halfH - insT) : halfH;
  const topSealH = hasTopIns ? (8 * MM) : topBoardGap;
  const topBoardLimit = topCeilingY - topSealH;
  const loBot = -halfH + botBoardGap;

  const pbScrewGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.008, 8);
  pbScrewGeo.rotateX(Math.PI / 2);

  function addBoardPanel(xStart, xEnd, yBot, yTop, zPos, mat, seamX, addScrews) {
    const pw = xEnd - xStart;
    const ph = yTop - yBot;
    if (pw <= 0.01 || ph <= 0.01) return;
    const cx = (xStart + xEnd) / 2;
    const cy = (yBot + yTop) / 2;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, boardT), mat);
    mesh.position.set(cx, cy, zPos);
    boardGroup.add(mesh);

    if (typeof seamX === 'number' && seamX > xStart + 0.02 && seamX < xEnd - 0.02) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, ph + 0.002, boardT + 0.004), seamMat);
      seam.position.set(seamX, cy, zPos);
      boardGroup.add(seam);
      // Visible staggered drywall screw dots flanking the vertical joint seam
      if (addScrews) {
        for (let sy = yBot + 0.14; sy < yTop - 0.10; sy += 0.32) {
          const sL = new THREE.Mesh(pbScrewGeo, boardScrewMat);
          sL.position.set(seamX - 0.045, sy, zPos + boardT / 2 + 0.002);
          const sR = new THREE.Mesh(pbScrewGeo, boardScrewMat);
          sR.position.set(seamX + 0.045, sy, zPos + boardT / 2 + 0.002);
          boardGroup.add(sL, sR);
        }
      }
    }
  }

  const f1Start = -0.32;
  const f2Start = 0.24;
  const rightEdge = W / 2;
  const leftEdge = -W / 2;

  // Front stepped cutaway with staggered seams + drywall screws
  addBoardPanel(f1Start, rightEdge, gapHalf, topBoardLimit, zF1, baseBoardMat, 0, true);
  addBoardPanel(f1Start, rightEdge, loBot, -gapHalf, zF1, baseBoardMat, 0, true);
  addBoardPanel(f2Start, rightEdge, gapHalf, topBoardLimit, zF2, finishBoardMat, pitch, true);
  addBoardPanel(f2Start, rightEdge, loBot, -gapHalf, zF2, finishBoardMat, pitch, true);

  // Back full 2-layer staggered boards
  addBoardPanel(leftEdge, rightEdge, gapHalf, topBoardLimit, zB1, baseBoardMat, 0, false);
  addBoardPanel(leftEdge, rightEdge, loBot, -gapHalf, zB1, baseBoardMat, 0, false);
  addBoardPanel(leftEdge, rightEdge, gapHalf, topBoardLimit, zB2, finishBoardMat, -pitch, false);
  addBoardPanel(leftEdge, rightEdge, loBot, -gapHalf, zB2, finishBoardMat, -pitch, false);

  // Top Sealant + Optional Insulation L-Trim + 廻縁［縁ビ/塩ビ PVC］
  const topSealY = topBoardLimit + topSealH / 2;
  const addSealBar = function (xStart, xEnd, yPos, h, zPos, depth) {
    const w = xEnd - xStart;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), sealMat);
    bar.position.set((xStart + xEnd) / 2, yPos, zPos);
    boardGroup.add(bar);
  };
  addSealBar(f1Start, rightEdge, topSealY, topSealH, zF1, boardT * 0.88);
  addSealBar(f2Start, rightEdge, topSealY, topSealH, zF2, boardT * 0.88);
  addSealBar(leftEdge, rightEdge, topSealY, topSealH, (zB1 + zB2) / 2, boardT * 1.9);

  if (hasTopIns) {
    const trimH = 14 * MM;
    const trimW = 12 * MM;
    const addLTrim = function (xStart, xEnd, zFace, sign) {
      const w = xEnd - xStart;
      const cx = (xStart + xEnd) / 2;
      const legV = new THREE.Mesh(new THREE.BoxGeometry(w, trimH, 0.007), trimMat);
      legV.position.set(cx, topCeilingY - trimH / 2, zFace + sign * 0.004);
      const legH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.007, trimW), trimMat);
      legH.position.set(cx, topCeilingY - 0.0035, zFace + sign * (trimW / 2));
      boardGroup.add(legV, legH);
    };
    addLTrim(f2Start, rightEdge, zF2 + boardT / 2, 1);
    addLTrim(leftEdge, rightEdge, zB2 - boardT / 2, -1);
  }

  function addPvcMolding(xStart, xEnd, zWallFace, sign) {
    const w = xEnd - xStart;
    const cx = (xStart + xEnd) / 2;
    const moldH = 20 * MM;
    const moldD = 16 * MM;
    const wallLeg = new THREE.Mesh(new THREE.BoxGeometry(w, moldH, 5 * MM), pvcMoldingMat);
    wallLeg.position.set(cx, topCeilingY - moldH / 2, zWallFace + sign * (2.5 * MM + 0.002));
    const ceilLeg = new THREE.Mesh(new THREE.BoxGeometry(w, 6 * MM, moldD), pvcMoldingMat);
    ceilLeg.position.set(cx, topCeilingY - 3 * MM, zWallFace + sign * (moldD / 2 + 0.002));
    const coveCore = new THREE.Mesh(new THREE.BoxGeometry(w, 12 * MM, 10 * MM), pvcMoldingMat);
    coveCore.position.set(cx, topCeilingY - 7 * MM, zWallFace + sign * (6 * MM + 0.002));
    boardGroup.add(wallLeg, ceilLeg, coveCore);
  }
  const finishTrimStart = f2Start + 0.22;
  addPvcMolding(finishTrimStart, rightEdge, zF2 + boardT / 2, 1);
  addPvcMolding(leftEdge, rightEdge, zB2 - boardT / 2, -1);

  // Bottom RC Joint Sealant + Soft Baseboard (H=60mm)
  const botSealY = -halfH + botBoardGap / 2;
  addSealBar(f1Start, rightEdge, botSealY, botBoardGap * 0.9, zF1, boardT * 0.88);
  addSealBar(f2Start, rightEdge, botSealY, botBoardGap * 0.9, zF2, boardT * 0.88);
  addSealBar(leftEdge, rightEdge, botSealY, botBoardGap * 0.9, (zB1 + zB2) / 2, boardT * 1.9);

  const bbH = 60 * MM;
  const bbT = 0.012;
  const bbFront = new THREE.Mesh(new THREE.BoxGeometry(rightEdge - finishTrimStart, bbH, bbT), baseboardMat);
  bbFront.position.set((finishTrimStart + rightEdge) / 2, -halfH + bbH / 2, zF2 + boardT / 2 + bbT / 2);
  const bbBack = new THREE.Mesh(new THREE.BoxGeometry(W, bbH, bbT), baseboardMat);
  bbBack.position.set(0, -halfH + bbH / 2, zB2 - boardT / 2 - bbT / 2);
  boardGroup.add(bbFront, bbBack);

  // Right-side Functional Callouts (Finish & Joint Story)
  boardGroup.add(createCallout(
    new THREE.Vector3(rightEdge - 0.14, topCeilingY - 0.03, zF2 + boardT / 2 + 0.04),
    new THREE.Vector3(rightEdge + 0.30, topCeilingY + 0.06, zF2 + 0.08),
    hasTopIns ? '断熱境界＋廻縁［縁ビ］' : '天井廻縁［縁ビ/塩ビ］',
    hasTopIns ? 'XPS t=35 境界シール＋PVC見切' : '塩化ビニル製＋10mm逃げシール',
    '#2dd4bf'
  ));
  boardGroup.add(createCallout(
    new THREE.Vector3(f2Start + 0.08, 0.56, zF2 + boardT / 2),
    new THREE.Vector3(rightEdge + 0.30, 0.52, zF2 + 0.08),
    '2重張り錯縫（目地ずらし）',
    'PB 12.5+12.5mm（下張り・上張り）',
    '#a78bfa'
  ));
  boardGroup.add(createCallout(
    new THREE.Vector3(rightEdge - 0.16, -halfH + bbH * 0.55, zF2 + boardT / 2 + bbT),
    new THREE.Vector3(rightEdge + 0.30, -halfH + 0.08, zF2 + 0.08),
    '下端防湿＋ソフト巾木',
    '10mm浮かし＋シール＋巾木H60',
    '#64748b'
  ));

  registerPart('board', boardGroup);

  // NG Visual Overlay
  const ngVisualGroup = new THREE.Group();
  const ngMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.48,
    transparent: true,
    opacity: 0.78,
    clippingPlanes: [clipPlane]
  });
  studXs.forEach(function (sx) {
    const warn = new THREE.Mesh(new THREE.BoxGeometry(studFlangeW + 0.08, topFlange + 0.05, D + 0.10), ngMat);
    warn.position.set(sx + studFlangeW * 0.4, halfH - topFlange / 2, 0);
    ngVisualGroup.add(warn);
  });
  return ngVisualGroup;
}

// --- 2D CAD Architectural Section Drawing (LGS 間仕切り壁 上下固定納まり断面図) ---
export function build2DSection({ model, spec }) {
  const depthMm = spec.depthMm || 65;
  const boardMm = spec.boardMm || 12.5;
  const hasIns = Boolean(spec.hasTopInsulation);
  const totalWallMm = depthMm + boardMm * 4; // 2 layers each side = +50mm

  const k = 1.05; // 1mm = 1.05px horizontally for crisp LGS wall detail
  const cx = 440;
  const studW = depthMm * k;
  const pb1W = boardMm * k;
  const xStudL = cx - studW / 2;
  const xStudR = cx + studW / 2;
  const xWallL = xStudL - pb1W * 2;
  const xWallR = xStudR + pb1W * 2;

  const yTopSlab0 = 75;
  const yTopSlab1 = 155;
  const insH = hasIns ? 34 : 0;
  const yRunTop = yTopSlab1 + insH;
  const yBotSlab0 = 545;
  const yBotSlab1 = 620;
  const runH = 34;

  function dimH(x1, x2, y, text, ey1, ey2) {
    const mid = (x1 + x2) / 2;
    let s = '';
    if (ey1 !== undefined) s += `<line x1="${x1}" y1="${ey1}" x2="${x1}" y2="${y - 5}" stroke="#64748b" stroke-width="0.75"/>`;
    if (ey2 !== undefined) s += `<line x1="${x2}" y1="${ey2}" x2="${x2}" y2="${y - 5}" stroke="#64748b" stroke-width="0.75"/>`;
    s += `<line x1="${x1 - 4}" y1="${y}" x2="${x2 + 4}" y2="${y}" stroke="#334155" stroke-width="0.9"/>`;
    s += `<line x1="${x1 - 3}" y1="${y + 3}" x2="${x1 + 3}" y2="${y - 3}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<line x1="${x2 - 3}" y1="${y + 3}" x2="${x2 + 3}" y2="${y - 3}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<text x="${mid}" y="${y - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="600" fill="#0f172a">${text}</text>`;
    return s;
  }
  function dimV(x, y1, y2, text, ex1, ex2, side = 'left') {
    const mid = (y1 + y2) / 2;
    const d = side === 'left' ? -1 : 1;
    let s = '';
    if (ex1 !== undefined) s += `<line x1="${ex1}" y1="${y1}" x2="${x + d * 5}" y2="${y1}" stroke="#64748b" stroke-width="0.75"/>`;
    if (ex2 !== undefined) s += `<line x1="${ex2}" y1="${y2}" x2="${x + d * 5}" y2="${y2}" stroke="#64748b" stroke-width="0.75"/>`;
    s += `<line x1="${x}" y1="${y1 - 4}" x2="${x}" y2="${y2 + 4}" stroke="#334155" stroke-width="0.9"/>`;
    s += `<line x1="${x - 3}" y1="${y1 + 3}" x2="${x + 3}" y2="${y1 - 3}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<line x1="${x - 3}" y1="${y2 + 3}" x2="${x + 3}" y2="${y2 - 3}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<text x="${x + (side === 'left' ? -7 : 7)}" y="${mid + 4}" text-anchor="${side === 'left' ? 'end' : 'start'}" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="600" fill="#0f172a">${text}</text>`;
    return s;
  }
  function levelMark(x, y, txt, datumX) {
    return `
      <line x1="${x}" y1="${y}" x2="${datumX}" y2="${y}" stroke="#0284c7" stroke-width="0.85" stroke-dasharray="6 3"/>
      <polygon points="${x},${y} ${x - 6},${y - 9} ${x + 6},${y - 9}" fill="#ffffff" stroke="#0f172a" stroke-width="1.2"/>
      <polygon points="${x},${y} ${x},${y - 9} ${x + 6},${y - 9}" fill="#0f172a"/>
      <line x1="${x - 6}" y1="${y - 9}" x2="${x - 84}" y2="${y - 9}" stroke="#0f172a" stroke-width="1.0"/>
      <text x="${x - 10}" y="${y - 12}" text-anchor="end" font-family="JetBrains Mono, Noto Sans JP, sans-serif" font-size="10" font-weight="700" fill="#0f172a">${txt}</text>`;
  }
  function callout(ax, ay, bx, by, cx2, title, sub, col = '#0f172a') {
    const r = cx2 >= bx;
    return `<g><circle cx="${ax}" cy="${ay}" r="2.5" fill="${col}"/><polyline points="${ax},${ay} ${bx},${by} ${cx2},${by}" fill="none" stroke="${col}" stroke-width="0.95"/>
      <text x="${r ? bx + 5 : bx - 5}" y="${by - 4}" text-anchor="${r ? 'start' : 'end'}" font-family="Noto Sans JP, Noto Sans SC, sans-serif" font-size="11" font-weight="700" fill="${col}">${title}</text>
      ${sub ? `<text x="${r ? bx + 5 : bx - 5}" y="${by + 11}" text-anchor="${r ? 'start' : 'end'}" font-family="JetBrains Mono, Noto Sans JP, sans-serif" font-size="9.5" fill="#475569">${sub}</text>` : ''}</g>`;
  }

  return `
<svg viewBox="0 0 940 680" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" class="block select-none">
  <defs>
    <pattern id="i02-rc-triple" patternUnits="userSpaceOnUse" width="54" height="54">
      <g stroke="#334155" stroke-width="1.15" opacity="0.72">
        <path d="M -10,54 L 54,-10 M -10,0 L 0,-10 M 44,54 L 54,44"/>
        <path d="M -5,54 L 54,-5 M -5,0 L 0,-5 M 49,54 L 54,49"/>
        <path d="M 0,54 L 54,0"/>
      </g>
    </pattern>
    <!-- Permanent Rule: Insulation = Color 9 Gray (#C0C0C0) 45°x45° X-Cross Hatch -->
    <pattern id="i02-ins-x" patternUnits="userSpaceOnUse" width="16" height="16">
      <rect width="16" height="16" fill="#d4d4d8"/>
      <path d="M 0,0 L 16,16 M 16,0 L 0,16" stroke="#71717a" stroke-width="0.95"/>
    </pattern>
    <pattern id="i02-pb" patternUnits="userSpaceOnUse" width="12" height="12">
      <rect width="12" height="12" fill="#f8fafc"/>
      <circle cx="3" cy="4" r="0.7" fill="#94a3b8"/>
      <circle cx="9" cy="10" r="0.7" fill="#94a3b8"/>
    </pattern>
  </defs>

  <rect x="0" y="0" width="940" height="680" fill="#f8fafc"/>
  <rect x="10" y="10" width="920" height="660" fill="none" stroke="#cbd5e1" stroke-width="1.2"/>

  <!-- Room A / Room B Labels -->
  <g transform="translate(220, 290)"><rect width="74" height="24" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1"/><text x="37" y="16" text-anchor="middle" font-family="Noto Sans JP, sans-serif" font-size="11" font-weight="700" fill="#0369a1">居室 A</text></g>
  <g transform="translate(585, 290)"><rect width="74" height="24" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="1"/><text x="37" y="16" text-anchor="middle" font-family="Noto Sans JP, sans-serif" font-size="11" font-weight="700" fill="#b45309">居室 B</text></g>

  <!-- Upper RC Slab (t=150) -->
  <rect x="210" y="${yTopSlab0}" width="460" height="${yTopSlab1 - yTopSlab0}" fill="#f1f5f9"/>
  <rect x="210" y="${yTopSlab0}" width="460" height="${yTopSlab1 - yTopSlab0}" fill="url(#i02-rc-triple)"/>
  <line x1="210" y1="${yTopSlab0}" x2="670" y2="${yTopSlab0}" stroke="#0f172a" stroke-width="2.2"/>
  <line x1="210" y1="${yTopSlab1}" x2="670" y2="${yTopSlab1}" stroke="#0f172a" stroke-width="2.2"/>

  <!-- Optional Top Slab Insulation t=35 (Color 9 Gray X-Cross Hatch) -->
  ${hasIns ? `<rect x="210" y="${yTopSlab1}" width="460" height="${insH}" fill="url(#i02-ins-x)" stroke="#475569" stroke-width="1.3"/>` : ''}

  <!-- Lower RC Slab -->
  <rect x="210" y="${yBotSlab0}" width="460" height="${yBotSlab1 - yBotSlab0}" fill="#f1f5f9"/>
  <rect x="210" y="${yBotSlab0}" width="460" height="${yBotSlab1 - yBotSlab0}" fill="url(#i02-rc-triple)"/>
  <line x1="210" y1="${yBotSlab0}" x2="670" y2="${yBotSlab0}" stroke="#0f172a" stroke-width="2.2"/>
  <line x1="210" y1="${yBotSlab1}" x2="670" y2="${yBotSlab1}" stroke="#0f172a" stroke-width="2.2"/>

  <!-- Wall Centerline (一点鎖線) -->
  <line x1="${cx}" y1="45" x2="${cx}" y2="645" stroke="#0284c7" stroke-width="0.9" stroke-dasharray="14 4 2.5 4"/>

  <!-- Upper & Lower Runners (WR-65/90/100) + Concrete Pins -->
  <path d="M ${xStudL},${yRunTop + runH} L ${xStudL},${yRunTop} L ${xStudR},${yRunTop} L ${xStudR},${yRunTop + runH}" fill="none" stroke="#0369a1" stroke-width="2.6"/>
  <path d="M ${xStudL},${yBotSlab0 - runH} L ${xStudL},${yBotSlab0} L ${xStudR},${yBotSlab0} L ${xStudR},${yBotSlab0 - runH}" fill="none" stroke="#0369a1" stroke-width="2.6"/>
  <!-- Concrete Anchor Pins -->
  <line x1="${cx}" y1="${yRunTop + 3}" x2="${cx}" y2="${yTopSlab1 - 14}" stroke="#0f172a" stroke-width="2.2"/>
  <line x1="${cx}" y1="${yBotSlab0 - 3}" x2="${cx}" y2="${yBotSlab0 + 18}" stroke="#0f172a" stroke-width="2.2"/>

  <!-- Vertical LGS Stud (WS-65/90/100) + Horizontal Bracing Channel (振れ止め C-19x10) -->
  <rect x="${xStudL + 2}" y="${yRunTop + 2}" width="${studW - 4}" height="${yBotSlab0 - yRunTop - 4}" fill="#e0f2fe" fill-opacity="0.35" stroke="#0284c7" stroke-width="1.6"/>
  <rect x="${xStudL + 8}" y="340" width="${studW - 16}" height="18" fill="#cbd5e1" stroke="#334155" stroke-width="1.3"/>

  <!-- Double-Layer PB 12.5x2 Each Side -->
  <rect x="${xWallL}" y="${yRunTop + 3}" width="${pb1W}" height="${yBotSlab0 - yRunTop - 8}" fill="url(#i02-pb)" stroke="#0f172a" stroke-width="1.5"/>
  <rect x="${xWallL + pb1W}" y="${yRunTop + 3}" width="${pb1W}" height="${yBotSlab0 - yRunTop - 8}" fill="url(#i02-pb)" stroke="#334155" stroke-width="1.2"/>
  <rect x="${xStudR}" y="${yRunTop + 3}" width="${pb1W}" height="${yBotSlab0 - yRunTop - 8}" fill="url(#i02-pb)" stroke="#334155" stroke-width="1.2"/>
  <rect x="${xStudR + pb1W}" y="${yRunTop + 3}" width="${pb1W}" height="${yBotSlab0 - yRunTop - 8}" fill="url(#i02-pb)" stroke="#0f172a" stroke-width="1.5"/>

  <!-- Top PVC Edge Trim (縁ビ・塩ビ廻縁) & Bottom Soft Baseboard (ソフト巾木 H=60) -->
  <rect x="${xWallL - 8}" y="${yRunTop}" width="8" height="14" fill="#38bdf8" stroke="#0f172a" stroke-width="1.2"/>
  <rect x="${xWallR}" y="${yRunTop}" width="8" height="14" fill="#38bdf8" stroke="#0f172a" stroke-width="1.2"/>
  <rect x="${xWallL - 5}" y="${yBotSlab0 - 52}" width="5" height="52" fill="#475569" stroke="#0f172a" stroke-width="1.2"/>
  <rect x="${xWallR}" y="${yBotSlab0 - 52}" width="5" height="52" fill="#475569" stroke="#0f172a" stroke-width="1.2"/>

  <!-- Levels & Dimensions -->
  ${levelMark(115, yTopSlab1, '上階スラブ下端', 206)}
  ${levelMark(115, yBotSlab0, 'FL ±0 (SL ±0)', 206)}
  ${dimH(xWallL, xStudL, 54, '25', yRunTop, yRunTop)}
  ${dimH(xStudL, xStudR, 54, String(depthMm), yRunTop, yRunTop)}
  ${dimH(xStudR, xWallR, 54, '25', yRunTop, yRunTop)}
  ${dimH(xWallL, xWallR, 30, `壁総厚 ${totalWallMm}`, 54, 54)}
  ${hasIns ? dimV(172, yTopSlab1, yRunTop, '35', 210, 210, 'left') : ''}
  ${dimV(172, yBotSlab0 - 52, yBotSlab0, '60', xWallL - 5, 210, 'left')}

  <!-- Callouts -->
  ${hasIns ? callout(560, yTopSlab1 + insH / 2, 695, 165, 912, 'スラブ下断熱材 t=35', 'Color 9 灰45°×45° Xハッチ（貫通ピン留め）', '#475569') : ''}
  ${callout(xWallR + 4, yRunTop + 7, 695, 222, 912, '縁ビ（塩ビ廻縁）', 'PB上端逃げ 3mm 吸収・見切り', '#0284c7')}
  ${callout(cx, 349, 695, 345, 912, `LGS-${depthMm}形 + 振れ止め`, `WS-${depthMm} @303 + C-19×10 振れ止め`, '#0369a1')}
  ${callout(xWallR - pb1W * 0.5, 420, 695, 425, 912, '石膏ボード PB 12.5×2', '両面2重張り（千鳥・錯縫張り）', '#0f172a')}
  ${callout(xWallR + 2, yBotSlab0 - 26, 695, 510, 912, 'ソフト巾木 H=60', '床スラブ際ボード逃げ 5mm カバー', '#475569')}

  <!-- Title Block -->
  <g transform="translate(675, 598)">
    <rect x="0" y="0" width="245" height="62" fill="#ffffff" stroke="#0f172a" stroke-width="1.2"/>
    <line x1="0" y1="22" x2="245" y2="22" stroke="#cbd5e1" stroke-width="0.9"/>
    <text x="10" y="15" font-family="Noto Sans JP, sans-serif" font-size="11" font-weight="700" fill="#0f172a">I02 LGS 間仕切り壁 断面詳細図</text>
    <text x="10" y="37" font-family="JetBrains Mono, sans-serif" font-size="9.5" fill="#334155">${spec.label} / 総厚${totalWallMm}mm</text>
    <text x="10" y="53" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#64748b">UNIT: mm / SCALE: 1:5 / JASS 26</text>
  </g>
</svg>`;
}
