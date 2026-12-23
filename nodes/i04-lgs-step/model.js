// --- Build Model 4: LGS Partition Wall × RC Floor Step (Two Authentic JASS 26 Patterns) ---
// Pattern 1 ('low'  — 下段定着・ボード通し納まり):
//   - Lower Runner anchored on LOW floor (yLow), back edge offset EXACTLY 25mm from RC step riser.
//   - High-side (-Z) 2-layer PB (12.5+12.5=25mm) slots ALL THE WAY DOWN into the 25mm trench
//     to yLow + 10mm (sitting on bottom moisture sealant on yLow — ZERO floating!),
//     with corner sealant + soft baseboard H=60 on High Floor (yHigh).
// Pattern 2 ('high' — 上段定着・段差立面連続張り):
//   - Lower Runner anchored on HIGH floor (yHigh), front edge flush with RC step riser
//     (pin center >= 35mm back from step corner to prevent RC spalling).
//   - Low-side (+Z) 2-layer PB runs CONTINUOUSLY straight down flush against the RC step riser
//     to yLow + 10mm (+ sealant + baseboard H=60 on yLow — ZERO floating!).
//   - High-side (-Z) 2-layer PB stops cleanly at yHigh + 10mm (+ sealant + baseboard H=60 on yHigh).
// Permanent CAD visual rules:
// - Unified Cut Plane: slabW === W (躯体切断面 ≡ 内装切断面)
// - RC Cut Faces: 45° Triple-Line Wide-Interval Hatch over Color 8 Gray (#808080)
// - RC Non-Cut Faces: Solid Color 8 Gray (#808080)
export function buildModel({ model, spec, createSmartMaterial, registerPart, clipPlane }) {
  const MM = 0.0036;
  const isHigh = spec.placement === 'high';
  const depthMm = spec.depthMm || 65;
  const stepMm = spec.stepMm || 100;
  const boardMm = spec.boardMm || 12.5;

  const D = depthMm * MM;
  const stepH = stepMm * MM;
  const boardT = boardMm * MM;    // 12.5mm -> 2 layers = 25mm
  const stepOffset = 25 * MM;     // Exact 25mm slot for Pattern 1 (PB 12.5×2)
  const t = 0.009;
  const topFlange = 40 * MM;
  const botFlange = 30 * MM;
  const studFlangeW = 45 * MM;
  const studLipH = 10 * MM;
  const topGap = 10 * MM;
  const botBoardGap = 10 * MM;
  const topBoardGap = 10 * MM;
  const braceH = 19 * MM;
  const braceW = 10 * MM;
  const holeH = 28 * MM;
  const holeD = 22 * MM;

  const pitch = 303 * MM;
  const studXs = [-pitch, 0, pitch];
  const W = 960 * MM;
  const leftEdge = -W / 2;
  const rightEdge = W / 2;

  const H = 2.90;
  const halfH = H / 2;
  const gapHalf = 0.14;
  const yLow = -halfH;
  const yHigh = yLow + stepH;
  const yRunnerBot = isHigh ? yHigh : yLow;
  const braceY = yHigh + 0.42;

  // Exact Z coordinates (LGS centered at z = 0):
  // - Pattern 1 ('low'):  RC step riser sits 25mm behind -Z runner edge → zStep = -(runnerHalfZ + 25mm)
  // - Pattern 2 ('high'): RC step riser sits flush with +Z runner front edge → zStep = +runnerHalfZ
  const runnerHalfZ = D / 2 + t;
  const highOverhang = 18 * MM; // 18mm 施工クリアランス (RC躯体不陸逃げ・ランナー前端18mm懸空持出し)
  const zStep = isHigh ? (runnerHalfZ - highOverhang) : -(runnerHalfZ + stepOffset);

  const makeMat = function (id, extra) {
    const p = model.parts.find(function (x) { return x.partId === id; });
    return createSmartMaterial('generic', p.teachColor, Object.assign({ realColor: p.realColor }, extra || {}));
  };

  function createSubtleBreakLine(yBase, zPos, width) {
    const halfW = width / 2 + 0.08;
    const amp = 0.044;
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
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), dotMat);
    dot.position.copy(anchorVec);
    grp.add(dot);

    const elbowX = anchorVec.x + (labelVec.x - anchorVec.x) * 0.42;
    const elbow = new THREE.Vector3(elbowX, labelVec.y, (anchorVec.z + labelVec.z) * 0.5);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([anchorVec.clone(), elbow, labelVec.clone()]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.68 });
    grp.add(new THREE.Line(lineGeo, lineMat));

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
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
    ctx.font = '700 27px "Noto Sans JP", "Noto Sans SC", sans-serif';
    ctx.fillText(title, 40, 56);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 20px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(sub, 40, 94);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    const isLeft = labelVec.x < 0;
    spr.scale.set(1.20, 0.30, 1);
    spr.position.set(labelVec.x + (isLeft ? -0.58 : 0.58), labelVec.y, labelVec.z);
    grp.add(spr);
    return grp;
  }

  function createRCHatchTexture(repeatX, repeatY) {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#111827';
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

  function applyWorldHatchUV(geo, rcTile) {
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      if (nx > 0.5) uv.setXY(i, pz / rcTile, py / rcTile);
      else if (ny > 0.5) uv.setXY(i, pz / rcTile, px / rcTile);
      else uv.setXY(i, px / rcTile, py / rcTile);
    }
    uv.needsUpdate = true;
  }

  function buildRunnerGroup(yPos, flangeH, isTop, mat, pinMat, pinZ) {
    const pz = pinZ || 0;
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
        wMesh.position.set(px, yPos + t + 0.006, pz);
        hMesh.position.set(px, yPos + t + 0.02, pz);
        sMesh.position.set(px, yPos - 0.065, pz);
      }
      grp.add(wMesh, hMesh, sMesh);
    });
    return grp;
  }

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

  // =========================================================================
  // 1. Upper RC Slab & Lower STEPPED RC Slab (Unified Cut Plane: slabW === W)
  // =========================================================================
  const slabGroup = new THREE.Group();
  const totalWallHalfZ = runnerHalfZ + boardT * 2;
  const slabW = W; // Unified cut plane: 躯体切断面 ≡ 内装切断面
  const slabH = 0.28;
  const zBack = -(totalWallHalfZ + 0.56);
  const zFront = totalWallHalfZ + 0.56;
  const slabDepth = zFront - zBack;
  const slabMidZ = (zBack + zFront) / 2;
  const rcTile = 0.42;

  const slabSolidMat = makeMat('slab', { realColor: 0x808080, metalness: 0.0, roughness: 0.95, xrayOpacity: 0.14 });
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
  const slabCutUniversal = makeMat('slab', {
    realColor: 0xffffff,
    map: createRCHatchTexture(1, 1),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.18
  });

  const topSlab = new THREE.Mesh(
    new THREE.BoxGeometry(slabW, slabH, slabDepth),
    [slabCutMatX, slabCutMatX, slabSolidMat, slabSolidMat, slabCutMatZ, slabCutMatZ]
  );
  topSlab.position.set(0, halfH + slabH / 2, slabMidZ);
  slabGroup.add(topSlab);

  // Lower Stepped RC Slab: High Floor (-Z) at yHigh, Low Floor (+Z) at yLow, Step Riser at z = zStep
  const ySlabBot = yLow - slabH;
  const stepShape = new THREE.Shape();
  stepShape.moveTo(-zFront, ySlabBot);
  stepShape.lineTo(-zBack, ySlabBot);
  stepShape.lineTo(-zBack, yHigh);
  stepShape.lineTo(-zStep, yHigh);
  stepShape.lineTo(-zStep, yLow);
  stepShape.lineTo(-zFront, yLow);
  stepShape.closePath();

  const stepGeo = new THREE.ExtrudeGeometry(stepShape, { depth: slabW, bevelEnabled: false });
  applyWorldHatchUV(stepGeo, rcTile);
  stepGeo.rotateY(Math.PI / 2);
  const botSlabMesh = new THREE.Mesh(stepGeo, [slabCutUniversal, slabCutUniversal]);
  botSlabMesh.position.set(-slabW / 2, 0, 0);
  slabGroup.add(botSlabMesh);

  // Solid Color 8 Gray (#808080) non-cut surface caps
  const highDepth = zStep - zBack;
  const lowDepth = zFront - zStep;
  const highTopCap = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.004, 0.006, highDepth - 0.004), slabSolidMat);
  highTopCap.position.set(0, yHigh + 0.001, (zBack + zStep) / 2);
  const lowTopCap = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.004, 0.006, lowDepth - 0.004), slabSolidMat);
  lowTopCap.position.set(0, yLow + 0.001, (zStep + zFront) / 2);
  const stepRiserCap = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.004, stepH - 0.004, 0.006), slabSolidMat);
  stepRiserCap.position.set(0, (yLow + yHigh) / 2, zStep + 0.001);
  slabGroup.add(highTopCap, lowTopCap, stepRiserCap);

  // Middle drafting break lines
  const zLineF = totalWallHalfZ + 0.025;
  const zLineB = -(totalWallHalfZ + 0.025);
  slabGroup.add(
    createSubtleBreakLine(gapHalf - 0.015, zLineF, W),
    createSubtleBreakLine(-gapHalf + 0.015, zLineF, W),
    createSubtleBreakLine(gapHalf - 0.015, zLineB, W),
    createSubtleBreakLine(-gapHalf + 0.015, zLineB, W)
  );
  const cutNote = createQuietBreakNote();
  cutNote.position.set(0, 0, zLineF + 0.04);
  slabGroup.add(cutNote);

  slabGroup.add(createCallout(
    new THREE.Vector3(-W / 2, (yLow + yHigh) / 2, zStep),
    new THREE.Vector3(-W / 2 - 0.34, yLow - 0.24, zStep - 0.14),
    `RC床段差 H=${stepMm}mm`,
    '上段スラブ（奥）／下段スラブ（手前）',
    '#cbd5e1'
  ));
  registerPart('slab', slabGroup);

  // =========================================================================
  // 2. Upper Runner & Concrete Pins (WR-xx 深溝 40mm)
  // =========================================================================
  const topMat = makeMat('top-runner', { realColor: 0xcbd5e1, metalness: 0.74, roughness: 0.30 });
  const pinMat = createSmartMaterial('bolt', 0xf43f5e, { realColor: 0xe11d48, metalness: 0.78, roughness: 0.28 });
  const topRunnerGroup = buildRunnerGroup(halfH, topFlange, true, topMat, pinMat);
  topRunnerGroup.add(createCallout(
    new THREE.Vector3(-W / 2 + 120 * MM, halfH - 0.02, 0.02),
    new THREE.Vector3(-W / 2 - 0.34, halfH + 0.16, 0.08),
    '上端ランナー固定',
    `WR-${depthMm} 深溝40mm・直打ち@900`,
    '#f59e0b'
  ));
  registerPart('top-runner', topRunnerGroup);

  // =========================================================================
  // 3. Lower Runner (Either on LOW floor -25mm OR on HIGH floor with edge clearance)
  // =========================================================================
  const botMat = makeMat('bottom-runner', { realColor: 0x94a3b8, metalness: 0.74, roughness: 0.32 });
  const botRunnerGroup = buildRunnerGroup(yRunnerBot, botFlange, false, botMat, pinMat, isHigh ? -10 * MM : 0);
  const screwGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.038, 8);
  screwGeo.rotateX(Math.PI / 2);
  studXs.forEach(function (sx) {
    const scF = new THREE.Mesh(screwGeo, pinMat);
    scF.position.set(sx + studFlangeW * 0.45, yRunnerBot + botFlange * 0.5, D / 2 + t + 0.009);
    const scB = new THREE.Mesh(screwGeo, pinMat);
    scB.position.set(sx + studFlangeW * 0.45, yRunnerBot + botFlange * 0.5, -(D / 2 + t + 0.009));
    botRunnerGroup.add(scF, scB);
  });

  botRunnerGroup.add(createCallout(
    new THREE.Vector3(studXs[0] + studFlangeW * 0.45, yRunnerBot + botFlange * 0.5, D / 2 + t + 0.02),
    new THREE.Vector3(-W / 2 - 0.34, yRunnerBot + 0.16, 0.14),
    isHigh ? '上段定着＋ランナー18mm持出し' : '下段スラブ定着（段差際 25mm）',
    isHigh ? `WR-${depthMm} 前端18mm懸空・躯体不陸逃げ` : `WR-${depthMm} 下段固定・25mm隙間へPB通し`,
    '#34d399'
  ));
  registerPart('bottom-runner', botRunnerGroup);

  // =========================================================================
  // 4. Vertical C-Channel Studs
  // =========================================================================
  const studGroup = new THREE.Group();
  const studMat = makeMat('studs', { realColor: 0xdbeafe, metalness: 0.76, roughness: 0.28 });
  const studTopY = halfH - t - topGap;
  const studBotY = yRunnerBot + t;

  studXs.forEach(function (sx) {
    studGroup.add(buildStudSegment(sx, gapHalf, studTopY, studMat, null));
    studGroup.add(buildStudSegment(sx, studBotY, -gapHalf, studMat, braceY));
  });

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
    new THREE.Vector3(-W / 2 - 0.34, halfH - 0.42, 0.12),
    '↕ 上端 10mm 逃げ',
    `WS-${depthMm} 無ビス差込（たわみ吸収）`,
    '#38bdf8'
  ));
  registerPart('studs', studGroup);

  // =========================================================================
  // 5. Horizontal Bracing Channel (C-19×10×1.2) + Spacer Clamps
  // =========================================================================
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
    new THREE.Vector3(-W / 2 - 0.34, braceY + 0.05, 0.14),
    '貫通振れ止め＋金具',
    'C-19×10 貫通孔＋スペーサー挟込',
    '#f97316'
  ));
  registerPart('bracing', braceGroup);

  // =========================================================================
  // 6. Double-Layer Staggered PB (ZERO Floating — Authentic Both Patterns!)
  // =========================================================================
  const boardGroup = new THREE.Group();
  const baseBoardMat = makeMat('board', { realColor: 0xd6c3a5, metalness: 0.03, roughness: 0.88 });
  const finishBoardMat = createSmartMaterial('generic', 0x38bdf8, { realColor: 0xf4f4f5, metalness: 0.03, roughness: 0.82 });
  const seamMat = createSmartMaterial('generic', 0x475569, { realColor: 0x64748b, roughness: 0.9 });
  const boardScrewMat = createSmartMaterial('bolt', 0x334155, { realColor: 0x334155, metalness: 0.65, roughness: 0.4 });
  const sealMat = createSmartMaterial('generic', 0xfbbf24, { realColor: 0xe2e8f0, roughness: 0.55 });
  const pvcMoldingMat = createSmartMaterial('generic', 0x2dd4bf, { realColor: 0xf8fafc, metalness: 0.06, roughness: 0.32 });
  const baseboardMat = createSmartMaterial('generic', 0x1e293b, { realColor: 0x334155, metalness: 0.08, roughness: 0.72 });

  const zF1 = runnerHalfZ + boardT / 2;
  const zF2 = runnerHalfZ + boardT * 1.5;
  const zB1 = -(runnerHalfZ + boardT / 2);
  const zB2 = -(runnerHalfZ + boardT * 1.5);

  const topBoardLimit = halfH - topBoardGap;
  // CRITICAL:
  // - Pattern 1 ('low'):  BOTH front (+Z) AND back (-Z) PB run all the way down to yLow + 10mm!
  //                       Back PB (25mm) slots snugly into the 25mm space between runner & RC step riser!
  // - Pattern 2 ('high'): Front (+Z) PB runs down flush against RC step riser to yLow + 10mm!
  //                       Back (-Z) PB rests cleanly above High Floor at yHigh + 10mm!
  const loBotFront = yLow + botBoardGap;
  const loBotBack = isHigh ? (yHigh + botBoardGap) : (yLow + botBoardGap);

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
      if (addScrews) {
        for (let sy = yBot + 0.14; sy < yTop - 0.10; sy += 0.30) {
          const sL = new THREE.Mesh(pbScrewGeo, boardScrewMat);
          sL.position.set(seamX - 0.045, sy, zPos + boardT / 2 + 0.002);
          const sR = new THREE.Mesh(pbScrewGeo, boardScrewMat);
          sR.position.set(seamX + 0.045, sy, zPos + boardT / 2 + 0.002);
          boardGroup.add(sL, sR);
        }
      }
    }
  }

  const f1Start = -0.26;
  const f2Start = 0.28;
  const bStart = leftEdge; // Full unified flush cut plane on -Z side!

  // Front (+Z, Low Floor side) stepped cutaway down to yLow + 10mm
  addBoardPanel(f1Start, rightEdge, gapHalf, topBoardLimit, zF1, baseBoardMat, 0, true);
  addBoardPanel(f1Start, rightEdge, loBotFront, -gapHalf, zF1, baseBoardMat, 0, true);
  addBoardPanel(f2Start, rightEdge, gapHalf, topBoardLimit, zF2, finishBoardMat, pitch, true);
  addBoardPanel(f2Start, rightEdge, loBotFront, -gapHalf, zF2, finishBoardMat, pitch, true);

  // Back (-Z, High Floor side) full 2-layer staggered PB
  addBoardPanel(bStart, rightEdge, gapHalf, topBoardLimit, zB1, baseBoardMat, 0, false);
  addBoardPanel(bStart, rightEdge, loBotBack, -gapHalf, zB1, baseBoardMat, 0, false);
  addBoardPanel(bStart, rightEdge, gapHalf, topBoardLimit, zB2, finishBoardMat, -pitch, false);
  addBoardPanel(bStart, rightEdge, loBotBack, -gapHalf, zB2, finishBoardMat, -pitch, false);

  // Top Sealant + PVC 廻縁［縁ビ/塩ビ］
  const topSealY = topBoardLimit + topBoardGap / 2;
  const addSealBar = function (xStart, xEnd, yPos, h, zPos, depth) {
    const w = xEnd - xStart;
    if (w <= 0.01) return;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), sealMat);
    bar.position.set((xStart + xEnd) / 2, yPos, zPos);
    boardGroup.add(bar);
  };
  addSealBar(f1Start, rightEdge, topSealY, topBoardGap, zF1, boardT * 0.88);
  addSealBar(f2Start, rightEdge, topSealY, topBoardGap, zF2, boardT * 0.88);
  addSealBar(bStart, rightEdge, topSealY, topBoardGap, (zB1 + zB2) / 2, boardT * 1.9);

  function addPvcMolding(xStart, xEnd, zWallFace, sign) {
    const w = xEnd - xStart;
    const cx = (xStart + xEnd) / 2;
    const moldH = 20 * MM;
    const moldD = 16 * MM;
    const wallLeg = new THREE.Mesh(new THREE.BoxGeometry(w, moldH, 5 * MM), pvcMoldingMat);
    wallLeg.position.set(cx, halfH - moldH / 2, zWallFace + sign * (2.5 * MM + 0.002));
    const ceilLeg = new THREE.Mesh(new THREE.BoxGeometry(w, 6 * MM, moldD), pvcMoldingMat);
    ceilLeg.position.set(cx, halfH - 3 * MM, zWallFace + sign * (moldD / 2 + 0.002));
    const coveCore = new THREE.Mesh(new THREE.BoxGeometry(w, 12 * MM, 10 * MM), pvcMoldingMat);
    coveCore.position.set(cx, halfH - 7 * MM, zWallFace + sign * (6 * MM + 0.002));
    boardGroup.add(wallLeg, ceilLeg, coveCore);
  }
  const finishTrimStart = f2Start + 0.20;
  addPvcMolding(finishTrimStart, rightEdge, zF2 + boardT / 2, 1);
  addPvcMolding(bStart, rightEdge, zB2 - boardT / 2, -1);

  // Bottom Moisture Sealants (ALWAYS resting directly on solid RC slab!) + Soft Baseboards H=60
  addSealBar(f1Start, rightEdge, yLow + botBoardGap / 2, botBoardGap * 0.9, zF1, boardT * 0.88);
  addSealBar(f2Start, rightEdge, yLow + botBoardGap / 2, botBoardGap * 0.9, zF2, boardT * 0.88);
  if (isHigh) {
    // Pattern 2 ('high'): Back PB rests on yHigh + 10mm sealant directly on High RC slab!
    addSealBar(bStart, rightEdge, yHigh + botBoardGap / 2, botBoardGap * 0.9, (zB1 + zB2) / 2, boardT * 1.9);
  } else {
    // Pattern 1 ('low'): Back PB drops into the 25mm slot all the way to yLow + 10mm sealant on Low RC slab!
    addSealBar(bStart, rightEdge, yLow + botBoardGap / 2, botBoardGap * 0.9, (zB1 + zB2) / 2, boardT * 1.9);
  }

  const bbH = 60 * MM;
  const bbT = 0.012;
  const bbFront = new THREE.Mesh(new THREE.BoxGeometry(rightEdge - finishTrimStart, bbH, bbT), baseboardMat);
  bbFront.position.set((finishTrimStart + rightEdge) / 2, yLow + bbH / 2, zF2 + boardT / 2 + bbT / 2);
  const bbBack = new THREE.Mesh(new THREE.BoxGeometry(rightEdge - bStart, bbH, bbT), baseboardMat);
  bbBack.position.set((bStart + rightEdge) / 2, yHigh + bbH / 2, zB2 - boardT / 2 - bbT / 2);
  boardGroup.add(bbFront, bbBack);

  // Right-side Callouts
  boardGroup.add(createCallout(
    new THREE.Vector3(rightEdge - 0.14, halfH - 0.03, zF2 + boardT / 2 + 0.04),
    new THREE.Vector3(rightEdge + 0.30, halfH + 0.06, zF2 + 0.08),
    '天井廻縁［縁ビ/塩ビ］',
    '塩化ビニル製＋10mm逃げシール',
    '#2dd4bf'
  ));
  boardGroup.add(createCallout(
    new THREE.Vector3(rightEdge - 0.02, isHigh ? (yLow + stepH * 0.5) : (yLow + stepH * 0.45), isHigh ? (zF2 + boardT / 2) : (zB1)),
    new THREE.Vector3(rightEdge + 0.30, yHigh + 0.42, isHigh ? (zF2 + 0.08) : (zB2 - 0.10)),
    isHigh ? '低床側PB 段差面より18mm離隔' : '高床側PB 25mm隙間通し差込',
    isHigh ? '躯体誤差逃げ18mm確保・下段+10mmまで連続' : 'PB12.5×2を下段+10mmまで通し・遮音密閉',
    '#a78bfa'
  ));
  boardGroup.add(createCallout(
    new THREE.Vector3(rightEdge - 0.16, yLow + bbH * 0.55, zF2 + boardT / 2 + bbT),
    new THREE.Vector3(rightEdge + 0.30, yLow + 0.02, zF2 + 0.08),
    '下段側 防湿シール＋巾木',
    '10mm浮かし＋ソフト巾木 H60',
    '#64748b'
  ));

  registerPart('board', boardGroup);
  return new THREE.Group();
}

