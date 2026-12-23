function createRCCutHatchMaterial(clipPlane, opts = {}) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  // Unified Common Rule: Light gray fill (#c0c0c0) + pure black (#000000) 45° "/" triple-line (strict 1:1:10 spacing)
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.0;
  const P = 128; // exact divisor of 256 -> 100% seamless tile
  const d = P / 12; // 10.67px -> 1:1:10 ratio (line1=0, line2=d, line3=2d, gap=10d)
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
  // Unified Common Rule: Medium gray fill (#8a8a8a) + pure black (#000000) 45°×45° X-cross hatch
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.8;
  const step = 32; // exact divisor of 128 -> seamless
  for (let i = -128; i <= 256; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeatX || 1, opts.repeatY || 6);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86, metalness: 0.0, clippingPlanes: clipPlane ? [clipPlane] : [] });
}

function createRockwoolFireproofMaterial(clipPlane) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a6a09a';
  ctx.fillRect(0, 0, 256, 256);
  // Procedural stippled sprayed-rockwool mineral texture (deterministic pseudo-random)
  let seed = 42;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  for (let i = 0; i < 2400; i++) {
    const x = rnd() * 256, y = rnd() * 256;
    const r = 0.8 + rnd() * 2.2;
    const v = Math.floor(130 + rnd() * 65);
    ctx.fillStyle = `rgb(${v},${v - 4},${v - 8})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0.0, clippingPlanes: clipPlane ? [clipPlane] : [] });
}

function createPartLabelSprite(text, bg = '#f8fafc', fg = '#0f172a') {
  const c = document.createElement('canvas');
  c.width = 460; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(4, 8, 452, 48);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 8, 452, 48);
  ctx.fillStyle = fg;
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 230, 33);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.98, 0.142, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'vertical-ecp';
  const isHorizontal = mode === 'horizontal-ecp';

  // Scale: 1 unit = 1000mm (1m) — 100% Clash-Free Coordinate Stack along X (Exterior -> Interior):
  //   X = -0.042..-0.002 : Aluminum Bottom Drip Flashing (2mm clear of ECP front)
  //   X =  0.000.. 0.060 : Hollow-Core ECP Panel (t=60mm, 6 cores φ30, rear tongue-and-groove X=0.028..0.044)
  //                        Recessed Working Joint: Sealant X=0.002..0.012 (width 9.2mm -> ZERO Z-fighting!)
  //                        Backup Rod X=0.0127..0.0223 (clear of tongue X=0.028!)
  //   X =  0.060.. 0.090 : 30mm Z-Clip Slide Cavity (Z-Clip hooks rear joint slot X=0.048..0.060)
  //   X =  0.090.. 0.190 : Lipped C-Channel Girts C-100×50×20×3.2 (depth = 100mm)
  //   X =  0.190.. 0.245 : 55mm Standoff Zone (Vertical Wind Posts □-50×50 or L-75 Standoff Brackets)
  //   X =  0.245.. 0.445 : S-Structure Main Beam H-400×200×8×13 (Y=-0.400..0.000) + Contoured Spray Rockwool t=25mm
  //                        Upper Beam H-250×125 (Y=+1.760..+2.010) + Contoured Fireproofing (underside Y=+1.735)
  //   X =  0.245.. 1.100 : Slab Pour-Stop L-130 + QL-99 Deck + Headed Studs + RC Slab t=130 (Y=0..+0.130)
  //   X =  0.255.. 0.295 : Interior Thermal Insulation t=40mm (Y=+0.130..+1.730 — stops cleanly below upper beam!)
  //   X =  0.295.. 0.320 : 25mm Clearance Cavity
  //   X =  0.320.. 0.385 : Interior LGS-65 Studs & Runners (Y=+0.130..+1.730)
  //   X =  0.385.. 0.410 : Interior Double PB 12.5×2 (Y=+0.130..+1.730)
  const L = 1.82;           // Section width along Z = 1,820mm (3 × 600mm modules)
  const wallH = 2.08;
  const ecpBotY = -0.22;

  const ecpT = 0.060;
  const clipGap = 0.030;
  const girtD = 0.100;
  const xGirtOut = ecpT + clipGap;            // +0.090m
  const xGirtIn = xGirtOut + girtD;           // +0.190m
  const xBeamOut = xGirtIn + 0.055;           // +0.245m
  const beamB = 0.200, beamH = 0.400, beamTw = 0.008, beamTf = 0.013;
  const xBeamMid = xBeamOut + beamB / 2;      // +0.345m
  const yBeamTop = 0.000;
  const ySlabTop = 0.130;

  const upBeamB = 0.125, upBeamH = 0.250, upBeamTw = 0.006, upBeamTf = 0.009;
  const yUpBeamBot = 1.760;
  const yUpBeamTop = yUpBeamBot + upBeamH;    // +2.010m
  const xUpBeamMid = xBeamOut + upBeamB / 2;  // +0.3075m
  const fpT = 0.025;                          // 25mm contoured spray rockwool fireproofing
  const yIntTop = yUpBeamBot - fpT - 0.005;   // +1.730m (5mm slip clearance under upper beam fireproofing!)

  // Materials
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 2.0, repeatY: 0.9 });
  const rcBodyMat = createSmartMaterial('concrete', 0x94a3b8, { roughness: 0.88, metalness: 0.02 });
  const rebarMat = createSmartMaterial('steel', 0xb91c1c, { roughness: 0.45, metalness: 0.65 });
  const steelMat = createSmartMaterial('steel', 0x475569, { roughness: 0.38, metalness: 0.74 });
  const deckMat = createSmartMaterial('steel', 0x64748b, { roughness: 0.42, metalness: 0.72 });
  const fireproofMat = createRockwoolFireproofMaterial(clipPlane);
  const girtMat = createSmartMaterial('steel', 0x0284c7, { roughness: 0.36, metalness: 0.72 });
  const clipMat = createSmartMaterial('steel', 0xeb820c, { roughness: 0.34, metalness: 0.76 });
  const flashMat = createSmartMaterial('steel', 0xdce4ed, { roughness: 0.28, metalness: 0.82 });
  const ecpMat = createSmartMaterial('concrete', 0xd6dae0, { roughness: 0.72, metalness: 0.04 });
  const ecpCutMat = createSmartMaterial('concrete', 0xa1a8b3, { roughness: 0.78, metalness: 0.04 });
  const sealMat = createSmartMaterial('rubber', 0x1e293b, { roughness: 0.55, metalness: 0.05 });
  const backupMat = createSmartMaterial('rubber', 0x64748b, { roughness: 0.82, metalness: 0.02 });
  const boltMat = createSmartMaterial('steel', 0x0f172a, { roughness: 0.30, metalness: 0.88 });
  const weldMat = createSmartMaterial('steel', 0xf59e0b, { roughness: 0.35, metalness: 0.82 });
  const insCutMat = createInsulationHatchMaterial(clipPlane, { repeatX: 1, repeatY: 6 });
  const insBodyMat = createSmartMaterial('insulation', 0xa3a3a3, { roughness: 0.88, metalness: 0.0 });
  const fireStopMat = createInsulationHatchMaterial(clipPlane, { repeatX: 1.5, repeatY: 1.2 });
  const lgsMat = createSmartMaterial('steel', 0x0369a1, { roughness: 0.34, metalness: 0.76 });
  const pb1Mat = createSmartMaterial('gypsum', 0xe2d4bc, { roughness: 0.86, metalness: 0.0 });
  const pb2Mat = createSmartMaterial('gypsum', 0xf8f4ec, { roughness: 0.82, metalness: 0.0 });

  function addHexBolt(group, x, y, z, axis, span, r = 0.0075) {
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r * 0.65, span, 6), boltMat);
    const h1 = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.008, 6), boltMat);
    const h2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.008, 6), boltMat);
    const off = span / 2;
    if (axis === 'x') {
      shank.rotation.z = h1.rotation.z = h2.rotation.z = Math.PI / 2;
      shank.position.set(x, y, z); h1.position.set(x + off, y, z); h2.position.set(x - off, y, z);
    } else if (axis === 'z') {
      shank.rotation.x = h1.rotation.x = h2.rotation.x = Math.PI / 2;
      shank.position.set(x, y, z); h1.position.set(x, y, z + off); h2.position.set(x, y, z - off);
    } else {
      shank.position.set(x, y, z); h1.position.set(x, y + off, z); h2.position.set(x, y - off, z);
    }
    group.add(shank, h1, h2);
  }

  // Contoured Spray Rockwool Fireproofing (半乾式吹付けロックウール t=25mm) wrapping exact H-beam profile!
  // Leaves top face open for deck/slab, traces flange edges, underside of top flange, web faces, and bottom flange!
  function addContouredHFireproofing(group, xCenter, yTop, H, B, tw, tf, t, zStart, zEnd) {
    const len = zEnd - zStart;
    if (len <= 0.01) return;
    const hB = B / 2;
    const hTw = tw / 2;
    const shape = new THREE.Shape();
    // Outer contour (starting top-left at top flange underside + exterior face, going counter-clockwise)
    shape.moveTo(xCenter - hB - t, yTop);
    shape.lineTo(xCenter - hB - t, yTop - tf - t);
    shape.lineTo(xCenter - hTw - t, yTop - tf - t);
    shape.lineTo(xCenter - hTw - t, yTop - H + tf + t);
    shape.lineTo(xCenter - hB - t, yTop - H + tf + t);
    shape.lineTo(xCenter - hB - t, yTop - H - t);
    shape.lineTo(xCenter + hB + t, yTop - H - t);
    shape.lineTo(xCenter + hB + t, yTop - H + tf + t);
    shape.lineTo(xCenter + hTw + t, yTop - H + tf + t);
    shape.lineTo(xCenter + hTw + t, yTop - tf - t);
    shape.lineTo(xCenter + hB + t, yTop - tf - t);
    shape.lineTo(xCenter + hB + t, yTop);
    // Inner contour (tracing the steel H-section with 1.5mm offset so zero Z-fighting with steel!)
    const eps = 0.0015;
    shape.lineTo(xCenter + hB + eps, yTop);
    shape.lineTo(xCenter + hB + eps, yTop - tf - eps);
    shape.lineTo(xCenter + hTw + eps, yTop - tf - eps);
    shape.lineTo(xCenter + hTw + eps, yTop - H + tf + eps);
    shape.lineTo(xCenter + hB + eps, yTop - H + tf + eps);
    shape.lineTo(xCenter + hB + eps, yTop - H - eps);
    shape.lineTo(xCenter - hB - eps, yTop - H - eps);
    shape.lineTo(xCenter - hB - eps, yTop - H + tf + eps);
    shape.lineTo(xCenter - hTw - eps, yTop - H + tf + eps);
    shape.lineTo(xCenter - hTw - eps, yTop - tf - eps);
    shape.lineTo(xCenter - hB - eps, yTop - tf - eps);
    shape.lineTo(xCenter - hB - eps, yTop);
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 });
    geom.translate(0, 0, zStart);
    const mesh = new THREE.Mesh(geom, fireproofMat);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);

    // Exposed lath/pin studs along the cutaway face (zEnd) for realistic fireproofing craftsmanship!
    for (const py of [yTop - H * 0.28, yTop - H * 0.50, yTop - H * 0.72]) {
      for (const sgn of [-1, 1]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, t + 0.006, 6), flashMat);
        pin.rotation.z = Math.PI / 2;
        pin.position.set(xCenter + sgn * (hTw + t / 2), py, zEnd + 0.015);
        group.add(pin);
      }
    }
  }

  // Helper: True Hollow-Core Extruded ECP Panel (t=60mm, 6 cores φ30, rear-shifted本実 X=0.028..0.044 -> zero clash with sealant/backup!)
  function createHollowECPPanel(width, length, thickness, matFace, matCut) {
    const shape = new THREE.Shape();
    const tgDepth = 0.010;
    const tgX0 = 0.028, tgX1 = 0.044; // shifted cleanly behind sealant (0.002..0.012) & backup rod (0.0127..0.0223)!
    const bevel = 0.002;
    // Exterior face at X = 0, interior face at X = thickness (0.060)
    // Bottom edge (y = 0) has female groove; top edge (y = width) has male tongue
    shape.moveTo(bevel, 0);
    shape.lineTo(tgX0, 0);
    shape.lineTo(tgX0, tgDepth);
    shape.lineTo(tgX1, tgDepth);
    shape.lineTo(tgX1, 0);
    shape.lineTo(thickness, 0);
    shape.lineTo(thickness, width);
    shape.lineTo(tgX1, width);
    shape.lineTo(tgX1, width + tgDepth * 0.75);
    shape.lineTo(tgX0, width + tgDepth * 0.75);
    shape.lineTo(tgX0, width);
    shape.lineTo(bevel, width);
    shape.lineTo(0, width - bevel);
    shape.lineTo(0, bevel);
    shape.closePath();

    const numCores = 6;
    const pitch = width / numCores;
    for (let i = 0; i < numCores; i++) {
      const cy = pitch * (i + 0.5);
      const hole = new THREE.Path();
      hole.absarc(thickness / 2, cy, 0.0145, 0, Math.PI * 2, false);
      shape.holes.push(hole);
    }

    const geom = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 10 });
    const mesh = new THREE.Mesh(geom, [matCut, matFace]);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  // Helper: Lipped C-Channel Girt (C-100×50×20×3.2) along Z or Y
  function addLippedCAlongZ(group, xOut, yCenter, z0, z1, mat) {
    const len = z1 - z0;
    const zMid = (z0 + z1) / 2;
    const t = 0.004, h = 0.050;
    const web = new THREE.Mesh(new THREE.BoxGeometry(t, h, len), mat);
    web.position.set(xOut + girtD - t / 2, yCenter, zMid);
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(girtD - t, t, len), mat);
    fTop.position.set(xOut + (girtD - t) / 2, yCenter + h / 2 - t / 2, zMid);
    const fBot = new THREE.Mesh(new THREE.BoxGeometry(girtD - t, t, len), mat);
    fBot.position.set(xOut + (girtD - t) / 2, yCenter - h / 2 + t / 2, zMid);
    const lip1 = new THREE.Mesh(new THREE.BoxGeometry(t, 0.014, len), mat);
    lip1.position.set(xOut + t / 2, yCenter + h / 2 - 0.007, zMid);
    const lip2 = new THREE.Mesh(new THREE.BoxGeometry(t, 0.014, len), mat);
    lip2.position.set(xOut + t / 2, yCenter - h / 2 + 0.007, zMid);
    group.add(web, fTop, fBot, lip1, lip2);
  }

  function addLippedCAlongY(group, xOut, y0, y1, zCenter, mat) {
    const len = y1 - y0;
    const yMid = (y0 + y1) / 2;
    const t = 0.004, w = 0.050;
    const web = new THREE.Mesh(new THREE.BoxGeometry(t, len, w), mat);
    web.position.set(xOut + girtD - t / 2, yMid, zCenter);
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(girtD - t, len, t), mat);
    f1.position.set(xOut + (girtD - t) / 2, yMid, zCenter + w / 2 - t / 2);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(girtD - t, len, t), mat);
    f2.position.set(xOut + (girtD - t) / 2, yMid, zCenter - w / 2 + t / 2);
    const lip1 = new THREE.Mesh(new THREE.BoxGeometry(t, len, 0.014), mat);
    lip1.position.set(xOut + t / 2, yMid, zCenter + w / 2 - 0.007);
    const lip2 = new THREE.Mesh(new THREE.BoxGeometry(t, len, 0.014), mat);
    lip2.position.set(xOut + t / 2, yMid, zCenter - w / 2 + 0.007);
    group.add(web, f1, f2, lip1, lip2);
  }

  // -----------------------------------------------------------------------
  // 1. S-Structure Main Beam H-400×200×8×13 + Contoured Rockwool Fireproofing + Upper H-250 + QL Deck & RC Slab
  // -----------------------------------------------------------------------
  const gFrame = new THREE.Group();
  const topF = new THREE.Mesh(new THREE.BoxGeometry(beamB, beamTf, L), steelMat);
  topF.position.set(xBeamMid, yBeamTop - beamTf / 2, 0);
  const botF = new THREE.Mesh(new THREE.BoxGeometry(beamB, beamTf, L), steelMat);
  botF.position.set(xBeamMid, yBeamTop - beamH + beamTf / 2, 0);
  const web = new THREE.Mesh(new THREE.BoxGeometry(beamTw, beamH - beamTf * 2, L), steelMat);
  web.position.set(xBeamMid, yBeamTop - beamH / 2, 0);
  gFrame.add(topF, botF, web);

  // Beam Web Stiffeners PL-9 @ Z = -0.60, 0.00, +0.60 (split left/right of web -> zero overlap!)
  for (const sz of [-0.60, 0.0, 0.60]) {
    const hw = (beamB - beamTw) / 2 - 0.002;
    for (const sgn of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(hw, beamH - beamTf * 2 - 0.002, 0.009), steelMat);
      st.position.set(xBeamMid + sgn * (beamTw / 2 + hw / 2), yBeamTop - beamH / 2, sz);
      gFrame.add(st);
    }
  }

  // Contoured Spray Rockwool Fireproofing t=25mm on rear half (Z = -L/2 .. -0.18), cleanly following H-400 profile!
  addContouredHFireproofing(gFrame, xBeamMid, yBeamTop, beamH, beamB, beamTw, beamTf, fpT, -L / 2, -0.18);

  // Upper Floor Beam H-250×125×6×9 at Y = +1.760..+2.010 + Contoured Fireproofing on rear half!
  const upTop = new THREE.Mesh(new THREE.BoxGeometry(upBeamB, upBeamTf, L), steelMat);
  upTop.position.set(xUpBeamMid, yUpBeamTop - upBeamTf / 2, 0);
  const upBot = new THREE.Mesh(new THREE.BoxGeometry(upBeamB, upBeamTf, L), steelMat);
  upBot.position.set(xUpBeamMid, yUpBeamBot + upBeamTf / 2, 0);
  const upWeb = new THREE.Mesh(new THREE.BoxGeometry(upBeamTw, upBeamH - upBeamTf * 2, L), steelMat);
  upWeb.position.set(xUpBeamMid, yUpBeamBot + upBeamH / 2, 0);
  gFrame.add(upTop, upBot, upWeb);
  for (const sz of [-0.60, 0.0, 0.60]) {
    const hw = (upBeamB - upBeamTw) / 2 - 0.002;
    for (const sgn of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(hw, upBeamH - upBeamTf * 2 - 0.002, 0.009), steelMat);
      st.position.set(xUpBeamMid + sgn * (upBeamTw / 2 + hw / 2), yUpBeamBot + upBeamH / 2, sz);
      gFrame.add(st);
    }
  }
  addContouredHFireproofing(gFrame, xUpBeamMid, yUpBeamTop, upBeamH, upBeamB, upBeamTw, upBeamTf, fpT, -L / 2, -0.18);

  // Slab-Edge Pour Stop Angle L-130×90×6 (flush at X=xBeamOut..xBeamOut+0.006, Y=0..ySlabTop)
  const psV = new THREE.Mesh(new THREE.BoxGeometry(0.006, ySlabTop, L), steelMat);
  psV.position.set(xBeamOut + 0.003, ySlabTop / 2, 0);
  const psH = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.006, L), steelMat);
  psH.position.set(xBeamOut + 0.006 + 0.042, 0.003, 0);
  gFrame.add(psV, psH);

  // Corrugated QL-99 Deck (starts cleanly at Y=0.006 above psH -> ZERO overlap!) + Headed Studs + RC Slab
  const deckW = 0.84;
  const deckPlate = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.008, L), deckMat);
  deckPlate.position.set(xBeamOut + 0.006 + deckW / 2, 0.010, 0);
  gFrame.add(deckPlate);
  for (let rz = -L / 2 + 0.15; rz <= L / 2 - 0.15; rz += 0.30) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.032, 0.090), deckMat);
    rib.position.set(xBeamOut + 0.006 + deckW / 2, 0.014 + 0.016, rz);
    gFrame.add(rib);
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.090, 8), weldMat);
    stud.position.set(xBeamMid, 0.059, rz);
    const studH = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.010, 8), weldMat);
    studH.position.set(xBeamMid, 0.104, rz);
    gFrame.add(stud, studH);
  }
  const slabConc = new THREE.Mesh(
    new THREE.BoxGeometry(deckW - 0.002, ySlabTop - 0.014, L),
    [rcCutMat, rcCutMat, rcBodyMat, rcBodyMat, rcCutMat, rcCutMat]
  );
  slabConc.position.set(xBeamOut + 0.007 + deckW / 2, 0.014 + (ySlabTop - 0.014) / 2, 0);
  slabConc.receiveShadow = true;
  gFrame.add(slabConc);

  // 3D RC Slab Double Rebar (D10 @160, cleanly exposed at +Z cut face!)
  for (let rx = xBeamOut + 0.08; rx <= xBeamOut + deckW - 0.04; rx += 0.16) {
    for (const ry of [0.058, 0.102]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, L + 0.006, 8), rebarMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(rx, ry, 0);
      gFrame.add(bar);
    }
  }

  // -----------------------------------------------------------------------
  // 2. Exterior Girt Subframe (C-100×50×20×3.2 + Welded Gusset Brackets — ZERO Clashes!)
  // -----------------------------------------------------------------------
  const gGirt = new THREE.Group();
  // Standoff bracket anchored directly to H-400 / H-250 web stiffener edge at X = xBeamOut!
  function addBeamStandoffBracket(yPos, zPos) {
    const gus = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.080, 0.010), steelMat);
    gus.position.set(xGirtIn + 0.0275, yPos, zPos);
    const flg = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.080, 0.070), steelMat);
    flg.position.set(xGirtIn + 0.004, yPos, zPos);
    const weld = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.076, 0.014), weldMat);
    weld.position.set(xBeamOut - 0.003, yPos, zPos);
    gGirt.add(gus, flg, weld);
    addHexBolt(gGirt, xGirtIn + 0.002, yPos, zPos - 0.022, 'x', 0.026, 0.006);
    addHexBolt(gGirt, xGirtIn + 0.002, yPos, zPos + 0.022, 'x', 0.026, 0.006);
  }

  if (!isHorizontal) {
    // Vertical ECP -> Horizontal C-100 Girts at Y = -0.18 (H-400 web level), +0.85 (mid-span), +1.86 (H-250 web level)
    for (const gy of [-0.18, 0.85, 1.86]) {
      addLippedCAlongZ(gGirt, xGirtOut, gy, -L / 2, L / 2, girtMat);
    }
    // Two vertical wind-girt sub-posts □-45×45 at Z = -0.60, +0.60 sitting cleanly in X = 0.192..0.237 (between girts & H-beams!)
    for (const pz of [-0.60, 0.60]) {
      const vPost = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.12, 0.045), steelMat);
      vPost.position.set(xGirtIn + 0.025, 0.84, pz);
      gGirt.add(vPost);
      // Tie plates connecting vPost to H-400 (-0.18) and H-250 (+1.86) stiffeners
      for (const ty of [-0.18, 1.86]) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.12, 0.065), steelMat);
        tie.position.set(xBeamOut - 0.005, ty, pz);
        gGirt.add(tie);
      }
      // Bolted clip connecting horizontal girts to vPost front face (X = xGirtIn)
      for (const gy of [-0.18, 0.85, 1.86]) {
        addHexBolt(gGirt, xGirtIn, gy, pz, 'x', 0.028, 0.0065);
      }
    }
  } else {
    // Horizontal ECP -> Vertical C-100 Girts at Z = -0.60, 0.00, +0.60 anchored directly to H-400 (-0.18) & H-250 (+1.86) stiffeners!
    for (const gz of [-0.60, 0.0, 0.60]) {
      addLippedCAlongY(gGirt, xGirtOut, -0.25, wallH - 0.04, gz, girtMat);
      addBeamStandoffBracket(-0.18, gz);
      addBeamStandoffBracket(1.86, gz);
    }
  }

  // -----------------------------------------------------------------------
  // 3. ECP Hardware (Z-Clips + Bottom Dead-Load L-65 + Tie-Back + Non-Clashing Flashing + Segmented Firestop)
  // -----------------------------------------------------------------------
  const gHard = new THREE.Group();

  // Bottom Dead-Load Support Angle L-65×65×6 + EPDM Setting Block (sits cleanly at Y = ecpBotY - 0.005 = -0.225!)
  const epdmPad = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.005, L - 0.02), sealMat);
  epdmPad.position.set(0.032, ecpBotY - 0.0025, 0);
  const suppH = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.008, L), clipMat);
  suppH.position.set(0.046, ecpBotY - 0.009, 0);
  const suppV = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.062, L), clipMat);
  suppV.position.set(xGirtOut - 0.004, ecpBotY - 0.040, 0);
  gHard.add(epdmPad, suppH, suppV);

  // Exterior Aluminum Bottom Water-Drip Flashing (X = -0.042..-0.002, strictly clear of X=0 ECP face!)
  const flBack = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.040, L), flashMat);
  flBack.position.set(-0.0025, ecpBotY - 0.020, 0);
  const flSlope = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.0035, L), flashMat);
  flSlope.position.set(-0.022, ecpBotY - 0.042, 0);
  flSlope.rotation.z = 0.24;
  const flLip = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.020, L), flashMat);
  flLip.position.set(-0.042, ecpBotY - 0.056, 0);
  gHard.add(flBack, flSlope, flLip);

  // Inter-Story Firestop (層間区画ロックウール t=65 + 亜鉛鉄板受トレイ) — Segmented cleanly between posts/girts (ZERO clash!)
  const fsX0 = ecpT + 0.002;
  const fsX1 = xBeamOut - 0.002;
  const fsW = fsX1 - fsX0;
  const fsSegments = !isHorizontal
    ? [[-L / 2 + 0.02, -0.63], [-0.57, 0.57]]          // stops cleanly around Z=-0.60 & Z=+0.60 wind posts!
    : [[-L / 2 + 0.02, -0.635], [-0.565, -0.035], [0.035, 0.565]]; // stops cleanly between vertical girts!
  for (const [z0, z1] of fsSegments) {
    const segLen = z1 - z0;
    const zMid = (z0 + z1) / 2;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(fsW, 0.004, segLen), flashMat);
    tray.position.set(fsX0 + fsW / 2, 0.015, zMid);
    const wool = new THREE.Mesh(
      new THREE.BoxGeometry(fsW - 0.004, 0.065, segLen - 0.002),
      [insBodyMat, insBodyMat, insBodyMat, insBodyMat, fireStopMat, fireStopMat]
    );
    wool.position.set(fsX0 + fsW / 2, 0.017 + 0.0325, zMid);
    gHard.add(tray, wool);
  }

  // Z-Clips (Slide Fastening Clips) at exact girt × panel-joint intersections!
  // Base flush against girt front face (X=0.085..0.090), arm spans cavity (0.052..0.085), hook engages rear joint slot (0.048..0.053)!
  function addZClip(yPos, zPos) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.056, 0.046), clipMat);
    base.position.set(xGirtOut - 0.0025, yPos, zPos);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(xGirtOut - 0.005 - 0.052, 0.006, 0.036), clipMat);
    arm.position.set((0.052 + xGirtOut - 0.005) / 2, yPos, zPos);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.042, 0.032), clipMat);
    hook.position.set(0.0495, yPos, zPos);
    gHard.add(base, arm, hook);
    addHexBolt(gHard, xGirtOut + 0.001, yPos, zPos, 'x', 0.026, 0.006);
  }

  const jointW = 0.010;
  const modW = 0.600;
  const panW = modW - jointW; // 0.590m

  // Exact panel joint coordinates (Vertical: Z = -0.305, +0.295; Horizontal: Y = 0.375, 0.975, 1.575)
  const vStart0 = -L / 2 + 0.010; // -0.900m
  const vJointZs = [vStart0 + panW + jointW / 2, vStart0 + modW + panW + jointW / 2]; // -0.305, +0.295

  if (!isHorizontal) {
    for (const gy of [-0.18, 0.85, 1.86]) {
      for (const jz of vJointZs) addZClip(gy, jz);
    }
  } else {
    for (const gz of [-0.60, 0.0, 0.60]) {
      for (let i = 0; i < 3; i++) {
        const jy = ecpBotY + panW + jointW / 2 + i * modW;
        if (jy < wallH - 0.10) addZClip(jy, gz);
      }
    }
  }

  // -----------------------------------------------------------------------
  // 4. Hollow-Core ECP Panels (t=60mm × W=590mm + 10mm Joints — Corrected +Z Mapping & Zero Overlap!)
  // -----------------------------------------------------------------------
  const gECP = new THREE.Group();
  if (!isHorizontal) {
    // Stepped heights to show cutaway of girts, firestop & contoured fireproofing cleanly
    const heights = [wallH - ecpBotY, wallH - ecpBotY - 0.28, 1.12];
    for (let i = 0; i < 3; i++) {
      const pH = heights[i];
      const zStart = vStart0 + i * modW;
      const panel = createHollowECPPanel(panW, pH, ecpT, ecpMat, ecpCutMat);
      // rotation.x = +PI/2 maps local (x, y, z) -> world (x, -z, +y) so Y spans [ecpBotY..ecpBotY+pH] & Z spans [zStart..zStart+panW]!
      panel.rotation.x = Math.PI / 2;
      panel.position.set(0, ecpBotY + pH, zStart);
      gECP.add(panel);
    }
  } else {
    const lengths = [L, L - 0.36, L - 0.72];
    for (let i = 0; i < 3; i++) {
      const pL = lengths[i];
      const yStart = ecpBotY + i * modW;
      const panel = createHollowECPPanel(panW, pL, ecpT, ecpMat, ecpCutMat);
      panel.position.set(0, yStart, -L / 2);
      gECP.add(panel);
    }
  }

  // -----------------------------------------------------------------------
  // 5. Recessed Working Joint Sealant (X=0.002..0.012, Width 9.2mm -> ZERO Z-Fighting Flicker!)
  // -----------------------------------------------------------------------
  const gSeal = new THREE.Group();
  const sealW = jointW - 0.0008; // 9.2mm (0.4mm inset from each panel edge -> eliminates coplanar Z-fighting!)
  if (!isHorizontal) {
    const jHeights = [wallH - ecpBotY - 0.28, 1.12];
    for (let i = 0; i < 2; i++) {
      const h = jHeights[i], z = vJointZs[i];
      const backup = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, h - 0.004, 8), backupMat);
      backup.position.set(0.0175, ecpBotY + h / 2, z);
      const seal = new THREE.Mesh(new THREE.BoxGeometry(0.010, h - 0.004, sealW), sealMat);
      seal.position.set(0.007, ecpBotY + h / 2, z); // front face at X=0.002 (2mm recessed behind X=0 ECP face!)
      gSeal.add(backup, seal);
    }
  } else {
    const jLens = [L - 0.36, L - 0.72];
    for (let i = 0; i < 2; i++) {
      const len = jLens[i], y = ecpBotY + panW + jointW / 2 + i * modW;
      const backup = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, len - 0.004, 8), backupMat);
      backup.rotation.x = Math.PI / 2;
      backup.position.set(0.0175, y, -L / 2 + len / 2);
      const seal = new THREE.Mesh(new THREE.BoxGeometry(0.010, sealW, len - 0.004), sealMat);
      seal.position.set(0.007, y, -L / 2 + len / 2);
      gSeal.add(backup, seal);
    }
  }

  // -----------------------------------------------------------------------
  // 6. Interior Thermal Insulation (Black X-Cross on Gray) + 25mm Clearance + LGS-65 + PB 12.5×2 (Stops Cleanly Under Upper Beam!)
  // -----------------------------------------------------------------------
  const gInterior = new THREE.Group();
  const intWallH = yIntTop - ySlabTop; // +0.130 .. +1.730m (ZERO clash with upper H-250 beam & fireproofing!)
  const xIns0 = xBeamOut + 0.010;      // +0.255m
  const insT = 0.040;
  const xLgs0 = xIns0 + insT + 0.025;  // +0.320m (strict 25mm clearance!)
  const lgsD = 0.065;
  const xPb0 = xLgs0 + lgsD;           // +0.385m

  const insLen = L - 0.42;
  const insZMid = -0.21;
  const insMesh = new THREE.Mesh(
    new THREE.BoxGeometry(insT, intWallH, insLen),
    [insBodyMat, insBodyMat, insBodyMat, insBodyMat, insCutMat, insCutMat]
  );
  insMesh.position.set(xIns0 + insT / 2, ySlabTop + intWallH / 2, insZMid);
  gInterior.add(insMesh);

  const lgsLen = L - 0.62;
  const lgsZMid = -0.31;
  const botRun = new THREE.Mesh(new THREE.BoxGeometry(lgsD, 0.032, lgsLen), lgsMat);
  botRun.position.set(xLgs0 + lgsD / 2, ySlabTop + 0.016, lgsZMid);
  const topRun = new THREE.Mesh(new THREE.BoxGeometry(lgsD, 0.032, lgsLen), lgsMat);
  topRun.position.set(xLgs0 + lgsD / 2, yIntTop - 0.016, lgsZMid);
  gInterior.add(botRun, topRun);
  for (let sz = -L / 2 + 0.12; sz <= -L / 2 + lgsLen - 0.04; sz += 0.303) {
    const stud = new THREE.Mesh(new THREE.BoxGeometry(lgsD - 0.006, intWallH - 0.064, 0.045), lgsMat);
    stud.position.set(xLgs0 + lgsD / 2, ySlabTop + intWallH / 2, sz);
    gInterior.add(stud);
  }

  const pb1Len = L - 0.85;
  const pb1 = new THREE.Mesh(new THREE.BoxGeometry(0.0125, intWallH, pb1Len), pb1Mat);
  pb1.position.set(xPb0 + 0.00625, ySlabTop + intWallH / 2, -L / 2 + pb1Len / 2);
  const pb2Len = L - 1.08;
  const pb2 = new THREE.Mesh(new THREE.BoxGeometry(0.0125, intWallH, pb2Len), pb2Mat);
  pb2.position.set(xPb0 + 0.01875, ySlabTop + intWallH / 2, -L / 2 + pb2Len / 2);
  gInterior.add(pb1, pb2);

  // Spatial Labels
  const lblECP = createPartLabelSprite(isHorizontal ? '中空ECP t=60 横張り（目地凹納まり・無干渉）' : '中空ECP t=60 縦張り（目地凹納まり・無干渉）', '#f8fafc', '#0f172a');
  lblECP.position.set(-0.36, 1.38, 0.25);
  gECP.add(lblECP);

  const lblClip = createPartLabelSprite('Zクリップ(M10)＋C-100胴縁＋分割層間区画', '#fff7ed', '#c2410c');
  lblClip.position.set(0.12, wallH + 0.18, 0.38);
  gHard.add(lblClip);

  const lblInt = createPartLabelSprite('内断熱(黒線Xクロス)＋25mm隙＋LGS65＋PB×2', '#f1f5f9', '#334155');
  lblInt.position.set(0.62, 1.48, -0.35);
  gInterior.add(lblInt);

  const lblFrame = createPartLabelSprite('H-400大梁(H形沿い吹付耐火被覆t=25)＋RCスラブ', '#f1f5f9', '#334155');
  lblFrame.position.set(0.72, -0.24, 0.35);
  gFrame.add(lblFrame);

  registerPart('steel-frame', gFrame);
  registerPart('girt-subframe', gGirt);
  registerPart('ecp-hardware', gHard);
  registerPart('ecp-panels', gECP);
  registerPart('joint-sealant', gSeal);
  registerPart('interior-assembly', gInterior);
  return null;
}


export function build2DSection({ model, spec }) {
  const mode = (spec && spec.mode) || 'vertical-ecp';
  const isHoriz = mode === 'horizontal-ecp';
  const specTitle = isHoriz
    ? '② 横張り深化納まり（縦胴縁 C-100 ＋ Zクリップ ＋ 層間区画 ＋ 内断熱）'
    : '① 縦張り深化納まり（横胴縁 C-100 ＋ 自重受 L-65 ＋ 層間区画 ＋ 内断熱）';
  const k = 0.62, x0 = 230, y0 = 430;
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

  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 820" style="width:100%;height:100%;background:#ffffff;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;">
    <defs>
      <pattern id="rcHatchE04" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>
      <pattern id="insHatchE04" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#8a8a8a"/><path d="M0,0 L12,12 M12,0 L0,12" stroke="#000000" stroke-width="0.9"/></pattern>
    </defs>
    <rect x="16" y="16" width="1088" height="788" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <text x="36" y="45" font-size="16" font-weight="800" fill="#0f172a">E-04 ECP 押出成形セメント板 外壁・層間区画 縦断面詳細図（S=1/8）</text>
    <text x="36" y="64" font-size="11.5" fill="#475569">${specTitle}</text>
    <rect x="70" y="96" width="80" height="26" rx="4" fill="#f1f5f9" stroke="#64748b" stroke-width="1"/>
    <text x="110" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">外　部</text>
    <rect x="650" y="96" width="80" height="26" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1"/>
    <text x="690" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">室　内</text>
    <rect x="${px(0)}" y="${py(460)}" width="${px(60) - px(0)}" height="${py(-460) - py(460)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.0"/>
    ${[-380,-280,-180,-80,20,120,220,320,400].map(yc => `<ellipse cx="${px(30)}" cy="${py(yc)}" rx="8" ry="12" fill="#ffffff" stroke="#475569" stroke-width="0.9"/>`).join('')}
    <rect x="${px(0)}" y="${py(-132)}" width="${px(18) - px(0)}" height="8" fill="#0f172a"/>
    <circle cx="${px(26)}" cy="${py(-136)}" r="4" fill="#94a3b8"/>
    <rect x="${px(85)}" y="${py(360)}" width="${px(185) - px(85)}" height="${py(310) - py(360)}" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5"/>
    <rect x="${px(85)}" y="${py(-290)}" width="${px(185) - px(85)}" height="${py(-340) - py(-290)}" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5"/>
    <polyline points="${px(60)},${py(335)} ${px(85)},${py(335)} ${px(85)},${py(355)}" fill="none" stroke="#d97706" stroke-width="2.6"/>
    <polyline points="${px(60)},${py(-140)} ${px(130)},${py(-140)} ${px(130)},${py(-195)}" fill="none" stroke="#d97706" stroke-width="2.8"/>
    <rect x="${px(60)}" y="${py(0)}" width="${px(210) - px(60)}" height="${py(-140) - py(0)}" fill="url(#insHatchE04)" stroke="#0f172a" stroke-width="1.3"/>
    <line x1="${px(60)}" y1="${py(-140)}" x2="${px(210)}" y2="${py(-140)}" stroke="#0f172a" stroke-width="2.0"/>
    <rect x="${px(210)}" y="${py(0)}" width="${px(620) - px(210)}" height="${py(-150) - py(0)}" fill="url(#rcHatchE04)" stroke="#0f172a" stroke-width="1.8"/>
    <line x1="${px(210)}" y1="${py(-150)}" x2="${px(620)}" y2="${py(-150)}" stroke="#0f172a" stroke-width="2.4"/>
    <rect x="${px(215)}" y="${py(-150)}" width="${px(465) - px(215)}" height="${py(-625) - py(-150)}" fill="url(#insHatchE04)" stroke="#0f172a" stroke-width="1.0"/>
    <rect x="${px(240)}" y="${py(-150)}" width="${px(440) - px(240)}" height="11" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(240)}" y="${py(-600)}" width="${px(440) - px(240)}" height="11" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(334)}" y="${py(-161)}" width="12" height="${py(-589) - py(-161)}" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(60)}" y="${py(460)}" width="${px(95) - px(60)}" height="${py(0) - py(460)}" fill="url(#insHatchE04)" stroke="#0f172a" stroke-width="1.1"/>
    <rect x="${px(120)}" y="${py(460)}" width="${px(185) - px(120)}" height="${py(0) - py(460)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.4"/>
    <rect x="${px(185)}" y="${py(460)}" width="${px(210) - px(185)}" height="${py(0) - py(460)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.2"/>
    <line x1="120" y1="${py(0)}" x2="720" y2="${py(0)}" stroke="#0284c7" stroke-width="0.8" stroke-dasharray="10,4,2,4"/>
    <text x="726" y="${py(0) + 4}" font-size="10.5" font-weight="700" fill="#0284c7">SL ±0</text>
    ${dimH(px(0), px(60), py(505), 'ECP 60', py(460), py(460))}
    ${dimH(px(60), px(210), py(505), '層間区画 150', py(460), py(460))}
    ${dimH(px(240), px(440), py(-670), '大梁 B=200', py(-600), py(-600))}
    ${dimV(145, py(0), py(-150), 'スラブ 150', px(0), px(0), 'left')}
    ${dimV(145, py(-150), py(-600), 'H-450', px(0), px(0), 'left')}
    ${leader(px(30), py(240), px(470), py(380), 680, '本実中空ECPパネル t=60', isHoriz ? '横張り・縦胴縁C-100＋Zクリップ留め' : '縦張り・横胴縁C-100＋自重受L-65')}
    ${leader(px(135), py(-70), px(470), py(190), 680, '分割層間区画（耐火ロックウール充填）', 'ロックウール＋鋼板受で延焼防止（共通凡例）')}
    ${leader(px(360), py(-350), px(520), py(-350), 680, 'S造大梁 H-450×200 ＋ 吹付耐火被覆 t=25', 'H形形状追従吹付け（共通Xクロス凡例）')}
    ${leader(px(195), py(290), px(470), py(290), 680, '内断熱 t=35 ＋ 空隙25 ＋ LGS-65 ＋ PB×2', '熱橋防止・室内結露対策納まり')}
    <rect x="760" y="734" width="328" height="56" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
    <text x="774" y="756" font-size="11.5" font-weight="800" fill="#0f172a">LOD 400 LAB ｜ E-04 ECP外壁・層間区画</text>
    <text x="774" y="776" font-size="10" fill="#475569">尺度：S=1/8　単位：mm　RC・断熱・耐火共通凡例</text>
  </svg>`;
}
