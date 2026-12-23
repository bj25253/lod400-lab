function createRCCutHatchMaterial(clipPlane, opts = {}) {
  // Unified v44 RC Hatch Rule: #c0c0c0 light neutral gray + pure BLACK (#000000) 45° triple-line (1:1:10 proportion, P=128, d=P/12)
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.0;
  const P = 128;
  const d = P / 12; // strict 1:1:10 spacing (lines at 0, d, 2d; gap 10d)
  for (let i = -size; i < size * 2; i += P) {
    for (const k of [0, 1, 2]) {
      const off = i + k * d;
      ctx.beginPath();
      ctx.moveTo(off, size);
      ctx.lineTo(off + size, 0); // bottom-left to top-right (/)
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeatX || 2.5, opts.repeatY || 1.0);
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.85,
    metalness: 0.02,
    clippingPlanes: clipPlane ? [clipPlane] : []
  });
}

function createInsulationHatchMaterial(clipPlane, opts = {}) {
  // Unified v44 Insulation Hatch Rule: #8a8a8a medium neutral gray + pure BLACK (#000000) 45°×45° X-cross diamond mesh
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
  tex.repeat.set(opts.repeatX || 2.0, opts.repeatY || 4.0);
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.92,
    metalness: 0.0,
    clippingPlanes: clipPlane ? [clipPlane] : []
  });
}