export function build2DSection({ model, spec }) {
  const placement = spec.placement || 'low';
  const depthMm = spec.depthMm || 65;
  const stepMm = spec.stepMm || 100;
  const boardMm = spec.boardMm || 12.5;
  const isLow = placement === 'low';

  // Scale: 1mm = 1.1px horizontally & vertically near floor step
  const k = 1.1;
  const xStep = 430; // RC floor step riser X
  const yLowSlab = 520; // Lower RC slab top (FL±0)
  const yHighSlab = yLowSlab - stepMm * k; // Upper RC slab top (FL+100 or +150)
  const ySlabBot = 620;

  const yTopSlab0 = 70;
  const yTopSlab1 = 148;
  const runH = 38; // WR-65 deep runner height (40mm * ~0.95)
  const botRunH = 30;

  const studW = depthMm * k;
  const pb1W = boardMm * k;
  const pb2W = pb1W * 2; // 25mm * k

  // Horizontal positions of LGS stud & PB depending on placement
  // Low placement: bottom runner is on lower slab, 25mm clear from step riser (so high-side PB 12.5x2 = 25mm fits flush in the 25mm gap!)
  // High placement: bottom runner is on upper slab, cantilevered 18mm past step riser; low-side PB drops 18mm clear of step riser
  const xStudL = isLow ? (xStep + 25 * k) : (xStep + 18 * k - studW);
  const xStudR = xStudL + studW;
  const xWallL = xStudL - pb2W;
  const xWallR = xStudR + pb2W;

  const yBotRunSeat = isLow ? yLowSlab : yHighSlab;
  const yStudBot = yBotRunSeat - 2;
  const yStudTop = yTopSlab1 + 11; // 10mm top clearance

  // PB bottom elevations (+10mm clearance above respective slab)
  const yPbLeftBot = isLow ? (yLowSlab - 10 * k) : (yHighSlab - 10 * k);
  const yPbRightBot = yLowSlab - 10 * k;
  const yPbTop = yTopSlab1 + 1;
  const baseboardH = 60 * k;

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
    let s = '';
    const extDir = side === 'left' ? -5 : 5;
    if (ex1 !== undefined) s += `<line x1="${ex1}" y1="${y1}" x2="${x + extDir}" y2="${y1}" stroke="#64748b" stroke-width="0.75"/>`;
    if (ex2 !== undefined) s += `<line x1="${ex2}" y1="${y2}" x2="${x + extDir}" y2="${y2}" stroke="#64748b" stroke-width="0.75"/>`;
    s += `<line x1="${x}" y1="${y1 - 4}" x2="${x}" y2="${y2 + 4}" stroke="#334155" stroke-width="0.9"/>`;
    s += `<line x1="${x - 3}" y1="${y1 + 3}" x2="${x + 3}" y2="${y1 - 3}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<line x1="${x - 3}" y1="${y2 + 3}" x2="${x + 3}" y2="${y2 - 3}" stroke="#0f172a" stroke-width="1.3"/>`;
    const tx = side === 'left' ? x - 8 : x + 8;
    const anchor = side === 'left' ? 'end' : 'start';
    s += `<text x="${tx}" y="${mid + 3.5}" text-anchor="${anchor}" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="600" fill="#0f172a">${text}</text>`;
    return s;
  }

  function flMark(x, y, label, align = 'right') {
    const dir = align === 'right' ? 1 : -1;
    return `
      <polygon points="${x},${y} ${x - 6},${y - 11} ${x + 6},${y - 11}" fill="#0f172a"/>
      <line x1="${x}" y1="${y - 11}" x2="${x + dir * 78}" y2="${y - 11}" stroke="#0f172a" stroke-width="1"/>
      <text x="${x + dir * 10}" y="${y - 15}" text-anchor="${align === 'right' ? 'start' : 'end'}" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="#0f172a">${label}</text>
    `;
  }

  function callout(x1, y1, x2, y2, text, align = 'start') {
    const tx = align === 'start' ? x2 + 6 : x2 - 6;
    return `
      <circle cx="${x1}" cy="${y1}" r="2.6" fill="#0f172a"/>
      <polyline points="${x1},${y1} ${x2},${y2}" fill="none" stroke="#334155" stroke-width="0.9"/>
      <line x1="${x2}" y1="${y2}" x2="${align === 'start' ? x2 + 16 : x2 - 16}" y2="${y2}" stroke="#334155" stroke-width="0.9"/>
      <text x="${align === 'start' ? x2 + 20 : x2 - 20}" y="${y2 + 3.5}" text-anchor="${align}" font-family="Noto Sans JP, sans-serif" font-size="10.5" font-weight="600" fill="#0f172a">${text}</text>
    `;
  }

  // Bracing Y position
  const yBrace = 305;
  const yBreak = 250; // Intermediate break-line elevation

  // Monolithic stepped lower RC slab polygon (left high, step riser at xStep, right low)
  const lowerSlabPoly = `150,${yHighSlab} ${xStep},${yHighSlab} ${xStep},${yLowSlab} 740,${yLowSlab} 740,${ySlabBot} 150,${ySlabBot}`;

  // Runner pin positions
  const pinTopX = (xStudL + xStudR) / 2;
  const pinBotX = isLow ? (xStudL + studW * 0.52) : (xStep - 22);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 690" width="920" height="690" style="background:#ffffff; display:block;">
    <defs>
      <pattern id="rc-triple-i04" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <rect width="24" height="24" fill="#f1f5f9"/>
        <line x1="0" y1="0" x2="0" y2="24" stroke="#64748b" stroke-width="0.85"/>
        <line x1="3.2" y1="0" x2="3.2" y2="24" stroke="#64748b" stroke-width="0.65"/>
        <line x1="6.4" y1="0" x2="6.4" y2="24" stroke="#64748b" stroke-width="0.85"/>
      </pattern>
      <pattern id="pb-hatch-i04" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill="#fefce8"/>
        <line x1="0" y1="0" x2="0" y2="8" stroke="#ca8a04" stroke-width="0.45" opacity="0.55"/>
      </pattern>
    </defs>

    <!-- Title Block -->
    <text x="24" y="30" font-family="Noto Sans JP, sans-serif" font-size="14" font-weight="700" fill="#0f172a">I04 間仕切り壁 床段差納まり 断面詳細図（S=1:5相当）</text>
    <text x="24" y="48" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#475569">${spec.label} ｜ ${spec.desc}</text>
    <rect x="678" y="16" width="218" height="36" rx="4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
    <text x="787" y="31" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="#0f172a">RC躯体実線・統一断面表示</text>
    <text x="787" y="45" text-anchor="middle" font-family="Noto Sans JP, sans-serif" font-size="9" fill="#475569">${isLow ? '下段定着（25mm離隔＋PB通し）' : '上段定着（18mm持出し＋不陸吸収）'}</text>

    <!-- Zone Labels -->
    <text x="245" y="218" text-anchor="middle" font-family="Noto Sans JP, sans-serif" font-size="12" font-weight="700" fill="#64748b" letter-spacing="2">高床側（上段）</text>
    <text x="645" y="218" text-anchor="middle" font-family="Noto Sans JP, sans-serif" font-size="12" font-weight="700" fill="#64748b" letter-spacing="2">低床側（下段）</text>

    <!-- Upper RC Slab -->
    <rect x="150" y="${yTopSlab0}" width="590" height="${yTopSlab1 - yTopSlab0}" fill="url(#rc-triple-i04)"/>
    <line x1="150" y1="${yTopSlab1}" x2="740" y2="${yTopSlab1}" stroke="#0f172a" stroke-width="2.1"/>
    <line x1="150" y1="${yTopSlab0}" x2="740" y2="${yTopSlab0}" stroke="#64748b" stroke-width="1" stroke-dasharray="6,3"/>

    <!-- Lower Monolithic Stepped RC Slab -->
    <polygon points="${lowerSlabPoly}" fill="url(#rc-triple-i04)"/>
    <!-- Exposed concrete boundary = SOLID line -->
    <polyline points="150,${yHighSlab} ${xStep},${yHighSlab} ${xStep},${yLowSlab} 740,${yLowSlab}" fill="none" stroke="#0f172a" stroke-width="2.2"/>
    <line x1="150" y1="${ySlabBot}" x2="740" y2="${ySlabBot}" stroke="#64748b" stroke-width="1" stroke-dasharray="6,3"/>

    <!-- Level Marks (FL) -->
    ${flMark(215, yHighSlab, 'FL+' + stepMm, 'right')}
    ${flMark(675, yLowSlab, 'FL±0', 'left')}
    ${flMark(215, yTopSlab1, '上階スラブ下端', 'right')}

    <!-- Top Deep Runner WR-65 -->
    <polyline points="${xStudL - 2},${yTopSlab1 + runH} ${xStudL - 2},${yTopSlab1 + 1.5} ${xStudR + 2},${yTopSlab1 + 1.5} ${xStudR + 2},${yTopSlab1 + runH}" fill="none" stroke="#0f172a" stroke-width="2.4"/>
    <!-- Top Concrete Pin -->
    <line x1="${pinTopX}" y1="${yTopSlab1 - 18}" x2="${pinTopX}" y2="${yTopSlab1 + 7}" stroke="#dc2626" stroke-width="1.8"/>
    <line x1="${pinTopX - 4}" y1="${yTopSlab1 + 6}" x2="${pinTopX + 4}" y2="${yTopSlab1 + 6}" stroke="#dc2626" stroke-width="2"/>

    <!-- Vertical Stud WS-65 -->
    <rect x="${xStudL + 1.5}" y="${yStudTop}" width="${studW - 3}" height="${yStudBot - yStudTop}" fill="#e2e8f0" stroke="#1e293b" stroke-width="1.6"/>
    <!-- Stud Lip Lines -->
    <line x1="${xStudL + 9}" y1="${yStudTop}" x2="${xStudL + 9}" y2="${yStudBot}" stroke="#64748b" stroke-width="0.9" stroke-dasharray="4,3"/>
    <line x1="${xStudR - 9}" y1="${yStudTop}" x2="${xStudR - 9}" y2="${yStudBot}" stroke="#64748b" stroke-width="0.9" stroke-dasharray="4,3"/>

    <!-- Horizontal Bracing C-19x10x1.2 + Spacer -->
    <rect x="${xStudL + 16}" y="${yBrace - 11}" width="${studW - 32}" height="22" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5"/>
    <line x1="${xStudL + 22}" y1="${yBrace - 11}" x2="${xStudL + 22}" y2="${yBrace - 5}" stroke="#0f172a" stroke-width="1.5"/>
    <line x1="${xStudR - 22}" y1="${yBrace - 11}" x2="${xStudR - 22}" y2="${yBrace - 5}" stroke="#0f172a" stroke-width="1.5"/>
    <rect x="${xStudL + 4}" y="${yBrace - 14}" width="11" height="28" fill="#94a3b8" stroke="#0f172a" stroke-width="1"/>
    <rect x="${xStudR - 15}" y="${yBrace - 14}" width="11" height="28" fill="#94a3b8" stroke="#0f172a" stroke-width="1"/>

    <!-- Bottom Runner WR-65 -->
    <polyline points="${xStudL - 2},${yBotRunSeat - botRunH} ${xStudL - 2},${yBotRunSeat - 1.5} ${xStudR + 2},${yBotRunSeat - 1.5} ${xStudR + 2},${yBotRunSeat - botRunH}" fill="none" stroke="#0f172a" stroke-width="2.4"/>
    <!-- Bottom Drive Pin -->
    <line x1="${pinBotX}" y1="${yBotRunSeat - 7}" x2="${pinBotX}" y2="${yBotRunSeat + 18}" stroke="#dc2626" stroke-width="1.8"/>
    <line x1="${pinBotX - 4}" y1="${yBotRunSeat - 6}" x2="${pinBotX + 4}" y2="${yBotRunSeat - 6}" stroke="#dc2626" stroke-width="2"/>

    <!-- PB 12.5 x 2 Left (High Side) -->
    <rect x="${xWallL}" y="${yPbTop}" width="${pb1W}" height="${yPbLeftBot - yPbTop}" fill="url(#pb-hatch-i04)" stroke="#475569" stroke-width="1.1"/>
    <rect x="${xWallL + pb1W}" y="${yPbTop}" width="${pb1W}" height="${yPbLeftBot - yPbTop}" fill="url(#pb-hatch-i04)" stroke="#475569" stroke-width="1.1"/>
    <!-- PB 12.5 x 2 Right (Low Side) -->
    <rect x="${xStudR}" y="${yPbTop}" width="${pb1W}" height="${yPbRightBot - yPbTop}" fill="url(#pb-hatch-i04)" stroke="#475569" stroke-width="1.1"/>
    <rect x="${xStudR + pb1W}" y="${yPbTop}" width="${pb1W}" height="${yPbRightBot - yPbTop}" fill="url(#pb-hatch-i04)" stroke="#475569" stroke-width="1.1"/>

    <!-- Soft Baseboard (巾木 H=60) Left & Right -->
    <rect x="${xWallL - 4}" y="${yHighSlab - baseboardH}" width="4" height="${baseboardH}" fill="#334155"/>
    <rect x="${xWallR}" y="${yLowSlab - baseboardH}" width="4" height="${baseboardH}" fill="#334155"/>

    <!-- Gap highlight callout zone -->
    ${isLow
      ? `<rect x="${xStep}" y="${yHighSlab}" width="${25 * k}" height="${stepMm * k}" fill="none" stroke="#2563eb" stroke-width="1.2" stroke-dasharray="3,2"/>`
      : `<rect x="${xStep}" y="${yHighSlab}" width="${18 * k}" height="${stepMm * k}" fill="rgba(37,99,235,0.08)" stroke="#2563eb" stroke-width="1.2" stroke-dasharray="3,2"/>`
    }

    <!-- Intermediate Break-line -->
    <path d="M ${xWallL - 22} ${yBreak} L ${(xWallL + xWallR)/2 - 12} ${yBreak} L ${(xWallL + xWallR)/2 - 5} ${yBreak - 8} L ${(xWallL + xWallR)/2 + 5} ${yBreak + 8} L ${(xWallL + xWallR)/2 + 12} ${yBreak} L ${xWallR + 22} ${yBreak}" fill="none" stroke="#ffffff" stroke-width="6"/>
    <path d="M ${xWallL - 22} ${yBreak} L ${(xWallL + xWallR)/2 - 12} ${yBreak} L ${(xWallL + xWallR)/2 - 5} ${yBreak - 8} L ${(xWallL + xWallR)/2 + 5} ${yBreak + 8} L ${(xWallL + xWallR)/2 + 12} ${yBreak} L ${xWallR + 22} ${yBreak}" fill="none" stroke="#64748b" stroke-width="1.1"/>

    <!-- Dimension Lines -->
    ${dimH(xWallL, xWallR, 56, '壁厚 ' + (depthMm + boardMm * 4), yTopSlab0, yTopSlab0)}
    ${dimH(xStudL, xStudR, 108, 'LGS-' + depthMm, yTopSlab1, yTopSlab1)}
    ${dimV(115, yHighSlab, yLowSlab, '段差 ' + stepMm, 150, 150, 'left')}
    ${dimV(xWallR + 48, yLowSlab - baseboardH, yLowSlab, '巾木 60', xWallR + 4, xWallR + 4, 'right')}
    ${isLow
      ? dimH(xStep, xStudL, yLowSlab + 44, '離隔 25', yLowSlab, yLowSlab)
      : dimH(xStep, xStudR, yLowSlab + 44, '持出し・離隔 18', yLowSlab, yHighSlab)
    }

    <!-- Leader Callouts -->
    ${callout(xStudR + 2, yTopSlab1 + 18, 600, 118, '上部ランナー WR-65(深溝) + ピン@900', 'start')}
    ${callout(xStudR - 10, yStudTop + 2, 600, 168, 'スタッド上端逃げ 10mm', 'start')}
    ${callout(xStudR - 8, yBrace, 600, 295, '振れ止め C-19×10×1.2 + スペーサー', 'start')}
    ${callout(xWallR - pb1W/2, 370, 600, 365, 'PB 12.5×2重張り（下段+10mm止め）', 'start')}
    ${isLow
      ? callout(xStep + 14, yHighSlab + stepMm * k * 0.5, 195, 345, '25mm隙間に高床PB通し差込', 'end')
      : callout(xStep + 9, yHighSlab + stepMm * k * 0.5, 600, 435, 'RC段差立面より18mm離隔(不陸吸収)', 'start')
    }
    ${callout(pinBotX, yBotRunSeat + 4, isLow ? 600 : 195, isLow ? 565 : 445, isLow ? '下部ランナー WR-65（下段定着）' : '下部ランナー WR-65（上段定着・18mm持出）', isLow ? 'start' : 'end')}
  </svg>`;
}
