// --- Build Model 3: QL Deck (QL99-75 / QL99-50) × Steel Girder & Sub-Beam ---
// Supports:
//   - 'flush-sub'         : Flush-top Sub-Beam (H-300×150 at Y=0, upper flange cope R18, G.PL-12 + HTB S10T)
//                           with QL Deck SPLIT into TWO sheets butt-jointed directly over the Sub-Beam!
//   - 'perp' + hasSubBeam : Pattern 1 + Dropped Sub-Beam (-150mm) + Cut-T (CT-150×150) + G.PL-12 + HTB S10T
//   - 'perp'              : Ribs perpendicular to girder (2-sheet butt joint + end closure caps)
//   - 'parallel'          : Ribs parallel to girder (2-sheet side-lap interlocking seam on flange)
// Permanent CAD drafting standards:
// - RC Cut Faces: 45° Triple-Line Wide-Interval Hatch over Color 8 Gray (#808080)
// - RC Non-Cut Faces: Solid Color 8 Gray (#808080)
// - Zero MeshBasicMaterial (always MeshStandardMaterial for emissive compatibility)
export function buildModel({ model, spec, createSmartMaterial, registerPart, clipPlane }) {
  const S = 0.002;                    // Scale: 1m = 2.0 units (100mm = 0.20, 150mm = 0.30)
  const ribH = (spec.ribH || 75) * S; // QL99-75: 75mm, QL99-50: 50mm
  const slabTotalH = (spec.slabTotalH || 130) * S;
  const studH = (spec.studH || 120) * S;
  const isParallel = spec.orientation === 'parallel';
  const isFlushSub = spec.orientation === 'flush-sub' || Boolean(spec.hasFlushSubBeam);
  const hasSubBeam = Boolean(spec.hasSubBeam);

  const pitch = 300 * S;              // Standard QL rib pitch: 300mm (2 ribs per 600mm sheet)
  const numRibs = 4;                  // 4 ribs = 1200mm total width shown (2 side-by-side QL sheets)
  const deckW = numRibs * pitch;      // 1200mm (2.40 units)
  const halfW = deckW / 2;            // ±1.20
  const spanLen = 780 * S;            // Length along rib direction for 'perp'
  const parLenZ = 1150 * S;           // Length along girder (Z) for 'parallel' & 'flush-sub'
  const seamGap = 0.016;

  // QL trapezoidal rib geometry (true Japanese QL99 proportions)
  const ribBotW = 148 * S;
  const ribTopW = 112 * S;
  const troughFlat = pitch - ribBotW;
  const plateT = 0.013;

  // Main Steel Girder H-500×200×10×16
  const beamW = 200 * S;
  const beamH = 500 * S;
  const tf = 16 * S;
  const tw = 10 * S;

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
    ctx.fillStyle = '#c0c0c0';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#000000';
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

  // --- Clean 3D Architectural Leader Callout (MeshStandardMaterial dots = zero-crash!) ---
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
    spr.scale.set(1.22, 0.305, 1);
    spr.position.set(labelVec.x + (isLeft ? -0.59 : 0.59), labelVec.y, labelVec.z);
    grp.add(spr);
    return grp;
  }

  // Exact QL Deck top surface height Y(u) for any coordinate u relative to uOrigin
  function qlTopYFromOrigin(u, uOrigin) {
    const shifted = u - uOrigin;
    const local = ((shifted % pitch) + pitch) % pitch;
    const s = (ribBotW - ribTopW) * 0.5;
    const rStart = troughFlat * 0.5;
    const rEnd = rStart + ribBotW;
    if (local <= rStart || local >= rEnd) return plateT;
    if (local < rStart + s) return plateT + ((local - rStart) / s) * ribH;
    if (local > rEnd - s) return plateT + ((rEnd - local) / s) * ribH;
    return ribH + plateT;
  }
  function qlTopY(u) {
    return qlTopYFromOrigin(u, -halfW);
  }

  // Helper: Build trapezoidal QL strip profile for `ribCount` ribs starting at uOrigin
  function createQLStripShape(uOrigin, ribCount) {
    const shape = new THREE.Shape();
    const s = (ribBotW - ribTopW) * 0.5;
    shape.moveTo(uOrigin, 0);
    for (let i = 0; i < ribCount; i++) {
      const u0 = uOrigin + i * pitch;
      shape.lineTo(u0 + troughFlat * 0.5, 0);
      shape.lineTo(u0 + troughFlat * 0.5 + s, ribH);
      shape.lineTo(u0 + troughFlat * 0.5 + s + ribTopW, ribH);
      shape.lineTo(u0 + troughFlat * 0.5 + ribBotW, 0);
      shape.lineTo(u0 + pitch, 0);
    }
    for (let i = ribCount - 1; i >= 0; i--) {
      const u0 = uOrigin + i * pitch;
      shape.lineTo(u0 + pitch, plateT);
      shape.lineTo(u0 + troughFlat * 0.5 + ribBotW - 0.006, plateT);
      shape.lineTo(u0 + troughFlat * 0.5 + s + ribTopW - 0.005, ribH + plateT);
      shape.lineTo(u0 + troughFlat * 0.5 + s + 0.005, ribH + plateT);
      shape.lineTo(u0 + troughFlat * 0.5 + 0.006, plateT);
    }
    shape.lineTo(uOrigin, plateT);
    shape.closePath();
    return shape;
  }

  // Helper: World-scale planar UVs so 45° triple-line RC hatch NEVER stretches!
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

  // Helper: Add one S10T M20 High-Strength Bolt (head, washer, nut, pin tip, white JASS 6 match-mark)
  function addS10TBolt(targetGrp, bx, by, zBackGpl, zFrontWeb, htbMat, markMat) {
    const headGeo = new THREE.CylinderGeometry(16 * S, 16 * S, 13 * S, 6);
    headGeo.rotateX(Math.PI / 2);
    const head = new THREE.Mesh(headGeo, htbMat);
    head.position.set(bx, by, zBackGpl - 7 * S);

    const washGeo = new THREE.CylinderGeometry(18.5 * S, 18.5 * S, 4 * S, 16);
    washGeo.rotateX(Math.PI / 2);
    const wash = new THREE.Mesh(washGeo, htbMat);
    wash.position.set(bx, by, zFrontWeb + 2 * S);

    const nutGeo = new THREE.CylinderGeometry(16 * S, 16 * S, 16 * S, 6);
    nutGeo.rotateX(Math.PI / 2);
    const nut = new THREE.Mesh(nutGeo, htbMat);
    nut.position.set(bx, by, zFrontWeb + 12 * S);

    const tipGeo = new THREE.CylinderGeometry(9.5 * S, 9.5 * S, 8 * S, 10);
    tipGeo.rotateX(Math.PI / 2);
    const tip = new THREE.Mesh(tipGeo, htbMat);
    tip.position.set(bx, by, zFrontWeb + 22 * S);

    const mark = new THREE.Mesh(new THREE.BoxGeometry(3.2 * S, 22 * S, 2 * S), markMat);
    mark.position.set(bx, by + 5 * S, zFrontWeb + 21 * S);
    mark.rotation.z = -0.35;

    targetGrp.add(head, wash, nut, tip, mark);
  }

  // =========================================================================
  // 1. Main Steel Girder (H-500×200×10×16) — Runs along Z, top flange at Y = 0
  // =========================================================================
  const girderGroup = new THREE.Group();
  const girderMat = makeMat('girder', { realColor: 0x9b3a30, metalness: 0.34, roughness: 0.56 });
  const girderLen = (isParallel || isFlushSub) ? (parLenZ * 2 + 0.36) : (deckW + 0.90);
  const topFlg = new THREE.Mesh(new THREE.BoxGeometry(beamW, tf, girderLen), girderMat);
  topFlg.position.set(0, -tf / 2, 0);
  const botFlg = new THREE.Mesh(new THREE.BoxGeometry(beamW, tf, girderLen), girderMat);
  botFlg.position.set(0, -beamH + tf / 2, 0);
  const web = new THREE.Mesh(new THREE.BoxGeometry(tw, beamH - tf * 2, girderLen), girderMat);
  web.position.set(0, -beamH / 2, 0);
  girderGroup.add(topFlg, botFlg, web);

  // Bearing allowance strips (かかり代 50mm 以上)
  const bearingMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.38,
    roughness: 0.4,
    clippingPlanes: [clipPlane]
  });
  if (!isFlushSub) {
    const bearL = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.006, girderLen * 0.98), bearingMat);
    bearL.position.set(-0.06, -0.001, 0);
    const bearR = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.006, girderLen * 0.98), bearingMat);
    bearR.position.set(0.06, -0.001, 0);
    girderGroup.add(bearL, bearR);
  } else {
    const bearR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.006, girderLen * 0.92), bearingMat);
    bearR.position.set(0.04, -0.001, 0);
    girderGroup.add(bearR);
  }

  girderGroup.add(createCallout(
    new THREE.Vector3(0, -beamH * 0.52, girderLen * 0.42),
    new THREE.Vector3(-0.98, -beamH * 0.62, girderLen * 0.34),
    isFlushSub ? '鉄骨大梁 H-500×200' : (isParallel ? '鉄骨大梁（長手平行梁）' : '鉄骨大梁 H-500×200'),
    isFlushSub ? '天端Y=0（小梁と同レベル・側面無溶接）' : (isParallel ? 'フランジ上で幅方向重ね受け' : '左右かかり代 各50mm以上確保'),
    '#f87171'
  ));
  registerPart('girder', girderGroup);

  // Shared materials
  const deckMatL = makeMat('deck-left', { realColor: 0xb4bcc8, metalness: 0.74, roughness: 0.30 });
  const deckMatR = makeMat('deck-right', { realColor: 0x9aa4b2, metalness: 0.74, roughness: 0.32 });
  const endCapMat = createSmartMaterial('generic', 0xf59e0b, { realColor: 0x334155, metalness: 0.15, roughness: 0.75 });
  const embossMat = createSmartMaterial('diaphragm', 0x64748b, { realColor: 0x94a3b8, metalness: 0.78, roughness: 0.25 });
  const studMat = makeMat('connectors', { realColor: 0x334155, metalness: 0.85, roughness: 0.28 });
  const weldMat = createSmartMaterial('weld', 0xfbbf24, { realColor: 0xc2ab8e, metalness: 0.82, roughness: 0.35 });
  const rcSolidMatY = makeMat('slab', { realColor: 0x808080, metalness: 0.0, roughness: 0.95, xrayOpacity: 0.14 });
  const rcCutMat = makeMat('slab', {
    realColor: 0xffffff,
    map: createRCHatchTexture(1, 1),
    metalness: 0.0,
    roughness: 0.95,
    xrayOpacity: 0.18
  });
  const meshMat = createSmartMaterial('diaphragm', 0x475569, { realColor: 0x334155, metalness: 0.72, roughness: 0.35 });

  // =========================================================================
  // 2. Sub-Beam Assembly (EITHER Flush-Top Y=0 OR Dropped -150mm + Cut-T)
  // =========================================================================
  const subBeamGroup = new THREE.Group();
  const subMat = makeMat('sub-beam', { realColor: 0x6f7f91, metalness: 0.42, roughness: 0.48 });
  const cutTMat = createSmartMaterial('generic', 0x38bdf8, { realColor: 0x476788, metalness: 0.48, roughness: 0.42 });
  const gplMat = createSmartMaterial('diaphragm', 0x10b981, { realColor: 0x5d6b7a, metalness: 0.46, roughness: 0.46 });
  const htbMat = createSmartMaterial('bolt', 0xf59e0b, { realColor: 0x1e293b, metalness: 0.82, roughness: 0.28 });
  const markMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    clippingPlanes: [clipPlane]
  });
  const gapIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.65,
    roughness: 0.3,
    clippingPlanes: [clipPlane]
  });

  const subH = 300 * S;           // H-300×150×6.5×9
  const subB = 150 * S;
  const subTw = 6.5 * S;
  const subTf = 9 * S;
  const gplT = 12 * S;            // Stiffener-cum-Gusset Plate G.PL-12
  const clearGap = 15 * S;        // 15mm erection clearance from Main Girder flange edge
  const weldRad = 4.5 * S;
  const gplInX0 = tw / 2;         // +5mm
  const gplInX1 = beamW / 2;      // +100mm
  const gplOutX1 = 225 * S;       // +225mm
  const yTopIn = -tf;             // -16mm
  const yBotIn = -beamH + tf;     // -484mm
  const rScallop = 16 * S;

  if (isFlushSub) {
    // -----------------------------------------------------------------------
    // 2A. FLUSH-TOP SUB-BEAM (天端揃え小梁 Y = 0) at z = 0
    //     Upper flange coped with smooth R18 fillet clearing Main Girder top flange!
    // -----------------------------------------------------------------------
    const subZ = 0.0;
    const xStart = beamW / 2 + clearGap;   // +115mm (+0.23) — 15mm clear of Main Girder top flange!
    const xEnd = 1.92;                     // Protrudes slightly past deck right edge (+1.72)
    const memberLen = xEnd - xStart;
    const memberMidX = (xStart + xEnd) / 2;

    // Top flange (Y ∈ [-9mm, 0]) — flush with Main Girder top flange, stopped 15mm clear!
    const subTopFlg = new THREE.Mesh(new THREE.BoxGeometry(memberLen, subTf, subB), subMat);
    subTopFlg.position.set(memberMidX, -subTf / 2, subZ);
    // Bearing highlight strips on Sub-Beam top flange showing 50mm+ かかり代 for Split Deck A & B
    const subBearBack = new THREE.Mesh(new THREE.BoxGeometry(memberLen * 0.92, 0.005, 0.11), bearingMat);
    subBearBack.position.set(memberMidX - 0.04, -0.001, -0.072);
    const subBearFront = new THREE.Mesh(new THREE.BoxGeometry(memberLen * 0.92, 0.005, 0.11), bearingMat);
    subBearFront.position.set(memberMidX - 0.04, -0.001, +0.072);

    // Bottom flange (Y ∈ [-300mm, -291mm])
    const subBotFlg = new THREE.Mesh(new THREE.BoxGeometry(memberLen, subTf, subB), subMat);
    subBotFlg.position.set(memberMidX, -subH + subTf / 2, subZ);

    // Sub-beam web with authentic R18 upper-flange cope (上フランジ切欠き R18) tucking neatly below girder flange!
    const webNoseX = 72 * S;        // +72mm (tucks cleanly under main girder top flange)
    const copeY = -36 * S;          // -36mm (20mm below girder top flange underside -16mm)
    const rCope = 18 * S;           // Smooth R18 stress-relief fillet
    const webShape = new THREE.Shape();
    webShape.moveTo(xStart, -subTf);
    webShape.lineTo(xEnd, -subTf);
    webShape.lineTo(xEnd, -subH + subTf);
    webShape.lineTo(webNoseX, -subH + subTf);
    webShape.lineTo(webNoseX, copeY);
    webShape.lineTo(xStart - rCope, copeY);
    webShape.quadraticCurveTo(xStart, copeY, xStart, copeY + rCope);
    webShape.closePath();

    const subWebGeo = new THREE.ExtrudeGeometry(webShape, { depth: subTw, bevelEnabled: false });
    const subWeb = new THREE.Mesh(subWebGeo, subMat);
    subWeb.position.set(0, 0, subZ - subTw / 2);
    subBeamGroup.add(subTopFlg, subBearBack, subBearFront, subBotFlg, subWeb);

    // Full-Height Vertical Stiffener-cum-Gusset Plate (G.PL-12) flush against -Z face of Sub-Beam web
    const gplZ = subZ - (subTw + gplT) / 2;
    const ySubTop = -28 * S;        // -28mm (clear below sub-beam top flange & girder top flange)
    const ySubBot = -282 * S;       // -282mm (clear above sub-beam bottom flange -291mm)

    const gplShape = new THREE.Shape();
    gplShape.moveTo(gplInX0 + rScallop, yTopIn);
    gplShape.lineTo(gplInX1, yTopIn);
    gplShape.lineTo(gplInX1, ySubTop);
    gplShape.lineTo(gplOutX1, ySubTop);
    gplShape.lineTo(gplOutX1, ySubBot);
    gplShape.lineTo(gplInX1, ySubBot);
    gplShape.lineTo(gplInX1, yBotIn);
    gplShape.lineTo(gplInX0 + rScallop, yBotIn);
    gplShape.lineTo(gplInX0, yBotIn + rScallop);
    gplShape.lineTo(gplInX0, yTopIn - rScallop);
    gplShape.closePath();

    const gplGeo = new THREE.ExtrudeGeometry(gplShape, { depth: gplT, bevelEnabled: false });
    const gplMesh = new THREE.Mesh(gplGeo, gplMat);
    gplMesh.position.set(0, 0, gplZ - gplT / 2);
    subBeamGroup.add(gplMesh);

    // Opposite-side Back Stiffener (裏面スチフナー PL-9) on -X side of Main Girder web
    const backStiffT = 9 * S;
    const backStiffShape = new THREE.Shape();
    backStiffShape.moveTo(-gplInX0 - rScallop, yTopIn);
    backStiffShape.lineTo(-gplInX1, yTopIn);
    backStiffShape.lineTo(-gplInX1, yBotIn);
    backStiffShape.lineTo(-gplInX0 - rScallop, yBotIn);
    backStiffShape.lineTo(-gplInX0, yBotIn + rScallop);
    backStiffShape.lineTo(-gplInX0, yTopIn - rScallop);
    backStiffShape.closePath();
    const backStiff = new THREE.Mesh(new THREE.ExtrudeGeometry(backStiffShape, { depth: backStiffT, bevelEnabled: false }), gplMat);
    backStiff.position.set(0, 0, subZ - backStiffT / 2);
    subBeamGroup.add(backStiff);

    // Gusset-to-Girder fillet welds (web + top/bottom flange inside faces)
    const gWeldH = (yTopIn - yBotIn) - rScallop * 2.2;
    [-1, 1].forEach(function (side) {
      const wVert = new THREE.Mesh(new THREE.CylinderGeometry(weldRad, weldRad, gWeldH, 8), weldMat);
      wVert.position.set(gplInX0 + weldRad * 0.7, (yTopIn + yBotIn) / 2, gplZ + side * (gplT / 2 + weldRad * 0.6));
      subBeamGroup.add(wVert);
    });
    const gWeldFlLen = (gplInX1 - gplInX0) - rScallop * 1.3;
    const gWeldFlMidX = gplInX0 + rScallop + gWeldFlLen / 2;
    [yTopIn - weldRad * 0.7, yBotIn + weldRad * 0.7].forEach(function (wy) {
      const wHorizGeo = new THREE.CylinderGeometry(weldRad, weldRad, gWeldFlLen, 8);
      wHorizGeo.rotateZ(Math.PI / 2);
      const wHoriz = new THREE.Mesh(wHorizGeo, weldMat);
      wHoriz.position.set(gWeldFlMidX, wy, gplZ + gplT / 2 + weldRad * 0.6);
      subBeamGroup.add(wHoriz);
    });

    // 4 × S10T M20 High-Strength Bolts with white JASS 6 match-marks
    const boltX = 170 * S;
    const zFrontWeb = subZ + subTw / 2;
    const zBackGpl = gplZ - gplT / 2;
    [-68 * S, -124 * S, -180 * S, -236 * S].forEach(function (by) {
      addS10TBolt(subBeamGroup, boltX, by, zBackGpl, zFrontWeb, htbMat, markMat);
    });

    // 15mm flange-edge clearance indicator (大梁フランジ側面無溶接)
    const gapBar = new THREE.Mesh(new THREE.BoxGeometry(clearGap - 0.004, subTf * 0.75, subB * 0.92), gapIndicatorMat);
    gapBar.position.set(beamW / 2 + clearGap / 2, -subTf / 2, subZ);
    subBeamGroup.add(gapBar);

    subBeamGroup.add(createCallout(
      new THREE.Vector3(1.24, -subH * 0.55, subZ + subB * 0.45),
      new THREE.Vector3(1.52, -0.58, subZ + 0.52),
      '天端揃え小梁 H-300×150',
      '大梁と同レベル Y=0・上端デッキ受け',
      '#60a5fa'
    ));
    subBeamGroup.add(createCallout(
      new THREE.Vector3(boltX, -124 * S, zFrontWeb + 0.02),
      new THREE.Vector3(0.88, -0.88, subZ + 0.68),
      '上切欠R18＋ガセット定着',
      'G.PL-12＋HTB S10T×4・側面15mm無溶接',
      '#34d399'
    ));
  } else if (hasSubBeam && !isParallel) {
    // -----------------------------------------------------------------------
    // 2B. DROPPED SUB-BEAM (-150mm) + CUT-T (CT-150×150) at z = +0.60
    // -----------------------------------------------------------------------
    const subZ = 0.60;
    const dropY = 150 * S;
    const ctH = 150 * S;
    const ctB = 150 * S;
    const ctTw = 6.5 * S;
    const ctTf = 9 * S;

    const xStart = beamW / 2 + clearGap;
    const xEnd = spanLen + 0.28;
    const memberLen = xEnd - xStart;
    const memberMidX = (xStart + xEnd) / 2;

    const subTopFlg = new THREE.Mesh(new THREE.BoxGeometry(memberLen, subTf, subB), subMat);
    subTopFlg.position.set(memberMidX, -dropY - subTf / 2, subZ);
    const subBotFlg = new THREE.Mesh(new THREE.BoxGeometry(memberLen, subTf, subB), subMat);
    subBotFlg.position.set(memberMidX, -dropY - subH + subTf / 2, subZ);
    const subWeb = new THREE.Mesh(new THREE.BoxGeometry(memberLen, subH - subTf * 2, subTw), subMat);
    subWeb.position.set(memberMidX, -dropY - subH / 2, subZ);
    subBeamGroup.add(subTopFlg, subBotFlg, subWeb);

    const ctTopFlg = new THREE.Mesh(new THREE.BoxGeometry(memberLen, ctTf, ctB), cutTMat);
    ctTopFlg.position.set(memberMidX, -ctTf / 2, subZ);
    const ctStemH = ctH - ctTf;
    const ctStem = new THREE.Mesh(new THREE.BoxGeometry(memberLen, ctStemH, ctTw), cutTMat);
    ctStem.position.set(memberMidX, -ctTf - ctStemH / 2, subZ);
    subBeamGroup.add(ctTopFlg, ctStem);

    [-1, 1].forEach(function (side) {
      const beadGeo = new THREE.CylinderGeometry(weldRad, weldRad, memberLen - 0.012, 8);
      beadGeo.rotateZ(Math.PI / 2);
      const bead = new THREE.Mesh(beadGeo, weldMat);
      bead.position.set(memberMidX, -dropY + weldRad * 0.72, subZ + side * (ctTw / 2 + weldRad * 0.65));
      subBeamGroup.add(bead);
    });

    const gplZ = subZ - (subTw + gplT) / 2;
    const yCtTop = -24 * S;
    const yCtBot = -142 * S;
    const ySubTop = -168 * S;
    const ySubBot = -432 * S;

    const gplShape = new THREE.Shape();
    gplShape.moveTo(gplInX0 + rScallop, yTopIn);
    gplShape.lineTo(gplInX1, yTopIn);
    gplShape.lineTo(gplInX1, yCtTop);
    gplShape.lineTo(gplOutX1, yCtTop);
    gplShape.lineTo(gplOutX1, yCtBot);
    gplShape.lineTo(gplInX1, yCtBot);
    gplShape.lineTo(gplInX1, ySubTop);
    gplShape.lineTo(gplOutX1, ySubTop);
    gplShape.lineTo(gplOutX1, ySubBot);
    gplShape.lineTo(gplInX1, ySubBot);
    gplShape.lineTo(gplInX1, yBotIn);
    gplShape.lineTo(gplInX0 + rScallop, yBotIn);
    gplShape.lineTo(gplInX0, yBotIn + rScallop);
    gplShape.lineTo(gplInX0, yTopIn - rScallop);
    gplShape.closePath();

    const gplMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(gplShape, { depth: gplT, bevelEnabled: false }), gplMat);
    gplMesh.position.set(0, 0, gplZ - gplT / 2);
    subBeamGroup.add(gplMesh);

    const backStiffT = 9 * S;
    const backStiffShape = new THREE.Shape();
    backStiffShape.moveTo(-gplInX0 - rScallop, yTopIn);
    backStiffShape.lineTo(-gplInX1, yTopIn);
    backStiffShape.lineTo(-gplInX1, yBotIn);
    backStiffShape.lineTo(-gplInX0 - rScallop, yBotIn);
    backStiffShape.lineTo(-gplInX0, yBotIn + rScallop);
    backStiffShape.lineTo(-gplInX0, yTopIn - rScallop);
    backStiffShape.closePath();
    const backStiff = new THREE.Mesh(new THREE.ExtrudeGeometry(backStiffShape, { depth: backStiffT, bevelEnabled: false }), gplMat);
    backStiff.position.set(0, 0, subZ - backStiffT / 2);
    subBeamGroup.add(backStiff);

    const gWeldH = (yTopIn - yBotIn) - rScallop * 2.2;
    [-1, 1].forEach(function (side) {
      const wVert = new THREE.Mesh(new THREE.CylinderGeometry(weldRad, weldRad, gWeldH, 8), weldMat);
      wVert.position.set(gplInX0 + weldRad * 0.7, (yTopIn + yBotIn) / 2, gplZ + side * (gplT / 2 + weldRad * 0.6));
      subBeamGroup.add(wVert);
    });
    const gWeldFlLen = (gplInX1 - gplInX0) - rScallop * 1.3;
    const gWeldFlMidX = gplInX0 + rScallop + gWeldFlLen / 2;
    [yTopIn - weldRad * 0.7, yBotIn + weldRad * 0.7].forEach(function (wy) {
      const wHorizGeo = new THREE.CylinderGeometry(weldRad, weldRad, gWeldFlLen, 8);
      wHorizGeo.rotateZ(Math.PI / 2);
      const wHoriz = new THREE.Mesh(wHorizGeo, weldMat);
      wHoriz.position.set(gWeldFlMidX, wy, gplZ + gplT / 2 + weldRad * 0.6);
      subBeamGroup.add(wHoriz);
    });

    const boltX = 175 * S;
    const zFrontWeb = subZ + subTw / 2;
    const zBackGpl = gplZ - gplT / 2;
    [-56 * S, -110 * S, -210 * S, -270 * S, -330 * S, -390 * S].forEach(function (by) {
      addS10TBolt(subBeamGroup, boltX, by, zBackGpl, zFrontWeb, htbMat, markMat);
    });

    const gapBar = new THREE.Mesh(new THREE.BoxGeometry(clearGap - 0.004, ctTf * 0.7, ctB * 0.92), gapIndicatorMat);
    gapBar.position.set(beamW / 2 + clearGap / 2, -ctTf / 2, subZ);
    subBeamGroup.add(gapBar);

    subBeamGroup.add(createCallout(
      new THREE.Vector3(1.12, -dropY - subH * 0.55, subZ + subB * 0.45),
      new THREE.Vector3(1.38, -0.78, subZ + 0.42),
      '段差小梁 H-300×150',
      '天端スラブ底面-150（上切欠不要）',
      '#60a5fa'
    ));
    subBeamGroup.add(createCallout(
      new THREE.Vector3(1.18, -dropY + 0.06, subZ + ctTw * 0.5),
      new THREE.Vector3(1.42, -0.22, subZ + 0.46),
      'カットT CT-150×150',
      '小梁天端へ両面隅肉溶接・Y=0受け',
      '#38bdf8'
    ));
    subBeamGroup.add(createCallout(
      new THREE.Vector3(boltX, -82 * S, zFrontWeb + 0.02),
      new THREE.Vector3(0.82, -0.96, subZ + 0.56),
      'ガセット定着（大梁側面無溶接）',
      'G.PL-12＋HTB S10T・15mm離隔確保',
      '#34d399'
    ));
  }
  registerPart('sub-beam', subBeamGroup);

  // =========================================================================
  // 3. QL Deck A & B + Connectors + RC Concrete Slab
  // =========================================================================
  const deckLeftGroup = new THREE.Group();
  const deckRightGroup = new THREE.Group();
  const connGroup = new THREE.Group();
  const slabGroup = new THREE.Group();

  if (isFlushSub) {
    // =========================================================================
    // PATTERN C: FLUSH SUB-BEAM (天端揃え小梁) — QL DECK SPLIT INTO 2 SHEETS OVER SUB-BEAM!
    // Ribs run along Z (⊥ Sub-Beam, ∥ Main Girder).
    // Sheet A (deck-left, -Z) and Sheet B (deck-right, +Z) butt-joint right at z = 0 over Sub-Beam flange!
    // =========================================================================
    const xOrigin = -0.06;        // Rests across Main Girder flange + Sub-Beam (+X)
    const flushRibs = 3;          // 3 ribs = 1.80 units (x ∈ [-0.06, +1.74])
    const flushW = flushRibs * pitch;
    const halfSpanZ = parLenZ;    // ±1.15 along Z

    function buildFlushDeckHalf(targetGrp, zStart, zEnd, mat, isFront) {
      const shape = createQLStripShape(xOrigin, flushRibs);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: zEnd - zStart, bevelEnabled: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 0, zStart);
      targetGrp.add(mesh);

      // Embossments along inclined rib walls
      const slope = (ribBotW - ribTopW) * 0.5;
      const slopeAng = Math.atan2(ribH, slope);
      const embGeo = new THREE.BoxGeometry(0.012, 0.016, 0.040);
      for (let i = 0; i < flushRibs; i++) {
        const x0 = xOrigin + i * pitch;
        const xFaceA = x0 + troughFlat * 0.5 + slope * 0.5;
        const xFaceB = x0 + troughFlat * 0.5 + ribBotW - slope * 0.5;
        for (let ez = zStart + 0.18; ez < zEnd - 0.16; ez += 0.26) {
          const eA = new THREE.Mesh(embGeo, embossMat);
          eA.position.set(xFaceA, ribH * 0.52, ez);
          eA.rotation.z = -slopeAng;
          const eB = new THREE.Mesh(embGeo, embossMat);
          eB.position.set(xFaceB, ribH * 0.52, ez);
          eB.rotation.z = slopeAng;
          targetGrp.add(eA, eB);
        }
      }

      // End closure caps (エンクロ) sealing the rib ends right at the Sub-Beam butt seam (z = ±seamGap/2)!
      const capZ = isFront ? (zStart + 0.014) : (zEnd - 0.014);
      for (let i = 0; i < flushRibs; i++) {
        const cx = xOrigin + i * pitch + pitch * 0.5;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(ribTopW * 0.96, ribH * 0.90, 0.024), endCapMat);
        cap.position.set(cx, ribH * 0.45, capZ);
        targetGrp.add(cap);
      }
    }

    // Sheet A (Back / 奥側: z ∈ [-halfSpanZ, -seamGap/2]) & Sheet B (Front / 手前側: z ∈ [+seamGap/2, +halfSpanZ])
    buildFlushDeckHalf(deckLeftGroup, -halfSpanZ, -seamGap / 2, deckMatL, false);
    buildFlushDeckHalf(deckRightGroup, seamGap / 2, halfSpanZ, deckMatR, true);

    deckLeftGroup.add(createCallout(
      new THREE.Vector3(xOrigin + pitch * 1.5, ribH + plateT, -0.08),
      new THREE.Vector3(1.22, 0.78, -0.35),
      '小梁上でデッキ2枚分割',
      '奥側・手前側を小梁中心で突き合わせ',
      '#38bdf8'
    ));
    deckRightGroup.add(createCallout(
      new THREE.Vector3(xOrigin + pitch * 1.5, ribH * 0.55, 0.018),
      new THREE.Vector3(1.48, 0.48, 0.52),
      '端部エンクロ（2枚継手）',
      '小梁フランジかかり代 各50mm以上',
      '#22d3ee'
    ));

    // Connectors along Flush Sub-Beam (valley troughs at x = xOrigin + k*pitch) + Main Girder (x ≈ 0)
    const valleyXs = [xOrigin + 0.04, xOrigin + pitch, xOrigin + 2 * pitch, xOrigin + 3 * pitch - 0.04];
    valleyXs.forEach(function (vx, idx) {
      const sz = (idx % 2 === 0 ? -1 : 1) * 0.052; // Alternating Sheet A (-Z) & Sheet B (+Z) on Sub-Beam flange!
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(19 * S * 0.5, 19 * S * 0.5, studH, 12), studMat);
      shaft.position.set(vx, plateT + studH / 2, sz);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(32 * S * 0.5, 32 * S * 0.5, 11 * S, 12), studMat);
      head.position.set(vx, plateT + studH, sz);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(28 * S * 0.5, 30 * S * 0.5, 12 * S, 12), weldMat);
      ferrule.position.set(vx, plateT + 6 * S, sz);
      const pw = new THREE.Mesh(new THREE.CylinderGeometry(18 * S * 0.65, 22 * S * 0.65, 12 * S, 12), weldMat);
      pw.position.set(vx, plateT + 4 * S, -sz * 1.05);
      connGroup.add(shaft, head, ferrule, pw);
    });
    // Additional studs along Main Girder (x ≈ 0)
    [-0.65, 0.65].forEach(function (gz) {
      const gx = 0.02;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(19 * S * 0.5, 19 * S * 0.5, studH, 12), studMat);
      shaft.position.set(gx, plateT + studH / 2, gz);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(32 * S * 0.5, 32 * S * 0.5, 11 * S, 12), studMat);
      head.position.set(gx, plateT + studH, gz);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(28 * S * 0.5, 30 * S * 0.5, 12 * S, 12), weldMat);
      ferrule.position.set(gx, plateT + 6 * S, gz);
      connGroup.add(shaft, head, ferrule);
    });

    connGroup.add(createCallout(
      new THREE.Vector3(xOrigin + pitch, plateT + studH, 0.052),
      new THREE.Vector3(0.45, 0.86, 0.35),
      '小梁上スタッド＋栓溶接',
      `2分割デッキ谷部貫通 φ19×${spec.studH || 120}`,
      '#f59e0b'
    ));

    // Exact mating RC slab covering back part of Sheet A (z ∈ [-halfSpanZ, -0.26]) so the z=0 split is 100% open!
    const cutZ = -0.26;
    const xMax = xOrigin + flushW;
    const pts = [new THREE.Vector2(xOrigin, slabTotalH), new THREE.Vector2(xMax, slabTotalH)];
    const breaks = [xOrigin, xMax];
    for (let i = 0; i < flushRibs; i++) {
      const u0 = xOrigin + i * pitch;
      const s = (ribBotW - ribTopW) * 0.5;
      const rStart = u0 + troughFlat * 0.5;
      [rStart, rStart + s, rStart + s + ribTopW, rStart + ribBotW].forEach(function (bu) {
        if (bu > xOrigin + 1e-4 && bu < xMax - 1e-4) breaks.push(bu);
      });
    }
    breaks.sort(function (a, b) { return b - a; });
    breaks.forEach(function (bu) { pts.push(new THREE.Vector2(bu, qlTopYFromOrigin(bu, xOrigin))); });

    const slabDepth = halfSpanZ + cutZ;
    const rcGeo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: slabDepth, bevelEnabled: false });
    applyWorldHatchUV(rcGeo, 0.38);
    const rcMesh = new THREE.Mesh(rcGeo, [rcCutMat, rcCutMat]);
    rcMesh.position.set(0, 0, -halfSpanZ);
    slabGroup.add(rcMesh);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(flushW - 0.002, 0.006, slabDepth - 0.002), rcSolidMatY);
    topCap.position.set(xOrigin + flushW / 2, slabTotalH + 0.001, -halfSpanZ + slabDepth / 2);
    slabGroup.add(topCap);

    // Welded wire mesh peeking cleanly out of the RC cut face
    const meshY = ribH + plateT + (slabTotalH - ribH - plateT) * 0.48;
    for (let mx = xOrigin + 0.14; mx < xMax - 0.08; mx += 0.22) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, slabDepth + 0.16, 6), meshMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(mx, meshY, -halfSpanZ + slabDepth / 2 + 0.08);
      slabGroup.add(bar);
    }
    for (let mz = -halfSpanZ + 0.18; mz <= cutZ + 0.08; mz += 0.24) {
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, flushW, 6), meshMat);
      cross.rotation.z = Math.PI / 2;
      cross.position.set(xOrigin + flushW / 2, meshY + 0.011, mz);
      slabGroup.add(cross);
    }

    slabGroup.add(createCallout(
      new THREE.Vector3(xOrigin + 0.24, plateT + 0.05, cutZ + 0.01),
      new THREE.Vector3(-0.98, slabTotalH + 0.34, cutZ - 0.10),
      'RC 谷部・山部完全充填',
      `総厚 t=${spec.slabTotalH || 130}mm（45°三重線断面）`,
      '#cbd5e1'
    ));
  } else if (!isParallel) {
    // =========================================================================
    // PATTERN A: PERPENDICULAR (波方向 ⊥ 大梁) — Butt-joint + End Closures
    // =========================================================================
    function buildPerpSheet(targetGrp, xStart, xEnd, mat, isRight) {
      const shape = createQLStripShape(-halfW, numRibs);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: xEnd - xStart, bevelEnabled: false });
      geo.rotateY(Math.PI / 2);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(xStart, 0, 0);
      targetGrp.add(mesh);

      const slope = (ribBotW - ribTopW) * 0.5;
      const slopeAng = Math.atan2(ribH, slope);
      const embGeo = new THREE.BoxGeometry(0.038, 0.016, 0.012);
      for (let i = 0; i < numRibs; i++) {
        const u0 = -halfW + i * pitch;
        const zFaceA = -(u0 + troughFlat * 0.5 + slope * 0.5);
        const zFaceB = -(u0 + troughFlat * 0.5 + ribBotW - slope * 0.5);
        for (let ex = xStart + 0.14; ex < xEnd - 0.14; ex += 0.22) {
          const eA = new THREE.Mesh(embGeo, embossMat);
          eA.position.set(ex, ribH * 0.52, zFaceA);
          eA.rotation.x = slopeAng;
          const eB = new THREE.Mesh(embGeo, embossMat);
          eB.position.set(ex, ribH * 0.52, zFaceB);
          eB.rotation.x = -slopeAng;
          targetGrp.add(eA, eB);
        }
      }
      const capX = isRight ? xStart + 0.014 : xEnd - 0.014;
      for (let i = 0; i < numRibs; i++) {
        const uz = -(-halfW + i * pitch + pitch * 0.5);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.024, ribH * 0.90, ribTopW * 0.96), endCapMat);
        cap.position.set(capX, ribH * 0.45, uz);
        targetGrp.add(cap);
      }
    }

    buildPerpSheet(deckLeftGroup, -spanLen, -seamGap / 2, deckMatL, false);
    buildPerpSheet(deckRightGroup, seamGap / 2, spanLen, deckMatR, true);

    deckLeftGroup.add(createCallout(
      new THREE.Vector3(-0.74, ribH + plateT, halfW * 0.62),
      new THREE.Vector3(-1.06, 0.72, halfW * 0.45),
      `QL99-${spec.ribH || 75}（直交・型枠）`,
      '側壁エンボス＋山高 ' + (spec.ribH || 75) + 'mm',
      '#38bdf8'
    ));
    deckRightGroup.add(createCallout(
      new THREE.Vector3(0.0, ribH * 0.62, halfW * 0.72),
      new THREE.Vector3(0.96, 0.76, halfW * 0.45),
      '2枚突き合わせ継手',
      '端部エンクロ（ノロ漏れ防止）',
      '#22d3ee'
    ));

    [-0.60, 0.0, 0.60, 1.12].forEach(function (sz, idx) {
      if (sz > halfW - 0.06) return;
      const sx = (idx % 2 === 0 ? -1 : 1) * 0.048;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(19 * S * 0.5, 19 * S * 0.5, studH, 12), studMat);
      shaft.position.set(sx, plateT + studH / 2, sz);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(32 * S * 0.5, 32 * S * 0.5, 11 * S, 12), studMat);
      head.position.set(sx, plateT + studH, sz);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(28 * S * 0.5, 30 * S * 0.5, 12 * S, 12), weldMat);
      ferrule.position.set(sx, plateT + 6 * S, sz);
      const pw = new THREE.Mesh(new THREE.CylinderGeometry(18 * S * 0.65, 22 * S * 0.65, 12 * S, 12), weldMat);
      pw.position.set(-sx * 1.12, plateT + 4 * S, sz);
      connGroup.add(shaft, head, ferrule, pw);
    });

    if (hasSubBeam) {
      const subZ = 0.60;
      [0.48, 0.96, 1.40].forEach(function (cx, idx) {
        const pwCt = new THREE.Mesh(new THREE.CylinderGeometry(18 * S * 0.65, 22 * S * 0.65, 12 * S, 12), weldMat);
        pwCt.position.set(cx, plateT + 4 * S, subZ);
        connGroup.add(pwCt);
        if (idx === 1) {
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(19 * S * 0.5, 19 * S * 0.5, studH, 12), studMat);
          shaft.position.set(cx + 0.16, plateT + studH / 2, subZ);
          const head = new THREE.Mesh(new THREE.CylinderGeometry(32 * S * 0.5, 32 * S * 0.5, 11 * S, 12), studMat);
          head.position.set(cx + 0.16, plateT + studH, subZ);
          const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(28 * S * 0.5, 30 * S * 0.5, 12 * S, 12), weldMat);
          ferrule.position.set(cx + 0.16, plateT + 6 * S, subZ);
          connGroup.add(shaft, head, ferrule);
        }
      });
    }

    connGroup.add(createCallout(
      new THREE.Vector3(-0.048, plateT + studH, 0.60),
      new THREE.Vector3(0.96, 0.42, 0.32),
      '頭付きスタッド＋栓溶接',
      `谷部貫通 φ19×${spec.studH || 120} / 焼抜き φ18`,
      '#f59e0b'
    ));

    const cutZ = 0.04;
    const uStart = -cutZ;
    const uEnd = halfW;
    const pts = [new THREE.Vector2(uStart, slabTotalH), new THREE.Vector2(uEnd, slabTotalH)];
    const breaks = [uStart, uEnd];
    for (let i = 0; i < numRibs; i++) {
      const u0 = -halfW + i * pitch;
      const s = (ribBotW - ribTopW) * 0.5;
      const rStart = u0 + troughFlat * 0.5;
      [rStart, rStart + s, rStart + s + ribTopW, rStart + ribBotW].forEach(function (bu) {
        if (bu > uStart + 1e-4 && bu < uEnd - 1e-4) breaks.push(bu);
      });
    }
    breaks.sort(function (a, b) { return b - a; });
    breaks.forEach(function (bu) { pts.push(new THREE.Vector2(bu, qlTopY(bu))); });

    const rcGeo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: spanLen * 2, bevelEnabled: false });
    applyWorldHatchUV(rcGeo, 0.38);
    rcGeo.rotateY(Math.PI / 2);
    const rcMesh = new THREE.Mesh(rcGeo, [rcCutMat, rcCutMat]);
    rcMesh.position.set(-spanLen, 0, 0);
    slabGroup.add(rcMesh);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(spanLen * 2 - 0.002, 0.006, cutZ + halfW - 0.002), rcSolidMatY);
    topCap.position.set(0, slabTotalH + 0.001, (-halfW + cutZ) / 2);
    slabGroup.add(topCap);

    const meshY = ribH + plateT + (slabTotalH - ribH - plateT) * 0.48;
    for (let mx = -spanLen + 0.14; mx < spanLen - 0.10; mx += 0.20) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, (cutZ + halfW) + 0.16, 6), meshMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(mx, meshY, (-halfW + cutZ) / 2 + 0.08);
      slabGroup.add(bar);
    }
    for (let mz = -halfW + 0.18; mz <= cutZ + 0.10; mz += 0.24) {
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, spanLen * 2, 6), meshMat);
      cross.rotation.z = Math.PI / 2;
      cross.position.set(0, meshY + 0.011, mz);
      slabGroup.add(cross);
    }

    slabGroup.add(createCallout(
      new THREE.Vector3(-0.92, plateT + 0.05, cutZ + 0.01),
      new THREE.Vector3(-1.08, slabTotalH + 0.28, cutZ - 0.18),
      'RC 谷部・山部完全充填',
      `総厚 t=${spec.slabTotalH || 130}mm（型枠兼用スラブ）`,
      '#cbd5e1'
    ));
  } else {
    // =========================================================================
    // PATTERN B: PARALLEL (波方向 ∥ 大梁) — Side-Lap Interlocking Seam on Flange!
    // =========================================================================
    const halfSpanZ = parLenZ;

    const shapeL = createQLStripShape(-2 * pitch, 2);
    const geoL = new THREE.ExtrudeGeometry(shapeL, { depth: halfSpanZ * 2, bevelEnabled: false });
    const meshL = new THREE.Mesh(geoL, deckMatL);
    meshL.position.set(0, 0, -halfSpanZ);
    deckLeftGroup.add(meshL);

    const shapeR = createQLStripShape(0, 2);
    const geoR = new THREE.ExtrudeGeometry(shapeR, { depth: halfSpanZ * 2, bevelEnabled: false });
    const meshR = new THREE.Mesh(geoR, deckMatR);
    meshR.position.set(0, 0.004, -halfSpanZ);
    deckRightGroup.add(meshR);

    const lapSeam = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, halfSpanZ * 2), endCapMat);
    lapSeam.position.set(0, plateT + 0.009, 0);
    deckRightGroup.add(lapSeam);

    for (let cz = -halfSpanZ + 0.22; cz < halfSpanZ - 0.16; cz += 0.30) {
      const crimp = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.028), weldMat);
      crimp.position.set(0, plateT + 0.018, cz);
      deckRightGroup.add(crimp);
    }

    const slope = (ribBotW - ribTopW) * 0.5;
    const slopeAng = Math.atan2(ribH, slope);
    const embGeo = new THREE.BoxGeometry(0.012, 0.016, 0.040);
    for (let i = 0; i < 4; i++) {
      const x0 = -2 * pitch + i * pitch;
      const xFaceA = x0 + troughFlat * 0.5 + slope * 0.5;
      const xFaceB = x0 + troughFlat * 0.5 + ribBotW - slope * 0.5;
      const target = i < 2 ? deckLeftGroup : deckRightGroup;
      for (let ez = -halfSpanZ + 0.24; ez < halfSpanZ - 0.20; ez += 0.28) {
        const eA = new THREE.Mesh(embGeo, embossMat);
        eA.position.set(xFaceA, ribH * 0.52, ez);
        eA.rotation.z = -slopeAng;
        const eB = new THREE.Mesh(embGeo, embossMat);
        eB.position.set(xFaceB, ribH * 0.52, ez);
        eB.rotation.z = slopeAng;
        target.add(eA, eB);
      }
    }

    deckLeftGroup.add(createCallout(
      new THREE.Vector3(-0.90, ribH + plateT, halfSpanZ * 0.55),
      new THREE.Vector3(-1.32, 0.72, halfSpanZ * 0.42),
      `QL99-${spec.ribH || 75}（平行・型枠）`,
      '波方向∥大梁・山高 ' + (spec.ribH || 75) + 'mm',
      '#38bdf8'
    ));
    deckRightGroup.add(createCallout(
      new THREE.Vector3(0.0, plateT + 0.025, halfSpanZ * 0.65),
      new THREE.Vector3(0.88, 0.76, halfSpanZ * 0.42),
      '幅方向 重ね嵌合継手',
      'はぜ締め＋フランジ上連結',
      '#22d3ee'
    ));

    [-0.90, -0.30, 0.30, 0.90].forEach(function (sz, idx) {
      if (Math.abs(sz) > halfSpanZ - 0.10) return;
      const sx = (idx % 2 === 0 ? -1 : 1) * 0.052;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(19 * S * 0.5, 19 * S * 0.5, studH, 12), studMat);
      shaft.position.set(sx, plateT + studH / 2, sz);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(32 * S * 0.5, 32 * S * 0.5, 11 * S, 12), studMat);
      head.position.set(sx, plateT + studH, sz);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(28 * S * 0.5, 30 * S * 0.5, 12 * S, 12), weldMat);
      ferrule.position.set(sx, plateT + 6 * S, sz);
      const pw = new THREE.Mesh(new THREE.CylinderGeometry(18 * S * 0.65, 22 * S * 0.65, 12 * S, 12), weldMat);
      pw.position.set(-sx * 1.08, plateT + 4 * S, sz);
      connGroup.add(shaft, head, ferrule, pw);
    });
    connGroup.add(createCallout(
      new THREE.Vector3(0.052, plateT + studH, 0.30),
      new THREE.Vector3(0.95, 0.42, 0.18),
      '頭付きスタッド＋栓溶接',
      `梁直上の谷部貫通 φ19×${spec.studH || 120}`,
      '#f59e0b'
    ));

    const cutZ = 0.06;
    const pts = [
      new THREE.Vector2(-2 * pitch, slabTotalH),
      new THREE.Vector2(2 * pitch, slabTotalH)
    ];
    const breaks = [-2 * pitch, 2 * pitch];
    for (let i = 0; i < numRibs; i++) {
      const u0 = -2 * pitch + i * pitch;
      const s = (ribBotW - ribTopW) * 0.5;
      const rStart = u0 + troughFlat * 0.5;
      [rStart, rStart + s, rStart + s + ribTopW, rStart + ribBotW].forEach(function (bu) {
        if (bu > -2 * pitch + 1e-4 && bu < 2 * pitch - 1e-4) breaks.push(bu);
      });
    }
    breaks.sort(function (a, b) { return b - a; });
    breaks.forEach(function (bu) { pts.push(new THREE.Vector2(bu, qlTopY(bu))); });

    const rcGeo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: halfSpanZ + cutZ, bevelEnabled: false });
    applyWorldHatchUV(rcGeo, 0.38);
    const rcMesh = new THREE.Mesh(rcGeo, [rcCutMat, rcCutMat]);
    rcMesh.position.set(0, 0, -halfSpanZ);
    slabGroup.add(rcMesh);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.002, 0.006, (halfSpanZ + cutZ) - 0.002), rcSolidMatY);
    topCap.position.set(0, slabTotalH + 0.001, (-halfSpanZ + cutZ) / 2);
    slabGroup.add(topCap);

    const meshY = ribH + plateT + (slabTotalH - ribH - plateT) * 0.48;
    for (let mx = -deckW / 2 + 0.14; mx < deckW / 2 - 0.10; mx += 0.22) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, (halfSpanZ + cutZ) + 0.16, 6), meshMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(mx, meshY, (-halfSpanZ + cutZ) / 2 + 0.08);
      slabGroup.add(bar);
    }
    for (let mz = -halfSpanZ + 0.18; mz <= cutZ + 0.10; mz += 0.26) {
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, deckW, 6), meshMat);
      cross.rotation.z = Math.PI / 2;
      cross.position.set(0, meshY + 0.011, mz);
      slabGroup.add(cross);
    }

    slabGroup.add(createCallout(
      new THREE.Vector3(-0.32, plateT + 0.045, cutZ + 0.01),
      new THREE.Vector3(-1.32, slabTotalH + 0.28, cutZ - 0.10),
      'RC 谷部・山部完全充填',
      `平行断面で波型咬合を一目確認`,
      '#cbd5e1'
    ));
  }

  registerPart('deck-left', deckLeftGroup);
  registerPart('deck-right', deckRightGroup);
  registerPart('connectors', connGroup);
  registerPart('slab', slabGroup);

  return new THREE.Group();
}

