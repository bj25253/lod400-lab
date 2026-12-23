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
  sp.scale.set(0.54, 0.072, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'rc200-fukashi20';
  const hasInteriorLGS = mode === 'rc200-insul-lgs-pb';

  // Exact Architectural Layer Stack along Z (1 unit = 1000mm = 1m)
  // Z < 0 : 外部 (Exterior)  |  Z > 0 : 内部 (Interior)
  const zRCExt = -0.100;
  const zRCInt = 0.100;
  const zFukExt = -0.120;
  const zInsInt = 0.120;
  const zLGSFront = 0.130;
  const zLGSBack = 0.175;
  const zPBInt = 0.1875;

  // Window Opening Cutaway (Right-Bottom Corner: Sill + Right Jamb)
  const xMin = -0.62, xMax = 0.52;
  const yMin = -0.42, yMax = 0.76;
  const xSashOut = 0.000;      // AW right jamb outer face
  const ySashOut = 0.000;      // AW sill bottom outer face
  const pocketT = 0.025;       // 25mm waterproof mortar pocket (トロ詰め代)
  const xRCOpen = xSashOut + pocketT; // +0.025m
  const yRCOpen = ySashOut - pocketT; // -0.025m

  // AW 70mm Building-Grade Sliding Aluminum Sash (引違いサッシ 70mm 2本レール)
  const zSashExt = -0.088;     // 12mm inset from RC exterior face
  const zSashInt = -0.018;     // 70mm sash depth (-0.088 -> -0.018)
  const sashDepth = zSashInt - zSashExt; // 0.070m
  const sashMidZ = (zSashExt + zSashInt) / 2; // -0.053m
  // Twin horizontal sliding rail centerlines:
  const zTrackExt = -0.068;    // Outer sliding sash rail (外障子レール)
  const zTrackInt = -0.044;    // Inner sliding sash rail (内障子レール — active cutaway sash rides here!)

  // Materials
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 2.2, repeatY: 2.2 });
  const rcSurfMat = createRCSurfaceMaterial(clipPlane);
  const fukashiMat = createSmartMaterial('mortar', 0xe2e8f0, { roughness: 0.78, metalness: 0.02 });
  const mortarPocketMat = createSmartMaterial('mortar', 0xb8b2a6, { roughness: 0.90, metalness: 0.0 });
  const rebarMat = createSmartMaterial('steel', 0xb91c1c, { roughness: 0.42, metalness: 0.68 });
  const openReinfMat = createSmartMaterial('steel', 0xea580c, { roughness: 0.38, metalness: 0.72 }); // Distinct orange-crimson for opening reinforcement!
  const stirrupMat = createSmartMaterial('steel', 0xdc2626, { roughness: 0.45, metalness: 0.65 });
  const anchorMat = createSmartMaterial('steel', 0xd97706, { roughness: 0.34, metalness: 0.80 });
  const weldMat = createSmartMaterial('steel', 0xf59e0b, { roughness: 0.30, metalness: 0.85 });
  const alumMat = createSmartMaterial('steel', 0x334155, { roughness: 0.26, metalness: 0.84 });
  const alumLightMat = createSmartMaterial('steel', 0x475569, { roughness: 0.28, metalness: 0.82 });
  const susMat = createSmartMaterial('steel', 0xdce3ec, { roughness: 0.20, metalness: 0.92 }); // Bright SUS304 for rails & roller wheel!
  const flashingMat = createSmartMaterial('steel', 0x64748b, { roughness: 0.28, metalness: 0.85 });
  const sealMat = createSmartMaterial('rubber', 0x0f172a, { roughness: 0.78, metalness: 0.02 });
  const mohairMat = createSmartMaterial('rubber', 0x475569, { roughness: 0.95, metalness: 0.0 });
  const backerMat = createSmartMaterial('rubber', 0x94a3b8, { roughness: 0.90, metalness: 0.0 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd, transparent: true, opacity: 0.34, roughness: 0.08, metalness: 0.08,
    transmission: 0.36, clippingPlanes: clipPlane ? [clipPlane] : []
  });
  const insulMat = createInsulationCrossHatchMaterial(clipPlane);
  const lgsMat = createSmartMaterial('steel', 0x94a3b8, { roughness: 0.34, metalness: 0.84 });
  const pbMat = createSmartMaterial('gypsum', 0xf8fafc, { roughness: 0.90, metalness: 0.0 });
  const woodTrimMat = createSmartMaterial('wood', 0xc28e5c, { roughness: 0.60, metalness: 0.02 });
  const intPaintMat = createSmartMaterial('concrete', 0xf1f5f9, { roughness: 0.78, metalness: 0.01 });

  // Helper 1: Extrude 2D (Z_world, Y_world) profile along X from x0 to x1
  function extrudeAlongX(ptsZY, holesZY, x0, x1, mat) {
    const shape = new THREE.Shape();
    shape.moveTo(-ptsZY[0][0], ptsZY[0][1]);
    for (let i = 1; i < ptsZY.length; i++) shape.lineTo(-ptsZY[i][0], ptsZY[i][1]);
    shape.closePath();
    if (holesZY) {
      for (const h of holesZY) {
        const path = new THREE.Path();
        path.moveTo(-h[0][0], h[0][1]);
        for (let i = 1; i < h.length; i++) path.lineTo(-h[i][0], h[i][1]);
        path.closePath();
        shape.holes.push(path);
      }
    }
    const geom = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false });
    geom.rotateY(Math.PI / 2);
    geom.translate(x0, 0, 0);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  // Helper 2: Extrude 2D (X_world, Z_world) profile along Y from y0 to y1
  function extrudeAlongY(ptsXZ, holesXZ, y0, y1, mat) {
    const shape = new THREE.Shape();
    shape.moveTo(ptsXZ[0][0], -ptsXZ[0][1]);
    for (let i = 1; i < ptsXZ.length; i++) shape.lineTo(ptsXZ[i][0], -ptsXZ[i][1]);
    shape.closePath();
    if (holesXZ) {
      for (const h of holesXZ) {
        const path = new THREE.Path();
        path.moveTo(h[0][0], -h[0][1]);
        for (let i = 1; i < h.length; i++) path.lineTo(h[i][0], -h[i][1]);
        path.closePath();
        shape.holes.push(path);
      }
    }
    const geom = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, y0, 0);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  // -----------------------------------------------------------------------
  // 1. RC Wall t=200mm (Color 8 Gray Triple-Line Cut Hatch + Complete Opening Reinforcement, ZERO Exposed Rebar!)
  // -----------------------------------------------------------------------
  const gRC = new THREE.Group();
  const rcShape = new THREE.Shape();
  rcShape.moveTo(xMin, yMin);
  rcShape.lineTo(xMax, yMin);
  rcShape.lineTo(xMax, yMax);
  rcShape.lineTo(xRCOpen, yMax);
  rcShape.lineTo(xRCOpen, yRCOpen);
  rcShape.lineTo(xMin, yRCOpen);
  rcShape.closePath();

  const rcGeom = new THREE.ExtrudeGeometry(rcShape, { depth: 0.200, bevelEnabled: false });
  rcGeom.translate(0, 0, zRCExt);
  const rcMesh = new THREE.Mesh(rcGeom, [rcSurfMat, rcCutMat]);
  rcMesh.castShadow = rcMesh.receiveShadow = true;
  gRC.add(rcMesh);

  // Double-layer Wall Rebar (D13 @180) + Complete JASS 5 Opening Reinforcement (2-D16×2 + 2-D13 45° Diagonal + U-Caps)
  // Every single bar stays strictly INSIDE the RC concrete boundaries (zero rebar poking into the opening!)
  for (const rz of [-0.056, 0.056]) {
    // Field horizontal bars below sill (D13)
    for (const ry of [-0.36, -0.22]) {
      const len = xMax - xMin;
      const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, len, 8), rebarMat);
      hb.rotation.z = Math.PI / 2;
      hb.position.set((xMin + xMax) / 2, ry, rz);
      gRC.add(hb);
    }
    // Sill Opening Reinforcement Bars (開口下端補強筋 2-D16 × 2段, 42mm & 92mm cover below yRCOpen!)
    for (const dy of [0.042, 0.092]) {
      const sillReinf = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, xMax - xMin, 8), openReinfMat);
      sillReinf.rotation.z = Math.PI / 2;
      sillReinf.position.set((xMin + xMax) / 2, yRCOpen - dy, rz);
      gRC.add(sillReinf);
    }

    // Field horizontal bars in right pier (D13, stopping with 42mm cover right of xRCOpen!)
    for (const ry of [0.10, 0.28, 0.46, 0.64]) {
      const len = xMax - (xRCOpen + 0.042);
      const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, len, 8), rebarMat);
      hb.rotation.z = Math.PI / 2;
      hb.position.set(xRCOpen + 0.042 + len / 2, ry, rz);
      gRC.add(hb);
    }

    // Jamb Opening Reinforcement Bars (開口縦補強筋 2-D16 × 2列, 42mm & 92mm cover right of xRCOpen!)
    for (const dx of [0.042, 0.092]) {
      const jambReinf = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, yMax - yMin, 8), openReinfMat);
      jambReinf.position.set(xRCOpen + dx, (yMin + yMax) / 2, rz);
      gRC.add(jambReinf);
    }

    // Field vertical bars in right pier (D13)
    for (const rx of [0.26, 0.42]) {
      const vb = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, yMax - yMin, 8), rebarMat);
      vb.position.set(rx, (yMin + yMax) / 2, rz);
      gRC.add(vb);
    }

    // Short vertical bars below sill (stopping 42mm below yRCOpen)
    for (const rx of [-0.46, -0.24]) {
      const len = (yRCOpen - 0.042) - yMin;
      const vb = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, len, 8), rebarMat);
      vb.position.set(rx, yMin + len / 2, rz);
      gRC.add(vb);
    }

    // FIXED 45° Opening Corner Diagonal Reinforcement Bar (開口隅部斜め補強筋 2-D13)
    // rotation.z = -PI/4 runs tangentially from bottom-left (-0.055, -0.241) to top-right (+0.241, +0.055) — 100% INSIDE RC!
    const diag = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.42, 8), openReinfMat);
    diag.rotation.z = -Math.PI / 4;
    diag.position.set(xRCOpen + 0.068, yRCOpen - 0.068, rz);
    gRC.add(diag);
  }

  // True 3-Sided U-Caps / Opening Edge Stirrups (開口端部U形補強筋 D10 @160) wrapping both D16 bars cleanly inside 40mm cover!
  for (const sx of [-0.52, -0.36, -0.20, -0.04]) {
    const uCross = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.128, 6), stirrupMat);
    uCross.rotation.x = Math.PI / 2;
    uCross.position.set(sx, yRCOpen - 0.036, 0);
    gRC.add(uCross);
    for (const sz of [-0.064, 0.064]) {
      const uLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.095, 6), stirrupMat);
      uLeg.position.set(sx, yRCOpen - 0.082, sz);
      gRC.add(uLeg);
    }
  }
  for (const sy of [0.10, 0.26, 0.42, 0.58, 0.72]) {
    const uCross = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.128, 6), stirrupMat);
    uCross.rotation.x = Math.PI / 2;
    uCross.position.set(xRCOpen + 0.036, sy, 0);
    gRC.add(uCross);
    for (const sz of [-0.064, 0.064]) {
      const uLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.095, 6), stirrupMat);
      uLeg.rotation.z = Math.PI / 2;
      uLeg.position.set(xRCOpen + 0.082, sy, sz);
      gRC.add(uLeg);
    }
  }

  // -----------------------------------------------------------------------
  // 2. Exterior 20mm Fukashi Mortar (外部ふかし t=20) + Outward-Sloped Sill Mortar & Aluminum Drip Flashing
  // -----------------------------------------------------------------------
  const gExt = new THREE.Group();
  const extShape = new THREE.Shape();
  extShape.moveTo(xMin, yMin);
  extShape.lineTo(xMax, yMin);
  extShape.lineTo(xMax, yMax);
  extShape.lineTo(xSashOut + 0.010, yMax);
  extShape.lineTo(xSashOut + 0.010, yRCOpen);
  extShape.lineTo(xMin, yRCOpen);
  extShape.closePath();
  const extGeom = new THREE.ExtrudeGeometry(extShape, { depth: 0.020, bevelEnabled: false });
  extGeom.translate(0, 0, zFukExt);
  const extMesh = new THREE.Mesh(extGeom, fukashiMat);
  extMesh.castShadow = extMesh.receiveShadow = true;
  gExt.add(extMesh);

  const jambRet = new THREE.Mesh(new THREE.BoxGeometry(0.015, yMax - yRCOpen, 0.012), fukashiMat);
  jambRet.position.set(xSashOut + 0.010 + 0.0075, (yRCOpen + yMax) / 2, zRCExt + 0.006);
  gExt.add(jambRet);

  const sillMortarPtsZY = [
    [zSashExt, yRCOpen],
    [zFukExt, yRCOpen],
    [zFukExt, ySashOut - 0.011],
    [zSashExt, ySashOut - 0.005]
  ];
  gExt.add(extrudeAlongX(sillMortarPtsZY, null, xMin, xSashOut + 0.010, fukashiMat));

  const flT = 0.0025;
  const flashingPtsZY = [
    [zSashExt + flT, ySashOut + 0.004],
    [zSashExt, ySashOut + 0.004],
    [zSashExt, ySashOut - 0.002],
    [zFukExt - 0.028, ySashOut - 0.014],
    [zFukExt - 0.028, ySashOut - 0.030],
    [zFukExt - 0.022, ySashOut - 0.025],
    [zFukExt - 0.022 + flT, ySashOut - 0.027],
    [zFukExt - 0.028 + flT, ySashOut - 0.033],
    [zFukExt - 0.028 + flT, ySashOut - 0.014 - flT],
    [zSashExt + flT, ySashOut - 0.002 - flT]
  ];
  const alumFlashing = extrudeAlongX(flashingPtsZY, null, xMin, xSashOut + 0.012, flashingMat);
  alumFlashing.userData.flashingCheck = { yBackAtSash: ySashOut - 0.002, yFrontAtNose: ySashOut - 0.014 };
  gExt.add(alumFlashing);

  const damPtsZY = [
    [zSashExt, ySashOut + 0.008],
    [zFukExt - 0.026, ySashOut - 0.006],
    [zFukExt - 0.026, ySashOut - 0.015],
    [zSashExt, ySashOut - 0.003]
  ];
  gExt.add(extrudeAlongX(damPtsZY, null, xSashOut + 0.009, xSashOut + 0.012, flashingMat));

  // -----------------------------------------------------------------------
  // 3. 25mm Waterproof Mortar Pocket (トロ詰め t=25) & Welded Sash Anchors (φ9 + 溶接ビード)
  // -----------------------------------------------------------------------
  const gPocket = new THREE.Group();
  const pocketD = sashDepth + 0.018;
  const pocketMidZ = zSashExt + pocketD / 2;
  const sillPocket = new THREE.Mesh(new THREE.BoxGeometry(xRCOpen - (xMin + 0.05), pocketT, pocketD), mortarPocketMat);
  sillPocket.position.set(((xMin + 0.05) + xRCOpen) / 2, yRCOpen + pocketT / 2, pocketMidZ);
  const jambPocket = new THREE.Mesh(new THREE.BoxGeometry(pocketT, (yMax - 0.05) - ySashOut, pocketD), mortarPocketMat);
  jambPocket.position.set(xSashOut + pocketT / 2, (ySashOut + yMax - 0.05) / 2, pocketMidZ);
  gPocket.add(sillPocket, jambPocket);

  for (const ax of [-0.59, -0.34, -0.10]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.075, 8), anchorMat);
    rod.position.set(ax, yRCOpen - 0.010, sashMidZ);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.016, 0.034), anchorMat);
    clip.position.set(ax, ySashOut - 0.008, sashMidZ);
    const weld = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), weldMat);
    weld.position.set(ax, ySashOut - 0.016, sashMidZ);
    gPocket.add(rod, clip, weld);
  }
  for (const ay of [0.16, 0.44, 0.72]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.075, 8), anchorMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(xRCOpen + 0.010, ay, sashMidZ);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.032, 0.034), anchorMat);
    clip.position.set(xSashOut + 0.008, ay, sashMidZ);
    const weld = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), weldMat);
    weld.position.set(xSashOut + 0.016, ay, sashMidZ);
    gPocket.add(rod, clip, weld);
  }

  // -----------------------------------------------------------------------
  // 4. AW Sliding Aluminum Sash (Twin SUS-Capped Tracks + U-Grooved Sash Rail + V-Groove Tandem Roller + Mohair!)
  // -----------------------------------------------------------------------
  const gSash = new THREE.Group();
  const frameW = 0.040;

  // 4a. AW Twin-Track Sill Frame (下枠 2本レール実断面: exterior rail @zTrackExt + interior rail @zTrackInt + drainage terrace + storm baffle!)
  const yRailBase = ySashOut + 0.022;
  const yRailRidge = ySashOut + 0.036;
  const yRailCapTop = yRailRidge + 0.002; // SUS304 stainless rail cap top = +0.038m!
  const sillOuterPtsZY = [
    [zSashExt, ySashOut],
    [zSashInt, ySashOut],
    [zSashInt, ySashOut + 0.008],
    [zSashInt - 0.010, ySashOut + 0.008], // interior trim groove recess (額縁溝)
    [zSashInt - 0.010, ySashOut + 0.020],
    [zSashInt, ySashOut + 0.020],
    [zSashInt, ySashOut + 0.046],         // TALL interior storm baffle (雨返し立上り 46mm)
    [zSashInt - 0.009, ySashOut + 0.046],
    [zSashInt - 0.009, yRailBase + 0.003],// inner shoulder
    [zTrackInt + 0.003, yRailBase + 0.003],
    [zTrackInt + 0.003, yRailRidge],      // INNER sliding track rail ridge (内障子レール)
    [zTrackInt - 0.003, yRailRidge],
    [zTrackInt - 0.003, yRailBase + 0.001],// middle drainage channel
    [zTrackExt + 0.003, yRailBase + 0.001],
    [zTrackExt + 0.003, yRailRidge - 0.003], // OUTER sliding track rail ridge (外障子レール, stepped 3mm lower for drainage!)
    [zTrackExt - 0.003, yRailRidge - 0.003],
    [zTrackExt - 0.003, yRailBase - 0.003], // exterior drainage trough
    [zSashExt + 0.007, yRailBase - 0.003],
    [zSashExt + 0.007, ySashOut + 0.029], // exterior weather lip
    [zSashExt, ySashOut + 0.029]
  ];
  const sillHolesZY = [
    [
      [zSashExt + 0.005, ySashOut + 0.004],
      [zTrackExt + 0.005, ySashOut + 0.004],
      [zTrackExt + 0.005, ySashOut + 0.014],
      [zSashExt + 0.005, ySashOut + 0.014]
    ],
    [
      [zTrackExt + 0.010, ySashOut + 0.004],
      [zSashInt - 0.014, ySashOut + 0.004],
      [zSashInt - 0.014, ySashOut + 0.017],
      [zTrackExt + 0.010, ySashOut + 0.017]
    ]
  ];
  gSash.add(extrudeAlongX(sillOuterPtsZY, sillHolesZY, xMin, xSashOut, alumMat));

  // Bright SUS304 Stainless Steel Rail Caps (SUSレールキャップ) snapped onto BOTH sliding rails!
  const susCapInt = new THREE.Mesh(new THREE.BoxGeometry(xSashOut - xMin, 0.0025, 0.007), susMat);
  susCapInt.position.set((xMin + xSashOut) / 2, yRailRidge + 0.001, zTrackInt);
  const susCapExt = new THREE.Mesh(new THREE.BoxGeometry(xSashOut - xMin, 0.0025, 0.007), susMat);
  susCapExt.position.set((xMin + xSashOut) / 2, yRailRidge - 0.002, zTrackExt);
  gSash.add(susCapInt, susCapExt);

  // Exterior Weep Holes / Drainage Caps (水抜き穴)
  for (const wx of [-0.46, -0.18]) {
    const weep = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.007, 0.004), sealMat);
    weep.position.set(wx, ySashOut + 0.012, zSashExt - 0.001);
    gSash.add(weep);
  }

  // 4b. AW Right Jamb Frame (竪枠 押出実断面: hollow multi-chamber + inner sash receiving pocket + EPDM bumper!)
  const jambOuterPtsXZ = [
    [xSashOut, zSashExt],
    [xSashOut, zSashInt],
    [xSashOut - 0.008, zSashInt],
    [xSashOut - 0.008, zSashInt - 0.010],
    [xSashOut - 0.022, zSashInt - 0.010],
    [xSashOut - 0.022, zSashInt],
    [xSashOut - frameW, zSashInt],
    [xSashOut - frameW, zTrackInt + 0.015],        // inner sash pocket lip
    [xSashOut - frameW + 0.016, zTrackInt + 0.015],// pocket inner wall
    [xSashOut - frameW + 0.016, zTrackInt - 0.015],// pocket outer wall
    [xSashOut - frameW, zTrackInt - 0.015],        // outer sash pocket lip
    [xSashOut - frameW, zSashExt]
  ];
  const jambHolesXZ = [
    [
      [xSashOut - 0.005, zSashExt + 0.005],
      [xSashOut - 0.022, zSashExt + 0.005],
      [xSashOut - 0.022, zTrackInt - 0.006],
      [xSashOut - 0.005, zTrackInt - 0.006]
    ],
    [
      [xSashOut - 0.005, zTrackInt + 0.002],
      [xSashOut - 0.022, zTrackInt + 0.002],
      [xSashOut - 0.022, zSashInt - 0.014],
      [xSashOut - 0.005, zSashInt - 0.014]
    ]
  ];
  gSash.add(extrudeAlongY(jambOuterPtsXZ, jambHolesXZ, ySashOut, yMax, alumMat));

  // Exterior 10×10mm Sealant + Foam Backer Rod
  const sealJamb = new THREE.Mesh(new THREE.BoxGeometry(0.010, (yMax - ySashOut) + 0.006, 0.010), sealMat);
  sealJamb.position.set(xSashOut + 0.005, (ySashOut - 0.006 + yMax) / 2, zRCExt - 0.005);
  const backerJamb = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, yMax - ySashOut, 8), backerMat);
  backerJamb.position.set(xSashOut + 0.005, (ySashOut + yMax) / 2, zRCExt + 0.005);
  const sealSill = new THREE.Mesh(new THREE.BoxGeometry((xSashOut + 0.010) - xMin, 0.008, 0.008), sealMat);
  sealSill.position.set((xMin + xSashOut + 0.010) / 2, ySashOut + 0.002, zSashExt - 0.004);
  gSash.add(sealJamb, backerJamb, sealSill);

  // 4c. Sliding Sash Bottom Rail (障子下框 凹形レール抱き込み断面 — TRUE Horizontal Sliding Engagement!)
  // Inverted U-skirts straddle the inner SUS rail (zTrackInt ± 0.0055m clear of rail ±0.0035m -> 2mm horizontal glide clearance!)
  const ySkirtBot = yRailBase + 0.005;   // +0.027m (hovers 2mm cleanly above sill shoulder!)
  const yPocketRoof = yRailCapTop + 0.020; // +0.058m (houses the φ18mm V-grooved SUS roller cleanly!)
  const yRailTop = yPocketRoof + 0.024;  // +0.082m
  const sashHalfW = 0.014;               // 28mm sliding sash thickness centered on zTrackInt
  const railOuterZY = [
    [zTrackInt - sashHalfW, ySkirtBot],            // outer skirt bottom
    [zTrackInt - 0.006, ySkirtBot],                // outer skirt inner lip (2.5mm clear of SUS rail!)
    [zTrackInt - 0.006, yPocketRoof],              // U-pocket outer wall
    [zTrackInt + 0.006, yPocketRoof],              // U-pocket roof
    [zTrackInt + 0.006, ySkirtBot],                // U-pocket inner wall
    [zTrackInt + sashHalfW, ySkirtBot],            // inner skirt bottom
    [zTrackInt + sashHalfW, yRailTop],             // inner face top
    [zTrackInt + 0.0105, yRailTop],
    [zTrackInt + 0.0105, yRailTop - 0.012],        // glazing pocket
    [zTrackInt - 0.0105, yRailTop - 0.012],
    [zTrackInt - 0.0105, yRailTop],
    [zTrackInt - sashHalfW, yRailTop]
  ];
  const railHoleZY = [[
    [zTrackInt - 0.010, yPocketRoof + 0.003],
    [zTrackInt + 0.010, yPocketRoof + 0.003],
    [zTrackInt + 0.010, yRailTop - 0.015],
    [zTrackInt - 0.010, yRailTop - 0.015]
  ]];
  const xSashRightEdge = xSashOut - frameW + 0.012; // Slides 12mm into jamb receiving pocket!
  gSash.add(extrudeAlongX(railOuterZY, railHoleZY, xMin, xSashRightEdge, alumLightMat));

  // Twin Mohair Pile Weatherstrips (モヘア気密材) along bottom skirts brushing sill shoulders!
  for (const mz of [zTrackInt - 0.010, zTrackInt + 0.010]) {
    const mohair = new THREE.Mesh(new THREE.BoxGeometry(xSashRightEdge - xMin, 0.004, 0.003), mohairMat);
    mohair.position.set((xMin + xSashRightEdge) / 2, ySkirtBot - 0.001, mz);
    gSash.add(mohair);
  }

  // Detailed Adjustable Sash Roller Assemblies (調整戸車ユニット × 2: Casing + V-Grooved SUS Wheel + Axle + Adjust Screw!)
  for (const rx of [xMin + 0.08, xSashRightEdge - 0.09]) {
    // Roller steel housing casing nested inside the U-pocket
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.019, 0.010), alumMat);
    housing.position.set(rx, yRailCapTop + 0.010, zTrackInt);
    // V-grooved SUS304 Roller Wheel (radius 9mm -> bottom at yRailCapTop = exact tangent contact with SUS rail!)
    const wheelL = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.0022, 16), susMat);
    wheelL.rotation.x = Math.PI / 2;
    wheelL.position.set(rx, yRailCapTop + 0.0085, zTrackInt - 0.0022);
    const wheelR = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.0022, 16), susMat);
    wheelR.rotation.x = Math.PI / 2;
    wheelR.position.set(rx, yRailCapTop + 0.0085, zTrackInt + 0.0022);
    const wheelGroove = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.0024, 16), anchorMat);
    wheelGroove.rotation.x = Math.PI / 2;
    wheelGroove.position.set(rx, yRailCapTop + 0.0085, zTrackInt);
    // Horizontal Stainless Axle Pin
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.013, 8), sealMat);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(rx, yRailCapTop + 0.0085, zTrackInt);
    // Height Adjustment Screw (上下調整ビス)
    const adjScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.016, 8), anchorMat);
    adjScrew.rotation.z = Math.PI / 2;
    adjScrew.position.set(rx + 0.028, yRailCapTop + 0.013, zTrackInt);
    gSash.add(housing, wheelL, wheelR, wheelGroove, axle, adjScrew);
  }

  // Right Sliding Sash Stile (障子竪框 押出中空断面) nesting cleanly into AW jamb receiving pocket!
  const xStileR = xSashRightEdge;
  const xStileL = xStileR - 0.042;
  const stileOuterXZ = [
    [xStileR, zTrackInt - sashHalfW],
    [xStileR, zTrackInt + sashHalfW],
    [xStileL, zTrackInt + sashHalfW],
    [xStileL, zTrackInt + 0.0105],
    [xStileL + 0.012, zTrackInt + 0.0105],
    [xStileL + 0.012, zTrackInt - 0.0105],
    [xStileL, zTrackInt - 0.0105],
    [xStileL, zTrackInt - sashHalfW]
  ];
  const stileHoleXZ = [[
    [xStileR - 0.005, zTrackInt - 0.010],
    [xStileR - 0.005, zTrackInt + 0.010],
    [xStileL + 0.016, zTrackInt + 0.010],
    [xStileL + 0.016, zTrackInt - 0.010]
  ]];
  gSash.add(extrudeAlongY(stileOuterXZ, stileHoleXZ, ySkirtBot, yMax, alumLightMat));

  // Jamb Pocket Air-Tightness Fin-Seal Weatherstrips + EPDM Cushion Bumper (戸当りクッションゴム)
  for (const wz of [zTrackInt - 0.0145, zTrackInt + 0.0145]) {
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.004, yMax - ySkirtBot, 0.0025), sealMat);
    ws.position.set(xSashOut - frameW + 0.003, (ySkirtBot + yMax) / 2, wz);
    gSash.add(ws);
  }
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.003, yMax - ySkirtBot, 0.012), sealMat);
  bumper.position.set(xSashRightEdge + 0.002, (ySkirtBot + yMax) / 2, zTrackInt);
  gSash.add(bumper);

  // 4d. Low-E Double Glazing (FL5 + A10 + FL5 = 20mm) centered cleanly on zTrackInt!
  const gX0 = xMin, gX1 = xStileL + 0.010;
  const gY0 = yRailTop - 0.010, gY1 = yMax;
  const gW = gX1 - gX0, gH = gY1 - gY0;
  const gXC = (gX0 + gX1) / 2, gYC = (gY0 + gY1) / 2;
  const paneExt = new THREE.Mesh(new THREE.BoxGeometry(gW, gH, 0.005), glassMat);
  paneExt.position.set(gXC, gYC, zTrackInt - 0.0075);
  const paneInt = new THREE.Mesh(new THREE.BoxGeometry(gW, gH, 0.005), glassMat);
  paneInt.position.set(gXC, gYC, zTrackInt + 0.0075);
  const spBot = new THREE.Mesh(new THREE.BoxGeometry(gW, 0.008, 0.010), lgsMat);
  spBot.position.set(gXC, gY0 + 0.004, zTrackInt);
  const spRight = new THREE.Mesh(new THREE.BoxGeometry(0.008, gH, 0.010), lgsMat);
  spRight.position.set(gX1 - 0.004, gYC, zTrackInt);
  const setBlk = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.005, 0.020), sealMat);
  setBlk.position.set(gX1 - 0.14, gY0 - 0.002, zTrackInt);
  for (const bz of [-0.0105, 0.0105]) {
    const beadB = new THREE.Mesh(new THREE.BoxGeometry(gW, 0.008, 0.0025), sealMat);
    beadB.position.set(gXC, yRailTop + 0.002, zTrackInt + bz);
    const beadR = new THREE.Mesh(new THREE.BoxGeometry(0.008, gH, 0.0025), sealMat);
    beadR.position.set(xStileL - 0.002, gYC, zTrackInt + bz);
    gSash.add(beadB, beadR);
  }
  gSash.add(paneExt, paneInt, spBot, spRight, setBlk);

  // -----------------------------------------------------------------------
  // 5. Interior Lining: Pattern 1 (RC Exposed Finish) vs Pattern 2 (Insul 20 Color 9 Gray + LGS-45 + PB12.5 + Trim)
  // -----------------------------------------------------------------------
  const gInt = new THREE.Group();
  if (!hasInteriorLGS) {
    const intShape = new THREE.Shape();
    intShape.moveTo(xMin, yMin);
    intShape.lineTo(xMax, yMin);
    intShape.lineTo(xMax, yMax);
    intShape.lineTo(xRCOpen, yMax);
    intShape.lineTo(xRCOpen, yRCOpen);
    intShape.lineTo(xMin, yRCOpen);
    intShape.closePath();
    const intGeom = new THREE.ExtrudeGeometry(intShape, { depth: 0.003, bevelEnabled: false });
    intGeom.translate(0, 0, zRCInt);
    const intSkin = new THREE.Mesh(intGeom, intPaintMat);
    intSkin.receiveShadow = true;
    gInt.add(intSkin);

    const revD = zRCInt - zSashInt;
    const revSill = new THREE.Mesh(new THREE.BoxGeometry(xRCOpen - xMin, 0.006, revD), intPaintMat);
    revSill.position.set((xMin + xRCOpen) / 2, yRCOpen + 0.003, zSashInt + revD / 2);
    const revJamb = new THREE.Mesh(new THREE.BoxGeometry(0.006, yMax - yRCOpen, revD), intPaintMat);
    revJamb.position.set(xRCOpen - 0.003, (yRCOpen + yMax) / 2, zSashInt + revD / 2);
    const intSealSill = new THREE.Mesh(new THREE.BoxGeometry(xSashOut - xMin, 0.008, 0.008), sealMat);
    intSealSill.position.set((xMin + xSashOut) / 2, ySashOut + 0.004, zSashInt + 0.004);
    const intSealJamb = new THREE.Mesh(new THREE.BoxGeometry(0.008, yMax - ySashOut, 0.008), sealMat);
    intSealJamb.position.set(xSashOut + 0.004, (ySashOut + yMax) / 2, zSashInt + 0.004);
    gInt.add(revSill, revJamb, intSealSill, intSealJamb);
  } else {
    const insShape = new THREE.Shape();
    insShape.moveTo(xMin, yMin);
    insShape.lineTo(xMax, yMin);
    insShape.lineTo(xMax, yMax);
    insShape.lineTo(xRCOpen, yMax);
    insShape.lineTo(xRCOpen, yRCOpen);
    insShape.lineTo(xMin, yRCOpen);
    insShape.closePath();
    const insGeom = new THREE.ExtrudeGeometry(insShape, { depth: 0.020, bevelEnabled: false });
    insGeom.translate(0, 0, zRCInt);
    gInt.add(new THREE.Mesh(insGeom, insulMat));

    const retD = zRCInt - (zSashInt + 0.014);
    const insRetSill = new THREE.Mesh(new THREE.BoxGeometry(xRCOpen - xMin, 0.020, retD), insulMat);
    insRetSill.position.set((xMin + xRCOpen) / 2, yRCOpen + 0.010, zSashInt + 0.014 + retD / 2);
    const insRetJamb = new THREE.Mesh(new THREE.BoxGeometry(0.020, yMax - (yRCOpen + 0.020), retD), insulMat);
    insRetJamb.position.set(xRCOpen - 0.010, (yRCOpen + 0.020 + yMax) / 2, zSashInt + 0.014 + retD / 2);
    gInt.add(insRetSill, insRetJamb);

    const lgsMidZ = (zLGSFront + zLGSBack) / 2;
    const lgsD = zLGSBack - zLGSFront;
    const botRun = new THREE.Mesh(new THREE.BoxGeometry(xMax - xMin, 0.032, lgsD), lgsMat);
    botRun.position.set((xMin + xMax) / 2, yMin + 0.016, lgsMidZ);
    const sillRun = new THREE.Mesh(new THREE.BoxGeometry(xRCOpen - xMin, 0.032, lgsD), lgsMat);
    sillRun.position.set((xMin + xRCOpen) / 2, ySashOut - 0.026, lgsMidZ);
    gInt.add(botRun, sillRun);

    function addLGSStud(sx, y0, y1) {
      const h = y1 - y0, yc = (y0 + y1) / 2;
      const web = new THREE.Mesh(new THREE.BoxGeometry(0.003, h, lgsD), lgsMat);
      web.position.set(sx - 0.0185, yc, lgsMidZ);
      const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.040, h, 0.003), lgsMat);
      f1.position.set(sx, yc, zLGSFront + 0.0015);
      const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.040, h, 0.003), lgsMat);
      f2.position.set(sx, yc, zLGSBack - 0.0015);
      gInt.add(web, f1, f2);
    }
    for (const sx of [xRCOpen + 0.022, xRCOpen + 0.318]) addLGSStud(sx, yMin + 0.032, yMax);
    for (const sx of [-0.52, -0.22]) addLGSStud(sx, yMin + 0.032, ySashOut - 0.042);

    for (const [bx, by] of [[xRCOpen + 0.022, 0.35], [xRCOpen + 0.318, 0.35], [-0.22, -0.22]]) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.030, zLGSFront - zRCInt), anchorMat);
      tie.position.set(bx, by, (zRCInt + zLGSFront) / 2);
      gInt.add(tie);
    }

    const pbShape = new THREE.Shape();
    pbShape.moveTo(xMin, yMin);
    pbShape.lineTo(0.28, yMin);
    pbShape.lineTo(0.28, yMax);
    pbShape.lineTo(xSashOut + 0.005, yMax);
    pbShape.lineTo(xSashOut + 0.005, ySashOut - 0.005);
    pbShape.lineTo(xMin, ySashOut - 0.005);
    pbShape.closePath();
    const pbGeom = new THREE.ExtrudeGeometry(pbShape, { depth: 0.0125, bevelEnabled: false });
    pbGeom.translate(0, 0, zLGSBack);
    const pbMesh = new THREE.Mesh(pbGeom, pbMat);
    pbMesh.receiveShadow = true;
    gInt.add(pbMesh);

    const zTrimFront = zSashInt - 0.008;
    const zTrimBack = zPBInt + 0.018;
    const trimD = zTrimBack - zTrimFront;
    const trimMidZ = (zTrimFront + zTrimBack) / 2;

    const sillCounter = new THREE.Mesh(new THREE.BoxGeometry(xSashOut + 0.045 - xMin, 0.012, trimD), woodTrimMat);
    sillCounter.position.set((xMin + xSashOut + 0.045) / 2, ySashOut + 0.014, trimMidZ);
    sillCounter.castShadow = sillCounter.receiveShadow = true;
    const sillApron = new THREE.Mesh(new THREE.BoxGeometry(xSashOut + 0.045 - xMin, 0.012, zTrimBack - zSashInt), woodTrimMat);
    sillApron.position.set((xMin + xSashOut + 0.045) / 2, ySashOut + 0.002, (zSashInt + zTrimBack) / 2);
    const jambTrim = new THREE.Mesh(new THREE.BoxGeometry(0.014, yMax - (ySashOut + 0.020), trimD - 0.008), woodTrimMat);
    jambTrim.position.set(xSashOut - 0.015, (ySashOut + 0.020 + yMax) / 2, trimMidZ - 0.004);
    jambTrim.castShadow = true;
    const jambCasing = new THREE.Mesh(new THREE.BoxGeometry(0.036, yMax - (ySashOut + 0.020), 0.010), woodTrimMat);
    jambCasing.position.set(xSashOut + 0.002, (ySashOut + 0.020 + yMax) / 2, zPBInt + 0.005);
    gInt.add(sillCounter, sillApron, jambTrim, jambCasing);
  }

  // Spatial Labels
  const lblExt = createPartLabelSprite('外部：ふかし20＋外下がり1/6アルミ水切り＋2本SUSレール', '#e0f2fe', '#0369a1');
  lblExt.position.set(-0.24, -0.18, zFukExt - 0.16);
  gExt.add(lblExt);
  const lblRC = createPartLabelSprite('RC200（8灰3本斜線・開口D16×2＋45°斜め補強＋U形筋）', '#f8fafc', '#0f172a');
  lblRC.position.set(0.32, 0.62, 0.0);
  gRC.add(lblRC);
  const lblSash = createPartLabelSprite('引違い障子下框（凹形レール抱込＋V溝SUS戸車＋モヘア）', '#fff7ed', '#c2410c');
  lblSash.position.set(-0.34, 0.16, zSashExt - 0.14);
  gSash.add(lblSash);
  const lblInt = createPartLabelSprite(
    hasInteriorLGS ? '内部：断熱20(9灰)＋LGS45＋PB12.5単面＋額縁溝差込' : '内部：RC200直仕上＋内周シール見切り',
    '#fef3c7', '#b45309'
  );
  lblInt.position.set(0.10, -0.22, hasInteriorLGS ? zPBInt + 0.16 : zRCInt + 0.16);
  gInt.add(lblInt);

  registerPart('rc-wall-rebar', gRC);
  registerPart('ext-fukashi', gExt);
  registerPart('sash-anchor-mortar', gPocket);
  registerPart('aw-sash-glass', gSash);
  registerPart('interior-lining', gInt);
  return null;
}


