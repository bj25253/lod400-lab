// --- Build Model 7: LOD 400 Ceiling Suspension Framing & Finishes (3 Japanese Standard Specifications) ---
// Upgraded LOD 400 Detail:
//   - Upper RC Slab (t=150mm, world-space 45° triple-line hatch, unified cut plane)
//   - Cast-in Insert + W3/8 Full-Thread Bolt + Double Nuts/Washers + Bent-Steel Hanger + Diagonal Sway Brace (振れ止め)
//   - True Lipped C-38×12×1.6 野縁受け (Carrying Channel) with splice joint sleeve
//   - True Hollow M-Bar Profile: シングル野縁 (25×19) @300 + ダブル野縁 (50×19) at board joints + Stamped Spring Clips
//   - True Inverted-T Grid (Head bulb + web + 24mm flange) + T-Bar Hanger Clips + Uplift Prevention Clips for System Ceiling
//   - Accurate Real-World Board Joints:
//       * 石膏ボード (gypsum)  : True tight 突付け (1.5mm V-bevel hairline + putty/tape strip centered on ダブル野縁!)
//       * システム天井 (system) : 岩綿吸音板 t=15mm resting cleanly on T-bar flanges (+1mm clearance, zero Z-fighting)
//       * けいカル板 (calcium) : True crisp 4mm 目透かし目地 (shadow reveal over black-painted ダブル野縁 soffit!)
export function buildModel({ model, spec, createSmartMaterial, registerPart, clipPlane }) {
  const S = 0.0014;                 // Scale: 100mm = 0.14, 150mm = 0.21, 600mm = 0.84
  const mode = spec.mode || 'gypsum';

  const W = 1800 * S;               // X ∈ [-1.26, +1.26]
  const D = 1200 * S;               // Z ∈ [-0.84, +0.84]

  // Vertical elevations (Y-up)
  const slabT = 150 * S;            // Upper RC slab t=150mm (0.21)
  const slabBotY = 0.72;
  const slabTopY = slabBotY + slabT;

  // True JIS A 6517 framing dimensions (slightly crisp thickness for clear 3D readability)
  const ukeH = 38 * S;              // 野縁受け C-38×12×1.6
  const ukeW = 14 * S;
  const ukeLip = 4.5 * S;
  const ukeT = 2.4 * S;

  const nobH = 19 * S;              // 野縁 height 19mm (JIS 19形)
  const nobSingleW = 25 * S;        // シングル野縁 width 25mm
  const nobDoubleW = 50 * S;        // ダブル野縁 width 50mm (at board joints!)
  const nobT = 2.2 * S;

  const ukeBotY = 0.05;
  const ukeMidY = ukeBotY + ukeH / 2;
  const ukeTopY = ukeBotY + ukeH;

  const nobTopY = ukeBotY;          // 野縁 top sits cleanly under 野縁受け soffit
  const nobMidY = nobTopY - nobH / 2;
  const nobBotY = nobTopY - nobH;

  const makeMat = function (id, extra) {
    const p = model.parts.find(function (x) { return x.partId === id; });
    return createSmartMaterial('generic', p.teachColor, Object.assign({ realColor: p.realColor }, extra || {}));
  };

  // --- World-Space 45° Triple-Line Wide-Interval RC Hatch ---
  const rcTile = 0.42;
  function createRCHatchTexture(baseHex, lineHex) {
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
    tex.repeat.set(1, 1);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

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
        if (nx > 0.5) uv.setXY(i, wz / rcTile, wy / rcTile);
        else if (ny > 0.5) uv.setXY(i, wx / rcTile, wz / rcTile);
        else uv.setXY(i, wx / rcTile, wy / rcTile);
      }
      uv.needsUpdate = true;
    }
    const m = new THREE.Mesh(geo, matArray);
    m.position.set(cx, cy, cz);
    return m;
  }

  function createAcousticTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, size, size);
    const specks = ['#94a3b8', '#64748b', '#cbd5e1', '#f8fafc'];
    for (let i = 0; i < 720; i++) {
      ctx.fillStyle = specks[i % specks.length];
      const x = (i * 59 + (i % 11) * 13) % size;
      const y = (i * 89 + (i % 7) * 17) % size;
      ctx.fillRect(x, y, (i % 3) + 1, (i % 2) + 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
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
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 10), dotMat);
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
    ctx.font = '700 24px "Noto Sans JP", "Noto Sans SC", sans-serif';
    ctx.fillText(title, 40, 56);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 18px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(sub, 40, 94);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    const isLeft = labelVec.x < 0;
    spr.scale.set(1.26, 0.315, 1);
    spr.position.set(labelVec.x + (isLeft ? -0.61 : 0.61), labelVec.y, labelVec.z);
    grp.add(spr);
    return grp;
  }

  // Helper: True Lipped C-Channel (C-38×12×1.6) running along Z
  function addLippedCChannel(targetGrp, cx, cy, lenZ, mat) {
    const web = new THREE.Mesh(new THREE.BoxGeometry(ukeT, ukeH, lenZ), mat);
    web.position.set(cx - ukeW / 2 + ukeT / 2, cy, 0);
    const topF = new THREE.Mesh(new THREE.BoxGeometry(ukeW - ukeT, ukeT, lenZ), mat);
    topF.position.set(cx + ukeT / 2, cy + ukeH / 2 - ukeT / 2, 0);
    const botF = new THREE.Mesh(new THREE.BoxGeometry(ukeW - ukeT, ukeT, lenZ), mat);
    botF.position.set(cx + ukeT / 2, cy - ukeH / 2 + ukeT / 2, 0);
    // Inward curled lips on open side (+X)
    const topLip = new THREE.Mesh(new THREE.BoxGeometry(ukeT, ukeLip, lenZ), mat);
    topLip.position.set(cx + ukeW / 2 - ukeT / 2, cy + ukeH / 2 - ukeT - ukeLip / 2, 0);
    const botLip = new THREE.Mesh(new THREE.BoxGeometry(ukeT, ukeLip, lenZ), mat);
    botLip.position.set(cx + ukeW / 2 - ukeT / 2, cy - ukeH / 2 + ukeT + ukeLip / 2, 0);
    targetGrp.add(web, topF, botF, topLip, botLip);
  }

  // Helper: True Hollow M-Bar Profile (シングル野縁 25×19 OR ダブル野縁 50×19) running along X
  function addMBar(targetGrp, cz, widthW, lenX, mat, darkSoffitMat) {
    const lipW = 4.5 * S;
    // Bottom face (flat board-screwing surface — optionally dark-painted for けいカル目透かし!)
    const botF = new THREE.Mesh(new THREE.BoxGeometry(lenX, nobT, widthW), darkSoffitMat || mat);
    botF.position.set(0, nobBotY + nobT / 2, cz);
    // Two vertical side webs
    const webH = nobH - nobT;
    const webA = new THREE.Mesh(new THREE.BoxGeometry(lenX, webH, nobT), mat);
    webA.position.set(0, nobBotY + nobT + webH / 2, cz - widthW / 2 + nobT / 2);
    const webB = new THREE.Mesh(new THREE.BoxGeometry(lenX, webH, nobT), mat);
    webB.position.set(0, nobBotY + nobT + webH / 2, cz + widthW / 2 - nobT / 2);
    // Two top inward-curled flanges (where the clip hooks bite!)
    const lipA = new THREE.Mesh(new THREE.BoxGeometry(lenX, nobT, lipW), mat);
    lipA.position.set(0, nobTopY - nobT / 2, cz - widthW / 2 + nobT + lipW / 2);
    const lipB = new THREE.Mesh(new THREE.BoxGeometry(lenX, nobT, lipW), mat);
    lipB.position.set(0, nobTopY - nobT / 2, cz + widthW / 2 - nobT - lipW / 2);
    targetGrp.add(botF, webA, webB, lipA, lipB);
    // Center stiffening rib for ダブル野縁 (W-bar 50×19)
    if (widthW > 35 * S) {
      const midRib = new THREE.Mesh(new THREE.BoxGeometry(lenX, webH * 0.65, nobT), mat);
      midRib.position.set(0, nobBotY + nobT + (webH * 0.65) / 2, cz);
      targetGrp.add(midRib);
    }
  }

  // =========================================================================
  // 1. Upper RC Structural Slab (t=150mm, Unified Cut Plane, World-Space Hatch)
  // =========================================================================
  const rcGroup = new THREE.Group();
  const rcSolidMat = makeMat('rc-slab', { realColor: 0x808080, metalness: 0.0, roughness: 0.95, xrayOpacity: 0.16 });
  const rcCutMat = makeMat('rc-slab', {
    realColor: 0xffffff,
    map: createRCHatchTexture('#808080', '#111827'),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.20
  });
  const rcSlab = makeWorldHatchBox(
    W, slabT, D, 0, slabBotY + slabT / 2, 0,
    [rcCutMat, rcCutMat, rcSolidMat, rcSolidMat, rcCutMat, rcCutMat]
  );
  rcGroup.add(rcSlab);

  const rebarMat = createSmartMaterial('bolt', 0x475569, { realColor: 0x334155, metalness: 0.72, roughness: 0.42 });
  [slabBotY + 35 * S, slabTopY - 35 * S].forEach(function (by) {
    for (let rx = -W / 2 + 0.20; rx <= W / 2 - 0.18; rx += 0.38) {
      const bGeo = new THREE.CylinderGeometry(0.008, 0.008, D - 0.008, 8);
      bGeo.rotateX(Math.PI / 2);
      const b = new THREE.Mesh(bGeo, rebarMat);
      b.position.set(rx, by, 0);
      rcGroup.add(b);
    }
  });

  rcGroup.add(createCallout(
    new THREE.Vector3(-W / 2 + 0.25, slabBotY + slabT * 0.5, D / 2),
    new THREE.Vector3(-W / 2 - 0.24, slabTopY + 0.14, D * 0.25),
    '上階RCスラブ t=150mm',
    '埋込インサート支持（統一平切断面）',
    '#cbd5e1'
  ));
  registerPart('rc-slab', rcGroup);

  // Framing grid coordinates
  const ukeXs = [-600 * S, 0, 600 * S];      // 野縁受け along Z
  const boltZs = [-380 * S, 380 * S];        // 吊りボルト along each 野縁受け

  // =========================================================================
  // 2. Hanging Hardware: Cast-in Insert + W3/8 Bolt + Double Nuts + Hanger + Sway Brace
  // =========================================================================
  const hangerGroup = new THREE.Group();
  const hangerMat = makeMat('hanger', { realColor: 0xcbd5e1, metalness: 0.78, roughness: 0.26 });
  const insertMat = createSmartMaterial('bolt', 0xd97706, { realColor: 0x64748b, metalness: 0.72, roughness: 0.36 });
  const braceMat = createSmartMaterial('generic', 0xfbbf24, { realColor: 0x94a3b8, metalness: 0.70, roughness: 0.34 });

  const boltR = 5.2 * S;
  const boltLen = slabBotY - ukeBotY + 0.012;
  const boltMidY = slabBotY - boltLen / 2 + 0.004;

  ukeXs.forEach(function (hx) {
    boltZs.forEach(function (hz) {
      // Cast-in slab insert (cone anchor embedded in slab + flush soffit flange + collar)
      const insCone = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.050, 10), insertMat);
      insCone.position.set(hx, slabBotY + 0.024, hz);
      const insFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 12), insertMat);
      insFlange.position.set(hx, slabBotY - 0.004, hz);
      const insCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.018, 10), insertMat);
      insCollar.position.set(hx, slabBotY - 0.017, hz);
      hangerGroup.add(insCone, insFlange, insCollar);

      // Full-thread hanger bolt W3/8 (φ9)
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(boltR, boltR, boltLen, 10), hangerMat);
      bolt.position.set(hx, boltMidY, hz);
      hangerGroup.add(bolt);

      // Lock nut + washer at slab soffit
      const nutTop = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.011, 6), hangerMat);
      nutTop.position.set(hx, slabBotY - 0.032, hz);
      // Upper & lower level-adjusting double nuts + washer at hanger saddle
      const nutUp = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.010, 6), hangerMat);
      nutUp.position.set(hx, ukeTopY + 0.022, hz);
      const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.003, 12), hangerMat);
      washer.position.set(hx, ukeTopY + 0.014, hz);
      const nutLow = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.010, 6), hangerMat);
      nutLow.position.set(hx, ukeTopY - 0.004, hz);
      hangerGroup.add(nutTop, nutUp, washer, nutLow);

      // Authentic Bent-Steel Hanger Bracket (saddle + side cheeks + lower J-hook cradling 野縁受け)
      const brkT = 0.005;
      const brkW = ukeW + 0.022;
      const brkZ = 0.044;
      const brkTop = new THREE.Mesh(new THREE.BoxGeometry(brkW, brkT, brkZ), hangerMat);
      brkTop.position.set(hx, ukeTopY + 0.008, hz);
      const brkLeft = new THREE.Mesh(new THREE.BoxGeometry(brkT, ukeH + 0.016, brkZ * 0.82), hangerMat);
      brkLeft.position.set(hx - brkW / 2 + brkT / 2, ukeMidY + 0.001, hz);
      const brkRight = new THREE.Mesh(new THREE.BoxGeometry(brkT, ukeH + 0.016, brkZ * 0.82), hangerMat);
      brkRight.position.set(hx + brkW / 2 - brkT / 2, ukeMidY + 0.001, hz);
      const brkHook = new THREE.Mesh(new THREE.BoxGeometry(brkW, brkT, brkZ * 0.82), hangerMat);
      brkHook.position.set(hx, ukeBotY - 0.004, hz);
      hangerGroup.add(brkTop, brkLeft, brkRight, brkHook);
    });
  });

  // Diagonal Seismic Sway Bracing (斜め振れ止めブレース C-38 + ブレース金物) on center bay
  function addSwayBrace(pStart, pEnd) {
    const dir = new THREE.Vector3().sub(pEnd); // compute vector manually for clean mock safety
    const dx = pEnd.x - pStart.x;
    const dy = pEnd.y - pStart.y;
    const dz = pEnd.z - pStart.z;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.014, len, 0.028), braceMat);
    bar.position.set((pStart.x + pEnd.x) / 2, (pStart.y + pEnd.y) / 2, (pStart.z + pEnd.z) / 2);
    // Rotate in XY plane (dz === 0)
    bar.rotation.z = -Math.atan2(dx, dy);
    hangerGroup.add(bar);

    // Top & bottom brace clamp brackets
    [pStart, pEnd].forEach(function (pt) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.030, 0.040), insertMat);
      clamp.position.set(pt.x, pt.y, pt.z);
      hangerGroup.add(clamp);
    });
  }
  // V-shaped seismic brace pair in rear bay (z = boltZs[0])
  addSwayBrace(
    new THREE.Vector3(ukeXs[1], slabBotY - 0.025, boltZs[0]),
    new THREE.Vector3(ukeXs[0] + 0.05, ukeTopY + 0.015, boltZs[0])
  );
  addSwayBrace(
    new THREE.Vector3(ukeXs[1], slabBotY - 0.025, boltZs[0]),
    new THREE.Vector3(ukeXs[2] - 0.05, ukeTopY + 0.015, boltZs[0])
  );

  hangerGroup.add(createCallout(
    new THREE.Vector3(ukeXs[0], (slabBotY + ukeTopY) * 0.56, boltZs[1]),
    new THREE.Vector3(-W / 2 - 0.24, (slabBotY + ukeTopY) * 0.58, D * 0.22),
    '吊りボルト W3/8＋振れ止め',
    'インサート・ダブルナット・斜めブレース',
    '#f59e0b'
  ));
  registerPart('hanger', hangerGroup);

  // =========================================================================
  // 3. 野縁受け (Lipped C-38×12×1.6 Carrying Channels + Joint Splice Sleeve)
  // =========================================================================
  const ukeGroup = new THREE.Group();
  const ukeMat = makeMat('nobuchi-uke', { realColor: 0x94a3b8, metalness: 0.72, roughness: 0.34 });
  const spliceMat = createSmartMaterial('bolt', 0x0284c7, { realColor: 0x64748b, metalness: 0.78, roughness: 0.28 });

  ukeXs.forEach(function (ux, idx) {
    addLippedCChannel(ukeGroup, ux, ukeMidY, D, ukeMat);
    // Add a visible 野縁受けジョイント (splice sleeve) on middle channel so connection detail shines
    if (idx === 1) {
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(ukeW + 0.008, ukeH + 0.008, 0.14), spliceMat);
      sleeve.position.set(ux, ukeMidY, 0.0);
      ukeGroup.add(sleeve);
    }
  });

  ukeGroup.add(createCallout(
    new THREE.Vector3(ukeXs[2], ukeMidY, D * 0.42),
    new THREE.Vector3(W / 2 + 0.24, ukeMidY + 0.30, D * 0.22),
    '野縁受け C-38×12×1.6',
    'リップ付C形鋼（ハンガー挟持）',
    '#38bdf8'
  ));
  registerPart('nobuchi-uke', ukeGroup);

  // =========================================================================
  // 4. 二次下地 (True S/W M-Bars + Clips OR Grid T-Bars) + 5. Ceiling Boards
  // =========================================================================
  const nobuchiGroup = new THREE.Group();
  const boardGroup = new THREE.Group();

  const steelSubMat = makeMat('nobuchi', { realColor: 0xcbd5e1, metalness: 0.72, roughness: 0.30 });
  const clipMat = createSmartMaterial('bolt', 0x059669, { realColor: 0x64748b, metalness: 0.80, roughness: 0.32 });

  if (mode === 'gypsum' || mode === 'calcium') {
    const isCalcium = mode === 'calcium';
    const nobMat = isCalcium
      ? makeMat('nobuchi', { realColor: 0x94a3b8, metalness: 0.65, roughness: 0.38 })
      : steelSubMat;
    const blackSoffitMat = createSmartMaterial('generic', 0x1e293b, { realColor: 0x1e293b, metalness: 0.15, roughness: 0.85 });

    // Authentic JIS A 6517 Layout:
    //   z = 0 is the board joint centerline -> DOUBLE M-BAR (ダブル野縁 50×19mm)!
    //   Intermediate lines @300mm -> SINGLE M-BAR (シングル野縁 25×19mm)!
    const nobSpecs = [
      { z: -600 * S, isDouble: false },
      { z: -300 * S, isDouble: false },
      { z: 0,        isDouble: true  },   // Board joint line = ダブル野縁!
      { z: 300 * S,  isDouble: false },
      { z: 600 * S,  isDouble: false }
    ];

    nobSpecs.forEach(function (ns) {
      const wBar = ns.isDouble ? nobDoubleW : nobSingleW;
      // For けいカル板目透かし, paint bottom of ダブル野縁 dark charcoal so shadow reveal reads clean!
      addMBar(nobuchiGroup, ns.z, wBar, W, nobMat, (isCalcium && ns.isDouble) ? blackSoffitMat : null);

      // Authentic stamped 野縁クリップ clamping each 野縁 to every 野縁受け
      ukeXs.forEach(function (ux) {
        // Saddle gripping 野縁受け bottom + side tabs biting into M-bar top lips
        const clipTop = new THREE.Mesh(new THREE.BoxGeometry(ukeW + 0.016, 0.005, wBar + 0.012), clipMat);
        clipTop.position.set(ux, ukeBotY + 0.008, ns.z);
        const clipJawA = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.022, 0.006), clipMat);
        clipJawA.position.set(ux - ukeW / 2 - 0.005, ukeBotY - 0.003, ns.z - wBar / 2 - 0.003);
        const clipJawB = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.022, 0.006), clipMat);
        clipJawB.position.set(ux + ukeW / 2 + 0.005, ukeBotY - 0.003, ns.z + wBar / 2 + 0.003);
        nobuchiGroup.add(clipTop, clipJawA, clipJawB);
      });
    });

    nobuchiGroup.add(createCallout(
      new THREE.Vector3(-0.52, nobMidY, 0),
      new THREE.Vector3(-W / 2 - 0.24, nobMidY - 0.14, D * 0.25),
      isCalcium ? 'ダブル野縁50×19（目地芯）' : 'シングル25／ダブル50野縁',
      isCalcium ? '目透かし底黒塗装＋防錆クリップ' : 'ボード継手芯は必ずダブル野縁',
      '#10b981'
    ));

    // --- ACCURATE CEILING BOARD JOINTS (ZERO "雷霆大缝"!) ---
    // Gypsum (7-1) : True 突付け (1.5mm tight V-bevel hairline = 0.002 units) + putty/tape band!
    // Calcium (7-3): True 目透かし目地 (4mm architectural shadow reveal = 4*S = 0.0056 units)!
    const boardT = isCalcium ? 9 * S : 14 * S;
    const boardY = nobBotY - boardT / 2 - 0.0005;   // 0.5mm clean offset below M-bar soffit (zero Z-fighting)
    const gap = isCalcium ? (4.5 * S) : (1.5 * S);  // Real 4.5mm 目透かし vs 1.5mm 突付け hairline!

    const boardMat = makeMat('ceiling-board', {
      realColor: isCalcium ? 0xe5e7eb : 0xf8fafc,
      metalness: 0.02,
      roughness: isCalcium ? 0.72 : 0.86
    });
    const screwMat = createSmartMaterial('bolt', 0x334155, { realColor: 0x475569, metalness: 0.75, roughness: 0.35 });

    // Panel layout:
    //   Rear-left  : X ∈ [-W/2, -gap/2], Z ∈ [-D/2, -gap/2]
    //   Rear-right : X ∈ [+gap/2, +W/2], Z ∈ [-D/2, -gap/2]
    //   Front-right: X ∈ [+gap/2, +W/2], Z ∈ [+gap/2, +D/2]
    //   Front-left : Intentionally OPEN cutaway so viewer sees S/W M-bars + Clips + C-38 + Hangers!
    const panels = [
      { x0: -W / 2, x1: -gap / 2, z0: -D / 2, z1: -gap / 2 },
      { x0: gap / 2, x1: W / 2,   z0: -D / 2, z1: -gap / 2 },
      { x0: gap / 2, x1: W / 2,   z0: gap / 2, z1: D / 2 }
    ];
    panels.forEach(function (pn) {
      const pw = pn.x1 - pn.x0;
      const pd = pn.z1 - pn.z0;
      const cx = (pn.x0 + pn.x1) / 2;
      const cz = (pn.z0 + pn.z1) / 2;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(pw, boardT, pd), boardMat);
      mesh.position.set(cx, boardY, cz);
      boardGroup.add(mesh);

      // Drywall / rustproof screws aligned cleanly to 野縁 lines (double-row at ダブル野縁 joint!)
      nobSpecs.forEach(function (ns) {
        const screwZList = ns.isDouble
          ? [ns.z - 15 * S, ns.z + 15 * S]
          : [ns.z];
        screwZList.forEach(function (sz) {
          if (sz < pn.z0 + 0.010 || sz > pn.z1 - 0.010) return;
          for (let sx = pn.x0 + 0.14; sx <= pn.x1 - 0.10; sx += 0.32) {
            const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 8), screwMat);
            sc.position.set(sx, boardY - boardT / 2 - 0.001, sz);
            boardGroup.add(sc);
          }
        });
      });
    });

    // For 石膏ボード (7-1): subtle flush joint-putty & fiber-tape band along the rear-right / front-right seam (Z=0)
    if (!isCalcium) {
      const puttyMat = createSmartMaterial('generic', 0xcbd5e1, { realColor: 0xe2e8f0, metalness: 0.0, roughness: 0.92 });
      const puttyBand = new THREE.Mesh(new THREE.BoxGeometry(W / 2 - gap / 2 - 0.01, 0.002, 0.046), puttyMat);
      puttyBand.position.set(W / 4 + gap / 4, boardY - boardT / 2 - 0.0012, 0);
      boardGroup.add(puttyBand);
    }

    boardGroup.add(createCallout(
      new THREE.Vector3(W * 0.26, boardY - boardT / 2, 0),
      new THREE.Vector3(W / 2 + 0.24, boardY - 0.24, D * 0.22),
      isCalcium ? 'けいカル板 t=6（目透かし4mm）' : '石膏ボード GB-R t=9.5',
      isCalcium ? 'ダブル野縁芯で4mm目透かし＋防錆ビス' : 'ダブル野縁芯で密着突付け＋パテ処理',
      '#e2e8f0'
    ));
  } else {
    // =========================================================================
    // ② システム天井 (Headed Grid T-Bars @600×600 + T-Bar Clips + 岩綿吸音板 + 押えクリップ)
    // =========================================================================
    const tBarWebMat = makeMat('nobuchi', { realColor: 0xcbd5e1, metalness: 0.62, roughness: 0.30 });
    const tBarFaceMat = createSmartMaterial('generic', 0xf8fafc, { realColor: 0xf8fafc, metalness: 0.15, roughness: 0.25 });
    const panelMat = makeMat('ceiling-board', {
      realColor: 0xffffff,
      map: createAcousticTexture(),
      metalness: 0.0,
      roughness: 0.92
    });

    const tTopY = ukeBotY;
    const tWebH = 36 * S;
    const tFlangeW = 24 * S;          // Authentic 24mm exposed T-bar face!
    const tFlangeT = 3.5 * S;
    const tWebT = 3.2 * S;
    const tHeadW = 9 * S;
    const tHeadH = 6 * S;
    const tBotY = tTopY - tWebH;
    const tMidY = tTopY - tWebH / 2;

    const gridX = [-W / 2, -W / 6, W / 6, W / 2];    // 3 bays across X (600mm eq.)
    const gridZ = [-D / 2, 0, D / 2];                // 2 bays across Z (600mm eq.)

    // Main T-Bars along Z (with top bulb head + vertical web + white baked-enamel bottom flange)
    gridX.forEach(function (gx) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(tHeadW, tHeadH, D), tBarWebMat);
      head.position.set(gx, tTopY - tHeadH / 2, 0);
      const web = new THREE.Mesh(new THREE.BoxGeometry(tWebT, tWebH - tFlangeT - tHeadH, D), tBarWebMat);
      web.position.set(gx, tBotY + tFlangeT + (tWebH - tFlangeT - tHeadH) / 2, 0);
      const flg = new THREE.Mesh(new THREE.BoxGeometry(tFlangeW, tFlangeT, D), tBarFaceMat);
      flg.position.set(gx, tBotY + tFlangeT / 2, 0);
      nobuchiGroup.add(head, web, flg);
    });

    // Cross T-Bars along X (segmented between Main T-Bars so ZERO coplanar overlap at intersections!)
    gridZ.forEach(function (gz) {
      for (let ix = 0; ix < gridX.length - 1; ix++) {
        const span = (gridX[ix + 1] - gridX[ix]) - tWebT - 0.002;
        const cx = (gridX[ix] + gridX[ix + 1]) / 2;
        const head = new THREE.Mesh(new THREE.BoxGeometry(span, tHeadH, tHeadW), tBarWebMat);
        head.position.set(cx, tTopY - tHeadH / 2, gz);
        const web = new THREE.Mesh(new THREE.BoxGeometry(span, tWebH - tFlangeT - tHeadH, tWebT), tBarWebMat);
        web.position.set(cx, tBotY + tFlangeT + (tWebH - tFlangeT - tHeadH) / 2, gz);
        const flgSpan = (gridX[ix + 1] - gridX[ix]) - tFlangeW - 0.002;
        const flg = new THREE.Mesh(new THREE.BoxGeometry(flgSpan, tFlangeT, tFlangeW), tBarFaceMat);
        flg.position.set(cx, tBotY + tFlangeT / 2, gz);
        nobuchiGroup.add(head, web, flg);
      }
    });

    // T-Bar suspension clips (野縁受け ⇄ Cross T-bar / Main T-bar locking clips)
    ukeXs.forEach(function (ux) {
      gridZ.forEach(function (gz) {
        const tClip = new THREE.Mesh(new THREE.BoxGeometry(ukeW + 0.016, 0.020, 0.022), clipMat);
        tClip.position.set(ux, ukeBotY - 0.002, gz);
        nobuchiGroup.add(tClip);
      });
    });

    // Drop-in 岩綿吸音板 (t=15mm) resting on T-bar flanges + Uplift-Prevention Clips (浮き上がり防止クリップ)
    const pThick = 15 * S;
    const pY = tBotY + tFlangeT + pThick / 2 + 0.001;
    for (let ix = 0; ix < gridX.length - 1; ix++) {
      for (let iz = 0; iz < gridZ.length - 1; iz++) {
        if (ix === 0 && iz === 1) continue; // Front-left bay left open so T-bar profile & clips are visible!
        const cx = (gridX[ix] + gridX[ix + 1]) / 2;
        const cz = (gridZ[iz] + gridZ[iz + 1]) / 2;
        const pw = (gridX[ix + 1] - gridX[ix]) - tWebT - 0.006;
        const pd = (gridZ[iz + 1] - gridZ[iz]) - tWebT - 0.006;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(pw, pThick, pd), panelMat);
        panel.position.set(cx, pY, cz);
        boardGroup.add(panel);

        // Pair of seismic uplift-prevention spring clips gripping T-bar top onto panel back
        const holdClip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.016), clipMat);
        holdClip.position.set(gridX[ix] + 0.018, pY + pThick / 2 + 0.007, cz);
        boardGroup.add(holdClip);
      }
    }

    nobuchiGroup.add(createCallout(
      new THREE.Vector3(gridX[1], tBotY, gridZ[1]),
      new THREE.Vector3(-W / 2 - 0.24, tBotY - 0.16, D * 0.25),
      'Tバー（幅24mm＋ヘッド付）',
      'メインT／クロスT 600角グリッド＋吊りクリップ',
      '#10b981'
    ));
    boardGroup.add(createCallout(
      new THREE.Vector3((gridX[2] + gridX[3]) / 2, pY - pThick / 2, (gridZ[1] + gridZ[2]) / 2),
      new THREE.Vector3(W / 2 + 0.24, pY - 0.26, D * 0.25),
      '岩綿吸音板 t=15mm',
      'Tバー落とし込み＋浮き上がり防止クリップ',
      '#e2e8f0'
    ));
  }

  registerPart('nobuchi', nobuchiGroup);
  registerPart('ceiling-board', boardGroup);

  return new THREE.Group();
}