// --- 2D CAD Structural Section Drawing (QLデッキ × 鉄骨大梁・小梁 断面詳細図) ---
export function build2DSection({ model, spec }) {
  const ribH = spec.ribH || 75;
  const slabTotalH = spec.slabTotalH || 130;
  const coverH = slabTotalH - ribH;
  const studH = spec.studH || 120;
  const orient = spec.orientation || 'perp';
  const hasSub = Boolean(spec.hasSubBeam);
  const hasFlush = Boolean(spec.hasFlushSubBeam);

  const k = 1.05;
  const ySL0 = 155;                                   // SL ±0 (Concrete top)
  const yDeckTop = ySL0 + coverH * k;                 // Rib crest
  const yBeamTop = ySL0 + slabTotalH * k;             // Deck bottom = Beam top flange
  const beamH = 260;
  const beamW = 165;
  const cx = 420;
  const xL = 190;
  const xR = 670;

  function dimV(x, y1, y2, text, ex1, ex2, side = 'left') {
    const mid = (y1 + y2) / 2;
    const d = side === 'left' ? -1 : 1;
    let s = '';
    if (ex1 !== undefined) s += `<line x1="${ex1}" y1="${y1}" x2="${x + d * 5}" y2="${y1}" stroke="#64748b" stroke-width="0.75"/>`;
    if (ex2 !== undefined) s += `<line x1="${ex2}" y1="${y2}" x2="${x + d * 5}" y2="${y2}" stroke="#64748b" stroke-width="0.75"/>`;
    s += `<line x1="${x}" y1="${y1 - 4}" x2="${x}" y2="${y2 + 4}" stroke="#334155" stroke-width="0.9"/>`;
    s += `<line x1="${x - 3}" y1="${y1 + 3}" x2="${x + 3}" y2="${y1 - 3}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<line x1="${x - 3}" y1="${y2 + 3}" x2="${x + 3}" y2="${y2 - 3}" stroke="#0f172a" stroke-width="1.3"/>`;
    s += `<text x="${x + (side === 'left' ? -8 : 8)}" y="${mid + 4}" text-anchor="${side === 'left' ? 'end' : 'start'}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600" fill="#0f172a">${text}</text>`;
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

  // Deck profile & concrete fill depending on orientation
  let deckSvg = '';
  if (orient === 'parallel') {
    // Corrugated cross-section across width
    let pts = `M ${xL},${yBeamTop} `;
    for (let x = xL; x < xR - 40; x += 80) {
      pts += `L ${x + 16},${yBeamTop} L ${x + 28},${yDeckTop} L ${x + 52},${yDeckTop} L ${x + 64},${yBeamTop} L ${x + 80},${yBeamTop} `;
    }
    const concPath = `M ${xL},${ySL0} L ${xR},${ySL0} L ${xR},${yBeamTop} ` +
      pts.replace(`M ${xL},${yBeamTop} `, '') + ` Z`;
    deckSvg = `
      <rect x="${xL}" y="${ySL0}" width="${xR - xL}" height="${yBeamTop - ySL0}" fill="#f1f5f9"/>
      <rect x="${xL}" y="${ySL0}" width="${xR - xL}" height="${yBeamTop - ySL0}" fill="url(#s03-rc-triple)"/>
      <path d="${pts}" fill="none" stroke="#0369a1" stroke-width="3.2" stroke-linejoin="round"/>
      <line x1="${xL}" y1="${ySL0}" x2="${xR}" y2="${ySL0}" stroke="#0f172a" stroke-width="2.2"/>`;
  } else {
    // Perpendicular or Flush-Sub: longitudinal deck profile resting on beam flange
    deckSvg = `
      <rect x="${xL}" y="${ySL0}" width="${xR - xL}" height="${yBeamTop - ySL0}" fill="#f1f5f9"/>
      <rect x="${xL}" y="${ySL0}" width="${xR - xL}" height="${yBeamTop - ySL0}" fill="url(#s03-rc-triple)"/>
      <line x1="${xL}" y1="${ySL0}" x2="${xR}" y2="${ySL0}" stroke="#0f172a" stroke-width="2.2"/>
      <line x1="${xL}" y1="${yDeckTop}" x2="${xR}" y2="${yDeckTop}" stroke="#0369a1" stroke-width="1.6" stroke-dasharray="8 4"/>
      <line x1="${xL}" y1="${yBeamTop}" x2="${xR}" y2="${yBeamTop}" stroke="#0369a1" stroke-width="3.2"/>
      ${hasFlush ? `<line x1="${cx}" y1="${yDeckTop}" x2="${cx}" y2="${yBeamTop}" stroke="#b45309" stroke-width="2.4"/><rect x="${cx - 6}" y="${yBeamTop - 16}" width="12" height="16" fill="#fef3c7" stroke="#b45309" stroke-width="1.2"/>` : ''}`;
  }

  // Headed Stud Bolt (頭付きスタッド)
  const studTopY = yBeamTop - studH * k;
  const studSvg = `
    <g>
      <rect x="${cx - 5.5}" y="${studTopY + 8}" width="11" height="${yBeamTop - (studTopY + 8)}" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="${cx - 10}" y="${studTopY}" width="20" height="8" rx="1.5" fill="#1e293b" stroke="#0f172a" stroke-width="1.2"/>
      <path d="M ${cx - 9},${yBeamTop} L ${cx + 9},${yBeamTop} L ${cx + 6},${yBeamTop - 6} L ${cx - 6},${yBeamTop - 6} Z" fill="#d97706"/>
    </g>`;

  // Wire Mesh (φ6@150) near concrete top
  const meshY = ySL0 + 26;
  let meshSvg = `<line x1="${xL + 8}" y1="${meshY}" x2="${xR - 8}" y2="${meshY}" stroke="#0f172a" stroke-width="1.4"/>`;
  for (let mx = xL + 26; mx <= xR - 20; mx += 44) {
    meshSvg += `<circle cx="${mx}" cy="${meshY + 3.5}" r="2.2" fill="#0f172a"/>`;
  }

  // Steel H-Beam Section + Optional Dropped Sub-Beam (-150) with Cut-T
  const tf = 14;
  const tw = 11;
  const beamSvg = `
    <g>
      <rect x="${cx - beamW / 2}" y="${yBeamTop}" width="${beamW}" height="${tf}" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.0"/>
      <rect x="${cx - tw / 2}" y="${yBeamTop + tf}" width="${tw}" height="${beamH - tf * 2}" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="${cx - beamW / 2}" y="${yBeamTop + beamH - tf}" width="${beamW}" height="${tf}" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.0"/>
      ${hasSub ? `
        <rect x="${cx + tw / 2}" y="${yBeamTop + 120}" width="135" height="90" fill="#e0f2fe" stroke="#0369a1" stroke-width="1.6"/>
        <rect x="${cx + tw / 2}" y="${yBeamTop + 120}" width="135" height="10" fill="#93c5fd" stroke="#0369a1" stroke-width="1.4"/>
        <rect x="${cx + tw / 2}" y="${yBeamTop + 200}" width="135" height="10" fill="#93c5fd" stroke="#0369a1" stroke-width="1.4"/>
        <rect x="${cx + tw / 2 + 12}" y="${yBeamTop + 130}" width="18" height="70" fill="#fef3c7" stroke="#b45309" stroke-width="1.2"/>
      ` : ''}
    </g>`;

  return `
<svg viewBox="0 0 960 660" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" class="block select-none">
  <defs>
    <pattern id="s03-rc-triple" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>
  </defs>

  <rect x="0" y="0" width="960" height="660" fill="#f8fafc"/>
  <rect x="10" y="10" width="940" height="640" fill="none" stroke="#cbd5e1" stroke-width="1.2"/>

  <!-- Beam Centerline -->
  <line x1="${cx}" y1="50" x2="${cx}" y2="610" stroke="#0284c7" stroke-width="0.9" stroke-dasharray="14 4 2.5 4"/>

  ${deckSvg}
  ${meshSvg}
  ${studSvg}
  ${beamSvg}

  <!-- Left/Right Slab Break Lines -->
  <path d="M ${xL},${ySL0 - 8} L ${xL},${(ySL0 + yBeamTop) / 2 - 6} L ${xL - 6},${(ySL0 + yBeamTop) / 2 - 2} L ${xL + 6},${(ySL0 + yBeamTop) / 2 + 2} L ${xL},${(ySL0 + yBeamTop) / 2 + 6} L ${xL},${yBeamTop + 8}" fill="none" stroke="#0f172a" stroke-width="1.4"/>
  <path d="M ${xR},${ySL0 - 8} L ${xR},${(ySL0 + yBeamTop) / 2 - 6} L ${xR - 6},${(ySL0 + yBeamTop) / 2 - 2} L ${xR + 6},${(ySL0 + yBeamTop) / 2 + 2} L ${xR},${(ySL0 + yBeamTop) / 2 + 6} L ${xR},${yBeamTop + 8}" fill="none" stroke="#0f172a" stroke-width="1.4"/>

  <!-- Levels & Dimensions -->
  ${levelMark(106, ySL0, 'SL ±0', xL - 8)}
  ${levelMark(106, yBeamTop, `鉄骨天端 -${slabTotalH}`, xL - 8)}
  ${dimV(158, ySL0, yDeckTop, String(coverH), xL, xL, 'left')}
  ${dimV(158, yDeckTop, yBeamTop, String(ribH), xL, xL, 'left')}
  ${dimV(706, ySL0, yBeamTop, `総厚${slabTotalH}`, xR + 6, xR + 6, 'right')}
  ${dimV(706, studTopY, yBeamTop, `H=${studH}`, cx + 10, xR + 6, 'right')}

  <!-- Callouts -->
  ${callout(cx, studTopY + 4, 520, 82, 745, `頭付きスタッド φ19×${studH}`, 'デッキ貫通アークスタッド溶接（合成梁）', '#b45309')}
  ${callout(xR - 55, meshY, 725, 130, 935, '溶接金網 φ6@150', 'ひび割れ防止筋（かぶり30mm）', '#0f172a')}
  ${callout(xR - 75, yBeamTop, 725, 315, 935, `QLデッキ QL99-${ribH}`, orient === 'parallel' ? '波方向∥大梁（重ね嵌合継手）' : (hasFlush ? '小梁天端揃え・2分割突き合わせ' : '波方向⊥大梁（掛り代50mm以上）'), '#0369a1')}
  ${hasSub ? callout(cx + 60, yBeamTop + 160, 725, 455, 935, '小梁（天端-150）＋カットT', 'CT-150×150 ガセット高力ボルト定着', '#b45309') : callout(cx + 25, yBeamTop + 130, 725, 455, 935, '鉄骨大梁 H-400×200', 'フランジ上端デッキ定着・合成スラブ', '#0f172a')}

  <!-- Title Block -->
  <g transform="translate(680, 578)">
    <rect x="0" y="0" width="260" height="62" fill="#ffffff" stroke="#0f172a" stroke-width="1.2"/>
    <line x1="0" y1="22" x2="260" y2="22" stroke="#cbd5e1" stroke-width="0.9"/>
    <text x="10" y="15" font-family="Noto Sans JP, sans-serif" font-size="11" font-weight="700" fill="#0f172a">S03 QLデッキ × 鉄骨梁 断面詳細図</text>
    <text x="10" y="37" font-family="JetBrains Mono, sans-serif" font-size="9" fill="#334155">${spec.label}</text>
    <text x="10" y="53" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#64748b">UNIT: mm / SCALE: 1:5 / JASS 6</text>
  </g>
</svg>`;
}