export function build2DSection({ model, spec }) {
  const mode = (spec && spec.mode) || 'rc200-fukashi20';
  const isLined = mode === 'rc200-insul-lgs-pb';
  const specTitle = isLined
    ? '② 外部ふかし20＋RC200＋吹付ウレタン断熱20＋LGS45＋PB12.5単面＋窓台額縁'
    : '① 外部ふかし20＋RC200（D13複配筋・開口補強D16）＋内壁RC直仕上';
  const k = 1.05, x0 = 330, y0 = 450;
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

  const liningSvg = isLined ? `
    <rect x="${px(200)}" y="${py(-25)}" width="${px(220) - px(200)}" height="${py(-260) - py(-25)}" fill="url(#insHatchE02)" stroke="#0f172a" stroke-width="1.1"/>
    <rect x="${px(225)}" y="${py(-25)}" width="${px(270) - px(225)}" height="${py(-260) - py(-25)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.4"/>
    <rect x="${px(270)}" y="${py(-25)}" width="${px(282.5) - px(270)}" height="${py(-260) - py(-25)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(120)}" y="${py(42)}" width="${px(295) - px(120)}" height="${py(18) - py(42)}" fill="#fde68a" stroke="#0f172a" stroke-width="1.4"/>
  ` : `<line x1="${px(200)}" y1="${py(0)}" x2="${px(200)}" y2="${py(-260)}" stroke="#0f172a" stroke-width="2.2"/>`;
  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 820" style="width:100%;height:100%;background:#ffffff;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;">
    <defs>
      <pattern id="rcHatchE02" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>
      <pattern id="insHatchE02" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#8a8a8a"/><path d="M0,0 L12,12 M12,0 L0,12" stroke="#000000" stroke-width="0.9"/></pattern>
    </defs>
    <rect x="16" y="16" width="1088" height="788" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <text x="36" y="45" font-size="16" font-weight="800" fill="#0f172a">E-02 AWサッシ × RC在来外壁 下枠納まり 縦断面詳細図（S=1/4）</text>
    <text x="36" y="64" font-size="11.5" fill="#475569">${specTitle}　｜　RC外露面＝実線・ふかし/トロ境界面＝破線</text>
    <rect x="90" y="96" width="84" height="26" rx="4" fill="#f1f5f9" stroke="#64748b" stroke-width="1"/>
    <text x="132" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">外　部</text>
    <rect x="660" y="96" width="84" height="26" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1"/>
    <text x="702" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">室　内</text>
    <rect x="${px(0)}" y="${py(0)}" width="${px(200) - px(0)}" height="${py(-260) - py(0)}" fill="url(#rcHatchE02)"/>
    <rect x="${px(-20)}" y="${py(0)}" width="${px(0) - px(-20)}" height="${py(-260) - py(0)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.6"/>
    <line x1="${px(0)}" y1="${py(0)}" x2="${px(0)}" y2="${py(-260)}" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="6,4"/>
    <line x1="${px(0)}" y1="${py(0)}" x2="${px(200)}" y2="${py(0)}" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="6,4"/>
    ${isLined ? `<line x1="${px(200)}" y1="${py(0)}" x2="${px(200)}" y2="${py(-260)}" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="6,4"/>` : ''}
    <line x1="${px(45)}" y1="${py(-35)}" x2="${px(45)}" y2="${py(-250)}" stroke="#b91c1c" stroke-width="1.4"/>
    <line x1="${px(155)}" y1="${py(-35)}" x2="${px(155)}" y2="${py(-250)}" stroke="#b91c1c" stroke-width="1.4"/>
    <circle cx="${px(45)}" cy="${py(-42)}" r="4" fill="#b91c1c"/>
    <circle cx="${px(155)}" cy="${py(-42)}" r="4" fill="#b91c1c"/>
    <rect x="${px(10)}" y="${py(25)}" width="${px(130) - px(10)}" height="${py(0) - py(25)}" fill="#cbd5e1" stroke="#475569" stroke-width="1.1"/>
    <line x1="${px(70)}" y1="${py(25)}" x2="${px(70)}" y2="${py(-35)}" stroke="#1e293b" stroke-width="2.2"/>
    <polyline points="${px(-48)},${py(-6)} ${px(-42)},${py(10)} ${px(20)},${py(22)} ${px(20)},${py(48)}" fill="none" stroke="#0f172a" stroke-width="2.4"/>
    <rect x="${px(12)}" y="${py(36)}" width="10" height="10" fill="#0f172a"/>
    <rect x="${px(22)}" y="${py(72)}" width="${px(122) - px(22)}" height="${py(25) - py(72)}" fill="#64748b" stroke="#0f172a" stroke-width="1.8"/>
    <rect x="${px(34)}" y="${py(62)}" width="${px(62) - px(34)}" height="${py(34) - py(62)}" fill="#ffffff" stroke="#0f172a" stroke-width="1.0"/>
    <rect x="${px(76)}" y="${py(62)}" width="${px(110) - px(76)}" height="${py(34) - py(62)}" fill="#ffffff" stroke="#0f172a" stroke-width="1.0"/>
    <rect x="${px(54)}" y="${py(280)}" width="7" height="${py(72) - py(280)}" fill="#bae6fd" stroke="#0284c7" stroke-width="1.2"/>
    <rect x="${px(74)}" y="${py(280)}" width="7" height="${py(72) - py(280)}" fill="#bae6fd" stroke="#0284c7" stroke-width="1.2"/>
    <rect x="${px(61)}" y="${py(82)}" width="13" height="10" fill="#1e293b"/>
    ${liningSvg}
    ${dimH(px(-20), px(0), py(-290), 'ふかし20', py(-260), py(-260))}
    ${dimH(px(0), px(200), py(-290), 'RC外壁 200', py(-260), py(-260))}
    ${isLined ? dimH(px(200), px(282.5), py(-290), '断熱20+LGS+PB', py(-260), py(-260)) : ''}
    ${dimV(210, py(25), py(0), 'トロ 25', px(-20), px(-20), 'left')}
    ${dimV(210, py(72), py(25), '下枠 47', px(22), px(22), 'left')}
    ${leader(px(70), py(190), px(340), py(240), 700, '複層ガラス（Low-E 6+A12+6）', 'セッティングブロック＋押縁ビード納まり')}
    ${leader(px(115), py(52), px(340), py(140), 700, 'AWアルミサッシ 多室中空押出下枠', '溶接アンカー固定＋防水トロ詰め t=25')}
    ${leader(px(-28), py(8), px(-110), py(95), 185, 'アルミ水切り（1/6勾配）', '外部ふかし t=20 ＋ シール')}
    ${leader(px(isLined ? 245 : 140), py(-120), px(360), py(-120), 700, isLined ? '断熱材 t=20＋LGS45＋PB12.5単面' : '室内側 RC直仕上（開口D16補強筋）', isLined ? '額縁溝差込み窓台納まり' : 'U形幅止め＋D13ダブル配筋')}
    <rect x="760" y="734" width="328" height="56" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
    <text x="774" y="756" font-size="11.5" font-weight="800" fill="#0f172a">LOD 400 LAB ｜ E-02 AWサッシ×RC外壁</text>
    <text x="774" y="776" font-size="10" fill="#475569">尺度：S=1/4　単位：mm　RC境界線ルール準拠</text>
  </svg>`;
}