export function build2DSection({ model, spec }) {
  const mode = spec.mode || 'gypsum';

  const xL = 135;
  const xR = 765;
  const ySlabTop = 74;
  const ySlabBot = 152;
  const yUkeTop = 342;
  const yUkeBot = 384; // C-38x12x1.6 visual height
  const yNobuchiBot = 408; // 19mm nobuchi below uke
  const yBoardBot = mode === 'gypsum' ? 422 : (mode === 'system' ? 430 : 417);

  function dimH(x1, x2, y, text, ey1, ey2) {
    const mid = (x1 + x2) / 2;
    let s = '';
    if (ey1 !== undefined) s += `<line x1="${x1}" y1="${ey1}" x2="${x1}" y2="${y + 5}" stroke="#64748b" stroke-width="0.75"/>`;
    if (ey2 !== undefined) s += `<line x1="${x2}" y1="${ey2}" x2="${x2}" y2="${y + 5}" stroke="#64748b" stroke-width="0.75"/>`;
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
      <line x1="${x}" y1="${y - 11}" x2="${x + dir * 72}" y2="${y - 11}" stroke="#0f172a" stroke-width="1"/>
      <text x="${x + dir * 10}" y="${y - 15}" text-anchor="${align === 'right' ? 'start' : 'end'}" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="#0f172a">${label}</text>
    `;
  }

  function callout(x1, y1, x2, y2, text, align = 'start') {
    return `
      <circle cx="${x1}" cy="${y1}" r="2.6" fill="#0f172a"/>
      <polyline points="${x1},${y1} ${x2},${y2}" fill="none" stroke="#334155" stroke-width="0.9"/>
      <line x1="${x2}" y1="${y2}" x2="${align === 'start' ? x2 + 14 : x2 - 14}" y2="${y2}" stroke="#334155" stroke-width="0.9"/>
      <text x="${align === 'start' ? x2 + 18 : x2 - 18}" y="${y2 + 3.5}" text-anchor="${align}" font-family="Noto Sans JP, sans-serif" font-size="10.5" font-weight="600" fill="#0f172a">${text}</text>
    `;
  }

  // Hanger bolts at x=255 and x=615
  const hangers = [255, 615];
  let hangerSvg = '';
  for (const hx of hangers) {
    // Embedded insert in RC slab
    hangerSvg += `<polygon points="${hx - 9},${ySlabBot} ${hx + 9},${ySlabBot} ${hx + 6},${ySlabBot - 22} ${hx - 6},${ySlabBot - 22}" fill="#64748b" stroke="#0f172a" stroke-width="1.2"/>`;
    // Threaded rod W3/8
    hangerSvg += `<line x1="${hx}" y1="${ySlabBot - 16}" x2="${hx}" y2="${yUkeBot + 8}" stroke="#1e293b" stroke-width="2.2"/>`;
    // Thread ticks
    for (let ty = ySlabBot + 14; ty < yUkeTop - 16; ty += 14) {
      hangerSvg += `<line x1="${hx - 2.5}" y1="${ty}" x2="${hx + 2.5}" y2="${ty - 2}" stroke="#475569" stroke-width="0.7"/>`;
    }
    // Double nut + hanger J-hook around C-38x12x1.6
    hangerSvg += `<rect x="${hx - 6}" y="${yUkeTop - 14}" width="12" height="5" fill="#94a3b8" stroke="#0f172a" stroke-width="1"/>`;
    hangerSvg += `<rect x="${hx - 6}" y="${yUkeTop - 8}" width="12" height="5" fill="#94a3b8" stroke="#0f172a" stroke-width="1"/>`;
    hangerSvg += `<path d="M ${hx - 10} ${yUkeTop - 3} L ${hx - 10} ${yUkeBot + 4} L ${hx + 10} ${yUkeBot + 4} L ${hx + 10} ${yUkeTop + 12}" fill="none" stroke="#0f172a" stroke-width="2"/>`;
  }
  // Diagonal seismic sway brace from right hanger to left uke
  hangerSvg += `<line x1="${hangers[1] - 3}" y1="${ySlabBot + 18}" x2="${hangers[0] + 105}" y2="${yUkeTop + 4}" stroke="#475569" stroke-width="3.2"/>`;
  hangerSvg += `<line x1="${hangers[1] - 3}" y1="${ySlabBot + 18}" x2="${hangers[0] + 105}" y2="${yUkeTop + 4}" stroke="#cbd5e1" stroke-width="1.2"/>`;

  // Mode-specific ceiling runner & board assembly
  let ceilingSvg = '';
  let calloutsSvg = '';
  let pitchDimSvg = '';

  if (mode === 'gypsum' || mode === 'calcium') {
    const isCalc = mode === 'calcium';
    // Single nobuchi at x=210, 330, 570, 690; Double nobuchi at board joint x=450
    const singles = [210, 330, 570, 690];
    const xJoint = 450;
    for (const sx of singles) {
      ceilingSvg += `<rect x="${sx - 12}" y="${yUkeBot}" width="24" height="${yNobuchiBot - yUkeBot}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.5"/>`;
      // Nobuchi clip
      ceilingSvg += `<path d="M ${sx - 15} ${yUkeBot + 5} L ${sx - 15} ${yUkeTop + 14} L ${sx + 15} ${yUkeTop + 14} L ${sx + 15} ${yUkeBot + 5}" fill="none" stroke="#2563eb" stroke-width="1.2"/>`;
    }
    // Double nobuchi (50x19) at joint
    ceilingSvg += `<rect x="${xJoint - 25}" y="${yUkeBot}" width="50" height="${yNobuchiBot - yUkeBot}" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.6"/>`;
    ceilingSvg += `<line x1="${xJoint}" y1="${yUkeBot}" x2="${xJoint}" y2="${yNobuchiBot}" stroke="#475569" stroke-width="1"/>`;
    if (isCalc) {
      // Black-painted soffit on double nobuchi behind 4mm reveal joint
      ceilingSvg += `<rect x="${xJoint - 24}" y="${yNobuchiBot - 3}" width="48" height="3.5" fill="#0f172a"/>`;
    }

    const gapHalf = isCalc ? 4.5 : 0.8;
    const boardFill = isCalc ? '#f1f5f9' : '#fef9c3';
    // Left board
    ceilingSvg += `<rect x="${xL + 20}" y="${yNobuchiBot}" width="${xJoint - gapHalf - (xL + 20)}" height="${yBoardBot - yNobuchiBot}" fill="${boardFill}" stroke="#0f172a" stroke-width="1.4"/>`;
    // Right board
    ceilingSvg += `<rect x="${xJoint + gapHalf}" y="${yNobuchiBot}" width="${(xR - 20) - (xJoint + gapHalf)}" height="${yBoardBot - yNobuchiBot}" fill="${boardFill}" stroke="#0f172a" stroke-width="1.4"/>`;
    // Screws at double nobuchi
    ceilingSvg += `<line x1="${xJoint - 14}" y1="${yBoardBot + 2}" x2="${xJoint - 14}" y2="${yNobuchiBot - 8}" stroke="#dc2626" stroke-width="1.3"/>`;
    ceilingSvg += `<line x1="${xJoint + 14}" y1="${yBoardBot + 2}" x2="${xJoint + 14}" y2="${yNobuchiBot - 8}" stroke="#dc2626" stroke-width="1.3"/>`;

    if (!isCalc) {
      // Putty + joint tape at butt joint
      ceilingSvg += `<rect x="${xJoint - 18}" y="${yBoardBot}" width="36" height="3" fill="#94a3b8"/>`;
    }

    pitchDimSvg = dimH(330, 450, yBoardBot + 52, '野縁 @300', yNobuchiBot + 2, yNobuchiBot + 2);
    calloutsSvg = isCalc
      ? `
        ${callout(330, yUkeBot + 10, 175, 495, '防錆シングル野縁 25×19 @300', 'start')}
        ${callout(xJoint, yNobuchiBot - 2, 470, 520, 'ダブル野縁 50×19（底面黒塗装）＋ 目透かし目地 4mm', 'start')}
        ${callout(635, yBoardBot - 3, 520, 558, 'けい酸カルシウム板 t=6（耐火・耐湿・防錆ビス）', 'start')}
      `
      : `
        ${callout(330, yUkeBot + 10, 175, 495, 'シングル野縁 25×19 @300 ＋ 野縁クリップ', 'start')}
        ${callout(xJoint, yBoardBot + 1, 470, 520, 'ダブル野縁 50×19 ＋ 突付けパテ・ジョイントテープ', 'start')}
        ${callout(635, yBoardBot - 4, 520, 558, '石膏ボード GB-R t=9.5（ビス留め）', 'start')}
      `;
  } else {
    // System ceiling: T-bar @600 + Rockwool acoustic panel t=15 + anti-uplift clip
    const tBars = [210, 450, 690];
    const yTBot = yBoardBot;
    const yTTop = yUkeBot + 2;
    for (const tx of tBars) {
      // T-bar hanging clip
      ceilingSvg += `<rect x="${tx - 6}" y="${yUkeTop + 14}" width="12" height="${yUkeBot - yUkeTop - 10}" fill="#93c5fd" stroke="#1d4ed8" stroke-width="1"/>`;
      // Inverted T-bar with head
      ceilingSvg += `<rect x="${tx - 4.5}" y="${yTTop}" width="9" height="7" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.2"/>`;
      ceilingSvg += `<line x1="${tx}" y1="${yTTop + 7}" x2="${tx}" y2="${yTBot}" stroke="#0f172a" stroke-width="2.4"/>`;
      ceilingSvg += `<line x1="${tx - 15}" y1="${yTBot}" x2="${tx + 15}" y2="${yTBot}" stroke="#0f172a" stroke-width="2.8"/>`;
    }
    // Rockwool acoustic boards seated on T-bar flanges
    const spans = [[210, 450], [450, 690]];
    for (const [x1, x2] of spans) {
      ceilingSvg += `<rect x="${x1 + 5}" y="${yTBot - 22}" width="${x2 - x1 - 10}" height="20" fill="url(#rockwool-i07)" stroke="#334155" stroke-width="1.2"/>`;
      // Anti-uplift clip on back
      const cx = (x1 + x2) / 2;
      ceilingSvg += `<path d="M ${x1 + 14} ${yTBot - 26} L ${x1 + 14} ${yTBot - 22} L ${x1 + 26} ${yTBot - 22}" fill="none" stroke="#dc2626" stroke-width="1.8"/>`;
      ceilingSvg += `<path d="M ${x2 - 14} ${yTBot - 26} L ${x2 - 14} ${yTBot - 22} L ${x2 - 26} ${yTBot - 22}" fill="none" stroke="#dc2626" stroke-width="1.8"/>`;
    }
    pitchDimSvg = dimH(210, 450, yTBot + 52, 'グリッド Tバー @600', yTBot + 2, yTBot + 2);
    calloutsSvg = `
      ${callout(450, yTTop + 10, 470, 510, 'グリッドTバー（幅24mm・ヘッド付）＋ 吊りクリップ', 'start')}
      ${callout(330, yTBot - 12, 165, 515, '岩綿吸音板 t=15（落とし込み）', 'start')}
      ${callout(464, yTBot - 24, 520, 550, '裏面 浮き上がり防止クリップ（耐震対策）', 'start')}
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 620" width="920" height="620" style="background:#ffffff; display:block;">
    <defs>
      <pattern id="rc-triple-i07" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <rect width="24" height="24" fill="#f1f5f9"/>
        <line x1="0" y1="0" x2="0" y2="24" stroke="#64748b" stroke-width="0.85"/>
        <line x1="3.2" y1="0" x2="3.2" y2="24" stroke="#64748b" stroke-width="0.65"/>
        <line x1="6.4" y1="0" x2="6.4" y2="24" stroke="#64748b" stroke-width="0.85"/>
      </pattern>
      <pattern id="rockwool-i07" width="12" height="12" patternUnits="userSpaceOnUse">
        <rect width="12" height="12" fill="#f8fafc"/>
        <circle cx="3" cy="4" r="0.9" fill="#64748b"/>
        <circle cx="9" cy="8" r="1.1" fill="#64748b"/>
        <line x1="1" y1="10" x2="5" y2="9" stroke="#94a3b8" stroke-width="0.6"/>
      </pattern>
    </defs>

    <!-- Title Block -->
    <text x="24" y="30" font-family="Noto Sans JP, sans-serif" font-size="14" font-weight="700" fill="#0f172a">I07 天井下地・仕上 断面詳細図（S=1:5相当）</text>
    <text x="24" y="48" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#475569">${spec.label} ｜ ${spec.desc}</text>
    <rect x="692" y="16" width="204" height="36" rx="4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
    <text x="794" y="31" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="#0f172a">JIS 19形 吊り天井標準詳細</text>
    <text x="794" y="45" text-anchor="middle" font-family="Noto Sans JP, sans-serif" font-size="9" fill="#475569">全ねじW3/8 ＋ 斜め振れ止めブレース</text>

    <!-- Upper RC Slab -->
    <rect x="${xL}" y="${ySlabTop}" width="${xR - xL}" height="${ySlabBot - ySlabTop}" fill="url(#rc-triple-i07)"/>
    <line x1="${xL}" y1="${ySlabBot}" x2="${xR}" y2="${ySlabBot}" stroke="#0f172a" stroke-width="2.1"/>
    <line x1="${xL}" y1="${ySlabTop}" x2="${xR}" y2="${ySlabTop}" stroke="#64748b" stroke-width="1" stroke-dasharray="6,3"/>

    <!-- Hangers, Inserts, Sway Brace -->
    ${hangerSvg}

    <!-- Nobuchi-uke C-38x12x1.6 (Continuous Beam Profile) -->
    <rect x="${xL + 15}" y="${yUkeTop}" width="${xR - xL - 30}" height="${yUkeBot - yUkeTop}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.6"/>
    <line x1="${xL + 15}" y1="${yUkeTop + 7}" x2="${xR - 15}" y2="${yUkeTop + 7}" stroke="#64748b" stroke-width="0.9" stroke-dasharray="5,3"/>
    <line x1="${xL + 15}" y1="${yUkeBot - 7}" x2="${xR - 15}" y2="${yUkeBot - 7}" stroke="#64748b" stroke-width="0.9" stroke-dasharray="5,3"/>

    <!-- Mode-specific Ceiling Grid & Boards -->
    ${ceilingSvg}

    <!-- Level Marks & Dimensions -->
    ${flMark(xR + 18, ySlabBot, '上階SL下端', 'right')}
    ${flMark(xR + 18, yBoardBot, 'CL±0', 'right')}
    ${dimV(102, ySlabBot, yBoardBot, '天井懐', xL, xL + 20, 'left')}
    ${dimV(102, ySlabTop, ySlabBot, 'RC 150', xL, xL, 'left')}
    ${pitchDimSvg}

    <!-- Top Callouts -->
    ${callout(255, ySlabBot - 10, 300, 186, '埋込インサート ＋ 全ねじ吊りボルト W3/8(φ9)', 'start')}
    ${callout(490, 250, 540, 224, '斜め振れ止めブレース（耐震補強）', 'start')}
    ${callout(615, yUkeTop - 6, 650, 290, 'ダブルナット ＋ ハンガー', 'start')}
    ${callout(715, yUkeTop + 18, 748, 326, '野縁受け C-38×12×1.6', 'start')}
    ${calloutsSvg}
  </svg>`;
}
