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

function createRCSurfaceMaterial(clipPlane) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b4b8be';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(128, 128, 128, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.fillStyle = 'rgba(100, 100, 100, 0.28)';
  for (const [cx, cy] of [[64, 64], [192, 64], [64, 192], [192, 192]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86, metalness: 0.02, clippingPlanes: clipPlane ? [clipPlane] : [] });
}

function createInsulationCrossHatchMaterial(clipPlane) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  // Unified Common Rule: Medium gray (#8a8a8a) + pure black (#000000) 45°×45° X-cross hatch
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.4;
  const step = 32;
  for (let i = -256; i <= 512; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 256, 0); ctx.lineTo(i, 256); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0.0, clippingPlanes: clipPlane ? [clipPlane] : [] });
}

function createPartLabelSprite(text, bg = '#f8fafc', fg = '#0f172a') {
  const c = document.createElement('canvas');
  c.width = 480; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(4, 8, 472, 48);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 8, 472, 48);
  ctx.fillStyle = fg;
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 240, 33);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.68, 0.090, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'outswing-open';
  const isOutswingOpen = mode === 'outswing-open';
  const isOutswingClosed = mode === 'outswing-closed';
  const isProjecting = mode === 'awning-projecting';

  // Exact Architectural Coordinates (1 unit = 1000mm = 1m)
  // Z < 0: 外部 (Exterior) | Z > 0: 内部 (Interior)
  const zRCExt = -0.100;
  const zRCInt = 0.100;
  const zFukExt = -0.120;      // 20mm exterior mortar fukashi
  const zInsInt = 0.120;       // 20mm spray urethane insulation
  const zLGSFront = 0.130;     // 10mm clearance
  const zLGSBack = 0.175;      // C-45 LGS (45mm)
  const zPBInt = 0.1875;       // PB 12.5mm

  // Sash opening & overall cutaway extents
  // Left cutaway at X = xCut (-0.60m) exposes full vertical section of Head + Smoke Vent + Transom + Lower FIX + Sill!
  // Right jamb at X = xSashR (+0.70m), RC wall extends to X = xWallMax (+1.12m)
  const xCut = -0.600;
  const xSashR = 0.700;
  const xWallMax = 1.120;
  const yWallMin = -0.340;
  const ySillBot = 0.000;
  const yTransBot = 1.350;     // Lower FIX top / Transom bottom
  const yTransTop = 1.430;     // Transom top (80mm heavy reinforced transom!)
  const yHeadTop = 2.100;      // Upper Smoke Vent opening top (total H = 2,100mm)
  const yWallMax = 2.440;

  const pocketT = 0.025;       // 25mm waterproof mortar pocket (トロ詰め代)
  const xRCOpen = xSashR + pocketT;   // +0.725m
  const yRCSill = ySillBot - pocketT; // -0.025m
  const yRCHead = yHeadTop + pocketT; // +2.125m

  // Building-grade AW Aluminum Sash (見込 70mm, Z = -0.088 -> -0.018m)
  const zSashExt = -0.088;
  const zSashInt = -0.018;
  const sashDepth = zSashInt - zSashExt; // 0.070m
  const zSashMid = (zSashExt + zSashInt) / 2; // -0.053m

  // Materials
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 2.2, repeatY: 2.2 });
  const rcSurfMat = createRCSurfaceMaterial(clipPlane);
  const insCutMat = createInsulationCrossHatchMaterial(clipPlane);
  const insSurfMat = createSmartMaterial('insulation', 0x5c636e, { roughness: 0.92, metalness: 0.0 });
  const fukashiMat = createSmartMaterial('mortar', 0xd6d3d1, { roughness: 0.88, metalness: 0.02 });
  const mortarMat = createSmartMaterial('mortar', 0xa8a29e, { roughness: 0.90, metalness: 0.02 });
  const rebarMat = createSmartMaterial('steel', 0xb91c1c, { roughness: 0.45, metalness: 0.65 });
  const sashFrameMat = createSmartMaterial('steel', 0x334155, { roughness: 0.34, metalness: 0.78 });
  const sashVentMat = createSmartMaterial('steel', 0x0284c7, { roughness: 0.32, metalness: 0.76 });
  const steelCoreMat = createSmartMaterial('steel', 0x64748b, { roughness: 0.40, metalness: 0.82 });
  const susMat = createSmartMaterial('steel', 0xe2e8f0, { roughness: 0.22, metalness: 0.92 });
  const epdmMat = createSmartMaterial('mortar', 0x111827, { roughness: 0.92, metalness: 0.04 });
  const sealMat = createSmartMaterial('mortar', 0x475569, { roughness: 0.75, metalness: 0.05 });
  const flashingMat = createSmartMaterial('steel', 0xcbd5e1, { roughness: 0.30, metalness: 0.84 });
  const operatorRedMat = createSmartMaterial('steel', 0xdc2626, { roughness: 0.32, metalness: 0.35 });
  const operatorBodyMat = createSmartMaterial('steel', 0xf1f5f9, { roughness: 0.38, metalness: 0.55 });
  const lgsMat = createSmartMaterial('steel', 0x94a3b8, { roughness: 0.35, metalness: 0.80 });
  const pbMat = createSmartMaterial('gypsum', 0xf8fafc, { roughness: 0.86, metalness: 0.0 });
  const trimWoodMat = createSmartMaterial('wood', 0xd97706, { roughness: 0.55, metalness: 0.05 });
  const weldMat = createSmartMaterial('steel', 0xf59e0b, { roughness: 0.35, metalness: 0.82 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.62,
    transparent: true,
    opacity: 0.42,
    clippingPlanes: clipPlane ? [clipPlane] : []
  });

  function addTube(group, p1, p2, radius, mat) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.001) return;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mat);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(mesh);
  }

  // -----------------------------------------------------------------------
  // 1. RC Wall t=200 (JIS 1:1:10 Triple-Line Cut) + Rebar + Ext Fukashi 20 + 1/6 Aluminum Flashing
  // -----------------------------------------------------------------------
  const gRC = new THREE.Group();
  const rcFaceMats = [rcCutMat, rcCutMat, rcCutMat, rcCutMat, rcSurfMat, rcSurfMat];

  // 1a. Lower RC Spandrel Wall (Y = yWallMin -> yRCSill, full X)
  const spandrelH = yRCSill - yWallMin;
  const spandrelW = xWallMax - xCut;
  const rcSpandrel = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, spandrelH, 0.20), rcFaceMats);
  rcSpandrel.position.set((xCut + xWallMax) / 2, (yWallMin + yRCSill) / 2, 0);
  rcSpandrel.receiveShadow = true;
  gRC.add(rcSpandrel);

  // 1b. Upper RC Header Wall (Y = yRCHead -> yWallMax, full X)
  const headerH = yWallMax - yRCHead;
  const rcHeader = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, headerH, 0.20), rcFaceMats);
  rcHeader.position.set((xCut + xWallMax) / 2, (yRCHead + yWallMax) / 2, 0);
  rcHeader.castShadow = rcHeader.receiveShadow = true;
  gRC.add(rcHeader);

  // 1c. Right RC Jamb Wall (X = xRCOpen -> xWallMax, Y = yRCSill -> yRCHead)
  const jambW = xWallMax - xRCOpen;
  const jambH = yRCHead - yRCSill;
  const rcJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, jambH, 0.20), rcFaceMats);
  rcJamb.position.set((xRCOpen + xWallMax) / 2, (yRCSill + yRCHead) / 2, 0);
  rcJamb.castShadow = rcJamb.receiveShadow = true;
  gRC.add(rcJamb);

  // 1d. Opening Reinforcement Rebars (D16 double horizontal at sill/head + vertical at right jamb)
  for (const rz of [-0.052, 0.052]) {
    for (const ry of [yRCSill - 0.055, yRCSill - 0.165, yRCHead + 0.055, yRCHead + 0.165]) {
      const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, spandrelW + 0.03, 8), rebarMat);
      hBar.rotation.z = Math.PI / 2;
      hBar.position.set((xCut + xWallMax) / 2, ry, rz);
      gRC.add(hBar);
    }
    for (const rx of [xRCOpen + 0.055, xRCOpen + 0.165]) {
      const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, yWallMax - yWallMin + 0.02, 8), rebarMat);
      vBar.position.set(rx, (yWallMin + yWallMax) / 2, rz);
      gRC.add(vBar);
    }
  }

  // 1e. Exterior 20mm Mortar Fukashi (Z = -0.120 -> -0.100)
  const fukSpandrel = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, spandrelH - 0.015, 0.020), fukashiMat);
  fukSpandrel.position.set((xCut + xWallMax) / 2, (yWallMin + yRCSill - 0.015) / 2, -0.110);
  gRC.add(fukSpandrel);

  const fukHeader = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, headerH, 0.020), fukashiMat);
  fukHeader.position.set((xCut + xWallMax) / 2, (yRCHead + yWallMax) / 2, -0.110);
  gRC.add(fukHeader);
  // Head exterior drip groove (滴水溝) under header fukashi
  const headDrip = new THREE.Mesh(new THREE.BoxGeometry(xRCOpen - xCut, 0.010, 0.014), epdmMat);
  headDrip.position.set((xCut + xRCOpen) / 2, yRCHead + 0.005, -0.112);
  gRC.add(headDrip);

  const fukJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, jambH, 0.020), fukashiMat);
  fukJamb.position.set((xRCOpen + xWallMax) / 2, (yRCSill + yRCHead) / 2, -0.110);
  gRC.add(fukJamb);

  // 1f. Sill Exterior 1/6 Outward-Sloped Aluminum Flashing (外下がり1/6アルミ水切り + ハゼ + エンドダム)
  const flashLen = xRCOpen - xCut + 0.012;
  const flashShape = new THREE.Shape();
  // Local (Z, Y) profile extruded along X:
  flashShape.moveTo(zSashExt + 0.008, ySillBot + 0.012); // back upstand tucked under sash
  flashShape.lineTo(zSashExt + 0.008, ySillBot - 0.002);
  flashShape.lineTo(zFukExt - 0.028, ySillBot - 0.014);  // 1/6 outward slope past fukashi!
  flashShape.lineTo(zFukExt - 0.028, ySillBot - 0.030);  // 16mm drip lip
  flashShape.lineTo(zFukExt - 0.020, ySillBot - 0.024);  // 45° hem fold
  flashShape.lineTo(zFukExt - 0.024, ySillBot - 0.026);
  flashShape.lineTo(zFukExt - 0.024, ySillBot - 0.017);
  flashShape.lineTo(zSashExt + 0.004, ySillBot - 0.005);
  flashShape.lineTo(zSashExt + 0.004, ySillBot + 0.012);
  flashShape.closePath();
  const flashGeom = new THREE.ExtrudeGeometry(flashShape, { depth: flashLen, bevelEnabled: false });
  flashGeom.rotateY(Math.PI / 2);
  flashGeom.translate(xCut, 0, 0);
  const flashing = new THREE.Mesh(flashGeom, flashingMat);
  flashing.castShadow = true;
  gRC.add(flashing);

  // -----------------------------------------------------------------------
  // 2. AW Building-Grade Aluminum Combo Frame (Head, Sill, Right Jamb, Heavy Reinforced Transom) + Mortar Pocket & Weld Anchors
  // -----------------------------------------------------------------------
  const gFrame = new THREE.Group();
  const frameW = xSashR - xCut; // 1.30m
  const frameMidX = (xCut + xSashR) / 2;

  // 2a. Waterproof Mortar Pocket t=25mm (トロ詰め) — cut back slightly on left to expose φ9 weld anchors!
  const mortarSill = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.14, pocketT, 0.088), mortarMat);
  mortarSill.position.set(frameMidX + 0.07, -pocketT / 2, zSashMid);
  gFrame.add(mortarSill);
  const mortarHead = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.14, pocketT, 0.088), mortarMat);
  mortarHead.position.set(frameMidX + 0.07, yHeadTop + pocketT / 2, zSashMid);
  gFrame.add(mortarHead);
  const mortarJamb = new THREE.Mesh(new THREE.BoxGeometry(pocketT, yHeadTop - ySillBot + pocketT * 2, 0.088), mortarMat);
  mortarJamb.position.set(xSashR + pocketT / 2, (ySillBot + yHeadTop) / 2, zSashMid);
  gFrame.add(mortarJamb);

  // 2b. Exposed φ9 Weld Anchors & L-Clips at Sill, Head & Right Jamb
  for (const ax of [xCut + 0.06, xSashR - 0.18]) {
    for (const [ay, sgn] of [[ySillBot, -1], [yHeadTop, 1]]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.055, 8), susMat);
      rod.position.set(ax, ay + sgn * 0.025, zSashMid);
      const weld = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.016), weldMat);
      weld.position.set(ax, ay + sgn * 0.004, zSashMid);
      gFrame.add(rod, weld);
    }
  }
  for (const ay of [0.35, 1.05, 1.40, 1.85]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.055, 8), susMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(xSashR + 0.022, ay, zSashMid);
    const weld = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.016), weldMat);
    weld.position.set(xSashR + 0.004, ay, zSashMid);
    gFrame.add(rod, weld);
  }

  // Helper: Build hollow multi-chamber extruded aluminum bar along X
  function addHollowBarX(group, x0, x1, yBot, yTop, zExt, zInt, wallT, mat) {
    const len = x1 - x0;
    const xm = (x0 + x1) / 2;
    const h = yTop - yBot;
    const d = zInt - zExt;
    const ym = (yBot + yTop) / 2;
    const zm = (zExt + zInt) / 2;
    // Outer shell (4 walls) + 1 internal thermal/structural divider web
    const topW = new THREE.Mesh(new THREE.BoxGeometry(len, wallT, d), mat);
    topW.position.set(xm, yTop - wallT / 2, zm);
    const botW = new THREE.Mesh(new THREE.BoxGeometry(len, wallT, d), mat);
    botW.position.set(xm, yBot + wallT / 2, zm);
    const extW = new THREE.Mesh(new THREE.BoxGeometry(len, h - wallT * 2, wallT), mat);
    extW.position.set(xm, ym, zExt + wallT / 2);
    const intW = new THREE.Mesh(new THREE.BoxGeometry(len, h - wallT * 2, wallT), mat);
    intW.position.set(xm, ym, zInt - wallT / 2);
    const midW = new THREE.Mesh(new THREE.BoxGeometry(len, h - wallT * 2, wallT), mat);
    midW.position.set(xm, ym, zm);
    group.add(topW, botW, extW, intW, midW);
  }

  // 2c. Sill Outer Frame (Y = 0.000 -> +0.055m) + Interior Casing Groove
  addHollowBarX(gFrame, xCut, xSashR, ySillBot, ySillBot + 0.052, zSashExt, zSashInt, 0.004, sashFrameMat);
  // Exterior glazing upstand on sill
  const sillUp = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.022, 0.012), sashFrameMat);
  sillUp.position.set(frameMidX, ySillBot + 0.063, zSashExt + 0.006);
  gFrame.add(sillUp);

  // 2d. Head Outer Frame (Y = +2.045 -> +2.100m) + Rain Drip Fin + Double EPDM Weatherstrip
  addHollowBarX(gFrame, xCut, xSashR, yHeadTop - 0.055, yHeadTop, zSashExt, zSashInt, 0.004, sashFrameMat);
  const headFin = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.018, 0.010), sashFrameMat);
  headFin.position.set(frameMidX, yHeadTop - 0.064, zSashInt - 0.020);
  const headGasket = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.055, 0.007, 0.007), epdmMat);
  headGasket.position.set(frameMidX - 0.027, yHeadTop - 0.058, zSashInt - 0.026);
  gFrame.add(headFin, headGasket);

  // 2e. HEAVY REINFORCED TRANSOM (段窓無目: Y = +1.350 -> +1.430m, H=80mm)
  // Hollow aluminum profile + INTERNAL STEEL CHANNEL CORE [-50×25] exposed at X = xCut!
  addHollowBarX(gFrame, xCut, xSashR - 0.050, yTransBot, yTransTop, zSashExt, zSashInt, 0.0045, sashFrameMat);
  // Internal galvanized steel reinforcement core [-50×25] sticking out 14mm at cutaway X = xCut for LOD 400 visibility!
  const coreLen = (xSashR - 0.052) - (xCut - 0.014);
  const coreMidX = ((xCut - 0.014) + (xSashR - 0.052)) / 2;
  const coreWeb = new THREE.Mesh(new THREE.BoxGeometry(coreLen, 0.052, 0.0045), steelCoreMat);
  coreWeb.position.set(coreMidX, (yTransBot + yTransTop) / 2, zSashMid + 0.012);
  const coreTopF = new THREE.Mesh(new THREE.BoxGeometry(coreLen, 0.0045, 0.024), steelCoreMat);
  coreTopF.position.set(coreMidX, (yTransBot + yTransTop) / 2 + 0.024, zSashMid + 0.002);
  const coreBotF = new THREE.Mesh(new THREE.BoxGeometry(coreLen, 0.0045, 0.024), steelCoreMat);
  coreBotF.position.set(coreMidX, (yTransBot + yTransTop) / 2 - 0.024, zSashMid + 0.002);
  gFrame.add(coreWeb, coreTopF, coreBotF);

  // Transom exterior rain-drip lip (水切り) + interior rain-stop upstand (雨返し) + weep slots
  const transDrip = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.050, 0.014, 0.018), sashFrameMat);
  transDrip.position.set(frameMidX - 0.025, yTransBot + 0.007, zSashExt - 0.009);
  const transRainStop = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.050, 0.020, 0.010), sashFrameMat);
  transRainStop.position.set(frameMidX - 0.025, yTransTop + 0.010, zSashInt - 0.020);
  const transGasket = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.055, 0.007, 0.007), epdmMat);
  transGasket.position.set(frameMidX - 0.027, yTransTop + 0.014, zSashInt - 0.026);
  gFrame.add(transDrip, transRainStop, transGasket);
  // Weep holes along transom exterior face
  for (const wx of [-0.36, 0.05, 0.44]) {
    const weep = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.006), epdmMat);
    weep.position.set(wx, yTransTop - 0.012, zSashExt - 0.002);
    gFrame.add(weep);
  }

  // 2f. Right Jamb Outer Frame (X = +0.645 -> +0.700m, full height Y = 0 -> +2.100m)
  const jambF = new THREE.Mesh(new THREE.BoxGeometry(0.055, yHeadTop - ySillBot, sashDepth), sashFrameMat);
  jambF.position.set(xSashR - 0.0275, (ySillBot + yHeadTop) / 2, zSashMid);
  jambF.castShadow = true;
  gFrame.add(jambF);

  // 2g. Exterior 10×10 Perimeter Sealant (2-sided bond)
  const sealHead = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.012, 0.012), sealMat);
  sealHead.position.set(frameMidX, yHeadTop + 0.006, zSashExt - 0.002);
  const sealJamb = new THREE.Mesh(new THREE.BoxGeometry(0.012, yHeadTop - ySillBot, 0.012), sealMat);
  sealJamb.position.set(xSashR + 0.006, (ySillBot + yHeadTop) / 2, zSashExt - 0.002);
  gFrame.add(sealHead, sealJamb);

  // -----------------------------------------------------------------------
  // 3. Upper Smoke-Vent Sash (上部排煙窓: 外倒し45°開 / 閉鎖 / 突き出し45°開)
  // -----------------------------------------------------------------------
  const gVent = new THREE.Group();
  const vX0 = xCut + 0.010;
  const vX1 = xSashR - 0.058;     // +0.642m (clears right jamb!)
  const vW = vX1 - vX0;
  const vMidX = (vX0 + vX1) / 2;
  const vYBot = yTransTop + 0.008; // +1.438m
  const vYTop = yHeadTop - 0.058;  // +2.042m
  const vH = vYTop - vYBot;        // 0.604m
  const vDepth = 0.044;            // 44mm sash leaf thickness
  const vRail = 0.042;             // 42mm aluminum stile/rail face

  // Pivot group for rotating the upper smoke-vent leaf cleanly!
  const pivotGroup = new THREE.Group();
  let pivotY, rotX;
  if (isOutswingOpen) {
    pivotY = vYBot;
    rotX = -Math.PI / 4; // 45° outward tilt (外倒し: top tilts toward -Z exterior!)
  } else if (isProjecting) {
    pivotY = vYTop;
    rotX = Math.PI / 4;  // 45° outward projecting (突き出し: bottom pushes toward -Z exterior!)
  } else {
    pivotY = vYBot;
    rotX = 0;            // Closed flush against EPDM gaskets
  }
  const pivotZ = zSashExt + 0.006; // -0.082m
  pivotGroup.position.set(0, pivotY, pivotZ);
  pivotGroup.rotation.x = rotX;

  const locYBot = vYBot - pivotY;
  const locYTop = vYTop - pivotY;
  const locYMid = (locYBot + locYTop) / 2;
  const locZMid = vDepth / 2;

  // Top & Bottom aluminum rails of smoke-vent leaf
  const vTopBar = new THREE.Mesh(new THREE.BoxGeometry(vW, vRail, vDepth), sashVentMat);
  vTopBar.position.set(vMidX, locYTop - vRail / 2, locZMid);
  vTopBar.castShadow = true;
  const vBotBar = new THREE.Mesh(new THREE.BoxGeometry(vW, vRail, vDepth), sashVentMat);
  vBotBar.position.set(vMidX, locYBot + vRail / 2, locZMid);
  vBotBar.castShadow = true;
  // Right stile (left side is open cutaway showing glass + gasket!)
  const vRightStile = new THREE.Mesh(new THREE.BoxGeometry(vRail, vH - vRail * 2, vDepth), sashVentMat);
  vRightStile.position.set(vX1 - vRail / 2, locYMid, locZMid);
  vRightStile.castShadow = true;
  pivotGroup.add(vTopBar, vBotBar, vRightStile);

  // Double-glazed Low-E unit inside upper smoke vent (FL5 + A12 + FL5)
  const vgW = vW - vRail - 0.004;
  const vgH = vH - vRail * 2 + 0.016;
  const vgMidX = (vX0 + (vX1 - vRail)) / 2;
  for (const gz of [locZMid - 0.0085, locZMid + 0.0085]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(vgW, vgH, 0.005), glassMat);
    pane.position.set(vgMidX, locYMid, gz);
    pivotGroup.add(pane);
  }
  // Aluminum air-spacer bar inside IGU
  const vgSpacerTop = new THREE.Mesh(new THREE.BoxGeometry(vgW, 0.008, 0.012), susMat);
  vgSpacerTop.position.set(vgMidX, locYTop - vRail + 0.004, locZMid);
  const vgSpacerBot = new THREE.Mesh(new THREE.BoxGeometry(vgW, 0.008, 0.012), susMat);
  vgSpacerBot.position.set(vgMidX, locYBot + vRail - 0.004, locZMid);
  pivotGroup.add(vgSpacerTop, vgSpacerBot);
  gVent.add(pivotGroup);

  // Hinges & Stainless Steel Stay Arms (SUS ステーアーム)
  if (isOutswingOpen || isOutswingClosed) {
    // Bottom hinges on transom
    for (const hx of [-0.35, 0.45]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 10), susMat);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(hx, vYBot, pivotZ);
      gVent.add(hinge);
    }
    if (isOutswingOpen) {
      // Right-side SUS friction/limit stay arm connecting jamb to tilted sash leaf at 45°!
      const leafAttachY = pivotY + (vH * 0.58) * Math.cos(Math.abs(rotX));
      const leafAttachZ = pivotZ - (vH * 0.58) * Math.sin(Math.abs(rotX));
      const pFrame = new THREE.Vector3(vX1 + 0.004, vYBot + vH * 0.72, zSashMid);
      const pLeaf = new THREE.Vector3(vX1 - 0.004, leafAttachY, leafAttachZ + 0.015);
      addTube(gVent, pFrame, pLeaf, 0.007, susMat);
      // Secondary scissor link
      const pMid = pFrame.clone().add(pLeaf).multiplyScalar(0.5);
      const pFrameLow = new THREE.Vector3(vX1 + 0.004, vYBot + vH * 0.30, zSashMid);
      addTube(gVent, pFrameLow, pMid, 0.0055, susMat);
    }
  } else if (isProjecting) {
    // Top-hung hinges at head
    for (const hx of [-0.35, 0.45]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 10), susMat);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(hx, vYTop, pivotZ);
      gVent.add(hinge);
    }
    // 4-Bar projecting SUS stay arm at right jamb
    const leafAttachY = pivotY - (vH * 0.62) * Math.cos(Math.abs(rotX));
    const leafAttachZ = pivotZ - (vH * 0.62) * Math.sin(Math.abs(rotX));
    const pFrame = new THREE.Vector3(vX1 + 0.004, vYTop - vH * 0.75, zSashMid);
    const pLeaf = new THREE.Vector3(vX1 - 0.004, leafAttachY, leafAttachZ + 0.015);
    addTube(gVent, pFrame, pLeaf, 0.007, susMat);
    const pMid = pFrame.clone().add(pLeaf).multiplyScalar(0.5);
    const pFrameHigh = new THREE.Vector3(vX1 + 0.004, vYTop - vH * 0.30, zSashMid);
    addTube(gVent, pFrameHigh, pMid, 0.0055, susMat);
  }

  // -----------------------------------------------------------------------
  // 4. Smoke-Vent Operator (① Manual Wire Release Box + Conduit / ②③ Electric Chain Operator)
  // -----------------------------------------------------------------------
  const gOp = new THREE.Group();
  if (isOutswingOpen) {
    // Top cam-latch release mechanism on head frame interior
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.036, 0.032), operatorBodyMat);
    latch.position.set(0.08, yHeadTop - 0.035, zSashInt + 0.016);
    gOp.add(latch);
    // Flexible SUS wire conduit routing from top latch -> right jamb -> down interior PB wall to Operator Box (Y=0.92m)
    const p1 = new THREE.Vector3(0.13, yHeadTop - 0.035, zSashInt + 0.022);
    const p2 = new THREE.Vector3(xSashR + 0.14, yHeadTop - 0.035, zPBInt + 0.014);
    const p3 = new THREE.Vector3(xSashR + 0.14, 0.96, zPBInt + 0.014);
    addTube(gOp, p1, new THREE.Vector3(xSashR + 0.14, yHeadTop - 0.035, zSashInt + 0.022), 0.007, susMat);
    addTube(gOp, new THREE.Vector3(xSashR + 0.14, yHeadTop - 0.035, zSashInt + 0.022), p2, 0.007, susMat);
    addTube(gOp, p2, p3, 0.007, susMat);
    // Conduit mounting saddle clips along right wall
    for (const cy of [1.18, 1.52, 1.86]) {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.016, 0.022), susMat);
      clip.position.set(xSashR + 0.14, cy, zPBInt + 0.011);
      gOp.add(clip);
    }
    // Manual Smoke-Exhaust Operator Box (手動開放装置 FL+900)
    const opBox = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.048), operatorBodyMat);
    opBox.position.set(xSashR + 0.14, 0.88, zPBInt + 0.024);
    opBox.castShadow = true;
    const redBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 16), operatorRedMat);
    redBtn.rotation.x = Math.PI / 2;
    redBtn.position.set(xSashR + 0.14, 0.91, zPBInt + 0.052);
    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.028), operatorRedMat);
    handleBar.position.set(xSashR + 0.14, 0.83, zPBInt + 0.055);
    gOp.add(opBox, redBtn, handleBar);
  } else if (isOutswingClosed) {
    // Electric Chain Operator (DC24V) mounted on Head Frame interior
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.048, 0.058), operatorBodyMat);
    motor.position.set(0.05, yHeadTop - 0.032, zSashInt + 0.029);
    motor.castShadow = true;
    const redLed = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.014, 0.008), operatorRedMat);
    redLed.position.set(0.18, yHeadTop - 0.032, zSashInt + 0.060);
    const chainStub = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.040), susMat);
    chainStub.position.set(0.05, yHeadTop - 0.058, zSashInt - 0.004);
    gOp.add(motor, redLed, chainStub);
  } else if (isProjecting) {
    // Electric Chain Operator (DC24V) mounted on Transom interior pushing bottom rail of projecting sash out!
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.046, 0.058), operatorBodyMat);
    motor.position.set(0.05, yTransTop - 0.025, zSashInt + 0.029);
    motor.castShadow = true;
    const redLed = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.014, 0.008), operatorRedMat);
    redLed.position.set(0.18, yTransTop - 0.025, zSashInt + 0.060);
    // Extended articulated steel drive chain pushing bottom rail of 45°-tilted projecting sash
    const botRailY = pivotY - vH * Math.cos(Math.abs(rotX));
    const botRailZ = pivotZ - vH * Math.sin(Math.abs(rotX));
    const pChain0 = new THREE.Vector3(0.05, yTransTop - 0.010, zSashInt);
    const pChain1 = new THREE.Vector3(0.05, botRailY + 0.020, botRailZ + 0.022);
    addTube(gOp, pChain0, pChain1, 0.009, susMat);
    gOp.add(motor, redLed);
  }

  // -----------------------------------------------------------------------
  // 5. Lower FIX Window (Low-E Double Glass FL6+A12+FL6 + Snap-In Interior Glazing Beads + Setting Blocks)
  // -----------------------------------------------------------------------
  const gFix = new THREE.Group();
  const fixX0 = xCut + 0.006;
  const fixX1 = xSashR - 0.048;
  const fixW = fixX1 - fixX0;
  const fixMidX = (fixX0 + fixX1) / 2;
  const fixY0 = ySillBot + 0.058;
  const fixY1 = yTransBot + 0.006;
  const fixH = fixY1 - fixY0;
  const fixMidY = (fixY0 + fixY1) / 2;
  const fixZ = zSashMid - 0.004;

  // Dual panes (FL6 + A12 + FL6)
  for (const gz of [fixZ - 0.009, fixZ + 0.009]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(fixW, fixH, 0.006), glassMat);
    pane.position.set(fixMidX, fixMidY, gz);
    gFix.add(pane);
  }
  // Aluminum IGU spacer + primary butyl seal around perimeter
  const spBot = new THREE.Mesh(new THREE.BoxGeometry(fixW, 0.010, 0.012), susMat);
  spBot.position.set(fixMidX, fixY0 + 0.005, fixZ);
  const spTop = new THREE.Mesh(new THREE.BoxGeometry(fixW, 0.010, 0.012), susMat);
  spTop.position.set(fixMidX, fixY1 - 0.005, fixZ);
  gFix.add(spBot, spTop);

  // Neoprene Setting Blocks (セッティングブロック) under lower FIX glass at quarter points
  for (const sx of [-0.36, 0.42]) {
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.080, 0.008, 0.026), epdmMat);
    sb.position.set(sx, ySillBot + 0.055, fixZ);
    gFix.add(sb);
  }

  // Interior Snap-In Aluminum Glazing Beads (室内側押縁) + EPDM Gaskets
  const beadBot = new THREE.Mesh(new THREE.BoxGeometry(fixW, 0.022, 0.016), sashFrameMat);
  beadBot.position.set(fixMidX, ySillBot + 0.063, fixZ + 0.022);
  const beadTop = new THREE.Mesh(new THREE.BoxGeometry(fixW, 0.022, 0.016), sashFrameMat);
  beadTop.position.set(fixMidX, yTransBot - 0.011, fixZ + 0.022);
  const beadR = new THREE.Mesh(new THREE.BoxGeometry(0.022, fixH - 0.036, 0.016), sashFrameMat);
  beadR.position.set(fixX1 - 0.011, fixMidY, fixZ + 0.022);
  const gaskBot = new THREE.Mesh(new THREE.BoxGeometry(fixW, 0.014, 0.005), epdmMat);
  gaskBot.position.set(fixMidX, ySillBot + 0.066, fixZ + 0.013);
  gFix.add(beadBot, beadTop, beadR, gaskBot);

  // -----------------------------------------------------------------------
  // 6. Interior Finish (Spray Urethane 20 w/ Black X-Cross Cut + C-45 LGS + PB 12.5 + Sill Board & Casing)
  // -----------------------------------------------------------------------
  const gInt = new THREE.Group();
  const insMats = [insCutMat, insCutMat, insCutMat, insCutMat, insSurfMat, insSurfMat];

  // 6a. Spray Urethane Insulation t=20mm (Z = +0.100 -> +0.120m) on Spandrel, Header & Right Jamb
  const insSpandrel = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, spandrelH, 0.020), insMats);
  insSpandrel.position.set((xCut + xWallMax) / 2, (yWallMin + yRCSill) / 2, 0.110);
  const insHeader = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, headerH, 0.020), insMats);
  insHeader.position.set((xCut + xWallMax) / 2, (yRCHead + yWallMax) / 2, 0.110);
  const insJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, jambH, 0.020), insMats);
  insJamb.position.set((xRCOpen + xWallMax) / 2, (yRCSill + yRCHead) / 2, 0.110);
  gInt.add(insSpandrel, insHeader, insJamb);

  // 6b. C-45 LGS Studs & Runners (Z = +0.130 -> +0.175m)
  const lgsMidZ = (zLGSFront + zLGSBack) / 2;
  for (const sx of [xCut + 0.025, 0.05, xRCOpen + 0.025, xWallMax - 0.025]) {
    // Spandrel stud
    const stB = new THREE.Mesh(new THREE.BoxGeometry(0.045, spandrelH - 0.01, 0.045), lgsMat);
    stB.position.set(sx, (yWallMin + yRCSill) / 2, lgsMidZ);
    // Header stud
    const stT = new THREE.Mesh(new THREE.BoxGeometry(0.045, headerH - 0.01, 0.045), lgsMat);
    stT.position.set(sx, (yRCHead + yWallMax) / 2, lgsMidZ);
    gInt.add(stB, stT);
  }
  // Full-height right jamb LGS studs
  for (const sx of [xRCOpen + 0.025, xWallMax - 0.025]) {
    const stJ = new THREE.Mesh(new THREE.BoxGeometry(0.045, jambH, 0.045), lgsMat);
    stJ.position.set(sx, (yRCSill + yRCHead) / 2, lgsMidZ);
    gInt.add(stJ);
  }
  // Sill & Head horizontal LGS runners
  const runSill = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, 0.032, 0.045), lgsMat);
  runSill.position.set((xCut + xWallMax) / 2, yRCSill - 0.016, lgsMidZ);
  const runHead = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, 0.032, 0.045), lgsMat);
  runHead.position.set((xCut + xWallMax) / 2, yRCHead + 0.016, lgsMidZ);
  gInt.add(runSill, runHead);

  // 6c. Gypsum Board PB t=12.5mm (Z = +0.175 -> +0.1875m)
  const pbZ = (zLGSBack + zPBInt) / 2;
  const pbSpandrel = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, spandrelH, 0.0125), pbMat);
  pbSpandrel.position.set((xCut + xWallMax) / 2, (yWallMin + yRCSill) / 2, pbZ);
  const pbHeader = new THREE.Mesh(new THREE.BoxGeometry(spandrelW, headerH, 0.0125), pbMat);
  pbHeader.position.set((xCut + xWallMax) / 2, (yRCHead + yWallMax) / 2, pbZ);
  const pbJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, jambH, 0.0125), pbMat);
  pbJamb.position.set((xRCOpen + xWallMax) / 2, (yRCSill + yRCHead) / 2, pbZ);
  gInt.add(pbSpandrel, pbHeader, pbJamb);

  // 6d. Interior Wooden Sill Board (窓台) & Head/Jamb Casing (三方額縁) slotted 8mm into sash casing groove!
  const trimZ0 = zSashInt - 0.008; // 8mm slotted into sash interior groove
  const trimZ1 = zPBInt + 0.020;   // 20mm proud of PB face
  const trimDepth = trimZ1 - trimZ0;
  const trimMidZ = (trimZ0 + trimZ1) / 2;

  const sillBoard = new THREE.Mesh(new THREE.BoxGeometry(xRCOpen - xCut + 0.030, 0.028, trimDepth + 0.012), trimWoodMat);
  sillBoard.position.set((xCut + xRCOpen + 0.030) / 2, ySillBot + 0.014, trimMidZ + 0.006);
  const headCasing = new THREE.Mesh(new THREE.BoxGeometry(xRCOpen - xCut, 0.024, trimDepth), trimWoodMat);
  headCasing.position.set((xCut + xRCOpen) / 2, yHeadTop - 0.012, trimMidZ);
  const jambCasing = new THREE.Mesh(new THREE.BoxGeometry(0.024, yHeadTop - ySillBot - 0.052, trimDepth), trimWoodMat);
  jambCasing.position.set(xSashR + 0.012, (ySillBot + yHeadTop) / 2 + 0.002, trimMidZ);
  gInt.add(sillBoard, headCasing, jambCasing);

  // Spatial Labels
  const lblVent = createPartLabelSprite(
    isProjecting ? '上部排煙窓（突き出し45°・上吊り）' : isOutswingClosed ? '上部排煙窓（閉鎖・電動チェーン式）' : '上部排煙窓（外倒し45°・SUSステー）',
    '#e0f2fe', '#0369a1'
  );
  lblVent.position.set(0.02, yHeadTop + 0.24, -0.32);
  gVent.add(lblVent);

  const lblTrans = createPartLabelSprite('段窓無目 H=80（補強鋼材[-50内蔵）', '#fff7ed', '#c2410c');
  lblTrans.position.set(-0.62, yTransTop + 0.04, -0.34);
  gFrame.add(lblTrans);

  const lblFix = createPartLabelSprite('下部FIX窓（Low-E複層・室内側押縁）', '#ecfeff', '#0e7490');
  lblFix.position.set(0.02, 0.68, -0.26);
  gFix.add(lblFix);

  const lblOp = createPartLabelSprite(
    isOutswingOpen ? '手動排煙開放装置（FL+900・ワイヤー連動）' : 'DC24V電動チェーンオペレーター（自火報連動）',
    '#fef2f2', '#b91c1c'
  );
  lblOp.position.set(xSashR + 0.22, isOutswingOpen ? 0.62 : (isProjecting ? yTransTop - 0.16 : yHeadTop + 0.16), zPBInt + 0.24);
  gOp.add(lblOp);

  registerPart('rc-wall-rebar', gRC);
  registerPart('sash-frame-transom', gFrame);
  registerPart('smoke-vent-sash', gVent);
  registerPart('smoke-operator', gOp);
  registerPart('fix-glass-beads', gFix);
  registerPart('interior-finish', gInt);
  return null;
}


