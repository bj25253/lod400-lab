function createRCCutHatchMaterial(clipPlane, opts = {}) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  // Unified Common Rule: Light gray (#c0c0c0) + pure black (#000000) 45° "/" triple-line (1:1:10 spacing)
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.0;
  const P = 128;
  const d = P / 12;
  for (let i = -256; i <= 512; i += P) {
    for (const off of [0, d, 2 * d]) {
      ctx.beginPath();
      ctx.moveTo(i + off, 256);
      ctx.lineTo(i + off + 256, 0);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeatX || 2, opts.repeatY || 2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.02, clippingPlanes: clipPlane ? [clipPlane] : [] });
}

function createInsulationHatchMaterial(clipPlane, opts = {}) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  // Unified Common Rule: Medium gray (#8a8a8a) + pure black (#000000) 45°×45° X-cross hatch
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.8;
  const step = 32;
  for (let i = -128; i <= 256; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const rx = (opts && typeof opts === 'object' ? opts.repeatX : null) || 2;
  const ry = (opts && typeof opts === 'object' ? opts.repeatY : null) || 2;
  tex.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86, metalness: 0.0, clippingPlanes: clipPlane ? [clipPlane] : [] });
}

function createPartLabelSprite(text, bg = '#f8fafc', fg = '#0f172a') {
  const c = document.createElement('canvas');
  c.width = 380; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(4, 8, 372, 48);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 8, 372, 48);
  ctx.fillStyle = fg;
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 190, 33);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.84, 0.145, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'asphalt-concrete';
  const S = 1 / 400; // 1m = 2.5 units -> 400mm = 1.0 unit
  const L = 1600 * S; // Section depth along Z = 1600mm

  // Coordinates:
  // X = 0: Lower RC parapet interior face (behind waterproofing upstand)
  // X < 0: Exterior side; X > 0: Roof / Balcony interior side
  // Y = 0: Top of RC roof slab (RSL)
  const pw = 180 * S;         // Lower parapet RC thickness = 180mm (X = -180..0)
  const agoProj = 45 * S;     // Upper parapet interior アゴ projection = +45mm (X = -180..+45, upper t=225mm)
  const yAgoBot = 450 * S;    // アゴ soffit height = +450mm above RSL
  const ph = 660 * S;         // Parapet inner top at X = +45mm (1/10 inward slope: outer = +682.5mm)
  const slabT = 180 * S;      // RC roof slab t=180mm
  const beamW = 400 * S;      // Perimeter beam RG-400×650
  const beamD = 650 * S;
  const roofW = 1150 * S;

  // Waterproofing protection board standoff geometry (Clear distance from parapet inner face!)
  const wpT = 8 * S;          // Waterproofing membrane t=8mm (X = 0..+8mm)
  const boardX0 = 48 * S;     // Protection board back face = +48mm (40mm clear gap from waterproofing!)
  const boardT = 16 * S;      // Protection board thickness = 16mm (X = +48..+64mm)
  const boardX1 = boardX0 + boardT; // +64mm
  const yBoardTop = 425 * S;  // Top of vertical protection board (25mm below アゴ soffit for sloped flashing!)

  // Materials
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 2.4, repeatY: 2.4 });
  const rcBodyMat = createSmartMaterial('concrete', 0x94a3b8, { roughness: 0.88, metalness: 0.02 });
  const insCutMat = createInsulationHatchMaterial(clipPlane, { repeatX: 3.5, repeatY: 1.0 });
  const insBodyMat = createSmartMaterial('insulation', 0x7dd3fc, { roughness: 0.82, metalness: 0.0 });
  const mortarMat = createSmartMaterial('mortar', 0xb8b2a6, { roughness: 0.92, metalness: 0.0 });
  const protConcMat = createSmartMaterial('concrete', 0xcbd5e1, { roughness: 0.86, metalness: 0.02 });
  const protBoardMat = createSmartMaterial('concrete', 0xe2e8f0, { roughness: 0.78, metalness: 0.04 });
  const slopeCapMat = createSmartMaterial('mortar', 0x94a3b8, { roughness: 0.72, metalness: 0.12 });
  const spacerMat = createSmartMaterial('rubber', 0x475569, { roughness: 0.65, metalness: 0.15 });
  const asphaltMat = createSmartMaterial('rubber', 0x1e293b, { roughness: 0.55, metalness: 0.08 });
  const pvcMat = createSmartMaterial('rubber', 0x94a3b8, { roughness: 0.42, metalness: 0.05 });
  const urethaneMat = createSmartMaterial('rubber', 0x64748b, { roughness: 0.35, metalness: 0.06 });
  const alumMat = createSmartMaterial('steel', 0xdce4ed, { roughness: 0.32, metalness: 0.78 });
  const darkMetalMat = createSmartMaterial('steel', 0x475569, { roughness: 0.40, metalness: 0.70 });
  const sealMat = createSmartMaterial('rubber', 0x1e293b, { roughness: 0.60, metalness: 0.05 });
  const expJointMat = createSmartMaterial('rubber', 0x0f172a, { roughness: 0.75, metalness: 0.0 });
  const wireMat = createSmartMaterial('steel', 0xef4444, { roughness: 0.45, metalness: 0.60 });
  const rebarMat = createSmartMaterial('steel', 0xb91c1c, { roughness: 0.45, metalness: 0.65 });

  function addExtruded(group, shape, depth, matCap, matSide, zOffset = -depth / 2) {
    const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geom.translate(0, 0, zOffset);
    const mesh = new THREE.Mesh(geom, [matCap, matSide]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  // -----------------------------------------------------------------------
  // 1. RC Structure (Slab + RG-400×650 Beam + Stepped Parapet with Interior アゴ + Rebar Cage)
  // -----------------------------------------------------------------------
  const gRC = new THREE.Group();
  const rcShape = new THREE.Shape();
  rcShape.moveTo(-pw, -beamD);
  rcShape.lineTo(-pw + beamW, -beamD);
  rcShape.lineTo(-pw + beamW, -slabT);
  rcShape.lineTo(roofW, -slabT);
  rcShape.lineTo(roofW, 0);
  rcShape.lineTo(0, 0);
  // Lower recessed parapet face (防水立上り躯体面: X = 0, Y = 0 -> 450mm)
  rcShape.lineTo(0, yAgoBot);
  // Stepped inward アゴ (パラペット内側アゴ: projects +45mm inward with crisp drip notch!)
  rcShape.lineTo(agoProj, yAgoBot);
  rcShape.lineTo(agoProj, ph);
  // 1/10 inward top slope across 225mm upper parapet width (outer +682.5 -> inner +660)
  rcShape.lineTo(-pw, ph + (pw + agoProj) * 0.10);
  rcShape.closePath();
  addExtruded(gRC, rcShape, L, rcCutMat, rcBodyMat);

  // Exterior drip groove (水切り目地) at outer beam soffit
  const drip = new THREE.Mesh(new THREE.BoxGeometry(16 * S, 10 * S, L + 0.002), darkMetalMat);
  drip.position.set(-pw + 28 * S, -beamD + 5 * S, 0);
  gRC.add(drip);

  // LOD 400 RC Rebar Cage (Main bars, D10 Stirrups at cut faces, Parapet U-bars & アゴ reinforcement)
  for (const bx of [-pw + 60 * S, -pw + beamW / 2, -pw + beamW - 60 * S]) {
    for (const by of [-beamD + 60 * S, -60 * S]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(11 * S, 11 * S, L + 0.008, 8), rebarMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(bx, by, 0);
      gRC.add(b);
    }
  }
  // Exposed D10 closed stirrups in RG-400×650 near cut faces
  for (const sz of [-L / 2 + 12 * S, L / 2 - 12 * S]) {
    const xL = -pw + 46 * S, xR = -pw + beamW - 46 * S;
    const yB = -beamD + 46 * S, yT = -46 * S;
    const topSt = new THREE.Mesh(new THREE.BoxGeometry(xR - xL, 8 * S, 8 * S), rebarMat);
    topSt.position.set((xL + xR) / 2, yT, sz);
    const botSt = new THREE.Mesh(new THREE.BoxGeometry(xR - xL, 8 * S, 8 * S), rebarMat);
    botSt.position.set((xL + xR) / 2, yB, sz);
    const leftSt = new THREE.Mesh(new THREE.BoxGeometry(8 * S, yT - yB, 8 * S), rebarMat);
    leftSt.position.set(xL, (yT + yB) / 2, sz);
    const rightSt = new THREE.Mesh(new THREE.BoxGeometry(8 * S, yT - yB, 8 * S), rebarMat);
    rightSt.position.set(xR, (yT + yB) / 2, sz);
    gRC.add(topSt, botSt, leftSt, rightSt);
  }
  // Roof slab double-layer main bars (D13 @180)
  for (let rx = beamW - pw + 120 * S; rx < roofW - 40 * S; rx += 180 * S) {
    for (const ry of [-42 * S, -slabT + 42 * S]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(6.5 * S, 6.5 * S, L + 0.008, 8), rebarMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(rx, ry, 0);
      gRC.add(b);
    }
  }
  // Parapet double-face horizontal bars (D13) + アゴ longitudinal reinforcement bar
  for (let py = 120 * S; py < ph - 40 * S; py += 160 * S) {
    const innerX = py > yAgoBot + 20 * S ? (agoProj - 40 * S) : (-40 * S);
    for (const px of [-pw + 40 * S, innerX]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(6.5 * S, 6.5 * S, L + 0.008, 8), rebarMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(px, py, 0);
      gRC.add(b);
    }
  }
  // Parapet vertical bars @220mm
  for (let pz = -L * 0.42; pz <= L * 0.43; pz += 220 * S) {
    for (const px of [-pw + 40 * S, -40 * S]) {
      const vb = new THREE.Mesh(new THREE.CylinderGeometry(6.5 * S, 6.5 * S, ph + 120 * S, 8), rebarMat);
      vb.position.set(px, ph / 2 - 60 * S, pz);
      gRC.add(vb);
    }
  }

  // -----------------------------------------------------------------------
  // 2. Insulation (XPS t=50) + Slope Mortar (1/100) + 45×45 Corner Fillet
  // -----------------------------------------------------------------------
  const gIns = new THREE.Group();
  const insT = 50 * S;
  const mortarT0 = 32 * S;
  const mortarT1 = 20 * S;

  const mShape = new THREE.Shape();
  mShape.moveTo(0, 0);
  mShape.lineTo(roofW, 0);
  mShape.lineTo(roofW, mortarT1);
  mShape.lineTo(0, mortarT0);
  mShape.closePath();
  addExtruded(gIns, mShape, L - 0.004, mortarMat, mortarMat);

  const xpsShape = new THREE.Shape();
  xpsShape.moveTo(0, mortarT0);
  xpsShape.lineTo(roofW, mortarT1);
  xpsShape.lineTo(roofW, mortarT1 + insT);
  xpsShape.lineTo(0, mortarT0 + insT);
  xpsShape.closePath();
  addExtruded(gIns, xpsShape, L - 0.006, insCutMat, insBodyMat);

  // 45×45 Triangular Corner Fillet (入隅面木)
  const yFlatTop = mortarT0 + insT; // 82*S
  const fil = 45 * S;
  const filShape = new THREE.Shape();
  filShape.moveTo(0, yFlatTop);
  filShape.lineTo(fil, yFlatTop);
  filShape.lineTo(0, yFlatTop + fil);
  filShape.closePath();
  addExtruded(gIns, filShape, L - 0.008, mortarMat, mortarMat);

  // -----------------------------------------------------------------------
  // 3. Waterproofing Layer + Standoff Vertical Protection Board + Sloped アゴ Flashing Cap
  // -----------------------------------------------------------------------
  const gWP = new THREE.Group();
  const yWpTop = yAgoBot - 12 * S; // +438mm (neatly tucked under アゴ soffit +450mm!)
  const wpMat = mode === 'asphalt-concrete' ? asphaltMat : (mode === 'sheet-exposed' ? pvcMat : urethaneMat);

  // 3a. Continuous waterproofing membrane: roof flat -> 45° cove -> vertical upstand on parapet X=0..+8mm
  const wpShape = new THREE.Shape();
  wpShape.moveTo(roofW, mortarT1 + insT);
  wpShape.lineTo(fil, yFlatTop);
  wpShape.lineTo(0, yFlatTop + fil);
  wpShape.lineTo(0, yWpTop);
  wpShape.lineTo(wpT, yWpTop);
  wpShape.lineTo(wpT, yFlatTop + fil - wpT * 0.4);
  wpShape.lineTo(fil + wpT * 0.4, yFlatTop + wpT);
  wpShape.lineTo(roofW, mortarT1 + insT + wpT);
  wpShape.closePath();
  addExtruded(gWP, wpShape, L - 0.002, wpMat, wpMat);

  // 3b. Vertical Waterproofing Protection Board (立上り防水保護板 t=16mm) with 40mm CLEAR STANDOFF GAP from waterproofing!
  const yBoardBot = yFlatTop + wpT + 2 * S; // +92mm (cleanly above flat waterproofing!)
  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(boardT, yBoardTop - yBoardBot, L - 0.006),
    protBoardMat
  );
  boardMesh.position.set(boardX0 + boardT / 2, (yBoardBot + yBoardTop) / 2, 0);
  boardMesh.castShadow = boardMesh.receiveShadow = true;
  gWP.add(boardMesh);

  // Discrete Standoff Spacers / Cushion Pads (緩衝スペーサー @400mm) bridging the 40mm clearance gap (X = +8mm -> +48mm)
  const gapSpan = boardX0 - wpT; // 40mm clear distance!
  for (let z = -L * 0.38; z <= L * 0.39; z += 400 * S) {
    for (const sy of [165 * S, 285 * S, 385 * S]) {
      const spc = new THREE.Mesh(new THREE.BoxGeometry(gapSpan - 2 * S, 28 * S, 36 * S), spacerMat);
      spc.position.set(wpT + gapSpan / 2, sy, z);
      gWP.add(spc);
    }
  }

  // 3c. Sloped Water-Shedding Cap (上部水切り斜面) connecting the RC Parapet アゴ (X=+45, Y=450) down to the Protection Board (X=+68, Y=425)!
  const slopeCapShape = new THREE.Shape();
  slopeCapShape.moveTo(agoProj, yAgoBot);               // Flush against RC アゴ lower corner (+45, +450)
  slopeCapShape.lineTo(boardX1 + 6 * S, yBoardTop);     // Sloped water-shedding top surface (+70, +425)
  slopeCapShape.lineTo(boardX1 + 6 * S, yBoardTop - 8 * S); // Crisp 8mm drip lip overhang
  slopeCapShape.lineTo(boardX1, yBoardTop - 8 * S);
  slopeCapShape.lineTo(boardX1, yBoardTop);             // Flush on top of protection board
  slopeCapShape.lineTo(boardX0, yBoardTop);
  slopeCapShape.lineTo(boardX0, yAgoBot - 6 * S);
  slopeCapShape.lineTo(agoProj, yAgoBot - 6 * S);
  slopeCapShape.closePath();
  addExtruded(gWP, slopeCapShape, L - 0.004, slopeCapMat, slopeCapMat);

  // Continuous Sealant Joint (アゴ下端水切りシーリング) right at the アゴ throat (X=+45, Y=450)
  const agoSeal = new THREE.Mesh(new THREE.BoxGeometry(10 * S, 10 * S, L - 0.004), sealMat);
  agoSeal.position.set(agoProj + 4 * S, yAgoBot + 4 * S, 0);
  gWP.add(agoSeal);

  // Mode-specific roof flat assembly (all starting cleanly outside boardX1 = +64mm — ZERO clash!)
  if (mode === 'asphalt-concrete') {
    const expW = 15 * S;
    const protT = 60 * S;
    const expMesh = new THREE.Mesh(new THREE.BoxGeometry(expW, protT + 8 * S, L - 0.010), expJointMat);
    expMesh.position.set(boardX1 + expW / 2, yFlatTop + wpT + protT / 2, 0);
    gWP.add(expMesh);

    const xProt0 = boardX1 + expW; // +79mm
    const pShape = new THREE.Shape();
    pShape.moveTo(xProt0, yFlatTop + wpT - (xProt0 / roofW) * (mortarT0 - mortarT1));
    pShape.lineTo(roofW, mortarT1 + insT + wpT);
    pShape.lineTo(roofW, mortarT1 + insT + wpT + protT);
    pShape.lineTo(xProt0, yFlatTop + wpT - (xProt0 / roofW) * (mortarT0 - mortarT1) + protT);
    pShape.closePath();
    addExtruded(gWP, pShape, L - 0.008, protConcMat, protConcMat);

    // Welded wire mesh φ3.2 inside protection concrete
    const yMeshBase = yFlatTop + wpT + protT * 0.52;
    for (let x = xProt0 + 65 * S; x < roofW - 30 * S; x += 120 * S) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * S, 3.2 * S, L, 8), wireMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(x, yMeshBase - (x / roofW) * (mortarT0 - mortarT1), 0);
      gWP.add(bar);
    }
  } else if (mode === 'sheet-exposed') {
    for (let z = -L * 0.35; z <= L * 0.35; z += L * 0.35) {
      for (const xPos of [340 * S, 780 * S]) {
        const yDisc = yFlatTop + wpT + 2 * S - (xPos / roofW) * (mortarT0 - mortarT1);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(40 * S, 40 * S, 4 * S, 20), alumMat);
        disc.position.set(xPos, yDisc, z);
        gWP.add(disc);
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(6 * S, 6 * S, 6 * S, 10), darkMetalMat);
        screw.position.set(xPos, yDisc + 1 * S, z);
        gWP.add(screw);
      }
    }
    const lAngle = new THREE.Mesh(new THREE.BoxGeometry(28 * S, 6 * S, L - 0.01), darkMetalMat);
    lAngle.position.set(boardX1 + 14 * S, yFlatTop + wpT + 3 * S, 0);
    gWP.add(lAngle);
  } else if (mode === 'urethane-exposed') {
    const vx = 640 * S;
    const vy = yFlatTop + wpT - (vx / roofW) * (mortarT0 - mortarT1);
    const baseFlange = new THREE.Mesh(new THREE.CylinderGeometry(75 * S, 85 * S, 10 * S, 20), alumMat);
    baseFlange.position.set(vx, vy + 5 * S, 0);
    gWP.add(baseFlange);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(32 * S, 36 * S, 145 * S, 20), alumMat);
    stem.position.set(vx, vy + 78 * S, 0);
    gWP.add(stem);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(64 * S, 56 * S, 32 * S, 20), alumMat);
    cap.position.set(vx, vy + 158 * S, 0);
    gWP.add(cap);
  }

  // -----------------------------------------------------------------------
  // 4. Aluminum Coping (笠木 W=295) + Brackets + Recessed Termination Bar Under アゴ
  // -----------------------------------------------------------------------
  const gCoping = new THREE.Group();

  // Waterproofing termination bar (アルミ押え金物) + SUS anchor screws @300 + sealant tucked cleanly under RC アゴ!
  const termBar = new THREE.Mesh(new THREE.BoxGeometry(8 * S, 30 * S, L - 0.004), alumMat);
  termBar.position.set(wpT + 4 * S, yWpTop - 15 * S, 0);
  gCoping.add(termBar);
  const sealBead = new THREE.Mesh(new THREE.BoxGeometry(10 * S, 10 * S, L - 0.004), sealMat);
  sealBead.position.set(wpT + 5 * S, yWpTop + 5 * S, 0);
  gCoping.add(sealBead);
  for (let z = -L * 0.4; z <= L * 0.41; z += 300 * S) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(4 * S, 4 * S, 14 * S, 8), darkMetalMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(wpT + 7 * S, yWpTop - 15 * S, z);
    gCoping.add(bolt);
  }

  // Parapet top waterproofing wrap (捨て防水シート across full 225mm upper parapet width)
  const topW = pw + agoProj; // 225mm
  const xTopMid = (-pw + agoProj) / 2;
  const topWrap = new THREE.Mesh(new THREE.BoxGeometry(topW + 8 * S, 5 * S, L - 0.004), asphaltMat);
  topWrap.position.set(xTopMid, ph + topW * 0.05 + 3 * S, 0);
  topWrap.rotation.z = -0.10;
  gCoping.add(topWrap);

  // Coping mounting brackets @600mm + M8 anchor bolts
  for (let z = -L * 0.36; z <= L * 0.37; z += L * 0.36) {
    const brk = new THREE.Mesh(new THREE.BoxGeometry(topW + 24 * S, 22 * S, 45 * S), darkMetalMat);
    brk.position.set(xTopMid, ph + topW * 0.05 + 17 * S, z);
    brk.rotation.z = -0.10;
    gCoping.add(brk);
    const anc = new THREE.Mesh(new THREE.CylinderGeometry(5 * S, 5 * S, 24 * S, 8), alumMat);
    anc.position.set(xTopMid, ph + topW * 0.05 + 22 * S, z);
    gCoping.add(anc);
  }

  // Aluminum Coping Cap (W=295mm: spans -215mm to +80mm with exterior drip lip & interior return)
  const capShape = new THREE.Shape();
  const xOut = -pw - 35 * S;      // -215mm
  const xIn = agoProj + 35 * S;   // +80mm
  const yCapOut = ph + 56 * S;
  const yCapIn = ph + 32 * S;
  capShape.moveTo(xOut, yCapOut - 56 * S);
  capShape.lineTo(xOut, yCapOut);
  capShape.lineTo(xIn, yCapIn);
  capShape.lineTo(xIn, yCapIn - 46 * S);
  capShape.lineTo(xIn - 8 * S, yCapIn - 46 * S);
  capShape.lineTo(xIn - 8 * S, yCapIn - 8 * S);
  capShape.lineTo(xOut + 8 * S, yCapOut - 8 * S);
  capShape.lineTo(xOut + 8 * S, yCapOut - 56 * S);
  capShape.closePath();
  addExtruded(gCoping, capShape, L, alumMat, alumMat);

  // Spatial Labels
  const lblExt = createPartLabelSprite('外部 (OUTSIDE)', '#f8fafc', '#0f172a');
  lblExt.position.set(-pw - 180 * S, ph + 95 * S, 0);
  gRC.add(lblExt);
  const lblAgo = createPartLabelSprite('パラペット内側アゴ＋水切り斜面', '#fff7ed', '#c2410c');
  lblAgo.position.set(agoProj + 220 * S, yAgoBot + 75 * S, 0);
  gWP.add(lblAgo);
  const lblInt = createPartLabelSprite('屋上・バルコニー側 (ROOF)', '#e0f2fe', '#0369a1');
  lblInt.position.set(640 * S, ph + 95 * S, 0);
  gRC.add(lblInt);

  registerPart('rc-structure', gRC);
  registerPart('insulation-mortar', gIns);
  registerPart('waterproofing', gWP);
  registerPart('coping-flashing', gCoping);
  return null;
}