function createPartLabelSprite(text, bg = '#f8fafc', fg = '#0f172a') {
  const c = document.createElement('canvas');
  c.width = 420; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(4, 8, 412, 48);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 8, 412, 48);
  ctx.fillStyle = fg;
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 210, 33);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.88, 0.135, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'lgs100-double-frame';
  const isBoxedOut = mode === 'lgs100-double-frame';
  const isDoorOpen = mode === 'door-open-mep';

  // Core Dimensions (1 unit = 1000mm = 1m)
  // Y = 0.00m (1FL) to Y = 2.80m (Upper RC slab underside)
  const wallLen = 2.80;      // X: -1.40m to +1.40m
  const wallH = 2.80;        // Y: 0.00m to 2.80m
  const pbT = 0.025;         // PB-12.5×2 = 25mm total each side

  // Recessed Fire Hydrant Cabinet (1号 / 易操作性1号埋込形: W700 × H1200 × D200)
  const boxW = 0.700;
  const boxH = 1.200;
  const boxD = 0.200;
  const boxY0 = 0.400;       // FL + 400mm
  const boxY1 = boxY0 + boxH;// FL + 1,600mm
  const boxHalfW = boxW / 2; // 0.350m
  const boxClear = 0.002;    // 2mm installation clearance each side

  // Z Coordinates (+Z = Corridor / Front face; -Z = Room / Rear face)
  const zFrontStud = 0.100;           // Front face of LGS & hydrant body
  const zFrontPBOut = zFrontStud + pbT; // +0.125m (Corridor finished surface)
  const zBoxBack = zFrontStud - boxD; // -0.100m (Rear face of D200 hydrant body)
  const zRearBackingIn = zBoxBack - 0.006; // 6mm clearance behind steel cabinet
  const zRearBackingOut = zRearBackingIn - pbT; // -0.131m (Rear fire-rated PB×2 outer face)
  // For Spec ① (100mm standard LGS wall), main wall rear stud is at Z=0.000, rear PB at Z=-0.025..0.000
  const zStdRearStud = 0.000;
  const zStdRearPBOut = zStdRearStud - pbT; // -0.025m

  // Steel Reinforcement Sub-Frame (□-50×50×2.3 jambs + [-75×45 head/sill)
  const postW = 0.050;
  const postXLeft = -(boxHalfW + boxClear + postW / 2);  // -0.377m (inner face -0.352m)
  const postXRight = +(boxHalfW + boxClear + postW / 2); // +0.377m (inner face +0.352m)
  const headerH = 0.045;
  const headerD = 0.075;

  // Boxed-out zone X bounds for Spec ① (covers hydrant + 2 jamb posts + 65A riser cleanly!)
  const fukashiXMin = -0.620;
  const fukashiXMax = +0.460;

  // Materials (0 MeshBasicMaterial!)
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 3.0, repeatY: 0.6 });
  const rcMat = createSmartMaterial('concrete', 0xb8bcc2, { roughness: 0.88, metalness: 0.02 });
  const floorMat = createSmartMaterial('mortar', 0x94a3b8, { roughness: 0.84, metalness: 0.02 });
  const lgsMat = createSmartMaterial('steel', 0xcbd5e1, { roughness: 0.34, metalness: 0.78 });
  const insulMat = createInsulationHatchMaterial(clipPlane, { repeatX: 1.8, repeatY: 3.6 });
  const subSteelMat = createSmartMaterial('steel', 0x0284c7, { roughness: 0.38, metalness: 0.72 });
  const gussetMat = createSmartMaterial('steel', 0x1e293b, { roughness: 0.38, metalness: 0.76 });
  const pbFaceMat = createSmartMaterial('plaster', 0xf1f5f9, { roughness: 0.90, metalness: 0.0 });
  const pbCoreMat = createSmartMaterial('plaster', 0xd6d3d1, { roughness: 0.92, metalness: 0.0 });
  const pbBackFireMat = createSmartMaterial('plaster', 0xfef3c7, { roughness: 0.88, metalness: 0.0 });
  const baseboardMat = createSmartMaterial('rubber', 0x334155, { roughness: 0.72, metalness: 0.05 });
  const hydrantRedMat = createSmartMaterial('paint', 0xdc2626, { roughness: 0.30, metalness: 0.35 });
  const hydrantFrameMat = createSmartMaterial('steel', 0xe2e8f0, { roughness: 0.26, metalness: 0.82 });
  const hydrantIntMat = createSmartMaterial('paint', 0xf8fafc, { roughness: 0.45, metalness: 0.15 });
  const brassMat = createSmartMaterial('steel', 0xd97706, { roughness: 0.28, metalness: 0.86 });
  const hoseMat = createSmartMaterial('rubber', 0xfef08a, { roughness: 0.75, metalness: 0.05 });
  const lampRedMat = createSmartMaterial('paint', 0xef4444, { roughness: 0.18, metalness: 0.20, emissive: 0x991b1b, emissiveIntensity: 0.45 });
  const pipeRedMat = createSmartMaterial('paint', 0xb91c1c, { roughness: 0.34, metalness: 0.45 });
  const conduitMat = createSmartMaterial('steel', 0x64748b, { roughness: 0.35, metalness: 0.78 });
  const firestopMat = createSmartMaterial('mortar', 0x7c2d12, { roughness: 0.85, metalness: 0.05 });
  const boltMat = createSmartMaterial('steel', 0x0f172a, { roughness: 0.30, metalness: 0.88 });

  function addBox(group, w, h, d, x, y, z, mat, cast = true) {
    if (w <= 0.001 || h <= 0.001 || d <= 0.001) return null;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  }

  function addLGSStud(group, x, y0, y1, zCenter, depth = 0.098, width = 0.044) {
    const h = y1 - y0;
    if (h <= 0.02) return;
    const ym = (y0 + y1) / 2;
    const t = 0.004;
    // Web + 2 flanges of C-stud
    addBox(group, t, h, depth, x - width / 2 + t / 2, ym, zCenter, lgsMat);
    addBox(group, width - t, h, t, x + t / 2, ym, zCenter + depth / 2 - t / 2, lgsMat);
    addBox(group, width - t, h, t, x + t / 2, ym, zCenter - depth / 2 + t / 2, lgsMat);
  }

  function addRunner(group, x0, x1, yPos, isTop, zCenter, depth = 0.100) {
    const len = x1 - x0;
    if (len <= 0.02) return;
    const xm = (x0 + x1) / 2;
    const h = 0.036;
    const t = 0.004;
    const sgn = isTop ? -1 : 1;
    addBox(group, len, t, depth, xm, yPos + sgn * (t / 2), zCenter, lgsMat);
    addBox(group, len, h, t, xm, yPos + sgn * (h / 2), zCenter + depth / 2 - t / 2, lgsMat);
    addBox(group, len, h, t, xm, yPos + sgn * (h / 2), zCenter - depth / 2 + t / 2, lgsMat);
  }

  // -----------------------------------------------------------------------
  // 1. Upper & Lower RC Slabs (t=150) + 1F Floor Finish (t=50)
  // -----------------------------------------------------------------------
  const gRC = new THREE.Group();
  const slabD = 0.85;
  const rcMats = [rcCutMat, rcCutMat, rcMat, rcMat, rcCutMat, rcCutMat];
  const botSlab = new THREE.Mesh(new THREE.BoxGeometry(wallLen + 0.12, 0.15, slabD), rcMats);
  botSlab.position.set(0, -0.125, 0);
  botSlab.receiveShadow = true;
  gRC.add(botSlab);
  addBox(gRC, wallLen + 0.12, 0.05, slabD, 0, -0.025, 0, floorMat, false);

  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(wallLen + 0.12, 0.15, slabD), rcMats);
  topSlab.position.set(0, wallH + 0.075, 0);
  topSlab.castShadow = true;
  gRC.add(topSlab);

  // -----------------------------------------------------------------------
  // 2. LGS Wall Framing (100mm Studs, Runners, Rear Furring & Rockwool Insulation)
  // -----------------------------------------------------------------------
  const gLGS = new THREE.Group();
  const zFrontRowC = 0.050; // Z = 0.001..0.099m (front LGS-100)
  const zRearRowC = -0.050; // Z = -0.099..-0.001m (rear LGS-100 in double wall or furring)

  // Front LGS-100 top & bottom runners (split cleanly around the □-50 reinforcement posts!)
  for (const [rx0, rx1] of [[-1.38, postXLeft - postW / 2 - 0.002], [postXLeft + postW / 2 + 0.002, postXRight - postW / 2 - 0.002], [postXRight + postW / 2 + 0.002, 1.38]]) {
    addRunner(gLGS, rx0, rx1, 0.000, false, zFrontRowC, 0.098);
    addRunner(gLGS, rx0, rx1, wallH, true, zFrontRowC, 0.098);
  }
  // Rear LGS-100 runners (full width in double-wall, or boxed-out zone in Spec ①)
  const rearX0 = isBoxedOut ? fukashiXMin : -1.38;
  const rearX1 = isBoxedOut ? fukashiXMax : 1.38;
  addRunner(gLGS, rearX0, rearX1, 0.000, false, zRearRowC, 0.096);
  addRunner(gLGS, rearX0, rearX1, wallH, true, zRearRowC, 0.096);

  // Full-height front LGS-100 studs (@303mm, avoiding riser at X=-0.50 & hydrant opening!)
  for (const sx of [-1.32, -1.01, -0.70, 0.68, 0.99, 1.30]) {
    addLGSStud(gLGS, sx, 0.005, wallH - 0.005, zFrontRowC, 0.094, 0.044);
  }
  // Cripple studs above header (Y = 1.650 -> 2.795) & below sill (Y = 0.005 -> 0.350)
  for (const sx of [-0.15, 0.15]) {
    addLGSStud(gLGS, sx, boxY1 + headerH + 0.004, wallH - 0.005, zFrontRowC, 0.094, 0.044);
    addLGSStud(gLGS, sx, 0.005, boxY0 - headerH - 0.004, zFrontRowC, 0.094, 0.044);
  }
  // Rear-row LGS studs (staggered in double-wall, or furring boundary studs in Spec ①)
  const rearStudXs = isBoxedOut
    ? [fukashiXMin + 0.024, fukashiXMax - 0.024]
    : [-1.18, -0.86, 0.54, 0.84, 1.16];
  for (const sx of rearStudXs) {
    addLGSStud(gLGS, sx, 0.005, wallH - 0.005, zRearRowC, 0.092, 0.044);
  }
  // Cripple rear studs above & below hydrant box in double-wall / boxed-out zone
  for (const sx of [-0.15, 0.15]) {
    addLGSStud(gLGS, sx, boxY1 + headerH + 0.004, wallH - 0.005, zRearRowC, 0.092, 0.044);
    addLGSStud(gLGS, sx, 0.005, boxY0 - headerH - 0.004, zRearRowC, 0.092, 0.044);
  }

  // Rockwool Insulation Batts (t=50mm, Unified Black 45°×45° X-Cross on #8a8a8a!)
  // Placed cleanly between studs in left & right bays (zero clash with studs, pipes, or hydrant box!)
  addBox(gLGS, 0.26, wallH - 0.08, 0.050, -1.165, wallH / 2, zFrontRowC, insulMat, false);
  addBox(gLGS, 0.26, wallH - 0.08, 0.050, -0.855, wallH / 2, zFrontRowC, insulMat, false);
  addBox(gLGS, 0.26, wallH - 0.08, 0.050, 0.835, wallH / 2, zFrontRowC, insulMat, false);
  addBox(gLGS, 0.26, wallH - 0.08, 0.050, 1.145, wallH / 2, zFrontRowC, insulMat, false);

  // -----------------------------------------------------------------------
  // 3. Heavy Steel Opening Sub-Frame (□-50×50×2.3 Full-Height Jambs + [-75×45 Head/Sill + RC Anchors)
  // -----------------------------------------------------------------------
  const gSub = new THREE.Group();
  const zSubC = 0.000; // Centered across the 200mm recessed cabinet depth!

  for (const [px, sideSgn] of [[postXLeft, -1], [postXRight, 1]]) {
    // Full-height □-50×50×2.3 structural jamb post (Y = 0.012 -> 2.788)
    addBox(gSub, postW, wallH - 0.024, postW, px, wallH / 2, zSubC, subSteelMat);
    // Top & bottom L-65×65×6 RC slab anchor brackets + M10 expansion bolts
    for (const [ay, dirY] of [[0.000, 1], [wallH, -1]]) {
      // Base/top plate
      addBox(gSub, 0.11, 0.010, 0.09, px, ay + dirY * 0.005, zSubC, gussetMat);
      // Vertical leg welded to post
      addBox(gSub, 0.008, 0.075, 0.06, px + sideSgn * (postW / 2 + 0.004), ay + dirY * 0.045, zSubC, gussetMat);
      // 2× M10 Anchor bolts into RC slab
      for (const bz of [-0.028, 0.028]) {
        const ab = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.045, 6), boltMat);
        ab.position.set(px + sideSgn * 0.036, ay + dirY * 0.012, zSubC + bz);
        gSub.add(ab);
      }
    }
    // Two L-40×40 Cabinet Side Mounting Brackets + M8 Bolts (fastening hydrant box to □-50 jamb!)
    for (const my of [boxY0 + 0.25, boxY1 - 0.25]) {
      addBox(gSub, 0.042, 0.055, 0.008, px - sideSgn * 0.002, my, zSubC + postW / 2 + 0.004, gussetMat);
      const mb = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.026, 6), boltMat);
      mb.rotation.z = Math.PI / 2;
      mb.position.set(px - sideSgn * (postW / 2), my, zSubC + 0.010);
      gSub.add(mb);
    }
  }

  // Horizontal Head (まぐさ) & Sill (台枠) Channels [-75×45 spanning cleanly between the two □-50 jambs!
  const clearSpanX = (postXRight - postW / 2) - (postXLeft + postW / 2); // 0.704m
  for (const hy of [boxY1 + headerH / 2 + 0.002, boxY0 - headerH / 2 - 0.002]) {
    addBox(gSub, clearSpanX, headerH, headerD, 0, hy, zSubC, subSteelMat);
    // End L-50×50 connection clips to jamb posts
    for (const [px, sideSgn] of [[postXLeft, -1], [postXRight, 1]]) {
      addBox(gSub, 0.030, 0.040, 0.055, px - sideSgn * (postW / 2 + 0.015), hy, zSubC, gussetMat);
    }
  }

  // -----------------------------------------------------------------------
  // 4. Gypsum Board PB-12.5×2 (Corridor Front Cutaway, Rear Fire-Rated Backing PB×2 & Baseboard)
  // -----------------------------------------------------------------------
  const gPB = new THREE.Group();
  const zFrontPBMid = zFrontStud + pbT / 2; // +0.1125m
  const pbCutXRight = isDoorOpen ? 0.56 : 0.88; // Cutaway right edge to reveal LGS + insulation!

  // Front Corridor PB-12.5×2 (4 clean non-overlapping panels framing the W700×H1200 opening!)
  // 4a. Left panel (X = -1.40 -> -0.352)
  const fLeftW = (-boxHalfW - boxClear) - (-1.40);
  addBox(gPB, fLeftW, wallH, pbT, -1.40 + fLeftW / 2, wallH / 2, zFrontPBMid, pbFaceMat);
  // 4b. Right panel (X = +0.352 -> pbCutXRight)
  const fRightW = pbCutXRight - (boxHalfW + boxClear);
  addBox(gPB, fRightW, wallH, pbT, (boxHalfW + boxClear) + fRightW / 2, wallH / 2, zFrontPBMid, pbFaceMat);
  // 4c. Top panel above hydrant opening (X = -0.352 -> +0.352, Y = 1.602 -> 2.800)
  const fTopH = wallH - (boxY1 + boxClear);
  addBox(gPB, boxW + boxClear * 2, fTopH, pbT, 0, (boxY1 + boxClear) + fTopH / 2, zFrontPBMid, pbFaceMat);
  // 4d. Bottom panel below hydrant opening (X = -0.352 -> +0.352, Y = 0.000 -> 0.398)
  const fBotH = boxY0 - boxClear;
  addBox(gPB, boxW + boxClear * 2, fBotH, pbT, 0, fBotH / 2, zFrontPBMid, pbFaceMat);

  // Corridor Soft Baseboard (ソフト巾木 H=60mm, t=3mm)
  addBox(gPB, pbCutXRight - (-1.40), 0.060, 0.004, (-1.40 + pbCutXRight) / 2, 0.030, zFrontPBOut + 0.002, baseboardMat, false);

  // Rear Room PB-12.5×2 + Continuous Fire-Rated Backing (耐火裏貼り PB-12.5×2 behind hydrant box!)
  const zRearBackingMid = zRearBackingIn - pbT / 2; // -0.1185m
  if (isBoxedOut) {
    // Spec ①: Standard 100mm wall rear PB left & right + boxed-out fire-rated PB×2 enclosure behind hydrant!
    const rLeftW = fukashiXMin - (-1.40);
    addBox(gPB, rLeftW, wallH, pbT, -1.40 + rLeftW / 2, wallH / 2, zStdRearStud - pbT / 2, pbFaceMat);
    const rRightW = 0.88 - fukashiXMax;
    addBox(gPB, rRightW, wallH, pbT, fukashiXMax + rRightW / 2, wallH / 2, zStdRearStud - pbT / 2, pbFaceMat);
    // Boxed-out rear fire-rated backing PB×2 (tinted warm cream so the fire-rated backing stands out!)
    const fukW = fukashiXMax - fukashiXMin;
    addBox(gPB, fukW + pbT * 2, wallH, pbT, (fukashiXMin + fukashiXMax) / 2, wallH / 2, zRearBackingMid, pbBackFireMat);
    // Left & Right return cheeks of the rear box-out (connecting Z=-0.025 to Z=-0.106)
    const cheekD = Math.abs(zRearBackingIn - zStdRearStud);
    addBox(gPB, pbT, wallH, cheekD, fukashiXMin - pbT / 2, wallH / 2, zStdRearStud - cheekD / 2, pbBackFireMat);
    addBox(gPB, pbT, wallH, cheekD, fukashiXMax + pbT / 2, wallH / 2, zStdRearStud - cheekD / 2, pbBackFireMat);
  } else {
    // Spec ② & ③: Continuous flush rear PB-12.5×2 across the entire wall (highlighting the fire-rated backing zone!)
    const rLeftW = fukashiXMin - (-1.40);
    addBox(gPB, rLeftW, wallH, pbT, -1.40 + rLeftW / 2, wallH / 2, zRearBackingMid, pbFaceMat);
    const fukW = fukashiXMax - fukashiXMin;
    addBox(gPB, fukW, wallH, pbT, (fukashiXMin + fukashiXMax) / 2, wallH / 2, zRearBackingMid, pbBackFireMat);
    const rRightW = (isDoorOpen ? 0.65 : 0.95) - fukashiXMax;
    addBox(gPB, rRightW, wallH, pbT, fukashiXMax + rRightW / 2, wallH / 2, zRearBackingMid, pbFaceMat);
  }

  // -----------------------------------------------------------------------
  // 5. Recessed Indoor Fire Hydrant Cabinet (W700 × H1200 × D200 + 25mm Trim Bezel + Hinged Door)
  // -----------------------------------------------------------------------
  const gBox = new THREE.Group();
  const wallT = 0.008; // Visible sheet steel representation (1.6mm actual, thickened for crisp 3D)
  const boxYC = (boxY0 + boxY1) / 2; // 1.000m
  const boxZC = (zBoxBack + zFrontStud) / 2; // 0.000m

  // Cabinet 5-sided steel enclosure (open at +Z front)
  addBox(gBox, boxW, boxH, wallT, 0, boxYC, zBoxBack + wallT / 2, hydrantIntMat); // Back wall
  addBox(gBox, wallT, boxH, boxD, -boxHalfW + wallT / 2, boxYC, boxZC, hydrantRedMat); // Left wall
  addBox(gBox, wallT, boxH, boxD, +boxHalfW - wallT / 2, boxYC, boxZC, hydrantRedMat); // Right wall
  addBox(gBox, boxW, wallT, boxD, 0, boxY1 - wallT / 2, boxZC, hydrantRedMat); // Top wall
  addBox(gBox, boxW, wallT, boxD, 0, boxY0 + wallT / 2, boxZC, hydrantRedMat); // Bottom wall
  // Internal horizontal divider shelf separating upper indicator/bell compartment (Y = 1.36m)
  addBox(gBox, boxW - wallT * 2, 0.008, boxD - 0.015, 0, boxY1 - 0.24, boxZC, hydrantIntMat);

  // Front Perimeter Trim Bezel (化粧額縁: overlaps PB cutout by 25mm all around, flush at Z = +0.125 -> +0.132!)
  const trimW = 0.032;
  const trimD = 0.032; // bridges from zFrontStud (+0.100) through PB (+0.125) to proud reveal (+0.132)
  const zTrimMid = zFrontStud + trimD / 2;
  addBox(gBox, boxW + trimW * 2, trimW, trimD, 0, boxY1 + trimW / 2 - 0.006, zTrimMid, hydrantFrameMat); // Top frame
  addBox(gBox, boxW + trimW * 2, trimW, trimD, 0, boxY0 - trimW / 2 + 0.006, zTrimMid, hydrantFrameMat); // Bot frame
  addBox(gBox, trimW, boxH, trimD, -boxHalfW - trimW / 2 + 0.006, boxYC, zTrimMid, hydrantFrameMat); // Left frame
  addBox(gBox, trimW, boxH, trimD, +boxHalfW + trimW / 2 - 0.006, boxYC, zTrimMid, hydrantFrameMat); // Right frame

  // Upper Fixed Instrument Fascia Panel (Y = 1.36 -> 1.59, houses indicator lamp, bell, push button)
  addBox(gBox, boxW - 0.014, 0.23, 0.010, 0, boxY1 - 0.12, zFrontPBOut + 0.002, hydrantRedMat);

  // Lower Hinged Door (Y = 0.405 -> 1.355, pivoted at right hinge X = +boxHalfW - 0.008!)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(boxHalfW - 0.008, boxY0 + 0.475, zFrontPBOut + 0.005);
  doorPivot.rotation.y = isDoorOpen ? 1.42 : 0.26; // Open 81° in Spec ③, slightly ajar 15° in Spec ①② to show interior!
  const doorW = boxW - 0.018;
  const doorH = 0.94;
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.012), hydrantRedMat);
  doorLeaf.position.set(-doorW / 2, 0, 0);
  doorLeaf.castShadow = true;
  doorPivot.add(doorLeaf);
  // Stainless flush handle / latch on left side of door
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.018), hydrantFrameMat);
  handle.position.set(-doorW + 0.045, 0.05, 0.008);
  doorPivot.add(handle);
  // "消火栓" nameplate stripe on door
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.004), hydrantFrameMat);
  badge.position.set(-doorW / 2, 0.28, 0.008);
  doorPivot.add(badge);
  gBox.add(doorPivot);

  // -----------------------------------------------------------------------
  // 6. Hydrant Internals (40A Brass Angle Valve, Hose Reel, Nozzle, Indicator Lamp, Bell, Push Button)
  // -----------------------------------------------------------------------
  const gInt = new THREE.Group();
  // 6a. 40A Brass Angle Valve (at X = -0.22, Y = 0.72, Z = 0.00)
  const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.09, 12), brassMat);
  valveBody.position.set(-0.22, 0.72, 0.00);
  gInt.add(valveBody);
  const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 10), brassMat);
  valveStem.rotation.x = Math.PI / 2;
  valveStem.position.set(-0.22, 0.72, 0.045);
  gInt.add(valveStem);
  // Red Handwheel
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.014, 16), hydrantRedMat);
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(-0.22, 0.72, 0.082);
  gInt.add(wheel);

  // 6b. Hose Reel Drum (保形ホースリール φ420×D130, centered at X = +0.06, Y = 0.94, Z = -0.01)
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.11, 20), hoseMat);
  drum.rotation.x = Math.PI / 2;
  drum.position.set(0.07, 0.94, -0.015);
  gInt.add(drum);
  const drumRim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.125, 16), hydrantRedMat);
  drumRim.rotation.x = Math.PI / 2;
  drumRim.position.set(0.07, 0.94, -0.015);
  gInt.add(drumRim);
  // Brass Nozzle clipped on right interior
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.26, 12), brassMat);
  nozzle.position.set(0.28, 0.68, 0.01);
  gInt.add(nozzle);

  // 6c. Upper Fascia Devices (Y = 1.48m): Red Indicator Lamp, Alarm Bell, Start Push Button
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 14), lampRedMat);
  lamp.position.set(0, boxY1 - 0.12, zFrontPBOut + 0.022);
  gInt.add(lamp);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.028, 16), brassMat);
  bell.rotation.x = Math.PI / 2;
  bell.position.set(-0.20, boxY1 - 0.12, zFrontPBOut + 0.016);
  gInt.add(bell);
  const btnPlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.016), hydrantFrameMat);
  btnPlate.position.set(0.20, boxY1 - 0.12, zFrontPBOut + 0.012);
  gInt.add(btnPlate);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 12), lampRedMat);
  btn.rotation.x = Math.PI / 2;
  btn.position.set(0.20, boxY1 - 0.12, zFrontPBOut + 0.022);
  gInt.add(btn);

  // -----------------------------------------------------------------------
  // 7. MEP Piping (SGP-65A Vertical Riser + 40A Branch + E19 Conduits + RC Slab Firestop Sleeves)
  // -----------------------------------------------------------------------
  const gMEP = new THREE.Group();
  const xRiser = -0.505; // 103mm clear of □-50 left jamb (-0.402) & 173mm clear of LGS stud (-0.70)!
  const zRiser = 0.000;

  // 7a. Main Vertical Fire Riser SGP-65A (OD 76.3mm -> r = 0.038m)
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, wallH + 0.45, 16), pipeRedMat);
  riser.position.set(xRiser, wallH / 2 + 0.02, zRiser);
  riser.castShadow = true;
  gMEP.add(riser);

  // Riser Pipe Clamps (立管バンド) braced back to the □-50 left jamb post at Y=0.90 & Y=2.10!
  for (const cy of [0.90, 2.10]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.028, 14), gussetMat);
    band.position.set(xRiser, cy, zRiser);
    gMEP.add(band);
    addBox(gMEP, Math.abs(xRiser - (postXLeft - postW / 2)), 0.024, 0.016, (xRiser + (postXLeft - postW / 2)) / 2, cy, zRiser, gussetMat);
  }

  // 7b. 65A×40A Tee + 40A Branch Pipe entering left side of hydrant box cleanly to 40A Valve!
  const tee = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.12, 14), pipeRedMat);
  tee.position.set(xRiser, 0.72, zRiser);
  gMEP.add(tee);
  const branchLen = Math.abs(-0.22 - xRiser);
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, branchLen, 12), pipeRedMat);
  branch.rotation.z = Math.PI / 2;
  branch.position.set((xRiser + (-0.22)) / 2, 0.72, zRiser);
  gMEP.add(branch);
  // Rubber grommet collar where 40A branch penetrates cabinet left wall (X = -0.350)
  const grommet = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.020, 12), boltMat);
  grommet.rotation.z = Math.PI / 2;
  grommet.position.set(-boxHalfW, 0.72, zRiser);
  gMEP.add(grommet);

  // 7c. Floor & Ceiling RC Slab Firestop Penetration Sleeves (φ114 Steel Sleeve + Firestop Mortar)
  for (const sy of [-0.10, wallH + 0.075]) {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.21, 16), conduitMat);
    sleeve.position.set(xRiser, sy, zRiser);
    gMEP.add(sleeve);
    const putty = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.225, 14), firestopMat);
    putty.position.set(xRiser, sy, zRiser);
    gMEP.add(putty);
  }

  // 7d. Two E19 Electrical Conduits dropping from Upper RC Slab into Hydrant Cabinet Top (Lamp & Alarm)
  for (const ex of [0.18, 0.24]) {
    const cLen = (wallH + 0.16) - boxY1;
    const cond = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, cLen, 10), conduitMat);
    cond.position.set(ex, boxY1 + cLen / 2, zRiser);
    gMEP.add(cond);
    // Locknut connector at cabinet top
    const conn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 8), brassMat);
    conn.position.set(ex, boxY1 + 0.010, zRiser);
    gMEP.add(conn);
  }

  // Spatial Labels
  const lblBox = createPartLabelSprite('埋込形消火栓箱 W700×H1200×D200', '#fef2f2', '#b91c1c');
  lblBox.position.set(0, boxY1 + 0.24, zFrontPBOut + 0.20);
  gBox.add(lblBox);
  const lblSub = createPartLabelSprite('開口補強通し柱 □-50×50（上下RC定着）', '#e0f2fe', '#0369a1');
  lblSub.position.set(0.65, 2.22, zFrontPBOut + 0.20);
  gSub.add(lblSub);
  const lblPipe = createPartLabelSprite('消火立管 65A＋40A分岐・防火区画貫通', '#fff7ed', '#c2410c');
  lblPipe.position.set(-0.92, 1.90, zFrontPBOut + 0.20);
  gMEP.add(lblPipe);
  const lblBack = createPartLabelSprite(
    isBoxedOut ? '背面ふかし＋耐火裏貼り PB-12.5×2' : '壁内フラット納まり＋耐火裏貼り PB-12.5×2',
    '#fefce8', '#a16207'
  );
  lblBack.position.set(0, 1.05, zRearBackingOut - 0.24);
  gPB.add(lblBack);

  registerPart('rc-slab', gRC);
  registerPart('lgs-wall', gLGS);
  registerPart('steel-subframe', gSub);
  registerPart('pb-finish', gPB);
  registerPart('hydrant-box', gBox);
  registerPart('hydrant-internals', gInt);
  registerPart('mep-piping', gMEP);
  return null;
}


