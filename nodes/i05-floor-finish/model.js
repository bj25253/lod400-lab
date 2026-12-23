// --- Build Model 5: Floor Finish Cross-Sections (5 Japanese Standard Specifications) ---
// Specs:
//   1. kanagote : 金鏝押さえ (SL = FL, direct steel-trowel finish on RC slab)
//   2. tile     : タイル張り (SL = FL-40, mortar t=25 + notched adhesive t=5 + 300mm tile t=10 + grout)
//   3. fukashi  : 天端ふかし (SL = FL-60, primer + fukashi topping t=60 + welded wire mesh + trowel)
//   4. vinyl    : ビニル床シート (SL = FL-10, self-leveling t=8 + adhesive + vinyl sheet t=2.0 + weld rod)
//   5. stone    : 石張り (SL = FL-65, dry-pack mortar t=35 + cement paste t=5 + granite t=25 + joints)
// Permanent CAD rules:
// - Unified Cut Plane: all layers terminate flush on ±W/2 and ±D/2 (躯体切断面 ≡ 内装切断面)
// - RC Cut Faces: 45° Triple-Line Wide-Interval Hatch over Color 8 Gray (#808080)
// - RC Non-Cut Faces: Solid Color 8 Gray (#808080)
export function buildModel({ model, spec, createSmartMaterial, registerPart, clipPlane }) {
  const S = 0.0038;             // 1mm = 0.0038 units (100mm = 0.38)
  const mode = spec.mode || 'tile';
  const dropMm = spec.slabDropMm || 0;

  const W = 2.20;               // Unified sample width (X ∈ [-1.10, +1.10])
  const D = 1.60;               // Unified sample depth (Z ∈ [-0.80, +0.80])
  const rcH = 150 * S;          // RC structural slab thickness = 150mm (0.57)
  const flY = 0.20;             // Fixed FL reference plane across ALL 5 specs!
  const slY = flY - dropMm * S; // Structural slab top (SL) drops according to finish build-up!
  const rcBotY = slY - rcH;

  const makeMat = function (id, extra) {
    const p = model.parts.find(function (x) { return x.partId === id; });
    return createSmartMaterial('generic', p.teachColor, Object.assign({ realColor: p.realColor }, extra || {}));
  };

  // --- Permanent CAD Standard: RC 45° Triple-Line Wide-Interval Hatch ---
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

  // Procedural mortar speckled grain texture (for バサモルタル / 天端ふかし)
  function createMortarTexture(baseHex, dotHex) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = dotHex;
    for (let i = 0; i < 420; i++) {
      const x = (i * 73) % size;
      const y = (i * 137) % size;
      const r = (i % 3) + 1;
      ctx.fillRect(x, y, r, r);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.needsUpdate = true;
    return tex;
  }

  // Procedural Granite / Stone speckle texture (for 御影石)
  function createStoneTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(0, 0, size, size);
    const specks = ['#6b7280', '#374151', '#f3f4f6', '#9ca3af'];
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = specks[i % specks.length];
      const x = (i * 53 + (i % 7) * 19) % size;
      const y = (i * 97 + (i % 5) * 23) % size;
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
    ctx.font = '700 27px "Noto Sans JP", "Noto Sans SC", sans-serif';
    ctx.fillText(title, 40, 56);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 20px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(sub, 40, 94);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    const isLeft = labelVec.x < 0;
    spr.scale.set(1.24, 0.31, 1);
    spr.position.set(labelVec.x + (isLeft ? -0.60 : 0.60), labelVec.y, labelVec.z);
    grp.add(spr);
    return grp;
  }

  // =========================================================================
  // 1. RC Structural Slab (t=150mm, 45° Triple-Line Cut + Color 8 Non-Cut) + Rebar
  // =========================================================================
  const rcGroup = new THREE.Group();
  const rcTile = 0.44;
  const rcSolidMat = makeMat('rc-slab', { realColor: 0x808080, metalness: 0.0, roughness: 0.95, xrayOpacity: 0.16 });
  const rcCutX = makeMat('rc-slab', {
    realColor: 0xffffff,
    map: createRCHatchTexture(D / rcTile, rcH / rcTile),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.20
  });
  const rcCutZ = makeMat('rc-slab', {
    realColor: 0xffffff,
    map: createRCHatchTexture(W / rcTile, rcH / rcTile),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.20
  });
  const rcSlab = new THREE.Mesh(
    new THREE.BoxGeometry(W, rcH, D),
    [rcCutX, rcCutX, rcSolidMat, rcSolidMat, rcCutZ, rcCutZ]
  );
  rcSlab.position.set(0, slY - rcH / 2, 0);
  rcGroup.add(rcSlab);

  // Embedded double rebar grid (D10 @200) cleanly flush with cut faces (visible in X-ray & cut ends)
  const rebarMat = createSmartMaterial('bolt', 0x475569, { realColor: 0x334155, metalness: 0.72, roughness: 0.45 });
  const barYTop = slY - 35 * S;
  const barYBot = rcBotY + 35 * S;
  [barYTop, barYBot].forEach(function (by) {
    for (let rx = -W / 2 + 0.18; rx <= W / 2 - 0.15; rx += 0.36) {
      const bZ = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, D + 0.004, 8), rebarMat);
      bZ.rotation.x = Math.PI / 2;
      bZ.position.set(rx, by, 0);
      rcGroup.add(bZ);
    }
    for (let rz = -D / 2 + 0.18; rz <= D / 2 - 0.15; rz += 0.36) {
      const bX = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, W + 0.004, 8), rebarMat);
      bX.rotation.z = Math.PI / 2;
      bX.position.set(0, by + 0.014, rz);
      rcGroup.add(bX);
    }
  });

  // Reference FL hairline marker at front-left corner
  const flLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-W / 2 - 0.14, flY, D / 2),
    new THREE.Vector3(W / 2 + 0.14, flY, D / 2)
  ]);
  rcGroup.add(new THREE.Line(flLineGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })));

  rcGroup.add(createCallout(
    new THREE.Vector3(-W / 2 + 0.18, slY - rcH * 0.45, D / 2),
    new THREE.Vector3(-W / 2 - 0.32, slY - rcH * 0.65, D / 2 * 0.6),
    `RCスラブ SL = FL${dropMm > 0 ? '-' + dropMm : '±0'}`,
    `躯体厚 t=150mm（仕上げ代 ${dropMm}mm）`,
    '#cbd5e1'
  ));
  registerPart('rc-slab', rcGroup);

  // =========================================================================
  // 2, 3, 4. Mode-Specific Subbase, Adhesive/Interface, and Finish Layers
  // All outer edges align FLUSH with ±W/2 and ±D/2 (Unified Cut Plane!),
  // with stepped cutaway peel-backs from left (-X) so every layer is exposed!
  // =========================================================================
  const subbaseGroup = new THREE.Group();
  const adhesiveGroup = new THREE.Group();
  const finishGroup = new THREE.Group();

  const subX0 = -W / 2 + 0.34;   // Expose RC slab top on far left strip
  const adhX0 = -W / 2 + 0.72;   // Expose subbase layer next
  const finX0 = -W / 2 + 1.04;   // Expose adhesive/notched mortar next, finish on right half

  if (mode === 'kanagote') {
    // ① 金鏝押さえ (Direct steel-trowel finish on RC slab: SL = FL)
    const skinMat = makeMat('finish', { realColor: 0x9ca3af, metalness: 0.14, roughness: 0.22 });
    const sealerMat = makeMat('adhesive', { realColor: 0x64748b, metalness: 0.08, roughness: 0.35, transparent: true, opacity: 0.65 });
    const tampMat = makeMat('subbase', { realColor: 0x8b929e, metalness: 0.02, roughness: 0.85 });

    // Tamped / wood-float zone
    const tampW = (W / 2) - subX0;
    const tamp = new THREE.Mesh(new THREE.BoxGeometry(tampW, 0.008, D), tampMat);
    tamp.position.set(subX0 + tampW / 2, flY + 0.004, 0);
    subbaseGroup.add(tamp);

    // Surface hardener / sealer
    const sealW = (W / 2) - adhX0;
    const seal = new THREE.Mesh(new THREE.BoxGeometry(sealW, 0.006, D), sealerMat);
    seal.position.set(adhX0 + sealW / 2, flY + 0.011, 0);
    adhesiveGroup.add(seal);

    // Dense glossy steel-trowel finish (金鏝押さえ 2回掛け)
    const finW = (W / 2) - finX0;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(finW, 0.010, D), skinMat);
    fin.position.set(finX0 + finW / 2, flY + 0.019, 0);
    finishGroup.add(fin);

    // Control joint saw-cut groove (ひび割れ誘発目地カッター切り)
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.022, D), rebarMat);
    groove.position.set(finX0 + finW * 0.55, flY + 0.015, 0);
    finishGroup.add(groove);

    finishGroup.add(createCallout(
      new THREE.Vector3(finX0 + finW * 0.55, flY + 0.025, D * 0.2),
      new THREE.Vector3(W / 2 + 0.28, flY + 0.44, 0.1),
      '金鏝押さえ（直押さえ）',
      'SL=FL・緻密平滑仕上げ＋誘発目地',
      '#38bdf8'
    ));
    subbaseGroup.add(createCallout(
      new THREE.Vector3(subX0 + 0.16, flY + 0.01, D * 0.3),
      new THREE.Vector3(-W / 2 - 0.32, flY + 0.38, 0.1),
      'タンピング＋木鏝均し',
      'ブリーディング引き後に金鏝2回掛け',
      '#f59e0b'
    ));
  } else if (mode === 'tile') {
    // ② タイル張り (SL = FL-40: バサモルタル 25mm + くし目圧着 5mm + タイル 10mm)
    const mortH = 25 * S;
    const adhH = 5 * S;
    const tileH = 10 * S;

    const mortarMat = makeMat('subbase', { realColor: 0xffffff, map: createMortarTexture('#b8b2a6', '#78716c'), metalness: 0.02, roughness: 0.94 });
    const adhMat = makeMat('adhesive', { realColor: 0x9ca3af, metalness: 0.05, roughness: 0.85 });
    const tileMat = makeMat('finish', { realColor: 0xe2e8f0, metalness: 0.08, roughness: 0.24 });
    const groutMat = createSmartMaterial('generic', 0x64748b, { realColor: 0x64748b, roughness: 0.88 });

    // Subbase mortar (t=25mm)
    const mortW = (W / 2) - subX0;
    const mort = new THREE.Mesh(new THREE.BoxGeometry(mortW, mortH, D), mortarMat);
    mort.position.set(subX0 + mortW / 2, slY + mortH / 2, 0);
    subbaseGroup.add(mort);

    // Notched trowel adhesive mortar (くし目ゴテ圧着 t=5mm)
    const adhW = (W / 2) - adhX0;
    const adhBase = new THREE.Mesh(new THREE.BoxGeometry(adhW, adhH * 0.55, D), adhMat);
    adhBase.position.set(adhX0 + adhW / 2, slY + mortH + adhH * 0.275, 0);
    adhesiveGroup.add(adhBase);
    // Visible notched ridges in exposed zone (strictly stacked on adhBase, inset from X cut faces to prevent Z-fighting)
    const ridgeW = (finX0 - adhX0) - 0.006;
    const ridgeH = adhH * 0.45;
    for (let nz = -D / 2 + 0.03; rzOk(nz, D); nz += 0.045) {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(ridgeW, ridgeH, 0.018), adhMat);
      ridge.position.set((adhX0 + finX0) / 2, slY + mortH + adhH * 0.55 + ridgeH / 2, nz);
      adhesiveGroup.add(ridge);
    }

    // Porcelain floor tiles (300×300×10mm) + grout joints flush to +W/2 and ±D/2!
    const tileSize = 0.36;
    const jointW = 0.014;
    const tileY = slY + mortH + adhH + tileH / 2;
    const groutSlab = new THREE.Mesh(new THREE.BoxGeometry((W / 2) - finX0 - 0.004, tileH * 0.85, D - 0.004), groutMat);
    groutSlab.position.set(finX0 + ((W / 2) - finX0) / 2, tileY - tileH * 0.075, 0);
    finishGroup.add(groutSlab);

    for (let tx = finX0; tx < W / 2 - 0.02; tx += tileSize) {
      const x1 = Math.min(tx + tileSize - jointW, W / 2);
      const tw = x1 - tx;
      if (tw <= 0.01) continue;
      for (let tz = -D / 2; tz < D / 2 - 0.02; tz += tileSize) {
        const z1 = Math.min(tz + tileSize - jointW, D / 2);
        const td = z1 - tz;
        if (td <= 0.01) continue;
        const tile = new THREE.Mesh(new THREE.BoxGeometry(tw, tileH, td), tileMat);
        tile.position.set(tx + tw / 2, tileY, tz + td / 2);
        finishGroup.add(tile);
      }
    }

    subbaseGroup.add(createCallout(
      new THREE.Vector3(subX0 + 0.16, slY + mortH * 0.5, D / 2),
      new THREE.Vector3(-W / 2 - 0.32, slY + 0.28, 0.35),
      '下地モルタル t=25mm',
      'バサモルタル 1:3（レベル・勾配調整）',
      '#f59e0b'
    ));
    adhesiveGroup.add(createCallout(
      new THREE.Vector3((adhX0 + finX0) / 2, slY + mortH + adhH, D * 0.25),
      new THREE.Vector3(W / 2 + 0.28, flY + 0.12, 0.45),
      'くし目ゴテ圧着 t=5mm',
      '張り付けモルタル全面密着（団子厳禁）',
      '#fbbf24'
    ));
    finishGroup.add(createCallout(
      new THREE.Vector3(finX0 + 0.48, flY, 0),
      new THREE.Vector3(W / 2 + 0.28, flY + 0.48, -0.10),
      '磁器質床タイル t=10mm',
      '300角＋目地セメント（SL=FL-40）',
      '#38bdf8'
    ));
  } else if (mode === 'fukashi') {
    // ③ 天端ふかし (SL = FL-60: プライマー + ふかしモルタル/押えコン t=60 + 溶接金網φ3.2 + 金鏝)
    const fukH = 60 * S;
    const primH = 4 * S;

    const primMat = makeMat('adhesive', { realColor: 0xf59e0b, metalness: 0.05, roughness: 0.45 });
    const fukMat = makeMat('subbase', { realColor: 0xffffff, map: createMortarTexture('#a8a29e', '#57534e'), metalness: 0.02, roughness: 0.92, xrayOpacity: 0.25 });
    const topMat = makeMat('finish', { realColor: 0x9ca3af, metalness: 0.12, roughness: 0.28 });

    // Primer layer on RC slab
    const primW = (W / 2) - subX0;
    const prim = new THREE.Mesh(new THREE.BoxGeometry(primW, primH, D), primMat);
    prim.position.set(subX0 + primW / 2, slY + primH / 2, 0);
    adhesiveGroup.add(prim);

    // Welded wire mesh (溶接金網 φ3.2-100×100) peeking out in the middle cutaway (ends inset inside D & X)
    const meshY = slY + fukH * 0.52;
    for (let mx = adhX0; mx <= W / 2 - 0.04; mx += 0.20) {
      const bz = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, D - 0.008, 6), rebarMat);
      bz.rotation.x = Math.PI / 2;
      bz.position.set(mx, meshY, 0);
      subbaseGroup.add(bz);
    }
    const meshSpanX = (W / 2) - adhX0 - 0.008;
    for (let mz = -D / 2 + 0.10; mz <= D / 2 - 0.08; mz += 0.20) {
      const bx = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, meshSpanX, 6), rebarMat);
      bx.rotation.z = Math.PI / 2;
      bx.position.set(adhX0 + meshSpanX / 2, meshY + 0.010, mz);
      subbaseGroup.add(bx);
    }

    // Split fukashi body & steel-trowel top skin cleanly around expansion joint (zero overlapping faces!)
    const fukW = (W / 2) - finX0;
    const ejW = 0.016;
    const ejX = finX0 + fukW * 0.55;
    const skinH = 0.010;
    const fukBodyH = fukH - primH - skinH;
    const leftW = (ejX - ejW / 2) - finX0;
    const rightX0 = ejX + ejW / 2;
    const rightW = (W / 2) - rightX0;

    const fukL = new THREE.Mesh(new THREE.BoxGeometry(leftW, fukBodyH, D), fukMat);
    fukL.position.set(finX0 + leftW / 2, slY + primH + fukBodyH / 2, 0);
    const fukR = new THREE.Mesh(new THREE.BoxGeometry(rightW, fukBodyH, D), fukMat);
    fukR.position.set(rightX0 + rightW / 2, slY + primH + fukBodyH / 2, 0);
    subbaseGroup.add(fukL, fukR);

    const topSkinL = new THREE.Mesh(new THREE.BoxGeometry(leftW, skinH, D), topMat);
    topSkinL.position.set(finX0 + leftW / 2, flY - skinH / 2, 0);
    const topSkinR = new THREE.Mesh(new THREE.BoxGeometry(rightW, skinH, D), topMat);
    topSkinR.position.set(rightX0 + rightW / 2, flY - skinH / 2, 0);
    const expJointH = fukH - primH + 0.002;
    const expJoint = new THREE.Mesh(new THREE.BoxGeometry(ejW - 0.001, expJointH, D), rebarMat);
    expJoint.position.set(ejX, slY + primH + expJointH / 2, 0);
    finishGroup.add(topSkinL, topSkinR, expJoint);

    adhesiveGroup.add(createCallout(
      new THREE.Vector3(subX0 + 0.16, slY + primH, D * 0.35),
      new THREE.Vector3(-W / 2 - 0.32, slY + 0.34, 0.30),
      '躯体界面プライマー',
      '吸水調整＋目荒らし（浮き・剥離防止）',
      '#f59e0b'
    ));
    subbaseGroup.add(createCallout(
      new THREE.Vector3(adhX0 + 0.14, meshY, D * 0.25),
      new THREE.Vector3(W / 2 + 0.28, flY + 0.14, 0.45),
      '溶接金網 φ3.2-100×100',
      '厚ふかし(t=60)のひび割れ防止補強',
      '#fbbf24'
    ));
    finishGroup.add(createCallout(
      new THREE.Vector3(finX0 + fukW * 0.55, flY + 0.01, -0.10),
      new THREE.Vector3(W / 2 + 0.28, flY + 0.48, -0.15),
      '天端ふかし t=60mm',
      '金鏝押さえ＋伸縮目地（SL=FL-60）',
      '#38bdf8'
    ));
  } else if (mode === 'vinyl') {
    // ④ ビニル床シート (SL = FL-10: SL材 8mm + 接着剤 + 長尺ビニルシート 2.0mm + 熱溶接棒)
    const slMatH = 8 * S;
    const sheetH = 3.5 * S; // Slightly exaggerated for crisp 3D visibility (real 2.0–2.5mm)

    const slMat = makeMat('subbase', { realColor: 0xd6d3d1, metalness: 0.04, roughness: 0.42 });
    const glueMat = makeMat('adhesive', { realColor: 0xfde047, metalness: 0.05, roughness: 0.55 });
    const vinylMat = makeMat('finish', { realColor: 0x3b82f6, metalness: 0.06, roughness: 0.34 });
    const weldRodMat = createSmartMaterial('generic', 0x0ea5e9, { realColor: 0x93c5fd, roughness: 0.25 });

    // Self-leveling compound (t=8mm)
    const slW = (W / 2) - subX0;
    const slLayer = new THREE.Mesh(new THREE.BoxGeometry(slW, slMatH, D), slMat);
    slLayer.position.set(subX0 + slW / 2, slY + slMatH / 2, 0);
    subbaseGroup.add(slLayer);

    // Adhesive layer
    const glueW = (W / 2) - adhX0;
    const glueLayer = new THREE.Mesh(new THREE.BoxGeometry(glueW, 0.006, D), glueMat);
    glueLayer.position.set(adhX0 + glueW / 2, slY + slMatH + 0.003, 0);
    adhesiveGroup.add(glueLayer);

    // Vinyl sheet (2 strips joined by a crisp heat-welded seam rod!)
    const vW = (W / 2) - finX0;
    const sheetY = slY + slMatH + 0.006 + sheetH / 2;
    const stripA = new THREE.Mesh(new THREE.BoxGeometry(vW, sheetH, D * 0.49), vinylMat);
    stripA.position.set(finX0 + vW / 2, sheetY, -D * 0.255);
    const stripB = new THREE.Mesh(new THREE.BoxGeometry(vW, sheetH, D * 0.49), vinylMat);
    stripB.position.set(finX0 + vW / 2, sheetY, D * 0.255);
    const weldRod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, vW, 8), weldRodMat);
    weldRod.rotation.z = Math.PI / 2;
    weldRod.position.set(finX0 + vW / 2, sheetY + sheetH * 0.35, 0);
    finishGroup.add(stripA, stripB, weldRod);

    subbaseGroup.add(createCallout(
      new THREE.Vector3(subX0 + 0.18, slY + slMatH, D * 0.35),
      new THREE.Vector3(-W / 2 - 0.32, slY + 0.36, 0.30),
      'SL材（セルフレベリング）',
      't=8mm 流し込み平滑調整',
      '#f59e0b'
    ));
    adhesiveGroup.add(createCallout(
      new THREE.Vector3((adhX0 + finX0) / 2, slY + slMatH + 0.006, D * 0.25),
      new THREE.Vector3(W / 2 + 0.28, flY + 0.14, 0.45),
      '専用接着剤（全面塗布）',
      '下地含水率確認＋オープンタイム管理',
      '#fbbf24'
    ));
    finishGroup.add(createCallout(
      new THREE.Vector3(finX0 + vW * 0.5, sheetY + sheetH * 0.5, 0),
      new THREE.Vector3(W / 2 + 0.28, flY + 0.48, -0.10),
      '長尺ビニル床シート t=2.0',
      '継目熱溶接棒シーム（SL=FL-10）',
      '#38bdf8'
    ));
  } else {
    // ⑤ 石張り (SL = FL-65: バサモルタル 35mm + ノロ 5mm + 天然御影石 25mm)
    const basaH = 35 * S;
    const noroH = 5 * S;
    const stoneH = 25 * S;

    const basaMat = makeMat('subbase', { realColor: 0xffffff, map: createMortarTexture('#c2bab0', '#78716c'), metalness: 0.02, roughness: 0.95 });
    const noroMat = makeMat('adhesive', { realColor: 0x64748b, metalness: 0.06, roughness: 0.72 });
    const stoneMat = makeMat('finish', { realColor: 0xffffff, map: createStoneTexture(), metalness: 0.12, roughness: 0.18 });
    const jointMat = createSmartMaterial('generic', 0xe2e8f0, { realColor: 0xe2e8f0, roughness: 0.85 });

    // Dry-pack mortar bed (バサモルタル t=35mm)
    const basaW = (W / 2) - subX0;
    const basa = new THREE.Mesh(new THREE.BoxGeometry(basaW, basaH, D), basaMat);
    basa.position.set(subX0 + basaW / 2, slY + basaH / 2, 0);
    subbaseGroup.add(basa);

    // Cement paste slurry (ノロ t=5mm)
    const noroW = (W / 2) - adhX0;
    const noro = new THREE.Mesh(new THREE.BoxGeometry(noroW, noroH, D), noroMat);
    noro.position.set(adhX0 + noroW / 2, slY + basaH + noroH / 2, 0);
    adhesiveGroup.add(noro);

    // Thick polished granite slabs (400×400×t=25mm) + tight 2–3mm joints
    const slabSz = 0.52;
    const jt = 0.010;
    const stoneY = slY + basaH + noroH + stoneH / 2;
    const jointBase = new THREE.Mesh(new THREE.BoxGeometry((W / 2) - finX0 - 0.004, stoneH * 0.88, D - 0.004), jointMat);
    jointBase.position.set(finX0 + ((W / 2) - finX0) / 2, stoneY - stoneH * 0.06, 0);
    finishGroup.add(jointBase);

    for (let sx = finX0; sx < W / 2 - 0.02; sx += slabSz) {
      const x1 = Math.min(sx + slabSz - jt, W / 2);
      const sw = x1 - sx;
      if (sw <= 0.01) continue;
      for (let sz = -D / 2; sz < D / 2 - 0.02; sz += slabSz) {
        const z1 = Math.min(sz + slabSz - jt, D / 2);
        const sd = z1 - sz;
        if (sd <= 0.01) continue;
        const st = new THREE.Mesh(new THREE.BoxGeometry(sw, stoneH, sd), stoneMat);
        st.position.set(sx + sw / 2, stoneY, sz + sd / 2);
        finishGroup.add(st);
      }
    }

    subbaseGroup.add(createCallout(
      new THREE.Vector3(subX0 + 0.16, slY + basaH * 0.5, D / 2),
      new THREE.Vector3(-W / 2 - 0.32, slY + 0.30, 0.35),
      '敷きモルタル（バサ）t=35',
      '硬練りバサ＋白華防止（低アルカリ）',
      '#f59e0b'
    ));
    adhesiveGroup.add(createCallout(
      new THREE.Vector3((adhX0 + finX0) / 2, slY + basaH + noroH, D * 0.25),
      new THREE.Vector3(W / 2 + 0.28, flY + 0.12, 0.45),
      'セメントノロ t=5mm',
      '石裏面へ全面密着（空隙・割れ防止）',
      '#fbbf24'
    ));
    finishGroup.add(createCallout(
      new THREE.Vector3(finX0 + 0.45, flY, 0),
      new THREE.Vector3(W / 2 + 0.28, flY + 0.48, -0.10),
      '天然石（御影石）t=25mm',
      '突き付け目地 2〜3mm（SL=FL-65）',
      '#38bdf8'
    ));
  }

  function rzOk(nz, depth) { return nz < depth / 2 - 0.02; }

  registerPart('subbase', subbaseGroup);
  registerPart('adhesive', adhesiveGroup);
  registerPart('finish', finishGroup);

  return new THREE.Group();
}

