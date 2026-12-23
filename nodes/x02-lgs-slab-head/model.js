function createRCCutHatchMaterial(clipPlane, opts = {}) {
  // Unified RC Hatch Rule: #c0c0c0 light neutral gray + pure BLACK (#000000) 45° triple-line (1:1:10 proportion, P=128, d=P/12)
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.0;
  const P = 128;
  const d = P / 12;
  for (let i = -size; i < size * 2; i += P) {
    for (const k of [0, 1, 2]) {
      const off = i + k * d;
      ctx.beginPath();
      ctx.moveTo(off, size);
      ctx.lineTo(off + size, 0);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeatX || 2.5, opts.repeatY || 0.6);
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.86,
    metalness: 0.02,
    clippingPlanes: clipPlane ? [clipPlane] : []
  });
}

function createFireproofInsulCutMaterial(clipPlane, opts = {}) {
  // Unified Rule for BOTH Fireproofing & Insulation cut faces:
  // #8a8a8a medium neutral gray + pure BLACK (#000000) uniform 45°×45° X-cross diamond mesh
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.0;
  const step = 32;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath(); ctx.moveTo(i, size); ctx.lineTo(i + size, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeatX || 2.2, opts.repeatY || 2.2);
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.94,
    metalness: 0.0,
    clippingPlanes: clipPlane ? [clipPlane] : []
  });
}