export function build2DSection({ model, spec }) {
  const mode = (spec && spec.mode) || 'asphalt-concrete';
  const isAsphalt = mode === 'asphalt-concrete';
  const isPVC = mode === 'sheet-exposed' || mode === 'pvc-sheet';
  const isUrethane = mode === 'urethane-exposed' || mode === 'urethane-coating';

  // Coordinate mapping: 1mm = 0.48px; X=0 (lower parapet inner face) -> px=330, Y=0 (RSL) -> py=430
  const k = 0.48;
  const x0 = 330;
  const y0 = 430;
  const px = mm => +(x0 + mm * k).toFixed(1);
  const py = mm => +(y0 - mm * k).toFixed(1);

  const specTitle = isAsphalt
    ? '① アスファルト防水＋保護コン（外断熱）'
    : isPVC
      ? '② 塩ビシート防水 機械固定工法'
      : '③ ウレタン塗膜防水 通気緩衝工法（X-1）';

  // Helper: CAD dimension line
  function dimH(x1, x2, yDim, text, ext1Y, ext2Y) {
    const mid = ((x1 + x2) / 2).toFixed(1);
    return `
      <line x1="${x1}" y1="${ext1Y}" x2="${x1}" y2="${yDim - 5}" stroke="#475569" stroke-width="0.7"/>
      <line x1="${x2}" y1="${ext2Y}" x2="${x2}" y2="${yDim - 5}" stroke="#475569" stroke-width="0.7"/>
      <line x1="${x1 - 4}" y1="${yDim}" x2="${x2 + 4}" y2="${yDim}" stroke="#0f172a" stroke-width="0.9"/>
      <circle cx="${x1}" cy="${yDim}" r="2.2" fill="#0f172a"/>
      <circle cx="${x2}" cy="${yDim}" r="2.2" fill="#0f172a"/>
      <text x="${mid}" y="${yDim - 5}" text-anchor="middle" font-size="11" font-weight="600" fill="#0f172a">${text}</text>
    `;
  }
  function dimV(xDim, y1, y2, text, ext1X, ext2X, side = 'left') {
    const mid = ((y1 + y2) / 2).toFixed(1);
    const tx = side === 'left' ? xDim - 7 : xDim + 7;
    const anchor = side === 'left' ? 'end' : 'start';
    const ex = side === 'left' ? xDim - 5 : xDim + 5;
    return `
      <line x1="${ext1X}" y1="${y1}" x2="${ex}" y2="${y1}" stroke="#475569" stroke-width="0.7"/>
      <line x1="${ext2X}" y1="${y2}" x2="${ex}" y2="${y2}" stroke="#475569" stroke-width="0.7"/>
      <line x1="${xDim}" y1="${Math.min(y1, y2) - 4}" x2="${xDim}" y2="${Math.max(y1, y2) + 4}" stroke="#0f172a" stroke-width="0.9"/>
      <circle cx="${xDim}" cy="${y1}" r="2.2" fill="#0f172a"/>
      <circle cx="${xDim}" cy="${y2}" r="2.2" fill="#0f172a"/>
      <text x="${tx}" y="${+mid + 4}" text-anchor="${anchor}" font-size="11" font-weight="600" fill="#0f172a">${text}</text>
    `;
  }
  function leader(ax, ay, bx, by, lx, label1, label2 = '') {
    const anchor = lx >= bx ? 'start' : 'end';
    const tx = lx >= bx ? lx + 5 : lx - 5;
    return `
      <circle cx="${ax}" cy="${ay}" r="2.5" fill="#0f172a"/>
      <polyline points="${ax},${ay} ${bx},${by} ${lx},${by}" fill="none" stroke="#334155" stroke-width="1"/>
      <text x="${tx}" y="${by - 3}" text-anchor="${anchor}" font-size="11.5" font-weight="700" fill="#0f172a">${label1}</text>
      ${label2 ? `<text x="${tx}" y="${by + 11}" text-anchor="${anchor}" font-size="10" fill="#475569">${label2}</text>` : ''}
    `;
  }

  // RC Polygon (Beam RG-400×650 + Slab t=180 + Stepped Parapet w/ アゴ +45 at Y=+450..+660, 1/10 inward slope)
  const rcPts = [
    [px(-180), py(-650)],
    [px(220), py(-650)],
    [px(220), py(-180)],
    [px(900), py(-180)],
    [px(900), py(0)],
    [px(0), py(0)],
    [px(0), py(450)],
    [px(45), py(450)],
    [px(45), py(660)],
    [px(-180), py(682.5)]
  ].map(p => p.join(',')).join(' ');

  // RC Exposed (solid) vs Internal touching waterproofing/mortar (dashed) boundaries!
  const rcSolid = `
    <polyline points="${px(-180)},${py(682.5)} ${px(-180)},${py(-650)} ${px(220)},${py(-650)} ${px(220)},${py(-180)} ${px(900)},${py(-180)}" fill="none" stroke="#0f172a" stroke-width="2.2"/>
    <polyline points="${px(0)},${py(450)} ${px(45)},${py(450)} ${px(45)},${py(660)}" fill="none" stroke="#0f172a" stroke-width="2.0"/>
  `;
  const rcDashed = `
    <polyline points="${px(900)},${py(0)} ${px(0)},${py(0)} ${px(0)},${py(450)}" fill="none" stroke="#0f172a" stroke-width="1.6" stroke-dasharray="6,4"/>
    <line x1="${px(-180)}" y1="${py(682.5)}" x2="${px(45)}" y2="${py(660)}" stroke="#0f172a" stroke-width="1.4" stroke-dasharray="6,4"/>
  `;

  // Roof buildup layers by spec
  let buildupSvg = '';
  let wpLabel = '';
  let protLabel = '';
  if (isAsphalt) {
    // Sloped mortar (0..35) -> Asphalt WP (35..43) -> XPS t=50 (43..93) -> Protection Concrete t=60 (93..153)
    buildupSvg += `<rect x="${px(0)}" y="${py(35)}" width="${px(900) - px(0)}" height="${py(0) - py(35)}" fill="#e2e8f0" stroke="#64748b" stroke-width="0.8"/>`;
    // Waterproofing membrane (horizontal + vertical upstand to Y=450)
    buildupSvg += `<polyline points="${px(900)},${py(39)} ${px(4)},${py(39)} ${px(4)},${py(448)}" fill="none" stroke="#0f172a" stroke-width="3.6"/>`;
    // XPS t=50 (AutoCAD Color 9 gray 45x45 X-cross hatch!)
    buildupSvg += `<rect x="${px(64)}" y="${py(93)}" width="${px(900) - px(64)}" height="${py(43) - py(93)}" fill="url(#insHatch)" stroke="#64748b" stroke-width="1.0"/>`;
    // Protection Concrete t=60 + Expansion joint
    buildupSvg += `<rect x="${px(84)}" y="${py(153)}" width="${px(900) - px(84)}" height="${py(93) - py(153)}" fill="#f1f5f9" stroke="#334155" stroke-width="1.2"/>`;
    buildupSvg += `<rect x="${px(64)}" y="${py(153)}" width="${px(84) - px(64)}" height="${py(43) - py(153)}" fill="#1e293b"/>`;
    // Vertical protection board (40mm clear gap from WP!) + sloped flashing cap under アゴ
    buildupSvg += `<rect x="${px(48)}" y="${py(425)}" width="${px(64) - px(48)}" height="${py(43) - py(425)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.2"/>`;
    buildupSvg += `<polygon points="${px(4)},${py(448)} ${px(45)},${py(448)} ${px(64)},${py(425)} ${px(4)},${py(425)}" fill="#94a3b8" stroke="#0f172a" stroke-width="1.0"/>`;
    wpLabel = 'アスファルト防水 t=8（立上りH=450）';
    protLabel = '保護コン t=60 ＋ XPS断熱 t=50 ＋ 伸縮目地20';
  } else if (isPVC) {
    // XPS t=50 (0..50) -> PVC Sheet (50..54, mechanically fixed)
    buildupSvg += `<rect x="${px(8)}" y="${py(50)}" width="${px(900) - px(8)}" height="${py(0) - py(50)}" fill="url(#insHatch)" stroke="#64748b" stroke-width="1.0"/>`;
    buildupSvg += `<polyline points="${px(900)},${py(52)} ${px(5)},${py(52)} ${px(5)},${py(445)}" fill="none" stroke="#0284c7" stroke-width="3.2"/>`;
    // Disk anchors
    for (const dx of [180, 440, 700]) {
      buildupSvg += `<line x1="${px(dx)}" y1="${py(55)}" x2="${px(dx)}" y2="${py(-45)}" stroke="#0f172a" stroke-width="1.3"/>`;
      buildupSvg += `<rect x="${px(dx) - 8}" y="${py(56)}" width="16" height="4" fill="#475569"/>`;
    }
    // Top termination bar + sealant under アゴ
    buildupSvg += `<rect x="${px(6)}" y="${py(446)}" width="6" height="14" fill="#475569"/>`;
    wpLabel = '塩ビシート防水 t=2.0（機械固定ディスク留め）';
    protLabel = '断熱材 XPS 3種b t=50（屋上外断熱）';
  } else {
    // Urethane X-1: Sloped mortar (0..30) -> Vent sheet + Urethane t=3mm
    buildupSvg += `<rect x="${px(0)}" y="${py(30)}" width="${px(900) - px(0)}" height="${py(0) - py(30)}" fill="#e2e8f0" stroke="#64748b" stroke-width="0.8"/>`;
    buildupSvg += `<polyline points="${px(900)},${py(33)} ${px(4)},${py(33)} ${px(4)},${py(446)}" fill="none" stroke="#0d9488" stroke-width="3.2"/>`;
    buildupSvg += `<rect x="${px(6)}" y="${py(446)}" width="5" height="12" fill="#475569"/>`;
    wpLabel = 'ウレタン塗膜防水 X-1（通気緩衝シート＋t=3）';
    protLabel = '勾配調整モルタル t=30（1/50〜1/100）';
  }

  // Aluminum Coping (アルミ笠木) capping parapet top
  const copingSvg = `
    <polyline points="${px(-210)},${py(610)} ${px(-210)},${py(712)} ${px(75)},${py(686)} ${px(75)},${py(595)}" fill="none" stroke="#0f172a" stroke-width="2.4"/>
    <rect x="${px(-175)}" y="${py(690)}" width="18" height="10" fill="#64748b"/>
    <rect x="${px(10)}" y="${py(672)}" width="18" height="10" fill="#64748b"/>
  `;

  // RC Rebar representation (D13 double mesh in parapet & slab + D19 beam main bars)
  const rebarSvg = `
    <line x1="${px(-140)}" y1="${py(630)}" x2="${px(-140)}" y2="${py(-600)}" stroke="#b91c1c" stroke-width="1.3"/>
    <line x1="${px(-40)}" y1="${py(620)}" x2="${px(-40)}" y2="${py(-140)}" stroke="#b91c1c" stroke-width="1.3"/>
    <line x1="${px(-140)}" y1="${py(-40)}" x2="${px(890)}" y2="${py(-40)}" stroke="#b91c1c" stroke-width="1.3"/>
    <line x1="${px(-140)}" y1="${py(-140)}" x2="${px(890)}" y2="${py(-140)}" stroke="#b91c1c" stroke-width="1.3"/>
    <rect x="${px(-140)}" y="${py(-40)}" width="${px(180) - px(-140)}" height="${py(-600) - py(-40)}" fill="none" stroke="#b91c1c" stroke-width="1.2"/>
  `;

  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 820" style="width:100%;height:100%;background:#ffffff;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;">
    <defs>
      <pattern id="rcHatchE03" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>
      <pattern id="insHatch" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#8a8a8a"/><path d="M0,0 L12,12 M12,0 L0,12" stroke="#000000" stroke-width="0.9"/></pattern>
    </defs>

    <!-- Sheet Border & Header -->
    <rect x="16" y="16" width="1088" height="788" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <text x="36" y="46" font-size="16" font-weight="800" fill="#0f172a">E-03 屋上パラペット・防水納まり 断面詳細図（S=1/10）</text>
    <text x="36" y="65" font-size="11.5" fill="#475569">${specTitle}　｜　RC外露面＝実線・防水/モルタル内部境界面＝破線</text>

    <!-- Exterior / Roof Zone Labels -->
    <rect x="70" y="105" width="76" height="26" rx="4" fill="#f1f5f9" stroke="#64748b" stroke-width="1"/>
    <text x="108" y="122" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">外　部</text>
    <rect x="650" y="105" width="120" height="26" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1"/>
    <text x="710" y="122" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">屋上（室内側）</text>

    <!-- RC Structure Hatch + Rebar + Solid/Dashed Boundaries -->
    <polygon points="${rcPts}" fill="url(#rcHatchE03)"/>
    ${rebarSvg}
    ${buildupSvg}
    ${rcSolid}
    ${rcDashed}
    ${copingSvg}

    <!-- Zigzag cut break on right end of slab -->
    <path d="M ${px(900)},${py(180)} L ${px(900)},${py(0)} L ${px(908)},${py(-45)} L ${px(892)},${py(-90)} L ${px(908)},${py(-135)} L ${px(900)},${py(-180)} L ${px(900)},${py(-220)}" fill="none" stroke="#0f172a" stroke-width="1.3"/>

    <!-- RSL Datum Line -->
    <line x1="150" y1="${py(0)}" x2="860" y2="${py(0)}" stroke="#0284c7" stroke-width="0.8" stroke-dasharray="10,4,2,4"/>
    <text x="866" y="${py(0) + 4}" font-size="11" font-weight="700" fill="#0284c7">RSL ±0</text>

    <!-- Dimension Chains -->
    ${dimH(px(-180), px(0), py(765), '180', py(682.5), py(660))}
    ${dimH(px(0), px(45), py(765), '45', py(660), py(660))}
    ${dimH(px(-180), px(45), py(800), '225（アゴ付）', py(765), py(765))}
    ${dimV(192, py(682.5), py(450), '232', px(-180), px(-180), 'left')}
    ${dimV(192, py(450), py(0), '450', px(-180), px(-180), 'left')}
    ${dimV(145, py(682.5), py(0), '682.5', 192, 192, 'left')}
    ${dimV(192, py(0), py(-180), '180', px(-180), px(-180), 'left')}
    ${dimV(192, py(-180), py(-650), '470', px(-180), px(-180), 'left')}
    ${dimV(145, py(0), py(-650), '650', 192, 192, 'left')}

    <!-- Architectural Callout Leaders -->
    ${leader(px(-60), py(700), px(120), py(735), 540, 'アルミ笠木（水勾配 1/10 内勾配）', 'ホルダー金具＋防水ブチルテープ・シール')}
    ${leader(px(45), py(450), px(160), py(520), 540, 'パラペット アゴ（出 45mm / H=+450）', '防水端末押え保護・雨仕舞い')}
    ${leader(px(4), py(290), px(180), py(350), 540, wpLabel, isAsphalt ? '立上り保護板 t=16（クリアランス40mm）' : '端末アルミ押え金物＋変成シリコーン')}
    ${leader(px(420), py(80), px(520), py(220), 690, protLabel, '屋上一般部 断面構成')}
    ${leader(px(60), py(-360), px(290), py(-360), 540, '外周RC梁 RG-400×650 ＋ スラブ t=180', '主筋D19・あばら筋D10・パラペットD13ダブル配筋')}

    <!-- Title Block -->
    <rect x="760" y="734" width="328" height="56" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
    <text x="774" y="756" font-size="11.5" font-weight="800" fill="#0f172a">LOD 400 LAB ｜ E-03 屋上パラペット</text>
    <text x="774" y="776" font-size="10" fill="#475569">尺度：S=1/10　単位：mm　RC境界線ルール準拠</text>
  </svg>`;
}