export function build2DSection({ model, spec }) {
  const mode = spec.mode || 'tile';
  const dropMm = spec.slabDropMm || 0;

  // Vertical scale: 1mm = 2.0px so even thin layers (2mm vinyl, 5mm adhesive) read crisply
  const k = 2.1;
  const xL = 175;
  const xR = 645;
  const yFL = 185; // Fixed FL±0 datum
  const ySL = yFL + dropMm * k;
  const rcH = 150 * 1.45; // Compacted RC slab visual height representing t=150
  const yRCBot = ySL + rcH;

  function dimV(x, y1, y2, text, ex1, ex2, side = 'right') {
    const mid = (y1 + y2) / 2;
    let s = '';
    const extDir = side === 'left' ? -5 : 5;
    if (ex1 !== undefined) s += `<line x1="${ex1}" y1="${y1}" x2="${x + extDir}" y2="${y1}" stroke="#64748b" stroke-width="0.75"/>`;
    if (ex2 !== undefined) s += `<line x1="${ex2}" y1="${y2}" x2="${x + extDir}" y2="${y2}" stroke="#64748b" stroke-width="0.75"/>`;
    s += `<line x1="${x}" y1="${y1 - 3}" x2="${x}" y2="${y2 + 3}" stroke="#334155" stroke-width="0.9"/>`;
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
      <line x1="${x}" y1="${y - 11}" x2="${x + dir * 74}" y2="${y - 11}" stroke="#0f172a" stroke-width="1"/>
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

  // Build finish layers & callouts per mode
  let layersSvg = '';
  let dimsSvg = '';
  let calloutsSvg = '';
  // Permanent RC rule: exposed concrete top = solid; internal boundary touching fukashi concrete = dashed
  const rcTopStroke = mode === 'fukashi' ? 'stroke="#334155" stroke-width="1.5" stroke-dasharray="6,4"' : 'stroke="#0f172a" stroke-width="2.1"';

  if (mode === 'kanagote') {
    layersSvg = `
      <line x1="${xL}" y1="${yFL}" x2="${xR}" y2="${yFL}" stroke="#0f172a" stroke-width="2.6"/>
      <line x1="${xL}" y1="${yFL + 4}" x2="${xR}" y2="${yFL + 4}" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="4,3"/>
    `;
    dimsSvg = dimV(xR + 40, ySL, yRCBot, 'RCスラブ 150', xR, xR, 'right');
    calloutsSvg = `
      ${callout(330, yFL, 330, 118, '金鏝押さえ 2回掛け（SL = FL 直押さえ仕上げ）', 'start')}
      ${callout(490, yFL + 4, 520, 148, '表面強化材・防塵シーラー（オプション）', 'start')}
    `;
  } else if (mode === 'tile') {
    const hTile = 10 * k;
    const hAdh = 5 * k;
    const hMortar = 25 * k;
    const yTileBot = yFL + hTile;
    const yAdhBot = yTileBot + hAdh;
    // Mortar bed
    layersSvg += `<rect x="${xL}" y="${yAdhBot}" width="${xR - xL}" height="${hMortar}" fill="url(#mortar-i05)" stroke="#475569" stroke-width="1"/>`;
    // Adhesive comb layer
    layersSvg += `<rect x="${xL}" y="${yTileBot}" width="${xR - xL}" height="${hAdh}" fill="#cbd5e1" stroke="#334155" stroke-width="0.9"/>`;
    // Tiles (300mm modules with 4mm joints)
    const tileW = 112;
    const jointW = 5;
    for (let x = xL + 4; x < xR - 10; x += tileW + jointW) {
      const w = Math.min(tileW, xR - x - 4);
      layersSvg += `<rect x="${x}" y="${yFL}" width="${w}" height="${hTile}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.4"/>`;
      if (x + w + jointW < xR) {
        layersSvg += `<rect x="${x + w}" y="${yFL + 1.5}" width="${jointW}" height="${hTile - 1.5}" fill="#94a3b8"/>`;
      }
    }
    dimsSvg = `
      ${dimV(xR + 30, yFL, yTileBot, 'タイル 10', xR, xR, 'right')}
      ${dimV(xR + 30, yTileBot, yAdhBot, '圧着 5', xR, xR, 'right')}
      ${dimV(xR + 30, yAdhBot, ySL, 'バサ 25', xR, xR, 'right')}
      ${dimV(xR + 125, yFL, ySL, '計 40', xR + 90, xR + 90, 'right')}
      ${dimV(xR + 125, ySL, yRCBot, 'RC 150', xR + 90, xR + 90, 'right')}
    `;
    calloutsSvg = `
      ${callout(290, yFL + hTile / 2, 290, 108, '磁器質床タイル 300×300×t=10 ＋ 目地セメント(3〜5mm)', 'start')}
      ${callout(380, yTileBot + hAdh / 2, 415, 138, 'くし目ゴテ圧着モルタル t=5', 'start')}
      ${callout(450, yAdhBot + hMortar / 2, 495, 164, 'バサモルタル t=25（1:3 勾配調整）', 'start')}
    `;
  } else if (mode === 'fukashi') {
    const hFuk = 60 * k;
    const yMesh = yFL + hFuk * 0.48;
    // Fukashi concrete with lighter top-right to bottom-left gray diagonal hatch (matching S06 rule)
    layersSvg += `<rect x="${xL}" y="${yFL}" width="${xR - xL}" height="${hFuk}" fill="url(#fukashi-i05)"/>`;
    layersSvg += `<line x1="${xL}" y1="${yFL}" x2="${xR}" y2="${yFL}" stroke="#0f172a" stroke-width="2.2"/>`;
    // Wire mesh φ3.2-100x100
    layersSvg += `<line x1="${xL + 8}" y1="${yMesh}" x2="${xR - 8}" y2="${yMesh}" stroke="#dc2626" stroke-width="1.3"/>`;
    for (let x = xL + 28; x < xR - 12; x += 48) {
      layersSvg += `<circle cx="${x}" cy="${yMesh}" r="2.6" fill="#dc2626"/>`;
    }
    // Primer / bonding line at RC interface
    layersSvg += `<line x1="${xL}" y1="${ySL - 2.5}" x2="${xR}" y2="${ySL - 2.5}" stroke="#2563eb" stroke-width="1.2" stroke-dasharray="3,2"/>`;
    dimsSvg = `
      ${dimV(xR + 36, yFL, ySL, 'ふかし 60', xR, xR, 'right')}
      ${dimV(xR + 36, ySL, yRCBot, 'RCスラブ 150', xR, xR, 'right')}
    `;
    calloutsSvg = `
      ${callout(290, yFL, 290, 106, '天端金鏝押さえ仕上げ（伸縮目地 @3m以内）', 'start')}
      ${callout(364, yMesh, 395, 134, '溶接金網 φ3.2-100×100（ひび割れ防止）', 'start')}
      ${callout(470, ySL - 2.5, 505, 162, '躯体界面プライマー（構造境界＝破線表示）', 'start')}
    `;
  } else if (mode === 'vinyl') {
    const hSheet = Math.max(5.5, 2.0 * k);
    const hSL = 8.0 * k;
    const ySheetBot = yFL + hSheet;
    // SL self-leveling compound
    layersSvg += `<rect x="${xL}" y="${ySheetBot}" width="${xR - xL}" height="${ySL - ySheetBot}" fill="url(#sl-i05)" stroke="#64748b" stroke-width="0.9"/>`;
    // Vinyl sheet t=2.0
    layersSvg += `<rect x="${xL}" y="${yFL}" width="${xR - xL}" height="${hSheet}" fill="#bae6fd" stroke="#0369a1" stroke-width="1.3"/>`;
    // Heat-welded seam rod
    const xSeam = (xL + xR) / 2;
    layersSvg += `<polygon points="${xSeam - 4},${yFL} ${xSeam + 4},${yFL} ${xSeam},${ySheetBot}" fill="#0284c7"/>`;
    dimsSvg = `
      ${dimV(xR + 30, yFL, ySL, '計 10 (シート2+SL8)', xR, xR, 'right')}
      ${dimV(xR + 30, ySL, yRCBot, 'RCスラブ 150', xR, xR, 'right')}
    `;
    calloutsSvg = `
      ${callout(xSeam, yFL + 2, xSeam + 20, 108, '長尺ビニル床シート t=2.0 ＋ 継目熱溶接棒', 'start')}
      ${callout(310, ySheetBot, 340, 138, 'ウレタン／アクリル系接着剤（くし目塗布）', 'start')}
      ${callout(460, ySheetBot + (ySL - ySheetBot) / 2, 495, 164, 'SL材（セルフレベリング材 t=8）', 'start')}
    `;
  } else if (mode === 'stone') {
    const hStone = 25 * k;
    const hNoro = 5 * k;
    const hBasa = 35 * k;
    const yStoneBot = yFL + hStone;
    const yNoroBot = yStoneBot + hNoro;
    // Basa mortar
    layersSvg += `<rect x="${xL}" y="${yNoroBot}" width="${xR - xL}" height="${hBasa}" fill="url(#mortar-i05)" stroke="#475569" stroke-width="1"/>`;
    // Cement paste (Noro)
    layersSvg += `<rect x="${xL}" y="${yStoneBot}" width="${xR - xL}" height="${hNoro}" fill="#94a3b8" stroke="#334155" stroke-width="0.9"/>`;
    // Granite slabs (400mm modules)
    const stoneW = 148;
    const jointW = 3.5;
    for (let x = xL + 4; x < xR - 10; x += stoneW + jointW) {
      const w = Math.min(stoneW, xR - x - 4);
      layersSvg += `<rect x="${x}" y="${yFL}" width="${w}" height="${hStone}" fill="url(#stone-i05)" stroke="#0f172a" stroke-width="1.6"/>`;
    }
    dimsSvg = `
      ${dimV(xR + 30, yFL, yStoneBot, '御影石 25', xR, xR, 'right')}
      ${dimV(xR + 30, yStoneBot, yNoroBot, 'ノロ 5', xR, xR, 'right')}
      ${dimV(xR + 30, yNoroBot, ySL, '敷モルタル 35', xR, xR, 'right')}
      ${dimV(xR + 142, yFL, ySL, '計 65', xR + 108, xR + 108, 'right')}
      ${dimV(xR + 142, ySL, yRCBot, 'RC 150', xR + 108, xR + 108, 'right')}
    `;
    calloutsSvg = `
      ${callout(290, yFL + hStone / 2, 290, 106, '本磨き御影石 400×400×t=25 ＋ 突き付け目地(2〜3mm)', 'start')}
      ${callout(390, yStoneBot + hNoro / 2, 420, 134, 'セメントペースト（ノロ t=5 裏面全面塗布）', 'start')}
      ${callout(480, yNoroBot + hBasa / 2, 515, 162, '敷きモルタル（硬練りバサ t=35 低アルカリ）', 'start')}
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 620" width="920" height="620" style="background:#ffffff; display:block;">
    <defs>
      <pattern id="rc-triple-i05" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <rect width="24" height="24" fill="#f1f5f9"/>
        <line x1="0" y1="0" x2="0" y2="24" stroke="#64748b" stroke-width="0.85"/>
        <line x1="3.2" y1="0" x2="3.2" y2="24" stroke="#64748b" stroke-width="0.65"/>
        <line x1="6.4" y1="0" x2="6.4" y2="24" stroke="#64748b" stroke-width="0.85"/>
      </pattern>
      <!-- Lighter top-right to bottom-left gray diagonal hatch for fukashi concrete -->
      <pattern id="fukashi-i05" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="12" height="12" fill="#f8fafc"/>
        <line x1="0" y1="0" x2="0" y2="12" stroke="#94a3b8" stroke-width="0.75"/>
      </pattern>
      <pattern id="mortar-i05" width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill="#f5f5f4"/>
        <circle cx="3" cy="4" r="1" fill="#78716c"/>
        <circle cx="10" cy="3" r="0.8" fill="#78716c"/>
        <circle cx="7" cy="10" r="1.1" fill="#78716c"/>
        <circle cx="12" cy="11" r="0.7" fill="#78716c"/>
      </pattern>
      <pattern id="sl-i05" width="10" height="10" patternUnits="userSpaceOnUse">
        <rect width="10" height="10" fill="#e7e5e4"/>
        <circle cx="2.5" cy="5" r="0.65" fill="#78716c"/>
        <circle cx="7.5" cy="2.5" r="0.65" fill="#78716c"/>
      </pattern>
      <pattern id="stone-i05" width="18" height="18" patternUnits="userSpaceOnUse">
        <rect width="18" height="18" fill="#d6d3d1"/>
        <circle cx="4" cy="5" r="1.2" fill="#57534e" opacity="0.5"/>
        <circle cx="12" cy="13" r="1.5" fill="#44403c" opacity="0.45"/>
        <circle cx="14" cy="4" r="0.9" fill="#f5f5f4" opacity="0.8"/>
      </pattern>
    </defs>

    <!-- Title Block -->
    <text x="24" y="30" font-family="Noto Sans JP, sans-serif" font-size="14" font-weight="700" fill="#0f172a">I05 床仕上構成 断面詳細図（S=1:2相当）</text>
    <text x="24" y="48" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#475569">${spec.label} ｜ ${spec.desc}</text>
    <rect x="690" y="16" width="206" height="36" rx="4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
    <text x="793" y="31" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="#0f172a">SL = FL ${dropMm === 0 ? '± 0' : '- ' + dropMm} mm</text>
    <text x="793" y="45" text-anchor="middle" font-family="Noto Sans JP, sans-serif" font-size="9" fill="#475569">${mode === 'fukashi' ? '躯体ふかし界面：破線表示' : '躯体仕上境界面：実線表示'}</text>

    <!-- FL Reference Line -->
    <line x1="50" y1="${yFL}" x2="${xR + 175}" y2="${yFL}" stroke="#0284c7" stroke-width="0.9" stroke-dasharray="10,4,2,4"/>
    ${flMark(105, yFL, 'FL±0', 'left')}

    <!-- SL Reference Line (when dropped) -->
    ${dropMm > 0 ? `
      <line x1="50" y1="${ySL}" x2="${xL}" y2="${ySL}" stroke="#64748b" stroke-width="0.8" stroke-dasharray="5,3"/>
      ${flMark(105, ySL, 'SL-' + dropMm, 'left')}
    ` : ''}

    <!-- RC Floor Slab -->
    <rect x="${xL}" y="${ySL}" width="${xR - xL}" height="${rcH}" fill="url(#rc-triple-i05)"/>
    <line x1="${xL}" y1="${ySL}" x2="${xR}" y2="${ySL}" ${rcTopStroke}/>
    <line x1="${xL}" y1="${yRCBot}" x2="${xR}" y2="${yRCBot}" stroke="#0f172a" stroke-width="2"/>
    <!-- Slab rebar schematic -->
    <line x1="${xL + 10}" y1="${ySL + 32}" x2="${xR - 10}" y2="${ySL + 32}" stroke="#475569" stroke-width="1.2"/>
    <line x1="${xL + 10}" y1="${yRCBot - 32}" x2="${xR - 10}" y2="${yRCBot - 32}" stroke="#475569" stroke-width="1.2"/>
    ${[220, 310, 400, 490, 580].map(rx => `<circle cx="${rx}" cy="${ySL + 32}" r="2.8" fill="#475569"/><circle cx="${rx}" cy="${yRCBot - 32}" r="2.8" fill="#475569"/>`).join('')}

    <!-- Finish Layers -->
    ${layersSvg}

    <!-- Left/Right Cut Edges -->
    <line x1="${xL}" y1="${yFL - 8}" x2="${xL}" y2="${yRCBot + 8}" stroke="#64748b" stroke-width="1" stroke-dasharray="6,3"/>
    <line x1="${xR}" y1="${yFL - 8}" x2="${xR}" y2="${yRCBot + 8}" stroke="#64748b" stroke-width="1" stroke-dasharray="6,3"/>

    <!-- Dimensions & Callouts -->
    ${dimsSvg}
    ${calloutsSvg}

    <text x="${(xL + xR) / 2}" y="${ySL + rcH * 0.54}" text-anchor="middle" font-family="Noto Sans JP, sans-serif" font-size="11.5" font-weight="700" fill="#334155">RC床スラブ t=150（45°三重線統一ハッチ）</text>
  </svg>`;
}