function createPartLabelSprite(text, bg = '#f8fafc', fg = '#0f172a') {
  const c = document.createElement('canvas');
  c.width = 500; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(4, 8, 492, 48);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 8, 492, 48);
  ctx.fillStyle = fg;
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 250, 33);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.04, 0.135, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'direct-to-slab';
  const isDirectSlab = mode === 'direct-to-slab';
  const isUnderBeam = mode === 'under-beam-direct';
  const isEccentric = mode === 'eccentric-pre-piece';
  const pieceType = spec.pieceType || 'clamp-under-flange';
  const isClamp = pieceType === 'clamp-under-flange';
  const isWeldUnder = pieceType === 'weld-under-flange';
  const isShopBracket = pieceType === 'shop-web-bracket';

  // Core Dimensions (1 unit = 1000mm = 1m) — LOD 400 Upper Head Fabrication Cutaway
  const bayLenZ = 2.00;               // Z: -1.00m to +1.00m (10 exact QL-99-50 deck pitches @200mm!)
  const zHalf = bayLenZ / 2;
  const slabW = 2.10;                 // X: -1.05m to +1.05m
  const deckH = 0.050;                // QL-99-50 Corrugated Deck Rib Height = 50mm
  const deckT = 0.002;                // Deck sheet gauge (visual 2mm)
  const deckPitch = 0.200;            // 200mm rib pitch along Z
  const slabConcAboveCrest = 0.100;   // 100mm concrete topping above deck crest -> 150mm total depth
  const ySlabBot = 1.500;             // Deck trough underside / H-700 top flange = +1.500m
  const yDeckCrest = ySlabBot + deckH;// +1.550m
  const ySlabTop = yDeckCrest + slabConcAboveCrest; // +1.650m

  // Large Steel Girder H-700×300×13×24
  const beamH = 0.700;
  const beamB = 0.300;
  const beamTw = 0.013;
  const beamTf = 0.024;
  const yBeamTop = ySlabBot;          // +1.500m
  const yBeamBot = ySlabBot - beamH;  // +0.800m

  // True H-Contour Spray Fireproofing (2-hour rating, uniform t=45mm following H-700 contour!)
  const fpT = 0.045;
  const yFpBot = yBeamBot - fpT;      // +0.755m
  const fpHalfW = beamB / 2 + fpT;    // 0.195m

  // Pattern-specific X coordinates of Steel Beam & LGS-65 Wall
  let xBeam = 0.0;
  let xWall = 0.0;
  if (isDirectSlab) {
    xBeam = -0.52;
    xWall = 0.38;
  } else if (isUnderBeam) {
    xBeam = 0.00;
    xWall = 0.00;
  } else {
    xBeam = -0.22;  // Eccentric e = 340mm between H-700 centerline & LGS wall centerline
    xWall = 0.12;   // Beam bottom-flange fireproofing +X face = -0.025m; LGS -X PB outer face = +0.0625m (87.5mm clear gap)
  }

  // LGS-65 Wall Dimensions (Deep deflection U-65×50 runner, Punched C-65×45×10 studs @303, PB-12.5×2 -> 115mm total)
  const lgsW = 0.065;
  const lgsHalf = lgsW / 2;           // 0.0325m
  const pbOneT = 0.0125;
  const pbSideT = pbOneT * 2;         // 0.025m
  const yCutBot = 0.000;

  // Materials — Strictly following Unified RC & Fireproofing/Insulation Rules
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 2.8, repeatY: 0.45 });
  const rcSurfMat = createSmartMaterial('concrete', 0xb8bec6, { roughness: 0.88, metalness: 0.02 });
  const deckGalvMat = createSmartMaterial('steel', 0xa8b5c4, { roughness: 0.30, metalness: 0.84 });
  const rebarMat = createSmartMaterial('steel', 0x991b1b, { roughness: 0.45, metalness: 0.65 });
  const wireMeshMat = createSmartMaterial('steel', 0x7f1d1d, { roughness: 0.48, metalness: 0.60 });
  const steelBeamMat = createSmartMaterial('steel', 0x375169, { roughness: 0.38, metalness: 0.76 });
  const studBoltMat = createSmartMaterial('steel', 0x1e293b, { roughness: 0.34, metalness: 0.82 });

  // Fireproofing & Insulation: Cut face = BLACK 45°×45° X-cross on #8a8a8a; Exterior = Matte Dark Gray
  const fpCutMat = createFireproofInsulCutMaterial(clipPlane, { repeatX: 3.0, repeatY: 3.0 });
  const insulCutMat = createFireproofInsulCutMaterial(clipPlane, { repeatX: 0.75, repeatY: 4.5 });
  const fluteCutMat = createFireproofInsulCutMaterial(clipPlane, { repeatX: 1.6, repeatY: 0.9 });
  const darkGraySurfMat = createSmartMaterial('mortar', 0x5c636e, { roughness: 0.94, metalness: 0.0 });

  // Pre-piece (Shop Steel Scope = Orange) vs Field Receiver/Clips (Steel Blue/Slate)
  const prePieceMat = createSmartMaterial('steel', 0xeb820c, { roughness: 0.36, metalness: 0.70 });
  const fieldRecvMat = createSmartMaterial('steel', 0x0f766e, { roughness: 0.36, metalness: 0.74 });
  const weldMat = createSmartMaterial('steel', 0xf59e0b, { roughness: 0.35, metalness: 0.82 });
  const boltMat = createSmartMaterial('steel', 0x0f172a, { roughness: 0.30, metalness: 0.88 });
  const slotVoidMat = createSmartMaterial('steel', 0x111827, { roughness: 0.90, metalness: 0.10 });
  const intumMat = createSmartMaterial('rubber', 0x991b1b, { roughness: 0.78, metalness: 0.02 });

  // LGS Galvanized Steel
  const lgsMat = createSmartMaterial('steel', 0x94a3b8, { roughness: 0.30, metalness: 0.82 });
  const runnerMat = createSmartMaterial('steel', 0x0284c7, { roughness: 0.34, metalness: 0.76 });
  const clipSteelMat = createSmartMaterial('steel', 0x0369a1, { roughness: 0.34, metalness: 0.78 });

  // Double Gypsum Board PB-12.5×2 + Putty + Backer Rod + Firestop Sealant
  const pbOuterMat = createSmartMaterial('gypsum', 0xe8e4d8, { roughness: 0.82, metalness: 0.0 });
  const pbInnerMat = createSmartMaterial('gypsum', 0xd6d0c0, { roughness: 0.85, metalness: 0.0 });
  const puttyMat = createSmartMaterial('gypsum', 0xf8fafc, { roughness: 0.90, metalness: 0.0 });
  const backerMat = createSmartMaterial('rubber', 0x64748b, { roughness: 0.85, metalness: 0.0 });
  const sealMat = createSmartMaterial('rubber', 0x334155, { roughness: 0.72, metalness: 0.06 });

  // Helper: Hex Bolt with Square Washer + Nut
  function addHexBolt(group, x, y, z, axis, span, r = 0.0065, withWasher = true) {
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 0.68, span, 6), boltMat);
    const h1 = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.25, 0.007, 6), boltMat);
    const h2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.25, 0.007, 6), boltMat);
    const off = span / 2;
    if (axis === 'x') {
      shank.rotation.z = h1.rotation.z = h2.rotation.z = Math.PI / 2;
      shank.position.set(x, y, z);
      h1.position.set(x + off, y, z);
      h2.position.set(x - off, y, z);
      if (withWasher) {
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.0025, r * 3.0, r * 3.0), lgsMat);
        w1.position.set(x + off - 0.0045, y, z);
        group.add(w1);
      }
    } else if (axis === 'z') {
      shank.rotation.x = h1.rotation.x = h2.rotation.x = Math.PI / 2;
      shank.position.set(x, y, z);
      h1.position.set(x, y, z + off);
      h2.position.set(x, y, z - off);
      if (withWasher) {
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(r * 3.0, r * 3.0, 0.0025), lgsMat);
        w1.position.set(x, y, z + off - 0.0045);
        group.add(w1);
      }
    } else {
      shank.position.set(x, y, z);
      h1.position.set(x, y + off, z);
      h2.position.set(x, y - off, z);
      if (withWasher) {
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(r * 3.0, 0.0025, r * 3.0), lgsMat);
        w1.position.set(x, y - off + 0.0045, z);
        group.add(w1);
      }
    }
    group.add(shank, h1, h2);
  }

  // Helper: Slotted Hole visual indicator (長孔 φ14×28 machined into shop pre-piece tab!)
  function addSlottedHoleMark(group, x, y, z, lenX, hY, thickZ) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(lenX, hY, thickZ + 0.0014), slotVoidMat);
    slot.position.set(x, y, z);
    group.add(slot);
  }

  // -----------------------------------------------------------------------
  // 1. Upper Composite RC Slab (QL-99-50 Corrugated Deck + t=150 Concrete + D13/Mesh + Headed Studs)
  // -----------------------------------------------------------------------
  const gSlab = new THREE.Group();

  const nPitches = Math.round(bayLenZ / deckPitch); // 10
  const troughW = 0.070;
  const slopeW = 0.025;
  const crestW = 0.080;

  const deckShape = new THREE.Shape();
  const concShape = new THREE.Shape();
  const topProfile = [];
  for (let i = 0; i < nPitches; i++) {
    const z0 = -zHalf + i * deckPitch;
    topProfile.push([z0, ySlabBot]);
    topProfile.push([z0 + troughW, ySlabBot]);
    topProfile.push([z0 + troughW + slopeW, yDeckCrest]);
    topProfile.push([z0 + troughW + slopeW + crestW, yDeckCrest]);
    topProfile.push([z0 + deckPitch, ySlabBot]);
  }
  deckShape.moveTo(topProfile[0][0], topProfile[0][1]);
  for (let i = 1; i < topProfile.length; i++) deckShape.lineTo(topProfile[i][0], topProfile[i][1]);
  for (let i = topProfile.length - 1; i >= 0; i--) deckShape.lineTo(topProfile[i][0], topProfile[i][1] + deckT);
  deckShape.closePath();

  const deckGeom = new THREE.ExtrudeGeometry(deckShape, { depth: slabW, bevelEnabled: false });
  deckGeom.rotateY(-Math.PI / 2);
  deckGeom.translate(slabW / 2, 0, 0);
  const deckMesh = new THREE.Mesh(deckGeom, deckGalvMat);
  deckMesh.castShadow = deckMesh.receiveShadow = true;
  gSlab.add(deckMesh);

  concShape.moveTo(topProfile[0][0], topProfile[0][1] + deckT);
  for (let i = 1; i < topProfile.length; i++) concShape.lineTo(topProfile[i][0], topProfile[i][1] + deckT);
  concShape.lineTo(zHalf, ySlabTop);
  concShape.lineTo(-zHalf, ySlabTop);
  concShape.closePath();

  const concGeom = new THREE.ExtrudeGeometry(concShape, { depth: slabW, bevelEnabled: false });
  concGeom.rotateY(-Math.PI / 2);
  concGeom.translate(slabW / 2, 0, 0);
  const concMesh = new THREE.Mesh(concGeom, [rcCutMat, rcSurfMat]);
  concMesh.castShadow = concMesh.receiveShadow = true;
  gSlab.add(concMesh);

  // Front & back RC cut cap faces at Z = ±zHalf
  const frontSlabFace = new THREE.Mesh(new THREE.PlaneGeometry(slabW, ySlabTop - (ySlabBot + deckT)), rcCutMat);
  frontSlabFace.position.set(0, (ySlabTop + ySlabBot + deckT) / 2, zHalf + 0.0008);
  const backSlabFace = new THREE.Mesh(new THREE.PlaneGeometry(slabW, ySlabTop - (ySlabBot + deckT)), rcCutMat);
  backSlabFace.rotation.y = Math.PI;
  backSlabFace.position.set(0, (ySlabTop + ySlabBot + deckT) / 2, -zHalf - 0.0008);
  gSlab.add(frontSlabFace, backSlabFace);

  // Upper D13 Rebar Mat + Welded Wire Mesh (φ6 @150mm)
  for (let rx = -0.95; rx <= 0.96; rx += 0.20) {
    const barZ = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, bayLenZ + 0.006, 8), rebarMat);
    barZ.rotation.x = Math.PI / 2;
    barZ.position.set(rx, ySlabTop - 0.036, 0);
    gSlab.add(barZ);
  }
  for (let rz = -0.90; rz <= 0.91; rz += 0.15) {
    const barX = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, slabW + 0.006, 6), wireMeshMat);
    barX.rotation.z = Math.PI / 2;
    barX.position.set(0, ySlabTop - 0.050, rz);
    gSlab.add(barX);
  }
  for (let i = 0; i < nPitches; i++) {
    const zTroughMid = -zHalf + i * deckPitch + troughW / 2;
    const tBar = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, slabW + 0.004, 6), rebarMat);
    tBar.rotation.z = Math.PI / 2;
    tBar.position.set(0, ySlabBot + 0.025, zTroughMid);
    gSlab.add(tBar);
  }

  // Headed Shear Studs φ19×110 welded THROUGH every deck trough center into H-700 top flange
  for (let i = 0; i < nPitches; i++) {
    const zTroughMid = -zHalf + i * deckPitch + troughW / 2;
    for (const sx of [-0.068, 0.068]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.009, 10), weldMat);
      collar.position.set(xBeam + sx, ySlabBot + deckT + 0.0045, zTroughMid);
      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.100, 8), studBoltMat);
      shank.position.set(xBeam + sx, ySlabBot + deckT + 0.055, zTroughMid);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 10), studBoltMat);
      head.position.set(xBeam + sx, ySlabBot + deckT + 0.109, zTroughMid);
      gSlab.add(collar, shank, head);
    }
  }

  // Deck-to-Girder End Closure Angles (エンドクローズ L-50×50) along both edges of H-700 top flange
  for (const sgn of [-1, 1]) {
    const endStop = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.048, bayLenZ - 0.004), deckGalvMat);
    endStop.position.set(xBeam + sgn * (beamB / 2 - 0.004), ySlabBot + 0.025, 0);
    gSlab.add(endStop);
  }

  // -----------------------------------------------------------------------
  // 2. Large Steel Girder H-700×300×13×24 + Scalloped Split Web Stiffeners PL-12
  // -----------------------------------------------------------------------
  const gBeam = new THREE.Group();
  const topFlange = new THREE.Mesh(new THREE.BoxGeometry(beamB, beamTf, bayLenZ), steelBeamMat);
  topFlange.position.set(xBeam, yBeamTop - beamTf / 2, 0);
  topFlange.castShadow = topFlange.receiveShadow = true;

  const botFlange = new THREE.Mesh(new THREE.BoxGeometry(beamB, beamTf, bayLenZ), steelBeamMat);
  botFlange.position.set(xBeam, yBeamBot + beamTf / 2, 0);
  botFlange.castShadow = botFlange.receiveShadow = true;

  const webH = beamH - beamTf * 2;
  const webMesh = new THREE.Mesh(new THREE.BoxGeometry(beamTw, webH, bayLenZ), steelBeamMat);
  webMesh.position.set(xBeam, yBeamBot + beamH / 2, 0);
  webMesh.castShadow = webMesh.receiveShadow = true;
  gBeam.add(topFlange, botFlange, webMesh);

  // Split Web Stiffeners PL-12 @600mm with R20 web-flange corner scallops
  const stiffHalfW = (beamB - beamTw) / 2 - 0.004;
  function addScallopedStiffener(xStart, dirX, yBot, yTop, zPos) {
    const h = yTop - yBot;
    const sc = 0.018;
    const sh = new THREE.Shape();
    sh.moveTo(sc, 0);
    sh.lineTo(stiffHalfW, 0);
    sh.lineTo(stiffHalfW, h);
    sh.lineTo(sc, h);
    sh.lineTo(0, h - sc);
    sh.lineTo(0, sc);
    sh.closePath();
    const geom = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false });
    if (dirX < 0) geom.scale(-1, 1, 1);
    geom.translate(xStart, yBot, zPos - 0.006);
    const mesh = new THREE.Mesh(geom, steelBeamMat);
    mesh.castShadow = true;
    gBeam.add(mesh);
  }

  for (const sz of [-0.60, 0.00, 0.60]) {
    addScallopedStiffener(xBeam - beamTw / 2, -1, yBeamBot + beamTf + 0.002, yBeamTop - beamTf - 0.002, sz);
    if (isEccentric && isShopBracket) {
      addScallopedStiffener(xBeam + beamTw / 2, 1, yBeamBot + beamTf + 0.255, yBeamTop - beamTf - 0.002, sz);
    } else {
      addScallopedStiffener(xBeam + beamTw / 2, 1, yBeamBot + beamTf + 0.002, yBeamTop - beamTf - 0.002, sz);
    }
  }

  // -----------------------------------------------------------------------
  // 3. True H-Contour Spray Fireproofing (型沿い吹付ロックウール t=45)
  //    + Deck-Crest Fireproofing Infill + Stiffener Contour Ribs + Pre-Piece Penetration Sleeves!
  //    Cut faces = BLACK 45°×45° X-cross on #8a8a8a; Exterior = Matte Dark Gray
  // -----------------------------------------------------------------------
  const gFp = new THREE.Group();
  const bxL = xBeam - beamB / 2;
  const bxR = xBeam + beamB / 2;
  const wxL = xBeam - beamTw / 2;
  const wxR = xBeam + beamTw / 2;
  const yTFb = yBeamTop - beamTf;     // +1.476m
  const yBFt = yBeamBot + beamTf;     // +0.824m
  const ch = 0.010;                   // 10mm chamfered outer spray corners (authentic rockwool build-up)

  // Outer trace follows TRUE H-700 contour at uniform t = 45mm (leaving real H-beam web trough recessed!)
  const fpShape = new THREE.Shape();
  // Start at top-left outer face (flush to deck underside yBeamTop)
  fpShape.moveTo(bxL - fpT, yBeamTop);
  // Down left side of top flange -> chamfered corner -> under top flange -> inward to left web contour!
  fpShape.lineTo(bxL - fpT, yTFb - fpT + ch);
  fpShape.lineTo(bxL - fpT + ch, yTFb - fpT);
  fpShape.lineTo(wxL - fpT, yTFb - fpT);
  // Down left web contour (t=45mm from web face!) to top of bottom flange contour
  fpShape.lineTo(wxL - fpT, yBFt + fpT);
  // Outward over bottom flange top -> chamfered corner -> down left side of bottom flange
  fpShape.lineTo(bxL - fpT + ch, yBFt + fpT);
  fpShape.lineTo(bxL - fpT, yBFt + fpT - ch);
  fpShape.lineTo(bxL - fpT, yBeamBot - fpT + ch);
  fpShape.lineTo(bxL - fpT + ch, yBeamBot - fpT);
  // Across bottom flange underside (t=45mm below H-700 bottom!)
  fpShape.lineTo(bxR + fpT - ch, yBeamBot - fpT);
  fpShape.lineTo(bxR + fpT, yBeamBot - fpT + ch);
  // Up right side of bottom flange -> chamfered corner -> inward to right web contour!
  fpShape.lineTo(bxR + fpT, yBFt + fpT - ch);
  fpShape.lineTo(bxR + fpT - ch, yBFt + fpT);
  fpShape.lineTo(wxR + fpT, yBFt + fpT);
  // Up right web contour (t=45mm from web face!) to underside of top flange contour
  fpShape.lineTo(wxR + fpT, yTFb - fpT);
  // Outward under top flange -> chamfered corner -> up right side of top flange to deck underside!
  fpShape.lineTo(bxR + fpT - ch, yTFb - fpT);
  fpShape.lineTo(bxR + fpT, yTFb - fpT + ch);
  fpShape.lineTo(bxR + fpT, yBeamTop);

  // Inner boundary traces the exact H-700×300×13×24 steel perimeter (clockwise back to start)
  fpShape.lineTo(bxR, yBeamTop);
  fpShape.lineTo(bxR, yTFb);
  fpShape.lineTo(wxR, yTFb);
  fpShape.lineTo(wxR, yBFt);
  fpShape.lineTo(bxR, yBFt);
  fpShape.lineTo(bxR, yBeamBot);
  fpShape.lineTo(bxL, yBeamBot);
  fpShape.lineTo(bxL, yBFt);
  fpShape.lineTo(wxL, yBFt);
  fpShape.lineTo(wxL, yTFb);
  fpShape.lineTo(bxL, yTFb);
  fpShape.lineTo(bxL, yBeamTop);
  fpShape.closePath();

  const fpGeom = new THREE.ExtrudeGeometry(fpShape, { depth: bayLenZ - 0.004, bevelEnabled: false });
  fpGeom.translate(0, 0, -(bayLenZ - 0.004) / 2);
  const fpMesh = new THREE.Mesh(fpGeom, [fpCutMat, darkGraySurfMat]);
  fpMesh.castShadow = fpMesh.receiveShadow = true;
  gFp.add(fpMesh);

  // 3a. Deck-Crest Fireproofing Infill above H-700 Top Flange (デッキ山部吹付充填 — seals every deck flute above girder!)
  const beamFluteW = beamB + fpT * 2; // 390mm matching top-flange fireproofing width
  const bfShape = new THREE.Shape();
  bfShape.moveTo(0.002, 0.001);
  bfShape.lineTo(slopeW + crestW + slopeW - 0.002, 0.001);
  bfShape.lineTo(slopeW + crestW - 0.002, deckH - 0.002);
  bfShape.lineTo(slopeW + 0.002, deckH - 0.002);
  bfShape.closePath();
  const bfGeom = new THREE.ExtrudeGeometry(bfShape, { depth: beamFluteW, bevelEnabled: false });
  bfGeom.rotateY(-Math.PI / 2);
  bfGeom.translate(xBeam + beamFluteW / 2, ySlabBot, 0);
  for (let i = 0; i < nPitches; i++) {
    const zCrestStart = -zHalf + i * deckPitch + troughW;
    const bFiller = new THREE.Mesh(bfGeom, [fluteCutMat, darkGraySurfMat]);
    bFiller.position.set(0, 0, zCrestStart);
    gFp.add(bFiller);
  }

  // 3b. Contour Fireproofing Ribs wrapping the PL-12 Web Stiffeners (t=45mm around stiffener plates inside H-pocket!)
  const stPocketX = (bxR - (wxR + fpT)); // ~98.5mm projection from web fireproofing face to flange edge
  const stPocketH = (yTFb - fpT) - (yBFt + fpT); // 562mm clear height between flange fireproofing faces
  for (const sz of [-0.60, 0.00, 0.60]) {
    // -X side stiffener contour wrap (full pocket height)
    const stWrapL = new THREE.Mesh(new THREE.BoxGeometry(stPocketX + fpT * 0.65, stPocketH, 0.012 + fpT * 2), darkGraySurfMat);
    stWrapL.position.set(wxL - fpT - (stPocketX + fpT * 0.65) / 2, (yTFb + yBFt) / 2, sz);
    gFp.add(stWrapL);
    // +X side stiffener contour wrap (trimmed above cantilever wrap in Pattern 3!)
    if (isEccentric) {
      const yTrimBot = yBFt + 0.255 - fpT;
      const hTrim = (yTFb - fpT) - yTrimBot;
      if (hTrim > 0.02) {
        const stWrapR = new THREE.Mesh(new THREE.BoxGeometry(stPocketX + fpT * 0.65, hTrim, 0.012 + fpT * 2), darkGraySurfMat);
        stWrapR.position.set(wxR + fpT + (stPocketX + fpT * 0.65) / 2, yTrimBot + hTrim / 2, sz);
        gFp.add(stWrapR);
      }
    } else {
      const stWrapR = new THREE.Mesh(new THREE.BoxGeometry(stPocketX + fpT * 0.65, stPocketH, 0.012 + fpT * 2), darkGraySurfMat);
      stWrapR.position.set(wxR + fpT + (stPocketX + fpT * 0.65) / 2, (yTFb + yBFt) / 2, sz);
      gFp.add(stWrapR);
    }
  }

  // 3c. Welded Retention Pins (剥落防止溶接ピン φ3×38) visible at the front cut section of H-700!
  for (const py of [yBFt + 0.16, yBFt + 0.34, yBFt + 0.52]) {
    for (const sgn of [-1, 1]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.036, 6), lgsMat);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(xBeam + sgn * (beamTw / 2 + 0.018), py, zHalf - 0.0025);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 8), lgsMat);
      disc.rotation.z = Math.PI / 2;
      disc.position.set(xBeam + sgn * (beamTw / 2 + 0.034), py, zHalf - 0.0025);
      gFp.add(pin, disc);
    }
  }

  // 3d. Pre-Piece Penetration Fireproofing Collars / Contour Sleeves (先行ピース工法別 巻き込み被覆!)
  if (isUnderBeam) {
    if (isClamp) {
      for (const pz of [-0.60, 0.00, 0.60]) {
        const collar = new THREE.Mesh(
          new THREE.BoxGeometry(0.110, 0.012, 0.088),
          [darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, fpCutMat, darkGraySurfMat, darkGraySurfMat]
        );
        collar.position.set(xWall, yFpBot - 0.006, pz);
        gFp.add(collar);
      }
    } else {
      for (const pz of [-0.60, 0.00, 0.60]) {
        const collar = new THREE.Mesh(
          new THREE.BoxGeometry(0.088, 0.020, 0.072),
          [darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, fpCutMat, darkGraySurfMat, darkGraySurfMat]
        );
        collar.position.set(xWall, yFpBot - 0.010, pz);
        gFp.add(collar);
      }
    }
  } else if (isEccentric) {
    if (isShopBracket) {
      const sleeveX0 = wxR + fpT;
      const sleeveX1 = bxR + fpT + 0.060;
      const sShape = new THREE.Shape();
      sShape.moveTo(sleeveX0, yBFt + fpT);
      sShape.lineTo(bxR + fpT, yBFt + fpT);
      sShape.lineTo(bxR + fpT, yBFt - 0.012);
      sShape.lineTo(sleeveX1, yBFt - 0.012);
      sShape.lineTo(sleeveX1, yBFt + 0.075 + 0.036);
      sShape.lineTo(sleeveX0, yBFt + 0.075 + 0.165);
      sShape.closePath();
      const sGeom = new THREE.ExtrudeGeometry(sShape, { depth: 0.105, bevelEnabled: false });
      sGeom.translate(0, 0, -0.042);
      for (const pz of [-0.60, 0.00, 0.60]) {
        const sleeve = new THREE.Mesh(sGeom, [darkGraySurfMat, darkGraySurfMat]);
        sleeve.position.set(0, 0, pz);
        gFp.add(sleeve);
        const endCap = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.123), fpCutMat);
        endCap.rotation.y = Math.PI / 2;
        endCap.position.set(sleeveX1 + 0.0006, yBFt - 0.012 + 0.123 / 2, pz + 0.0105);
        gFp.add(endCap);
      }
    } else {
      const sleeveX0 = bxR + fpT;
      const sleeveX1 = sleeveX0 + 0.050;
      const slH = isClamp ? 0.068 : 0.082;
      const slTopY = yBeamBot + 0.008;
      for (const pz of [-0.60, 0.00, 0.60]) {
        const sl = new THREE.Mesh(
          new THREE.BoxGeometry(0.050, slH, 0.095),
          [fpCutMat, darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, darkGraySurfMat]
        );
        sl.position.set((sleeveX0 + sleeveX1) / 2, slTopY - slH / 2, pz);
        gFp.add(sl);
      }
    }
  }

  // -----------------------------------------------------------------------
  // 4. Standardized Shop-Fabricated Steel Pre-Pieces (鉄骨先行ピース：橙色)
  //    vs. Field-Bolted LGS Receivers (現場ボルト接合：深緑)
  // -----------------------------------------------------------------------
  const gPre = new THREE.Group();
  let yRunnerTop = ySlabBot;
  const recvW = 0.060; // Strictly <= lgsW (65mm) -> 2.5mm clear inside PB-12.5×2 inner faces!
  const recvT = 0.004;

  if (isDirectSlab) {
    // Pattern 1: Direct to QL-99-50 Deck Trough Underside
    const gasket = new THREE.Mesh(new THREE.BoxGeometry(lgsW, 0.006, bayLenZ - 0.008), sealMat);
    gasket.position.set(xWall, ySlabBot - 0.003, 0);
    gPre.add(gasket);
    yRunnerTop = ySlabBot - 0.006;

    for (const idx of [1, 3, 5, 7, 9]) {
      const az = -zHalf + idx * deckPitch + troughW / 2;
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.045, 8), lgsMat);
      sleeve.position.set(xWall, ySlabBot + 0.024, az);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.070, 8), prePieceMat);
      rod.position.set(xWall, ySlabBot + 0.016, az);
      const sqWash = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.003, 0.024), lgsMat);
      sqWash.position.set(xWall, yRunnerTop - 0.005, az);
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.007, 6), boltMat);
      nut.position.set(xWall, yRunnerTop - 0.010, az);
      gPre.add(sleeve, rod, sqWash, nut);
    }

    // Trapezoidal Rockwool Deck Flute Fillers above LGS wall
    const fillerW = lgsW + pbSideT * 2;
    const fShape = new THREE.Shape();
    fShape.moveTo(0.002, 0.001);
    fShape.lineTo(slopeW + crestW + slopeW - 0.002, 0.001);
    fShape.lineTo(slopeW + crestW - 0.002, deckH - 0.002);
    fShape.lineTo(slopeW + 0.002, deckH - 0.002);
    fShape.closePath();
    const fGeom = new THREE.ExtrudeGeometry(fShape, { depth: fillerW, bevelEnabled: false });
    fGeom.rotateY(-Math.PI / 2);
    fGeom.translate(xWall + fillerW / 2, ySlabBot, 0);
    for (let i = 0; i < nPitches; i++) {
      const zCrestStart = -zHalf + i * deckPitch + troughW;
      const filler = new THREE.Mesh(fGeom, [fluteCutMat, darkGraySurfMat]);
      filler.position.set(0, 0, zCrestStart);
      gPre.add(filler);
    }
  } else if (isUnderBeam) {
    // Pattern ②: Directly Under Fireproofed H-700×300 (3 Real-World Pre-Piece Methods!)
    const recvH = 0.030;
    const intumT = 0.002;
    let yRecvBot;

    if (isClamp) {
      // ① Under-Flange Non-Weld Clamp (梁下ピースロック方式):
      const pcH = 0.060;
      const pcBotY = yBeamBot - pcH;         // +0.740m (15mm clear below t=45 fireproofing!)
      yRecvBot = pcBotY - recvH;             // +0.710m
      yRunnerTop = yRecvBot - intumT;        // +0.708m

      const recvWeb = new THREE.Mesh(new THREE.BoxGeometry(recvW, recvT, bayLenZ - 0.008), fieldRecvMat);
      recvWeb.position.set(xWall, yRecvBot + recvT / 2, 0);
      gPre.add(recvWeb);
      for (const sgn of [-1, 1]) {
        const flg = new THREE.Mesh(new THREE.BoxGeometry(recvT, recvH - recvT, bayLenZ - 0.008), fieldRecvMat);
        flg.position.set(xWall + sgn * (recvW / 2 - recvT / 2), yRecvBot + recvT + (recvH - recvT) / 2, 0);
        gPre.add(flg);
      }
      const intum = new THREE.Mesh(new THREE.BoxGeometry(recvW - 0.004, intumT, bayLenZ - 0.01), intumMat);
      intum.position.set(xWall, yRecvBot - intumT / 2, 0);
      gPre.add(intum);

      const pcLen = beamB + 0.080; // 380mm
      for (const pz of [-0.60, 0.00, 0.60]) {
        const pcTop = new THREE.Mesh(new THREE.BoxGeometry(pcLen, 0.004, 0.032), prePieceMat);
        pcTop.position.set(xBeam, yBeamBot - 0.002, pz);
        const pcBot = new THREE.Mesh(new THREE.BoxGeometry(pcLen, 0.004, 0.032), prePieceMat);
        pcBot.position.set(xBeam, pcBotY + 0.002, pz);
        const pcWeb = new THREE.Mesh(new THREE.BoxGeometry(pcLen, pcH, 0.004), prePieceMat);
        pcWeb.position.set(xBeam, pcBotY + pcH / 2, pz - 0.014);
        gPre.add(pcTop, pcBot, pcWeb);

        for (const fsgn of [-1, 1]) {
          const fx = xBeam + fsgn * (beamB / 2);
          const hookTop = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.006, 0.044), clipSteelMat);
          hookTop.position.set(fx - fsgn * 0.012, yBeamBot + beamTf + 0.003, pz);
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.006, beamTf + pcH + 0.012, 0.044), clipSteelMat);
          strap.position.set(fx + fsgn * 0.005, yBeamBot + beamTf / 2 - pcH / 2, pz);
          const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.006, 0.044), clipSteelMat);
          cradle.position.set(fx - fsgn * 0.014, pcBotY - 0.003, pz);
          gPre.add(hookTop, strap, cradle);
          addHexBolt(gPre, fx + fsgn * 0.018, yBeamBot + 0.004, pz, 'y', 0.055, 0.006, true);
        }
        addHexBolt(gPre, xWall, pcBotY, pz, 'y', 0.026, 0.006, true);
      }
    } else if (isWeldUnder) {
      // ② Under-Flange Direct Fillet Weld (下フランジ下面溶接 L-65×65×6):
      const yCollarBot = yFpBot - 0.020;
      const yRecvTop = yCollarBot - 0.008;
      yRecvBot = yRecvTop - recvH;
      yRunnerTop = yRecvBot - intumT;

      const recvWeb = new THREE.Mesh(new THREE.BoxGeometry(recvW, recvT, bayLenZ - 0.008), fieldRecvMat);
      recvWeb.position.set(xWall, yRecvBot + recvT / 2, 0);
      gPre.add(recvWeb);
      for (const sgn of [-1, 1]) {
        const flg = new THREE.Mesh(new THREE.BoxGeometry(recvT, recvH - recvT, bayLenZ - 0.008), fieldRecvMat);
        flg.position.set(xWall + sgn * (recvW / 2 - recvT / 2), yRecvBot + recvT + (recvH - recvT) / 2, 0);
        gPre.add(flg);
      }
      const intum = new THREE.Mesh(new THREE.BoxGeometry(recvW - 0.004, intumT, bayLenZ - 0.01), intumMat);
      intum.position.set(xWall, yRecvBot - intumT / 2, 0);
      gPre.add(intum);

      const legBotY = yRecvBot + recvT + 0.004;
      const legH = yBeamBot - legBotY;
      for (const pz of [-0.60, 0.00, 0.60]) {
        const hLeg = new THREE.Mesh(new THREE.BoxGeometry(0.110, 0.008, 0.065), prePieceMat);
        hLeg.position.set(xWall, yBeamBot - 0.004, pz - 0.028);
        const vLeg = new THREE.Mesh(new THREE.BoxGeometry(0.060, legH, 0.008), prePieceMat);
        vLeg.position.set(xWall, legBotY + legH / 2, pz);
        gPre.add(hLeg, vLeg);
        for (const wz of [-0.062, 0.006]) {
          const wb = new THREE.Mesh(new THREE.BoxGeometry(0.110, 0.005, 0.005), weldMat);
          wb.position.set(xWall, yBeamBot - 0.002, pz + wz);
          gPre.add(wb);
        }
        const boltY = legBotY + 0.016;
        addSlottedHoleMark(gPre, xWall, boltY, pz, 0.026, 0.010, 0.008);
        const clipV = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.032, 0.006), fieldRecvMat);
        clipV.position.set(xWall, yRecvBot + recvT + 0.016, pz + 0.007);
        const clipH = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.006, 0.030), fieldRecvMat);
        clipH.position.set(xWall, yRecvBot + recvT + 0.003, pz + 0.019);
        gPre.add(clipV, clipH);
        addHexBolt(gPre, xWall, boltY, pz + 0.003, 'z', 0.024, 0.006, true);
      }
    } else {
      // ③ Shop-Welded Cruciform Ribbed Drop Bracket (工場溶接 十字リブ付長孔先行ピース)
      const yCollarBot = yFpBot - 0.020;
      const yRecvTop = yCollarBot - 0.012;
      yRecvBot = yRecvTop - recvH;
      yRunnerTop = yRecvBot - intumT;

      const recvWeb = new THREE.Mesh(new THREE.BoxGeometry(recvW, recvT, bayLenZ - 0.008), fieldRecvMat);
      recvWeb.position.set(xWall, yRecvBot + recvT / 2, 0);
      gPre.add(recvWeb);
      for (const sgn of [-1, 1]) {
        const flg = new THREE.Mesh(new THREE.BoxGeometry(recvT, recvH - recvT, bayLenZ - 0.008), fieldRecvMat);
        flg.position.set(xWall + sgn * (recvW / 2 - recvT / 2), yRecvBot + recvT + (recvH - recvT) / 2, 0);
        gPre.add(flg);
      }
      const intum = new THREE.Mesh(new THREE.BoxGeometry(recvW - 0.004, intumT, bayLenZ - 0.01), intumMat);
      intum.position.set(xWall, yRecvBot - intumT / 2, 0);
      gPre.add(intum);

      const tabBotY = yRecvBot + recvT + 0.004;
      const stemH = yBeamBot - 0.009 - tabBotY;
      for (const pz of [-0.60, 0.00, 0.60]) {
        const topPl = new THREE.Mesh(new THREE.BoxGeometry(0.090, 0.009, 0.070), prePieceMat);
        topPl.position.set(xWall, yBeamBot - 0.0045, pz);
        gPre.add(topPl);

        const tShape = new THREE.Shape();
        tShape.moveTo(-0.028, stemH);
        tShape.lineTo(0.028, stemH);
        tShape.lineTo(0.028, 0.010);
        tShape.lineTo(0.018, 0);
        tShape.lineTo(-0.018, 0);
        tShape.lineTo(-0.028, 0.010);
        tShape.closePath();
        const tGeom = new THREE.ExtrudeGeometry(tShape, { depth: 0.009, bevelEnabled: false });
        tGeom.translate(xWall, tabBotY, pz - 0.0045);
        gPre.add(new THREE.Mesh(tGeom, prePieceMat));

        const finH = (yBeamBot - 0.009) - yCollarBot;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.006, finH, 0.044), prePieceMat);
        fin.position.set(xWall, yCollarBot + finH / 2, pz);
        gPre.add(fin);

        const boltY = tabBotY + 0.016;
        addSlottedHoleMark(gPre, xWall, boltY, pz, 0.026, 0.010, 0.009);

        const clipV = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.032, 0.006), fieldRecvMat);
        clipV.position.set(xWall, yRecvBot + recvT + 0.016, pz + 0.0075);
        const clipH = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.006, 0.030), fieldRecvMat);
        clipH.position.set(xWall, yRecvBot + recvT + 0.003, pz + 0.020);
        gPre.add(clipV, clipH);
        addHexBolt(gPre, xWall, boltY, pz + 0.003, 'z', 0.024, 0.006, true);

        const wbBot = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.004, 0.004), weldMat);
        wbBot.position.set(xWall, yRecvBot + recvT + 0.002, pz + 0.036);
        gPre.add(wbBot);
      }
    }
    for (let bz = -0.75; bz <= 0.76; bz += 0.30) {
      addHexBolt(gPre, xWall, yRecvBot, bz, 'y', 0.020, 0.0055, true);
    }
  } else {
    // Pattern ③: Eccentric (e = 340mm) — 3 Real-World Pre-Piece Methods!
    const recvH = 0.030;
    const intumT = 0.002;
    let yRecvBot;

    if (isClamp) {
      // ① Under-Flange Non-Weld Cantilever Clamp (ハネダシサポート／無溶接はね出しクランプ方式):
      const pcH = 0.045;
      const pcBotY = yBeamBot - pcH;         // +0.755m (flush with yFpBot!)
      yRecvBot = pcBotY - recvH;             // +0.725m
      yRunnerTop = yRecvBot - intumT;        // +0.723m

      const recvWeb = new THREE.Mesh(new THREE.BoxGeometry(recvW, recvT, bayLenZ - 0.008), fieldRecvMat);
      recvWeb.position.set(xWall, yRecvBot + recvT / 2, 0);
      gPre.add(recvWeb);
      for (const sgn of [-1, 1]) {
        const flg = new THREE.Mesh(new THREE.BoxGeometry(recvT, recvH - recvT, bayLenZ - 0.008), fieldRecvMat);
        flg.position.set(xWall + sgn * (recvW / 2 - recvT / 2), yRecvBot + recvT + (recvH - recvT) / 2, 0);
        gPre.add(flg);
      }
      const intum = new THREE.Mesh(new THREE.BoxGeometry(recvW - 0.004, intumT, bayLenZ - 0.01), intumMat);
      intum.position.set(xWall, yRecvBot - intumT / 2, 0);
      gPre.add(intum);

      const armX0 = bxL - 0.035;
      const armX1 = xWall + recvW / 2;
      const armLen = armX1 - armX0;
      const armMidX = (armX0 + armX1) / 2;

      for (const pz of [-0.60, 0.00, 0.60]) {
        const pcTop = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.004, 0.075), prePieceMat);
        pcTop.position.set(armMidX, yBeamBot - 0.002, pz);
        const pcBot = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.004, 0.075), prePieceMat);
        pcBot.position.set(armMidX, pcBotY + 0.002, pz);
        const pcWeb = new THREE.Mesh(new THREE.BoxGeometry(armLen, pcH, 0.004), prePieceMat);
        pcWeb.position.set(armMidX, pcBotY + pcH / 2, pz - 0.0355);
        const pcLipT = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.012, 0.003), prePieceMat);
        pcLipT.position.set(armMidX, yBeamBot - 0.008, pz + 0.036);
        const pcLipB = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.012, 0.003), prePieceMat);
        pcLipB.position.set(armMidX, pcBotY + 0.008, pz + 0.036);
        gPre.add(pcTop, pcBot, pcWeb, pcLipT, pcLipB);

        for (const [fx, fsgn, heavy] of [[bxL, -1, false], [bxR, 1, true]]) {
          const clampZ = heavy ? 0.095 : 0.088;
          const hookTop = new THREE.Mesh(new THREE.BoxGeometry(heavy ? 0.048 : 0.038, 0.007, clampZ), clipSteelMat);
          hookTop.position.set(fx - fsgn * 0.016, yBeamBot + beamTf + 0.0035, pz);
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.007, beamTf + pcH + 0.014, clampZ), clipSteelMat);
          strap.position.set(fx + fsgn * 0.005, yBeamBot + beamTf / 2 - pcH / 2, pz);
          const cradle = new THREE.Mesh(new THREE.BoxGeometry(heavy ? 0.056 : 0.042, 0.007, clampZ), clipSteelMat);
          cradle.position.set(fx - fsgn * 0.018, pcBotY - 0.0035, pz);
          gPre.add(hookTop, strap, cradle);
          if (heavy) {
            addHexBolt(gPre, fx + fsgn * 0.018, yBeamBot + 0.004, pz - 0.026, 'y', 0.058, 0.006, true);
            addHexBolt(gPre, fx + fsgn * 0.018, yBeamBot + 0.004, pz + 0.026, 'y', 0.058, 0.006, true);
          } else {
            addHexBolt(gPre, fx + fsgn * 0.018, yBeamBot + 0.004, pz, 'y', 0.056, 0.006, true);
          }
        }
        addHexBolt(gPre, xWall - 0.014, pcBotY, pz, 'y', 0.026, 0.006, true);
        addHexBolt(gPre, xWall + 0.014, pcBotY, pz, 'y', 0.026, 0.006, true);
      }
    } else if (isWeldUnder) {
      // ② Under-Flange Direct Fillet-Welded L-65×65×6 Cantilever (下フランジ下面溶接はね出し):
      const legH = 0.065;
      const pcBotY = yBeamBot - legH;        // +0.735m
      yRecvBot = pcBotY - recvH + 0.010;     // +0.715m
      yRunnerTop = yRecvBot - intumT;        // +0.713m

      const recvWeb = new THREE.Mesh(new THREE.BoxGeometry(recvW, recvT, bayLenZ - 0.008), fieldRecvMat);
      recvWeb.position.set(xWall, yRecvBot + recvT / 2, 0);
      gPre.add(recvWeb);
      for (const sgn of [-1, 1]) {
        const flg = new THREE.Mesh(new THREE.BoxGeometry(recvT, recvH - recvT, bayLenZ - 0.008), fieldRecvMat);
        flg.position.set(xWall + sgn * (recvW / 2 - recvT / 2), yRecvBot + recvT + (recvH - recvT) / 2, 0);
        gPre.add(flg);
      }
      const intum = new THREE.Mesh(new THREE.BoxGeometry(recvW - 0.004, intumT, bayLenZ - 0.01), intumMat);
      intum.position.set(xWall, yRecvBot - intumT / 2, 0);
      gPre.add(intum);

      const armX0 = bxL + 0.015;
      const armX1 = xWall + recvW / 2;
      const armLen = armX1 - armX0;
      const armMidX = (armX0 + armX1) / 2;

      for (const pz of [-0.60, 0.00, 0.60]) {
        const hLeg = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.007, 0.065), prePieceMat);
        hLeg.position.set(armMidX, yBeamBot - 0.0035, pz + 0.029);
        const vLeg = new THREE.Mesh(new THREE.BoxGeometry(armLen, legH, 0.007), prePieceMat);
        vLeg.position.set(armMidX, pcBotY + legH / 2, pz);
        gPre.add(hLeg, vLeg);

        const weldSpan = bxR - armX0;
        const weldMidX = (armX0 + bxR) / 2;
        for (const wz of [-0.006, 0.064]) {
          const wb = new THREE.Mesh(new THREE.BoxGeometry(weldSpan, 0.005, 0.005), weldMat);
          wb.position.set(weldMidX, yBeamBot - 0.002, pz + wz);
          gPre.add(wb);
        }

        const bY = pcBotY + 0.022;
        addSlottedHoleMark(gPre, xWall - 0.014, bY, pz, 0.018, 0.009, 0.007);
        addSlottedHoleMark(gPre, xWall + 0.014, bY, pz, 0.018, 0.009, 0.007);

        const clipV = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.006), fieldRecvMat);
        clipV.position.set(xWall, yRecvBot + recvT + 0.022, pz + 0.0065);
        const clipH = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.006, 0.032), fieldRecvMat);
        clipH.position.set(xWall, yRecvBot + recvT + 0.003, pz + 0.0195);
        gPre.add(clipV, clipH);
        addHexBolt(gPre, xWall - 0.014, bY, pz + 0.003, 'z', 0.024, 0.0055, true);
        addHexBolt(gPre, xWall + 0.014, bY, pz + 0.003, 'z', 0.024, 0.0055, true);
      }
    } else {
      // ③ Heavy-Duty Shop-Welded Web/Flange Bracket (工場溶接ブラケット・高壁/重軽量用):
      yRecvBot = yFpBot;
      yRunnerTop = yRecvBot - intumT;

      const recvWeb = new THREE.Mesh(new THREE.BoxGeometry(recvW, recvT, bayLenZ - 0.008), fieldRecvMat);
      recvWeb.position.set(xWall, yRecvBot + recvT / 2, 0);
      gPre.add(recvWeb);
      for (const sgn of [-1, 1]) {
        const flg = new THREE.Mesh(new THREE.BoxGeometry(recvT, recvH - recvT, bayLenZ - 0.008), fieldRecvMat);
        flg.position.set(xWall + sgn * (recvW / 2 - recvT / 2), yRecvBot + recvT + (recvH - recvT) / 2, 0);
        gPre.add(flg);
      }
      const intum = new THREE.Mesh(new THREE.BoxGeometry(recvW - 0.004, intumT, bayLenZ - 0.01), intumMat);
      intum.position.set(xWall, yRecvBot - intumT / 2, 0);
      gPre.add(intum);

      const armX0 = xBeam + beamTw / 2;
      const armX1 = xWall + recvW / 2;
      const armLen = armX1 - armX0;
      const armMidX = (armX0 + armX1) / 2;
      const armY = yBeamBot + beamTf;
      const armH = 0.075;

      for (const pz of [-0.60, 0.00, 0.60]) {
        const armWeb = new THREE.Mesh(new THREE.BoxGeometry(armLen, armH, 0.008), prePieceMat);
        armWeb.position.set(armMidX, armY + armH / 2, pz);
        const armTopF = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.008, 0.032), prePieceMat);
        armTopF.position.set(armMidX, armY + armH - 0.004, pz + 0.020);
        const armBotF = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.008, 0.032), prePieceMat);
        armBotF.position.set(armMidX, armY + 0.004, pz + 0.020);
        gPre.add(armWeb, armTopF, armBotF);

        const gShape = new THREE.Shape();
        gShape.moveTo(0.018, 0);
        gShape.lineTo(0.310, 0);
        gShape.lineTo(0.310, 0.022);
        gShape.lineTo(0.022, 0.175);
        gShape.lineTo(0, 0.175);
        gShape.lineTo(0, 0.018);
        gShape.closePath();
        const gGeom = new THREE.ExtrudeGeometry(gShape, { depth: 0.009, bevelEnabled: false });
        gGeom.translate(armX0, armY + armH, pz - 0.0045);
        gPre.add(new THREE.Mesh(gGeom, prePieceMat));

        const finTopY = armY;
        const finBotY = yRecvBot + recvT + 0.005;
        const finH = finTopY - finBotY;
        const fShape = new THREE.Shape();
        fShape.moveTo(-0.028, finH);
        fShape.lineTo(0.028, finH);
        fShape.lineTo(0.028, 0.010);
        fShape.lineTo(0.018, 0);
        fShape.lineTo(-0.018, 0);
        fShape.lineTo(-0.028, 0.010);
        fShape.closePath();
        const fGeom = new THREE.ExtrudeGeometry(fShape, { depth: 0.009, bevelEnabled: false });
        fGeom.translate(xWall, finBotY, pz - 0.0045);
        gPre.add(new THREE.Mesh(fGeom, prePieceMat));

        const bY = finBotY + 0.022;
        addSlottedHoleMark(gPre, xWall - 0.014, bY, pz, 0.018, 0.009, 0.009);
        addSlottedHoleMark(gPre, xWall + 0.014, bY, pz, 0.018, 0.009, 0.009);

        const clipV = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.006), fieldRecvMat);
        clipV.position.set(xWall, yRecvBot + recvT + 0.022, pz + 0.0075);
        const clipH = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.006, 0.032), fieldRecvMat);
        clipH.position.set(xWall, yRecvBot + recvT + 0.003, pz + 0.0205);
        gPre.add(clipV, clipH);
        addHexBolt(gPre, xWall - 0.014, bY, pz + 0.003, 'z', 0.024, 0.0055, true);
        addHexBolt(gPre, xWall + 0.014, bY, pz + 0.003, 'z', 0.024, 0.0055, true);

        const wbV = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.24, 0.014), weldMat);
        wbV.position.set(armX0 + 0.003, armY + 0.125, pz);
        const wbH = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.006, 0.012), weldMat);
        wbH.position.set(armX0 + 0.07, armY + 0.003, pz - 0.006);
        const wbTip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.004, 0.004), weldMat);
        wbTip.position.set(xWall, armY - 0.002, pz - 0.0065);
        gPre.add(wbV, wbH, wbTip);
      }
    }
    for (let bz = -0.75; bz <= 0.76; bz += 0.30) {
      addHexBolt(gPre, xWall, yRecvBot, bz, 'y', 0.020, 0.0055, true);
    }
  }

  // -----------------------------------------------------------------------
  // 5. LGS-65 Framing (Deep Deflection Runner U-65×50 + Punched Lipped C-65×45×10 + Slotted Clips)
  // -----------------------------------------------------------------------
  const gLgs = new THREE.Group();
  const runH = 0.050;
  const runT = 0.003;

  const runWeb = new THREE.Mesh(new THREE.BoxGeometry(lgsW, runT, bayLenZ - 0.006), runnerMat);
  runWeb.position.set(xWall, yRunnerTop - runT / 2, 0);
  gLgs.add(runWeb);
  for (const sgn of [-1, 1]) {
    const runFlg = new THREE.Mesh(new THREE.BoxGeometry(runT, runH - runT, bayLenZ - 0.006), runnerMat);
    runFlg.position.set(xWall + sgn * (lgsHalf - runT / 2), yRunnerTop - runT - (runH - runT) / 2, 0);
    gLgs.add(runFlg);
  }

  const studTopY = yRunnerTop - runT - 0.012;
  const studW = lgsW - runT * 2 - 0.003;
  const studD = 0.045;
  const studT = 0.003;
  const studZList = [-0.909, -0.606, -0.303, 0.0, 0.303, 0.606, 0.909];
  const braceY = Math.min(yRunnerTop - 0.30, 0.42);
  const punchHalfH = 0.015;

  for (const sz of studZList) {
    const botWebH = (braceY - punchHalfH) - yCutBot;
    if (botWebH > 0.01) {
      const sWebBot = new THREE.Mesh(new THREE.BoxGeometry(studW - studT * 2, botWebH, studT), lgsMat);
      sWebBot.position.set(xWall, yCutBot + botWebH / 2, sz);
      gLgs.add(sWebBot);
    }
    const topWebH = studTopY - (braceY + punchHalfH);
    if (topWebH > 0.01) {
      const sWebTop = new THREE.Mesh(new THREE.BoxGeometry(studW - studT * 2, topWebH, studT), lgsMat);
      sWebTop.position.set(xWall, braceY + punchHalfH + topWebH / 2, sz);
      gLgs.add(sWebTop);
    }
    const studH = studTopY - yCutBot;
    for (const sgn of [-1, 1]) {
      const sFlg = new THREE.Mesh(new THREE.BoxGeometry(studT, studH, studD), lgsMat);
      sFlg.position.set(xWall + sgn * (studW / 2 - studT / 2), yCutBot + studH / 2, sz + studD / 2 - studT / 2);
      const sLip = new THREE.Mesh(new THREE.BoxGeometry(0.009, studH, studT), lgsMat);
      sLip.position.set(xWall + sgn * (studW / 2 - studT - 0.0045), yCutBot + studH / 2, sz + studD - studT);
      gLgs.add(sFlg, sLip);

      const sClip = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.026, 0.018), clipSteelMat);
      sClip.position.set(xWall + sgn * (lgsHalf + 0.0012), yRunnerTop - 0.028, sz + studD / 2);
      gLgs.add(sClip);
    }
    const clipTop = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.018), clipSteelMat);
    clipTop.position.set(xWall, braceY + 0.012, sz + 0.006);
    const clipBot = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.018), clipSteelMat);
    clipBot.position.set(xWall, braceY - 0.012, sz + 0.006);
    const clipSide = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.028, 0.018), clipSteelMat);
    clipSide.position.set(xWall + 0.009, braceY, sz + 0.006);
    gLgs.add(clipTop, clipBot, clipSide);
  }

  const braceWeb = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.019, bayLenZ - 0.02), lgsMat);
  braceWeb.position.set(xWall - 0.004, braceY, 0);
  const braceTop = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.002, bayLenZ - 0.02), lgsMat);
  braceTop.position.set(xWall, braceY + 0.0085, 0);
  const braceBot = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.002, bayLenZ - 0.02), lgsMat);
  braceBot.position.set(xWall, braceY - 0.0085, 0);
  gLgs.add(braceWeb, braceTop, braceBot);

  // -----------------------------------------------------------------------
  // 6. Double PB-12.5×2 (Staggered Joints + Screw Grids + Putty) + Split GW-50 + Firestop Seal
  // -----------------------------------------------------------------------
  const gPb = new THREE.Group();
  const pbGap = 0.010;
  const pbTopY = (isDirectSlab ? ySlabBot : yFpBot) - pbGap;
  const pbH = pbTopY - yCutBot;

  for (const sgn of [-1, 1]) {
    const lenIn = sgn > 0 ? bayLenZ - 0.22 : bayLenZ;
    const zMidIn = sgn > 0 ? -0.11 : 0;
    const pb1 = new THREE.Mesh(new THREE.BoxGeometry(pbOneT, pbH, lenIn), pbInnerMat);
    pb1.position.set(xWall + sgn * (lgsHalf + pbOneT / 2), yCutBot + pbH / 2, zMidIn);
    pb1.castShadow = pb1.receiveShadow = true;
    gPb.add(pb1);

    const lenOut = sgn > 0 ? bayLenZ - 0.48 : bayLenZ;
    const zMidOut = sgn > 0 ? -0.24 : 0;
    const pb2 = new THREE.Mesh(new THREE.BoxGeometry(pbOneT, pbH, lenOut), pbOuterMat);
    pb2.position.set(xWall + sgn * (lgsHalf + pbOneT + pbOneT / 2), yCutBot + pbH / 2, zMidOut);
    pb2.castShadow = pb2.receiveShadow = true;
    gPb.add(pb2);

    const seamZ = sgn > 0 ? -0.303 : 0.0;
    const putty = new THREE.Mesh(new THREE.BoxGeometry(0.0012, pbH - 0.02, 0.045), puttyMat);
    putty.position.set(xWall + sgn * (lgsHalf + pbSideT + 0.0006), yCutBot + pbH / 2, seamZ);
    gPb.add(putty);

    if (sgn > 0) {
      for (const sz of [-0.909, -0.606, -0.303, 0.0, 0.303]) {
        for (let by = 0.08; by < pbTopY - 0.04; by += 0.20) {
          const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.0025, 6), boltMat);
          scr.rotation.z = Math.PI / 2;
          scr.position.set(xWall + lgsHalf + pbSideT + 0.001, by, sz + 0.020);
          gPb.add(scr);
        }
      }
      for (let by = 0.12; by < pbTopY - 0.04; by += 0.25) {
        const scrIn = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.0025, 6), boltMat);
        scrIn.rotation.z = Math.PI / 2;
        scrIn.position.set(xWall + lgsHalf + pbOneT + 0.001, by, 0.606 + 0.020);
        gPb.add(scrIn);
      }
    }

    const backer = new THREE.Mesh(new THREE.CylinderGeometry(pbGap * 0.48, pbGap * 0.48, lenIn, 10), backerMat);
    backer.rotation.x = Math.PI / 2;
    backer.position.set(xWall + sgn * (lgsHalf + pbOneT * 0.55), pbTopY + pbGap / 2, zMidIn);
    const seal = new THREE.Mesh(new THREE.BoxGeometry(pbOneT, pbGap, lenOut), sealMat);
    seal.position.set(xWall + sgn * (lgsHalf + pbOneT + pbOneT / 2), pbTopY + pbGap / 2, zMidOut);
    gPb.add(backer, seal);
  }

  // Segmented Cavity Insulation GW-50 (ZERO clash with studs or brace bar!)
  const insulTopY = yRunnerTop - runH - 0.002;
  const insulW = studW - 0.010;
  for (let i = 0; i < studZList.length - 1; i++) {
    const z0 = studZList[i] + studD + 0.002;
    const z1 = studZList[i + 1] - studT - 0.002;
    const segLen = z1 - z0;
    if (segLen <= 0.02) continue;
    const zMid = (z0 + z1) / 2;
    const isFrontBay = (i === studZList.length - 2);

    const hBot = (braceY - 0.014) - yCutBot;
    if (hBot > 0.02) {
      const segB = new THREE.Mesh(
        new THREE.BoxGeometry(insulW, hBot, segLen),
        [darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, insulCutMat, insulCutMat]
      );
      segB.position.set(xWall, yCutBot + hBot / 2, zMid);
      gPb.add(segB);
    }
    const hTop = insulTopY - (braceY + 0.014);
    if (!isFrontBay && hTop > 0.02) {
      const segT = new THREE.Mesh(
        new THREE.BoxGeometry(insulW, hTop, segLen),
        [darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, insulCutMat, insulCutMat]
      );
      segT.position.set(xWall, braceY + 0.014 + hTop / 2, zMid);
      gPb.add(segT);
    }
  }

  // Pattern 3 Extra Detail: Clash-Free Horizontal Firestop Closure across Eccentric Gap
  if (isEccentric) {
    const gapX0 = xBeam + fpHalfW;            // -0.025m
    const sealW = 0.008;
    const hPbX0 = gapX0 + sealW;              // -0.017m
    const hPbX1 = xWall - lgsHalf - pbSideT;  // +0.0625m
    const hPbSpan = hPbX1 - hPbX0;
    const hPbMidX = (hPbX0 + hPbX1) / 2;

    const yFsBase = isShopBracket ? yFpBot : (yRunnerTop - 0.002);
    const jSeal = new THREE.Mesh(new THREE.BoxGeometry(sealW, pbSideT, bayLenZ - 0.012), sealMat);
    jSeal.position.set(gapX0 + sealW / 2, yFsBase + pbSideT / 2, 0);
    gPb.add(jSeal);

    const hPbBot = new THREE.Mesh(new THREE.BoxGeometry(hPbSpan, pbOneT, bayLenZ - 0.012), pbOuterMat);
    hPbBot.position.set(hPbMidX, yFsBase + pbOneT / 2, 0);
    const hPbTop = new THREE.Mesh(new THREE.BoxGeometry(hPbSpan, pbOneT, bayLenZ - 0.012), pbInnerMat);
    hPbTop.position.set(hPbMidX, yFsBase + pbOneT + pbOneT / 2, 0);
    gPb.add(hPbBot, hPbTop);
    for (let sz = -0.80; sz <= 0.81; sz += 0.25) {
      const bScr = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.003, 6), boltMat);
      bScr.position.set(hPbMidX, yFsBase - 0.001, sz);
      gPb.add(bScr);
    }

    const lHoriz = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.003, bayLenZ - 0.012), runnerMat);
    lHoriz.position.set(hPbX1 - 0.015, yFsBase + pbSideT + 0.0015, 0);
    const lVert = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.028, bayLenZ - 0.012), runnerMat);
    lVert.position.set(hPbX1 - 0.0015, yFsBase + pbSideT + 0.014, 0);
    gPb.add(lHoriz, lVert);

    const packY0 = yFsBase + pbSideT + 0.004;
    const packY1 = isShopBracket ? (yBeamBot + beamTf - 0.014) : (yBeamBot - 0.004);
    const packH = packY1 - packY0;
    const packSpans = [[-0.98, -0.66], [-0.52, -0.06], [0.08, 0.54], [0.68, 0.98]];
    if (packH > 0.01) {
      for (const [zA, zB] of packSpans) {
        const hPack = new THREE.Mesh(
          new THREE.BoxGeometry(hPbSpan - 0.006, packH, zB - zA),
          [darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, darkGraySurfMat, insulCutMat, insulCutMat]
        );
        hPack.position.set(hPbMidX - 0.002, packY0 + packH / 2, (zA + zB) / 2);
        gPb.add(hPack);
      }
    }
  }

  // Spatial Labels
  const lblSlab = createPartLabelSprite('QL-99-50デッキ＋RCスラブt=150（梁上山部耐火充填）', '#f8fafc', '#0f172a');
  lblSlab.position.set(0.35, ySlabTop + 0.16, zHalf * 0.4);
  gSlab.add(lblSlab);

  const lblBeam = createPartLabelSprite('H-700×300 型沿い吹付耐火被覆t=45（溶接ピン・リブ巻付）', '#f1f5f9', '#334155');
  lblBeam.position.set(xBeam - 0.25, yBeamBot + 0.35, zHalf + 0.20);
  gBeam.add(lblBeam);

  if (isDirectSlab) {
    const lblP1 = createPartLabelSprite('① デッキ直留め（山部ロックウール充填＋深溝U-65×50）', '#e0f2fe', '#0369a1');
    lblP1.position.set(xWall + 0.42, ySlabBot - 0.16, zHalf + 0.12);
    gPre.add(lblP1);
  } else if (isUnderBeam) {
    const txt2 = isClamp
      ? '② 大梁直下 × ① 下フランジ無溶接クランプ（C-60挟み込み固定）'
      : isWeldUnder
        ? '② 大梁直下 × ② 下フランジ下面溶接（L-65×65×6隅肉溶接）'
        : '② 大梁直下 × ③ 工場溶接ブラケット（十字リブ付長孔ピース）';
    const lblP2 = createPartLabelSprite(txt2, '#fff7ed', '#c2410c');
    lblP2.position.set(xWall + 0.52, yFpBot - 0.08, zHalf + 0.14);
    gPre.add(lblP2);
  } else {
    const txt3 = isClamp
      ? '③ 偏心340 × ① 下フランジ無溶接クランプ（C-75下面はね出し）'
      : isWeldUnder
        ? '③ 偏心340 × ② 下フランジ下面溶接（L-65×65×6下面はね出し）'
        : '③ 偏心340 × ③ 工場溶接ブラケット（[-75＋R20ハンチ・高壁用）';
    const lblP3 = createPartLabelSprite(txt3, '#fff7ed', '#c2410c');
    lblP3.position.set(xWall + 0.54, yFpBot + 0.16, zHalf + 0.14);
    gPre.add(lblP3);
  }

  registerPart('rc-slab', gSlab);
  registerPart('steel-beam', gBeam);
  registerPart('fireproofing', gFp);
  registerPart('pre-piece', gPre);
  registerPart('lgs-frame', gLgs);
  registerPart('pb-insulation', gPb);
  return null;
}