export function build2DSection({ model, spec }) {
  const mode = (spec && spec.mode) || 'lgs100-double-frame';
  const isFlush = mode === 'lgs200-flush';
  const isOpen = mode === 'door-open-mep';
  const specTitle = isOpen
    ? '③ 扉85°開放・内部設備確認（40A消火栓弁・ホース・65A立管・□50補強柱・防火貫通）'
    : isFlush
      ? '② ダブルLGS大壁（壁厚250・完全フラット埋込＋背面PB12.5×2通し）'
      : '① 100形LGS＋背面ふかし（D200埋込箱＋耐火裏貼りPB12.5×2）';

  // Horizontal Plan Section through Hydrant Box (1mm = 0.58px; X=0 box center -> px=480, Y=0 front face -> py=430)
  const k = 0.58, x0 = 480, y0 = 430;
  const px = mm => +(x0 + mm * k).toFixed(1);
  const py = mm => +(y0 - mm * k).toFixed(1);
  const boxW = 700, boxD = 200; // W=700, D=200
  const wallD = isFlush ? 250 : 150; // Total wall depth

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

  const doorSvg = isOpen
    ? `<line x1="${px(-350)}" y1="${py(0)}" x2="${px(-350 - 60)}" y2="${py(-680)}" stroke="#dc2626" stroke-width="5"/>
       <path d="M ${px(350)},${py(0)} A 406,406 0 0,1 ${px(-410)},${py(-680)}" fill="none" stroke="#dc2626" stroke-width="1" stroke-dasharray="5,4"/>
       <text x="${px(-200)}" y="${py(-320)}" font-size="11" font-weight="800" fill="#dc2626">扉 85° 開放</text>`
    : `<rect x="${px(-365)}" y="${py(-10)}" width="${px(365) - px(-365)}" height="10" fill="#dc2626" stroke="#0f172a" stroke-width="1.4"/>`;

  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 820" style="width:100%;height:100%;background:#ffffff;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;">
    <defs>
      <pattern id="insHatchX01" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#8a8a8a"/><path d="M0,0 L12,12 M12,0 L0,12" stroke="#000000" stroke-width="0.9"/></pattern>
    </defs>
    <rect x="16" y="16" width="1088" height="788" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <text x="36" y="45" font-size="16" font-weight="800" fill="#0f172a">X-01 屋内消火栓箱 × LGS内壁 埋込納まり 水平断面詳細図（S=1/8）</text>
    <text x="36" y="64" font-size="11.5" fill="#475569">${specTitle}</text>

    <rect x="75" y="100" width="90" height="26" rx="4" fill="#f1f5f9" stroke="#64748b" stroke-width="1"/>
    <text x="120" y="117" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">背面側室</text>
    <rect x="75" y="690" width="90" height="26" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1"/>
    <text x="120" y="707" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">廊下（操作側）</text>

    <!-- Left & Right LGS Wall Sections + Rockwool Insulation (Black X-cross on #8a8a8a!) -->
    ${[-1, 1].map(sgn => {
      const xa = sgn < 0 ? -740 : 400;
      const xb = sgn < 0 ? -400 : 740;
      return `
        <rect x="${px(xa)}" y="${py(wallD - 25)}" width="${px(xb) - px(xa)}" height="${py(25) - py(wallD - 25)}" fill="url(#insHatchX01)" stroke="#0f172a" stroke-width="1.2"/>
        <rect x="${px(xa)}" y="${py(25)}" width="${px(xb) - px(xa)}" height="${py(0) - py(25)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.2"/>
        <rect x="${px(xa)}" y="${py(wallD)}" width="${px(xb) - px(xa)}" height="${py(wallD - 25) - py(wallD)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.2"/>
      `;
    }).join('')}

    <!-- Opening Reinforcement Steel Columns □-50×50 flanking Hydrant Box -->
    <rect x="${px(-400)}" y="${py(125)}" width="${px(-350) - px(-400)}" height="${py(25) - py(125)}" fill="#334155" stroke="#0f172a" stroke-width="1.6"/>
    <rect x="${px(350)}" y="${py(125)}" width="${px(400) - px(350)}" height="${py(25) - py(125)}" fill="#334155" stroke="#0f172a" stroke-width="1.6"/>

    <!-- Back Fire-Rated Lining PB-12.5×2 (Continuous in Flush / Fukashi Bump-out in LGS100!) -->
    <rect x="${px(-400)}" y="${py(boxD + 25)}" width="${px(400) - px(-400)}" height="${py(boxD) - py(boxD + 25)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.5"/>
    ${!isFlush ? `
      <rect x="${px(-400)}" y="${py(boxD + 25)}" width="${px(-375) - px(-400)}" height="${py(wallD) - py(boxD + 25)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="${px(375)}" y="${py(boxD + 25)}" width="${px(400) - px(375)}" height="${py(wallD) - py(boxD + 25)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.2"/>
    ` : ''}

    <!-- Recessed Hydrant Box Body (W=700, D=200) -->
    <rect x="${px(-350)}" y="${py(boxD)}" width="${px(350) - px(-350)}" height="${py(0) - py(boxD)}" fill="#f8fafc" stroke="#0f172a" stroke-width="2.2"/>
    <!-- Internal 65A Standpipe + 40A Valve + Hose Reel -->
    <circle cx="${px(250)}" cy="${py(120)}" r="18" fill="#ef4444" stroke="#0f172a" stroke-width="1.6"/>
    <text x="${px(250)}" y="${py(120) + 4}" text-anchor="middle" font-size="9" font-weight="800" fill="#ffffff">65A</text>
    <rect x="${px(130)}" y="${py(140)}" width="${px(230) - px(130)}" height="16" fill="#f59e0b" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(-290)}" y="${py(165)}" width="${px(80) - px(-290)}" height="${py(55) - py(165)}" rx="6" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
    <text x="${px(-105)}" y="${py(110) + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">消火ホース・ノズル</text>

    ${doorSvg}

    <!-- Dimensions -->
    ${dimH(px(-350), px(350), py(320), '消火栓箱 W=700', py(boxD), py(boxD))}
    ${dimH(px(-400), px(-350), py(320), '□50', py(125), py(125))}
    ${dimV(890, py(boxD), py(0), '箱奥行 D=200', px(350), px(350), 'right')}
    ${dimV(960, py(boxD + 25), py(0), isFlush ? '大壁 250' : 'ふかし 225', px(400), px(400), 'right')}

    <!-- Callouts -->
    ${leader(px(0), py(boxD + 12), px(220), py(390), 680, isFlush ? '背面 PB-12.5×2 完全フラット通し' : '背面ふかし＋耐火裏貼り PB-12.5×2', '防火区画の耐火性能欠損を防止')}
    ${leader(px(-375), py(75), px(-560), py(310), 210, '開口補強柱 □-50×50 通し', '上下スラブ定着・箱荷重支持')}
    ${leader(px(250), py(120), px(520), py(180), 820, '消火立管 65A ＋ 40A消火栓弁', 'スラブ貫通部は耐火パテ・防火区画貫通処理')}
    ${leader(px(580), py(80), px(620), py(-140), 760, 'LGS壁＋ロックウール充填', '断熱・遮音共通 Xクロス凡例')}

    <rect x="760" y="734" width="328" height="56" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
    <text x="774" y="756" font-size="11.5" font-weight="800" fill="#0f172a">LOD 400 LAB ｜ X-01 屋内消火栓×LGS壁</text>
    <text x="774" y="776" font-size="10" fill="#475569">尺度：S=1/8　単位：mm　耐火裏貼り・防火貫通準拠</text>
  </svg>`;
}