export function build2DSection({ model, spec }) {
  const mode = (spec && spec.mode) || 'outswing-open';
  const isClosed = mode === 'outswing-closed';
  const isAwning = mode === 'awning-projecting';
  const specTitle = isAwning
    ? '③ 突き出し排煙窓（上吊り4バーヒンジ 45°開放・無目側電動チェーン）＋下部FIX'
    : isClosed
      ? '② 外倒し排煙窓（全閉気密納まり・DC24V電動チェーンオペレーター）＋下部FIX'
      : '① 外倒し排煙窓（下吊り45°開放・SUSステー＋手動ワイヤー）＋下部FIX';

  // 1mm = 0.28px; X=0 (RC exterior face) -> px=420, Y=0 (Lower FIX sill) -> py=620
  const k = 0.28, x0 = 420, y0 = 620;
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

  // Upper smoke vent sash (Y=1050..1720, height=670mm)
  let ventSvg = '';
  if (isClosed) {
    ventSvg = `
      <rect x="${px(38)}" y="${py(1715)}" width="${px(108) - px(38)}" height="${py(1055) - py(1715)}" fill="#bae6fd" fill-opacity="0.7" stroke="#0284c7" stroke-width="2.0"/>
      <rect x="${px(110)}" y="${py(1680)}" width="24" height="10" fill="#dc2626" stroke="#0f172a" stroke-width="1"/>
      <text x="${px(145)}" y="${py(1670)}" font-size="10" font-weight="700" fill="#dc2626">全閉（ダブルパッキン密着）</text>
    `;
  } else if (isAwning) {
    // Top-hung at Y=1710, swings OUTWARD (-X) 45°!
    const dx = -Math.round(650 * 0.707); // -460mm
    const dy = -Math.round(650 * 0.707); // -460mm from 1710 -> 1250
    ventSvg = `
      <line x1="${px(55)}" y1="${py(1710)}" x2="${px(55 + dx)}" y2="${py(1710 + dy)}" stroke="#0284c7" stroke-width="8" stroke-linecap="butt"/>
      <line x1="${px(55)}" y1="${py(1710)}" x2="${px(55 + dx)}" y2="${py(1710 + dy)}" stroke="#e0f2fe" stroke-width="3.5"/>
      <!-- Electric chain from transom (Y=1060) to bottom rail -->
      <line x1="${px(70)}" y1="${py(1065)}" x2="${px(55 + dx + 30)}" y2="${py(1710 + dy + 30)}" stroke="#dc2626" stroke-width="2.2" stroke-dasharray="5,3"/>
      <path d="M ${px(55)},${py(1310)} A 110,110 0 0,1 ${px(55 - 280)},${py(1430)}" fill="none" stroke="#0284c7" stroke-width="1.2" stroke-dasharray="4,3"/>
      <text x="${px(-210)}" y="${py(1320)}" font-size="11" font-weight="800" fill="#0369a1">突き出し 45°</text>
    `;
  } else {
    // Bottom-hung at Y=1060, swings OUTWARD (-X) 45°!
    const dx = -Math.round(650 * 0.707); // -460mm
    const dy = Math.round(650 * 0.707);  // +460mm -> 1520
    ventSvg = `
      <line x1="${px(55)}" y1="${py(1060)}" x2="${px(55 + dx)}" y2="${py(1060 + dy)}" stroke="#0284c7" stroke-width="8" stroke-linecap="butt"/>
      <line x1="${px(55)}" y1="${py(1060)}" x2="${px(55 + dx)}" y2="${py(1060 + dy)}" stroke="#e0f2fe" stroke-width="3.5"/>
      <!-- SUS Friction Stay + Manual Wire -->
      <line x1="${px(55)}" y1="${py(1680)}" x2="${px(55 + dx * 0.72)}" y2="${py(1060 + dy * 0.72)}" stroke="#dc2626" stroke-width="2.0"/>
      <path d="M ${px(55)},${py(1480)} A 120,120 0 0,0 ${px(55 - 290)},${py(1350)}" fill="none" stroke="#0284c7" stroke-width="1.2" stroke-dasharray="4,3"/>
      <text x="${px(-220)}" y="${py(1590)}" font-size="11" font-weight="800" fill="#0369a1">外倒し 45°</text>
    `;
  }

  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 820" style="width:100%;height:100%;background:#ffffff;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;">
    <defs>
      <pattern id="rcHatchE05" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>
      <pattern id="insHatchE05" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#8a8a8a"/><path d="M0,0 L12,12 M12,0 L0,12" stroke="#000000" stroke-width="0.9"/></pattern>
    </defs>
    <rect x="16" y="16" width="1088" height="788" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <text x="36" y="45" font-size="16" font-weight="800" fill="#0f172a">E-05 外装建具 上部排煙窓・下部FIX段窓 縦断面詳細図（S=1/12）</text>
    <text x="36" y="64" font-size="11.5" fill="#475569">${specTitle}</text>

    <rect x="75" y="96" width="80" height="26" rx="4" fill="#f1f5f9" stroke="#64748b" stroke-width="1"/>
    <text x="115" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">外　部</text>
    <rect x="650" y="96" width="80" height="26" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1"/>
    <text x="690" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">室　内</text>

    <!-- Upper RC Spandrel Wall (Y=1760..2050) & Lower RC Wall (Y=-350..0) -->
    <rect x="${px(0)}" y="${py(2050)}" width="${px(200) - px(0)}" height="${py(1760) - py(2050)}" fill="url(#rcHatchE05)" stroke="#0f172a" stroke-width="1.6"/>
    <rect x="${px(0)}" y="${py(0)}" width="${px(200) - px(0)}" height="${py(-350) - py(0)}" fill="url(#rcHatchE05)" stroke="#0f172a" stroke-width="1.6"/>
    <!-- External Fukashi t=20 -->
    <rect x="${px(-20)}" y="${py(2050)}" width="${px(0) - px(-20)}" height="${py(1760) - py(2050)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(-20)}" y="${py(0)}" width="${px(0) - px(-20)}" height="${py(-350) - py(0)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.2"/>
    <!-- RC Internal Dashed Boundaries -->
    <line x1="${px(0)}" y1="${py(1760)}" x2="${px(200)}" y2="${py(1760)}" stroke="#0f172a" stroke-width="1.4" stroke-dasharray="5,3"/>
    <line x1="${px(0)}" y1="${py(0)}" x2="${px(200)}" y2="${py(0)}" stroke="#0f172a" stroke-width="1.4" stroke-dasharray="5,3"/>

    <!-- Interior Insulation t=20 + LGS + PB12.5 -->
    <rect x="${px(200)}" y="${py(2050)}" width="${px(220) - px(200)}" height="${py(1760) - py(2050)}" fill="url(#insHatchE05)" stroke="#0f172a" stroke-width="0.9"/>
    <rect x="${px(200)}" y="${py(0)}" width="${px(220) - px(200)}" height="${py(-350) - py(0)}" fill="url(#insHatchE05)" stroke="#0f172a" stroke-width="0.9"/>
    <rect x="${px(225)}" y="${py(0)}" width="${px(270) - px(225)}" height="${py(-350) - py(0)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.1"/>
    <rect x="${px(270)}" y="${py(0)}" width="${px(282.5) - px(270)}" height="${py(-350) - py(0)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.1"/>
    <rect x="${px(120)}" y="${py(42)}" width="${px(295) - px(120)}" height="${py(15) - py(42)}" fill="#fde68a" stroke="#0f172a" stroke-width="1.2"/>

    <!-- AW Outer Frame Head (1720..1760), Transom w/ Steel Core (980..1060), Sill (25..75) -->
    <rect x="${px(22)}" y="${py(1760)}" width="${px(122) - px(22)}" height="${py(1715) - py(1760)}" fill="#475569" stroke="#0f172a" stroke-width="1.4"/>
    <rect x="${px(22)}" y="${py(1060)}" width="${px(122) - px(22)}" height="${py(980) - py(1060)}" fill="#475569" stroke="#0f172a" stroke-width="1.6"/>
    <rect x="${px(48)}" y="${py(1042)}" width="${px(96) - px(48)}" height="${py(998) - py(1042)}" fill="#f59e0b" stroke="#0f172a" stroke-width="1.1"/>
    <rect x="${px(22)}" y="${py(75)}" width="${px(122) - px(22)}" height="${py(25) - py(75)}" fill="#475569" stroke="#0f172a" stroke-width="1.4"/>
    <!-- Mortar packing -->
    <rect x="${px(10)}" y="${py(25)}" width="${px(130) - px(10)}" height="${py(0) - py(25)}" fill="#cbd5e1" stroke="#475569" stroke-width="0.9"/>

    <!-- Lower FIX Double Glazing (Y=75..980) -->
    <rect x="${px(60)}" y="${py(980)}" width="8" height="${py(75) - py(980)}" fill="#bae6fd" stroke="#0284c7" stroke-width="1.3"/>

    <!-- Upper Smoke Vent Sash -->
    ${ventSvg}

    <!-- Dimensions -->
    ${dimV(210, py(1760), py(1020), '排煙窓 740', px(22), px(22), 'left')}
    ${dimV(210, py(1020), py(0), '下部FIX 1,020', px(22), px(22), 'left')}
    ${dimV(155, py(1760), py(0), '開口H 1,760', 210, 210, 'left')}
    ${dimH(px(0), px(200), py(-390), 'RC 200', py(-350), py(-350))}

    <!-- Callouts -->
    ${leader(px(72), py(1020), px(420), py(1180), 680, '補強鋼材内蔵 無目（方立・風圧補強）', '排煙窓と下部FIXの境界フレーム')}
    ${leader(px(64), py(520), px(420), py(600), 680, '下部FIX窓（Low-E複層ガラス）', '室内押縁ビード＋セッティングブロック')}
    ${leader(px(80), py(1550), px(420), py(1550), 680, isAwning ? '上吊り突き出し排煙窓（電動チェーン）' : isClosed ? '外倒し排煙窓（自火報連動 電動チェーン）' : '外倒し排煙窓（45°開放・手動ワイヤー）', '有効排煙開口面積・気密パッキン納まり')}
    ${leader(px(230), py(-140), px(420), py(-140), 680, 'RC外壁200＋断熱20＋LGS＋PB12.5', '額縁溝差込み窓台・水切り1/6勾配')}

    <rect x="760" y="734" width="328" height="56" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
    <text x="774" y="756" font-size="11.5" font-weight="800" fill="#0f172a">LOD 400 LAB ｜ E-05 排煙窓＋下部FIX段窓</text>
    <text x="774" y="776" font-size="10" fill="#475569">尺度：S=1/12　単位：mm　RC・断熱共通凡例準拠</text>
  </svg>`;
}