export function build2DSection({ model, spec }) {
  const mode = (spec && spec.mode) || 'direct-to-slab';
  const pieceType = (spec && spec.pieceType) || 'none';
  const isDirect = mode === 'direct-to-slab';
  const isEccentric = mode === 'eccentric-pre-piece';
  const isUnderBeam = mode === 'under-beam-direct';

  const specTitle = (spec && spec.label) || '① デッキスラブ 直留め';

  // 1mm = 0.42px; X=0 (Steel beam center) -> px=420, Y=0 (Deck slab underside) -> py=270
  const k = 0.42, x0 = 420, y0 = 270;
  const px = mm => +(x0 + mm * k).toFixed(1);
  const py = mm => +(y0 - mm * k).toFixed(1);

  function dimH(x1, x2, yDim, text, ext1Y, ext2Y) {
    const mid = ((x1 + x2) / 2).toFixed(1);
    return `
      <line x1="${x1}" y1="${ext1Y}" x2="${x1}" y2="${yDim - 5}" stroke="#475569" stroke-width="0.7"/>
      <line x1="${x2}" y1="${ext2Y}" x2="${x2}" y2="${yDim - 5}" stroke="#475569" stroke-width="0.7"/>
      <line x1="${x1 - 4}" y1="${yDim}" x2="${x2 + 4}" y2="${yDim}" stroke="#0f172a" stroke-width="0.9"/>
      <circle cx="${x1}" cy="${yDim}" r="2.2" fill="#0f172a"/>
      <circle cx="${x2}" cy="${yDim}" r="2.2" fill="#0f172a"/>
      <text x="${mid}" y="${yDim - 5}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#0f172a">${text}</text>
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
      <text x="${tx}" y="${+mid + 4}" text-anchor="${anchor}" font-size="10.5" font-weight="600" fill="#0f172a">${text}</text>
    `;
  }
  function leader(ax, ay, bx, by, lx, label1, label2 = '') {
    const anchor = lx >= bx ? 'start' : 'end';
    const tx = lx >= bx ? lx + 5 : lx - 5;
    return `
      <circle cx="${ax}" cy="${ay}" r="2.4" fill="#0f172a"/>
      <polyline points="${ax},${ay} ${bx},${by} ${lx},${by}" fill="none" stroke="#334155" stroke-width="1"/>
      <text x="${tx}" y="${by - 3}" text-anchor="${anchor}" font-size="11" font-weight="700" fill="#0f172a">${label1}</text>
      ${label2 ? `<text x="${tx}" y="${by + 11}" text-anchor="${anchor}" font-size="9.5" fill="#475569">${label2}</text>` : ''}
    `;
  }

  // Wall centerline X and Runner top Y depend on spec!
  const wallX = isDirect ? 0 : isUnderBeam ? 0 : 380; // Eccentric wall offset +380mm from beam center!
  const runnerTopY = isDirect ? 0 : -790;             // Under H-700 beam + 45mm fireproofing + 45mm pre-piece zone!

  // Pre-piece SVG by method
  let pieceSvg = '';
  let pieceLabel = 'グリップアンカー M8@400 直留め';
  let pieceSub = 'QLデッキ山部ロックウール充填＋深溝U-65×50';
  if (!isDirect) {
    if (pieceType === 'clamp-under-flange') {
      pieceLabel = isEccentric ? '下フランジ無溶接クランプ（C-75はね出し）' : '下フランジ無溶接クランプ（C-60先行ピース）';
      pieceSub = '溶接・ハンチ不要・耐火被覆前に下フランジ挟み込み固定';
      const xEnd = isEccentric ? wallX + 60 : 80;
      pieceSvg = `
        <rect x="${px(-165)}" y="${py(-685)}" width="${px(165) - px(-165)}" height="12" fill="#f97316" stroke="#0f172a" stroke-width="1.3"/>
        <rect x="${px(-150)}" y="${py(-745)}" width="${px(xEnd) - px(-150)}" height="${py(-790) - py(-745)}" fill="#f97316" stroke="#0f172a" stroke-width="1.5"/>
        <rect x="${px(wallX - 45)}" y="${py(-770)}" width="${px(wallX + 45) - px(wallX - 45)}" height="10" fill="#16a34a" stroke="#0f172a" stroke-width="1.2"/>
      `;
    } else if (pieceType === 'weld-under-flange') {
      pieceLabel = isEccentric ? '下フランジ下面隅肉溶接（L-65×65×6 はね出し）' : '下フランジ下面隅肉溶接（L-65先行ピース）';
      pieceSub = '定番ゼネコン仕様・長孔M10ボルト＋現場受材C-60';
      const xEnd = isEccentric ? wallX + 60 : 90;
      pieceSvg = `
        <rect x="${px(-90)}" y="${py(-700)}" width="${px(xEnd) - px(-90)}" height="${py(-765) - py(-700)}" fill="#f97316" stroke="#0f172a" stroke-width="1.5"/>
        <rect x="${px(wallX - 45)}" y="${py(-765)}" width="${px(wallX + 45) - px(wallX - 45)}" height="${py(-790) - py(-765)}" fill="#16a34a" stroke="#0f172a" stroke-width="1.3"/>
      `;
    } else {
      pieceLabel = isEccentric ? '工場溶接ウェブブラケット（[-75＋R20ハンチ）' : '工場溶接十字リブ付先行ピース（高壁・耐震）';
      pieceSub = '鉄骨工場溶接＋耐火被覆巻込カラー＋現場L-50ボルト接合';
      if (isEccentric) {
        pieceSvg = `
          <polygon points="${px(8)},${py(-500)} ${px(wallX + 60)},${py(-745)} ${px(wallX + 60)},${py(-790)} ${px(8)},${py(-700)}" fill="#f97316" fill-opacity="0.85" stroke="#0f172a" stroke-width="1.6"/>
          <rect x="${px(wallX - 45)}" y="${py(-775)}" width="${px(wallX + 45) - px(wallX - 45)}" height="12" fill="#16a34a" stroke="#0f172a" stroke-width="1.3"/>
        `;
      } else {
        pieceSvg = `
          <rect x="${px(-45)}" y="${py(-700)}" width="${px(45) - px(-45)}" height="${py(-790) - py(-700)}" fill="#f97316" stroke="#0f172a" stroke-width="1.5"/>
          <line x1="${px(0)}" y1="${py(-700)}" x2="${px(0)}" y2="${py(-790)}" stroke="#0f172a" stroke-width="2.0"/>
          <rect x="${px(-55)}" y="${py(-775)}" width="${px(55) - px(-55)}" height="12" fill="#16a34a" stroke="#0f172a" stroke-width="1.3"/>
        `;
      }
    }
  }

  const beamSvg = !isDirect ? `
    <!-- H-700×300 Steel Beam + Contour Spray Fireproofing t=45 (Black X-cross on #8a8a8a!) -->
    <rect x="${px(-195)}" y="${py(0)}" width="${px(195) - px(-195)}" height="${py(-745) - py(0)}" fill="url(#fpHatchX02)" stroke="#0f172a" stroke-width="1.1"/>
    <rect x="${px(-150)}" y="${py(0)}" width="${px(150) - px(-150)}" height="10" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(-150)}" y="${py(-680)}" width="${px(150) - px(-150)}" height="10" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(-8)}" y="${py(-10)}" width="16" height="${py(-680) - py(-10)}" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
  ` : `
    <!-- QL Deck Flute Rockwool Fire-Stop -->
    <rect x="${px(-110)}" y="${py(50)}" width="${px(110) - px(-110)}" height="${py(0) - py(50)}" fill="url(#fpHatchX02)" stroke="#0f172a" stroke-width="1.1"/>
    <line x1="${px(0)}" y1="${py(70)}" x2="${px(0)}" y2="${py(-35)}" stroke="#dc2626" stroke-width="2.2"/>
  `;

  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 820" style="width:100%;height:100%;background:#ffffff;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;">
    <defs>
      <pattern id="rcHatchX02" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>
      <pattern id="fpHatchX02" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#8a8a8a"/><path d="M0,0 L12,12 M12,0 L0,12" stroke="#000000" stroke-width="0.9"/></pattern>
    </defs>
    <rect x="16" y="16" width="1088" height="788" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <text x="36" y="45" font-size="16" font-weight="800" fill="#0f172a">X-02 内装LGS スラブトゥスラブ上端定着 縦断面詳細図（S=1/10）</text>
    <text x="36" y="64" font-size="11.5" fill="#475569">${specTitle}</text>

    <!-- QL Deck Composite RC Slab t=150 (Y=0..+150) -->
    <rect x="${px(-480)}" y="${py(150)}" width="${px(620) - px(-480)}" height="${py(0) - py(150)}" fill="url(#rcHatchX02)" stroke="#0f172a" stroke-width="1.8"/>
    <line x1="${px(-480)}" y1="${py(0)}" x2="${px(620)}" y2="${py(0)}" stroke="#0f172a" stroke-width="2.4"/>

    ${beamSvg}
    ${pieceSvg}

    <!-- LGS-65 Partition Wall (Deep Upper Runner U-65×50 + Stud + GW Insulation + PB-12.5×2) -->
    <rect x="${px(wallX - 32.5)}" y="${py(runnerTopY)}" width="${px(wallX + 32.5) - px(wallX - 32.5)}" height="${py(runnerTopY - 460) - py(runnerTopY)}" fill="url(#fpHatchX02)" stroke="#0f172a" stroke-width="1.4"/>
    <polyline points="${px(wallX - 32.5)},${py(runnerTopY - 50)} ${px(wallX - 32.5)},${py(runnerTopY)} ${px(wallX + 32.5)},${py(runnerTopY)} ${px(wallX + 32.5)},${py(runnerTopY - 50)}" fill="none" stroke="#0284c7" stroke-width="2.8"/>
    <!-- PB-12.5×2 Both Sides (10mm slip gap at head) -->
    <rect x="${px(wallX - 57.5)}" y="${py(runnerTopY - 10)}" width="${px(wallX - 32.5) - px(wallX - 57.5)}" height="${py(runnerTopY - 460) - py(runnerTopY - 10)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(wallX + 32.5)}" y="${py(runnerTopY - 10)}" width="${px(wallX + 57.5) - px(wallX + 32.5)}" height="${py(runnerTopY - 460) - py(runnerTopY - 10)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.2"/>

    <!-- Dimensions -->
    ${dimV(140, py(150), py(0), 'RCスラブ 150', px(-480), px(-480), 'left')}
    ${!isDirect ? dimV(140, py(0), py(-700), 'H-700', px(-150), px(-150), 'left') : ''}
    ${isEccentric ? dimH(px(0), px(wallX), py(-860), '偏心 380', py(-700), py(runnerTopY)) : ''}
    ${dimH(px(wallX - 57.5), px(wallX + 57.5), py(runnerTopY - 495), '壁厚 115 (LGS65+PB×2)', py(runnerTopY - 460), py(runnerTopY - 460))}

    <!-- Callouts -->
    ${leader(px(wallX), py(runnerTopY + 15), px(wallX + 180), py(runnerTopY + 120), 700, pieceLabel, pieceSub)}
    ${!isDirect ? leader(px(120), py(-350), px(350), py(-250), 700, '鉄骨大梁 H-700×300 ＋ 耐火被覆 t=45', 'H形形状追従吹付（共通Xクロス凡例）') : ''}
    ${leader(px(wallX + 45), py(runnerTopY - 220), px(wallX + 200), py(runnerTopY - 220), 700, 'LGS-65 深溝ランナー＋GW充填＋PB12.5×2', '上端クリアランス10mm（層間変位追従・耐火シール）')}

    <rect x="760" y="734" width="328" height="56" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
    <text x="774" y="756" font-size="11.5" font-weight="800" fill="#0f172a">LOD 400 LAB ｜ X-02 LGSスラブ上端定着</text>
    <text x="774" y="776" font-size="10" fill="#475569">尺度：S=1/10　単位：mm　先行ピース3工法対応</text>
  </svg>`;
}
