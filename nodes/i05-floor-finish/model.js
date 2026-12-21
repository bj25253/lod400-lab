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
