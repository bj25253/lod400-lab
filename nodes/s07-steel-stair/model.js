function createRCCutHatchMaterial(clipPlane, opts = {}) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (let i = -256; i < 512; i += 48) {
    for (const d of [0, 6, 12]) {
      ctx.beginPath(); ctx.moveTo(i + d, 0); ctx.lineTo(i + d + 256, 256); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeatX || 2, opts.repeatY || 2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.02, clippingPlanes: clipPlane ? [clipPlane] : [] });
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
  sp.scale.set(0.94, 0.145, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'mortar-tread';
  const isSawtooth = mode === 'sawtooth-stringer';
  const isChecker = mode === 'checker-plate';

  // Exact ergonomic stair geometry (1 unit = 1000mm = 1m)
  // 1FL ±0 to 2FL +3.000m (16 risers total, R = 0.1875m, T = 0.250m, 2R + T = 0.625m)
  // Mid-landing at +1,312.5mm: 7 risers (1F -> +1.3125m) + 9 risers (+1.3125m -> +3.000m)
  const R = 0.1875;
  const T = 0.250;
  const f1Risers = 7;
  const f2Risers = 9;
  const yMid = f1Risers * R;                // +1.3125m
  const y2FL = (f1Risers + f2Risers) * R;  // +3.0000m

  const xMidNose = 0.50;
  const xStartF1 = xMidNose - (f1Risers - 1) * T; // -1.00m
  const xTopNose = xMidNose - (f2Risers - 1) * T; // -1.50m
  const xLandEnd = xMidNose + 1.20;               // +1.70m
  const xTopEnd = xTopNose - 0.72;                // -2.22m

  // □-250×250×9 Steel Columns (Spacing = 1,500mm) + 120mm Clear Standoff to Inner Stringers
  const colW = 0.250;
  const colHalf = colW / 2;               // 0.125m
  const colClear = 0.120;                 // 120mm clearance (clears grout ±0.240, BP ±0.225, ribs ±0.220, diaphragms ±0.150!)
  const col2X = 0.5625;
  const col1X = -0.9375;
  const colH = 3.55;

  const chWebT = 0.012;                   // Channel [-250×90 web thickness
  const chFlgW = 0.090;                   // Channel flange width
  const chFlgT = 0.014;                   // Channel flange thickness
  const webThick = isSawtooth ? 0.022 : chWebT;
  const flightW = 1.10;                   // Clear stair width between stringer webs = 1,100mm

  // Inner stringer back face at Z = ±(0.125 + 0.120) = ±0.245m (ZERO clash with column, baseplate, grout, ribs, or diaphragms!)
  const zIn1 = colHalf + colClear;                    // +0.245m
  const zOut1 = zIn1 + webThick * 2 + flightW;        // +1.369m (or +1.389m sawtooth)
  const zIn2 = -(colHalf + colClear);                 // -0.245m
  const zOut2 = zIn2 - webThick * 2 - flightW;        // -1.369m
  const totalWidth = zOut1 - zOut2;

  // Mid-landing & 2FL H-250×125×6×9 sub-beam geometry
  const beamH = 0.250, beamB = 0.125, beamTw = 0.008, beamTf = 0.012;
  const xMidBeam = col2X;                             // +0.5625m
  const xMidBeamFront = xMidBeam - beamB / 2;         // +0.500m
  const xMidBeamBack = xMidBeam + beamB / 2;          // +0.625m
  const yMidBeamTop = yMid - 0.050;                   // +1.2625m
  const yMidBeamBot = yMidBeamTop - beamH;            // +1.0125m

  const xTopBeam = xTopNose - beamB / 2;              // -1.5625m
  const xTopBeamFront = xTopNose;                     // -1.500m
  const xTopBeamBack = xTopBeam - beamB / 2;          // -1.625m
  const yTopBeamTop = y2FL - 0.050;                   // +2.950m
  const yTopBeamBot = yTopBeamTop - beamH;            // +2.700m

  // Bearing / End-Plate thicknesses (for zero-overlap flush contact!)
  const endPlT = 0.012;
  const solePlT = 0.012;
  const floorBpT = 0.016;

  // Materials
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 3.0, repeatY: 1.5 });
  const rcMat = createSmartMaterial('concrete', 0x94a3b8, { roughness: 0.88, metalness: 0.02 });
  const gravelMat = createSmartMaterial('mortar', 0x78716c, { roughness: 0.95, metalness: 0.0 });
  const groutMat = createSmartMaterial('mortar', 0xb8b2a6, { roughness: 0.88, metalness: 0.0 });
  const rebarMat = createSmartMaterial('steel', 0xb91c1c, { roughness: 0.45, metalness: 0.65 });
  const colSteelMat = createSmartMaterial('steel', 0x475569, { roughness: 0.40, metalness: 0.74 });
  const landBeamMat = createSmartMaterial('steel', 0xeb820c, { roughness: 0.36, metalness: 0.68 });
  const stringerInMat = createSmartMaterial('steel', 0x0284c7, { roughness: 0.36, metalness: 0.70 });
  const stringerOutMat = createSmartMaterial('steel', 0x334155, { roughness: 0.40, metalness: 0.72 });
  const gussetMat = createSmartMaterial('steel', 0x1e293b, { roughness: 0.38, metalness: 0.78 });
  const treadSteelMat = createSmartMaterial('steel', 0x64748b, { roughness: 0.44, metalness: 0.66 });
  const mortarMat = createSmartMaterial('concrete', 0xcbd5e1, { roughness: 0.85, metalness: 0.02 });
  const nosingMat = createSmartMaterial('steel', 0xd97706, { roughness: 0.32, metalness: 0.80 });
  const railMat = createSmartMaterial('steel', 0xe2e8f0, { roughness: 0.28, metalness: 0.84 });
  const boltMat = createSmartMaterial('steel', 0x0f172a, { roughness: 0.30, metalness: 0.88 });
  const weldMat = createSmartMaterial('steel', 0xf59e0b, { roughness: 0.35, metalness: 0.82 });

  function addTube(group, p1, p2, radius, mat) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.001) return;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 12), mat);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    group.add(mesh);
  }

  function buildHBeamZ(group, xCenter, yTop, zMin, zMax, H, B, tw, tf, mat) {
    const len = zMax - zMin;
    const zMid = (zMin + zMax) / 2;
    const topF = new THREE.Mesh(new THREE.BoxGeometry(B, tf, len), mat);
    topF.position.set(xCenter, yTop - tf / 2, zMid);
    topF.castShadow = topF.receiveShadow = true;
    group.add(topF);
    const botF = new THREE.Mesh(new THREE.BoxGeometry(B, tf, len), mat);
    botF.position.set(xCenter, yTop - H + tf / 2, zMid);
    botF.castShadow = botF.receiveShadow = true;
    group.add(botF);
    const web = new THREE.Mesh(new THREE.BoxGeometry(tw, H - tf * 2, len), mat);
    web.position.set(xCenter, yTop - H / 2, zMid);
    web.castShadow = web.receiveShadow = true;
    group.add(web);
  }

  // True C-Channel along X (web on zFace, flanges pointing flangeDirZ)
  function buildCChannelX(group, xMin, xMax, yTop, H, B, tw, tf, zWebFace, flangeDirZ, mat) {
    const len = xMax - xMin;
    if (len <= 0.005) return;
    const xMid = (xMin + xMax) / 2;
    const web = new THREE.Mesh(new THREE.BoxGeometry(len, H, tw), mat);
    web.position.set(xMid, yTop - H / 2, zWebFace + flangeDirZ * (tw / 2));
    web.castShadow = web.receiveShadow = true;
    group.add(web);
    for (const fy of [yTop - tf / 2, yTop - H + tf / 2]) {
      const flg = new THREE.Mesh(new THREE.BoxGeometry(len, tf, B - tw), mat);
      flg.position.set(xMid, fy, zWebFace + flangeDirZ * (tw + (B - tw) / 2));
      flg.castShadow = flg.receiveShadow = true;
      group.add(flg);
    }
  }

  // True C-Channel along Z (web on xFace, flanges pointing flangeDirX)
  function buildCChannelZ(group, xWebFace, flangeDirX, yTop, H, B, tw, tf, zMin, zMax, mat) {
    const len = zMax - zMin;
    if (len <= 0.005) return;
    const zMid = (zMin + zMax) / 2;
    const web = new THREE.Mesh(new THREE.BoxGeometry(tw, H, len), mat);
    web.position.set(xWebFace + flangeDirX * (tw / 2), yTop - H / 2, zMid);
    web.castShadow = web.receiveShadow = true;
    group.add(web);
    for (const fy of [yTop - tf / 2, yTop - H + tf / 2]) {
      const flg = new THREE.Mesh(new THREE.BoxGeometry(B - tw, tf, len), mat);
      flg.position.set(xWebFace + flangeDirX * (tw + (B - tw) / 2), fy, zMid);
      flg.castShadow = flg.receiveShadow = true;
      group.add(flg);
    }
  }

  // Hex Bolt with Washer + Nut (axis = 'x' | 'y' | 'z')
  function addHexBolt(group, x, y, z, axis, span, r = 0.010) {
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r * 0.65, span, 6), boltMat);
    const head1 = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.012, 6), boltMat);
    const head2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.012, 6), boltMat);
    const off = span / 2;
    if (axis === 'z') {
      shank.rotation.x = head1.rotation.x = head2.rotation.x = Math.PI / 2;
      shank.position.set(x, y, z);
      head1.position.set(x, y, z + off);
      head2.position.set(x, y, z - off);
    } else if (axis === 'x') {
      shank.rotation.z = head1.rotation.z = head2.rotation.z = Math.PI / 2;
      shank.position.set(x, y, z);
      head1.position.set(x + off, y, z);
      head2.position.set(x - off, y, z);
    } else {
      shank.position.set(x, y, z);
      head1.position.set(x, y + off, z);
      head2.position.set(x, y - off, z);
    }
    group.add(shank, head1, head2);
  }

  // Split H-Beam Web Stiffeners (Left & Right halves avoiding overlap with beam web!)
  function addSplitHBeamStiffener(group, xBeamCenter, yBeamTop, zPos) {
    const halfW = (beamB - beamTw) / 2 - 0.002;
    const hClear = beamH - beamTf * 2 - 0.002;
    for (const sgn of [-1, 1]) {
      const stiff = new THREE.Mesh(new THREE.BoxGeometry(halfW, hClear, 0.010), gussetMat);
      stiff.position.set(xBeamCenter + sgn * (beamTw / 2 + halfW / 2), yBeamTop - beamH / 2, zPos);
      group.add(stiff);
    }
  }

  // Helper: Extrude a 2D polygon shape as a true C-Channel ([-250×90 web + top/bottom flanges) or PL-22 sawtooth plate
  function addChannelFromPoints(group, topPts, botPts, zWebFace, flangeDirZ, mat) {
    const webShape = new THREE.Shape();
    webShape.moveTo(topPts[0][0], topPts[0][1]);
    for (let i = 1; i < topPts.length; i++) webShape.lineTo(topPts[i][0], topPts[i][1]);
    for (let i = botPts.length - 1; i >= 0; i--) webShape.lineTo(botPts[i][0], botPts[i][1]);
    webShape.closePath();

    const webGeom = new THREE.ExtrudeGeometry(webShape, { depth: webThick, bevelEnabled: false });
    webGeom.translate(0, 0, flangeDirZ > 0 ? zWebFace : zWebFace - webThick);
    const webMesh = new THREE.Mesh(webGeom, mat);
    webMesh.castShadow = webMesh.receiveShadow = true;
    group.add(webMesh);

    if (isSawtooth) return;

    // Top & Bottom C-Channel flanges extruded ONLY past the web (zero overlap with web!)
    const flgProj = chFlgW - webThick;
    function buildFlangeBand(pts, offsetSign) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 0.005) continue;
        const nx = (-dy / len) * offsetSign;
        const ny = (dx / len) * offsetSign;
        const fShape = new THREE.Shape();
        fShape.moveTo(x1, y1);
        fShape.lineTo(x2, y2);
        fShape.lineTo(x2 + nx * chFlgT, y2 + ny * chFlgT);
        fShape.lineTo(x1 + nx * chFlgT, y1 + ny * chFlgT);
        fShape.closePath();
        const fGeom = new THREE.ExtrudeGeometry(fShape, { depth: flgProj, bevelEnabled: false });
        fGeom.translate(0, 0, flangeDirZ > 0 ? zWebFace + webThick : zWebFace - chFlgW);
        const fm = new THREE.Mesh(fGeom, mat);
        fm.castShadow = fm.receiveShadow = true;
        group.add(fm);
      }
    }
    buildFlangeBand(topPts, -1);
    buildFlangeBand(botPts, 1);
  }

  // Flight 1 Mitered Stringer:
  // Bottom sits flush ON TOP of 1F PL-16 floor baseplate (Y = floorBpT = +0.016m)
  // Top plumb cut stops flush against PL-12 end-plate (X = xMidBeamFront - endPlT = +0.488m)
  function buildFlight1Stringer(group, zWebFace, flangeDirZ, mat) {
    const m = R / T; // 0.75
    const xEnd = xMidBeamFront - endPlT;   // +0.488m (flush against end-plate!)
    const yTopAtBeam = yMidBeamTop + 0.04;
    const yBotAtBeam = yMidBeamBot;
    const xBotFloor = xEnd - (yBotAtBeam - floorBpT) / m;
    const xToe = xStartF1 - 0.06;          // -1.06m
    const yTopToe = Math.max(0.20, yTopAtBeam - m * (xEnd - xToe));

    let topPts;
    if (!isSawtooth) {
      topPts = [[xToe, yTopToe], [xEnd, yTopAtBeam]];
    } else {
      topPts = [[xStartF1, floorBpT]];
      for (let i = 0; i < f1Risers; i++) {
        const sx = xStartF1 + i * T;
        const sy = (i + 1) * R;
        topPts.push([sx, sy]);
        if (i < f1Risers - 1) topPts.push([sx + T, sy]);
      }
      topPts.push([xEnd, yTopAtBeam]);
    }
    const botPts = [
      [xToe, floorBpT],
      [xBotFloor, floorBpT],
      [xEnd, yBotAtBeam]
    ];
    addChannelFromPoints(group, topPts, botPts, zWebFace, flangeDirZ, mat);
  }

  // Flight 2 Mitered Stringer:
  // Bottom sits flush ON TOP of PL-12 bearing sole plate (Y = yMidBeamTop + solePlT = +1.2745m)
  // Top plumb cut stops flush against 2FL PL-12 end-plate (X = xTopBeamFront + endPlT = -1.488m)
  function buildFlight2Stringer(group, zWebFace, flangeDirZ, mat) {
    const m = R / T; // 0.75 (going -X)
    const xEnd2FL = xTopBeamFront + endPlT; // -1.488m
    const ySeat = yMidBeamTop + solePlT;    // +1.2745m (flush on top of sole plate!)
    const yTopAt2FL = yTopBeamTop + 0.04;
    const yBotAt2FL = yTopBeamBot;
    const xBotSeat = xEnd2FL + (yBotAt2FL - ySeat) / m;
    const yTopAtBack = yTopAt2FL - m * (xMidBeamBack - xEnd2FL);
    const yTopSeatBack = Math.max(ySeat + 0.14, yTopAtBack);

    let topPts;
    if (!isSawtooth) {
      topPts = [[xEnd2FL, yTopAt2FL], [xMidBeamBack, yTopSeatBack]];
    } else {
      topPts = [[xEnd2FL, yTopAt2FL]];
      for (let i = f2Risers - 1; i >= 0; i--) {
        const sx = xMidNose - i * T;
        const sy = yMid + (i + 1) * R;
        if (i < f2Risers - 1) topPts.push([sx - T, sy]);
        topPts.push([sx, sy]);
      }
      topPts.push([xMidBeamBack, ySeat + 0.12]);
    }
    const botPts = [
      [xEnd2FL, yBotAt2FL],
      [xBotSeat, ySeat],
      [xMidBeamBack, ySeat]
    ];
    addChannelFromPoints(group, topPts, botPts, zWebFace, flangeDirZ, mat);
  }

  // Flight 1 / 2FL Plumb End-Plate Anchor (Zero overlap: sits flush between stringer end & H-beam flange face!)
  function addPlumbBeamAnchor(group, xBeamFace, yBeamTop, zWebFace, flangeDirZ, sideSignX) {
    const zMid = zWebFace + flangeDirZ * (chFlgW / 2);
    const endPl = new THREE.Mesh(new THREE.BoxGeometry(endPlT, 0.22, chFlgW + 0.012), gussetMat);
    endPl.position.set(xBeamFace + sideSignX * (endPlT / 2), yBeamTop - 0.125, zMid);
    group.add(endPl);
    // Shear clip angle L-75×75 welded to stringer web inside face
    const zClip = zWebFace + flangeDirZ * (webThick + 0.007);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.19, 0.012), gussetMat);
    clip.position.set(xBeamFace + sideSignX * (endPlT + 0.0375), yBeamTop - 0.125, zClip);
    group.add(clip);
    // 3-M20 HTB bolts through end-plate & H-beam flange
    for (let i = 0; i < 3; i++) {
      const by = yBeamTop - 0.185 + i * 0.060;
      addHexBolt(group, xBeamFace + sideSignX * 0.002, by, zMid + 0.026, 'x', 0.036, 0.010);
      addHexBolt(group, xBeamFace + sideSignX * 0.002, by, zMid - 0.026, 'x', 0.036, 0.010);
    }
    // Split H-beam internal web stiffener PL-10 directly behind anchor
    const xBeamCenter = xBeamFace - sideSignX * (beamB / 2);
    addSplitHBeamStiffener(group, xBeamCenter, yBeamTop, zMid);
  }

  // Flight 2 Top-of-H-Beam Bearing Sole Plate (Zero overlap: sits between H-250 top flange & stringer bottom seat!)
  function addTopFlangeSeatAnchor(group, xBeamCenter, yBeamTop, zWebFace, flangeDirZ) {
    const zMid = zWebFace + flangeDirZ * (chFlgW / 2);
    const solePl = new THREE.Mesh(new THREE.BoxGeometry(beamB, solePlT, chFlgW + 0.030), gussetMat);
    solePl.position.set(xBeamCenter, yBeamTop + solePlT / 2, zMid);
    group.add(solePl);
    // 4-M20 Bolts clamping sole plate to H-250 top flange (positioned clear of channel web)
    for (const bx of [-0.038, 0.038]) {
      for (const bz of [-0.044, 0.044]) {
        addHexBolt(group, xBeamCenter + bx, yBeamTop + 0.004, zMid + bz, 'y', 0.042, 0.009);
      }
    }
    // Split H-beam internal web stiffener directly under bearing seat
    addSplitHBeamStiffener(group, xBeamCenter, yBeamTop, zMid);
  }

  // Column-to-Inner-Stringer Standoff Gusset Bracket (Bridges the 120mm clearance gap cleanly!)
  function addColumnStandoffBracket(group, cx, cy, colSideSign) {
    const zColFace = colSideSign * colHalf;
    const zStrBack = colSideSign * (colHalf + colClear);
    const zMidGap = (zColFace + zStrBack) / 2;
    // Column-side mounting plate PL-12
    const colPl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.012), gussetMat);
    colPl.position.set(cx, cy, zColFace + colSideSign * 0.006);
    group.add(colPl);
    // Vertical fillet weld beads on column plate
    for (const wx of [-0.092, 0.092]) {
      const wb = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.17, 0.006), weldMat);
      wb.position.set(cx + wx, cy, zColFace + colSideSign * 0.003);
      group.add(wb);
    }
    // Two horizontal standoff ribs PL-12 spanning the 120mm clearance (flush between colPl and stringerPl)
    const spanZ = colClear - 0.024;
    for (const ry of [-0.055, 0.055]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, spanZ), gussetMat);
      rib.position.set(cx, cy + ry, zMidGap);
      group.add(rib);
    }
    // Central vertical stiffener web PL-12 inside standoff bracket (creates rigid H-section standoff!)
    const cWeb = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.10, spanZ), gussetMat);
    cWeb.position.set(cx, cy, zMidGap);
    group.add(cWeb);
    // Stringer-side bolted flange plate PL-12 flush against inner stringer back face
    const strPl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.012), gussetMat);
    strPl.position.set(cx, cy, zStrBack - colSideSign * 0.006);
    group.add(strPl);
    // 4-M16 HTB bolts through strPl + stringer web
    for (const bx of [-0.055, 0.055]) {
      for (const by of [-0.055, 0.055]) {
        addHexBolt(group, cx + bx, cy + by, zStrBack + colSideSign * 0.002, 'z', 0.038, 0.009);
      }
    }
  }

  // -----------------------------------------------------------------------
  // 1. 1F 土間コン (t=150 + 捨てコン + 砕石) & 基礎RC小梁 (FB-350×600 + D19 + D10 Stirrups)
  // -----------------------------------------------------------------------
  const gFound = new THREE.Group();
  const slabLen = 4.75;
  const slabWid = 3.55;

  const domaSlab = new THREE.Mesh(new THREE.BoxGeometry(slabLen, 0.15, slabWid), [rcCutMat, rcCutMat, rcMat, rcMat, rcCutMat, rcCutMat]);
  domaSlab.position.set(-0.20, -0.075, 0);
  domaSlab.receiveShadow = true;
  gFound.add(domaSlab);

  const fbBeam = new THREE.Mesh(new THREE.BoxGeometry(slabLen - 0.10, 0.60, 0.35), [rcCutMat, rcCutMat, rcMat, rcMat, rcMat, rcMat]);
  fbBeam.position.set(-0.20, -0.45, 0);
  fbBeam.castShadow = fbBeam.receiveShadow = true;
  gFound.add(fbBeam);

  // Longitudinal D19 main bars
  for (const rz of [-0.11, 0, 0.11]) {
    for (const ry of [-0.21, -0.68]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, slabLen - 0.02, 8), rebarMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(-0.20, ry, rz);
      gFound.add(bar);
    }
  }
  // Exposed D10 stirrups at the cut ends of FB-350×600
  for (const sx of [-2.42, 2.02]) {
    const topS = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.010, 0.24), rebarMat);
    topS.position.set(sx, -0.20, 0);
    const botS = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.010, 0.24), rebarMat);
    botS.position.set(sx, -0.69, 0);
    gFound.add(topS, botS);
    for (const sz of [-0.12, 0.12]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.50, 0.010), rebarMat);
      leg.position.set(sx, -0.445, sz);
      gFound.add(leg);
    }
  }

  const suteCon = new THREE.Mesh(new THREE.BoxGeometry(slabLen - 0.05, 0.05, 0.56), groutMat);
  suteCon.position.set(-0.20, -0.775, 0);
  gFound.add(suteCon);
  const gravel = new THREE.Mesh(new THREE.BoxGeometry(slabLen, 0.10, 0.72), gravelMat);
  gravel.position.set(-0.20, -0.85, 0);
  gFound.add(gravel);

  // -----------------------------------------------------------------------
  // 2. Two □-250×250×9 Steel Columns (Spacing = 1,500mm) + Ribbed Baseplates + Diaphragms
  // -----------------------------------------------------------------------
  const gCols = new THREE.Group();
  for (const cx of [col1X, col2X]) {
    const grout = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.48), groutMat);
    grout.position.set(cx, 0.015, 0);
    gCols.add(grout);

    const bp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.025, 0.45), colSteelMat);
    bp.position.set(cx, 0.0425, 0);
    bp.castShadow = true;
    gCols.add(bp);

    // 8 Triangular Stiffener Ribs PL-12 (clear of Z = ±0.245m!)
    const ribShape = new THREE.Shape();
    ribShape.moveTo(0, 0); ribShape.lineTo(0.095, 0); ribShape.lineTo(0, 0.14); ribShape.closePath();
    const ribGeom = new THREE.ExtrudeGeometry(ribShape, { depth: 0.012, bevelEnabled: false });
    for (const [rx, rz, rotY] of [
      [colHalf, -0.07, 0], [colHalf, 0.06, 0],
      [-colHalf, -0.07, Math.PI], [-colHalf, 0.06, Math.PI],
      [-0.07, colHalf, -Math.PI / 2], [0.06, colHalf, -Math.PI / 2],
      [-0.07, -colHalf, Math.PI / 2], [0.06, -colHalf, Math.PI / 2]
    ]) {
      const rib = new THREE.Mesh(ribGeom, gussetMat);
      rib.position.set(cx + rx, 0.055, rz);
      rib.rotation.y = rotY;
      gCols.add(rib);
    }

    // 4-M24 Anchor Bolts with washers, double nuts & embedded rod into RC beam
    for (const bx of [-0.175, 0.175]) {
      for (const bz of [-0.175, 0.175]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 8), boltMat);
        bolt.position.set(cx + bx, 0.072, bz);
        gCols.add(bolt);
        const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 12), railMat);
        washer.position.set(cx + bx, 0.058, bz);
        gCols.add(washer);
        const nut1 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 6), boltMat);
        nut1.position.set(cx + bx, 0.072, bz);
        gCols.add(nut1);
        const nut2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.015, 6), boltMat);
        nut2.position.set(cx + bx, 0.092, bz);
        gCols.add(nut2);
      }
    }

    const colMesh = new THREE.Mesh(new THREE.BoxGeometry(colW, colH, colW), colSteelMat);
    colMesh.position.set(cx, 0.055 + colH / 2, 0);
    colMesh.castShadow = colMesh.receiveShadow = true;
    gCols.add(colMesh);

    // Through-diaphragms at Mid-Landing H-beam level on Col 2 (Z = ±0.150m, 95mm clear of inner stringers!)
    if (cx === col2X) {
      for (const yD of [yMidBeamTop - beamTf / 2, yMidBeamBot + beamTf / 2]) {
        const dia = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.05, 0.014, colW + 0.05), gussetMat);
        dia.position.set(cx, yD, 0);
        gCols.add(dia);
      }
    }
  }

  // -----------------------------------------------------------------------
  // 3. Dedicated Landing Sub-Beam H-250×125×6×9 (踊り場+1,312.5直下 & 2FL+3,000直下)
  // -----------------------------------------------------------------------
  const gLandBeam = new THREE.Group();
  // Mid-landing H-250 beams start flush outside Column 2 faces (±0.125m) to outer stringer edges
  buildHBeamZ(gLandBeam, xMidBeam, yMidBeamTop, colHalf, zOut1, beamH, beamB, beamTw, beamTf, landBeamMat);
  buildHBeamZ(gLandBeam, xMidBeam, yMidBeamTop, zOut2, -colHalf, beamH, beamB, beamTw, beamTf, landBeamMat);

  // Column-2-to-Mid-Landing-Beam Splice Gusset Plates & 4-M20 HTB (neatly inside 120mm clearance zone!)
  for (const sgn of [1, -1]) {
    const gPl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.21, 0.095), gussetMat);
    gPl.position.set(xMidBeam + beamTw / 2 + 0.006, yMidBeamTop - 0.125, sgn * (colHalf + 0.048));
    gLandBeam.add(gPl);
    for (let i = 0; i < 4; i++) {
      addHexBolt(gLandBeam, xMidBeam + 0.004, yMidBeamTop - 0.192 + i * 0.045, sgn * (colHalf + 0.068), 'x', 0.036, 0.009);
    }
  }

  // 2FL Upper Landing Sub-Beam H-250×125 cleanly aligned between zOut2 and zIn2
  buildHBeamZ(gLandBeam, xTopBeam, yTopBeamTop, zOut2, zIn2, beamH, beamB, beamTw, beamTf, landBeamMat);

  // -----------------------------------------------------------------------
  // 4. Inner Stringers (120mm Column Clearance + Standoff Brackets + Mitered H-Beam Anchors)
  // -----------------------------------------------------------------------
  const gInner = new THREE.Group();
  buildFlight1Stringer(gInner, zIn1, 1, stringerInMat);
  buildFlight2Stringer(gInner, zIn2, -1, stringerInMat);

  // Flight 1 inner -> Plumb end-plate anchor into Mid-Landing H-250 Beam
  addPlumbBeamAnchor(gInner, xMidBeamFront, yMidBeamTop, zIn1, 1, -1);
  // Flight 2 inner -> Bearing sole-plate anchor on top flange of Mid-Landing H-250 Beam
  addTopFlangeSeatAnchor(gInner, xMidBeam, yMidBeamTop, zIn2, -1);
  // Flight 2 inner top -> Plumb end-plate anchor into 2FL H-250 Beam
  addPlumbBeamAnchor(gInner, xTopBeamFront, yTopBeamTop, zIn2, -1, 1);

  // Standoff Gusset Brackets bridging the 120mm clearance between □-250 Columns and Inner Stringers!
  // Flight 1 @ Col 1 (Y=0.22m, above 195mm baseplate ribs!)
  addColumnStandoffBracket(gInner, col1X, 0.22, 1);
  // Flight 2 @ Col 2 (Y=1.39m, cleanly above Mid-Landing H-250 top diaphragm!)
  addColumnStandoffBracket(gInner, col2X, yMidBeamTop + 0.125, -1);
  // Flight 2 @ Col 1 (Y=2.42m, centered on Flight 2 inner stringer web!)
  addColumnStandoffBracket(gInner, col1X, 2.42, -1);

  // 1F Floor Anchor Baseplate PL-260×150×16 + 4-M16 Bolts (flush under Flight 1 inner stringer seat Y=0.016!)
  const bpIn1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, floorBpT, 0.16), gussetMat);
  bpIn1.position.set(xStartF1 + 0.06, floorBpT / 2, zIn1 + chFlgW / 2 + 0.015);
  gInner.add(bpIn1);
  for (const bx of [-0.095, 0.095]) {
    for (const bz of [-0.055, 0.055]) {
      addHexBolt(gInner, xStartF1 + 0.06 + bx, floorBpT + 0.012, zIn1 + chFlgW / 2 + 0.015 + bz, 'y', 0.028, 0.008);
    }
  }

  // -----------------------------------------------------------------------
  // 5. Outer Stringers (Mitered Anchors) + True C-Channel Landing Frame & C-100 Sub-Joists
  // -----------------------------------------------------------------------
  const gOuter = new THREE.Group();
  buildFlight1Stringer(gOuter, zOut1, -1, stringerOutMat);
  buildFlight2Stringer(gOuter, zOut2, 1, stringerOutMat);

  addPlumbBeamAnchor(gOuter, xMidBeamFront, yMidBeamTop, zOut1, -1, -1);
  addTopFlangeSeatAnchor(gOuter, xMidBeam, yMidBeamTop, zOut2, 1);
  addPlumbBeamAnchor(gOuter, xTopBeamFront, yTopBeamTop, zOut2, 1, 1);

  // 1F Floor Anchor Baseplate PL-280×180×16 + 4-M16 Bolts (flush under Flight 1 outer stringer seat Y=0.016!)
  const bpOut1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, floorBpT, 0.18), gussetMat);
  bpOut1.position.set(xStartF1 + 0.06, floorBpT / 2, zOut1 - chFlgW / 2 - 0.015);
  gOuter.add(bpOut1);
  for (const bx of [-0.095, 0.095]) {
    for (const bz of [-0.062, 0.062]) {
      addHexBolt(gOuter, xStartF1 + 0.06 + bx, floorBpT + 0.012, zOut1 - chFlgW / 2 - 0.015 + bz, 'y', 0.028, 0.008);
    }
  }

  // Mid-Landing True C-Channel Perimeter Frame [-250×90] (Trimmed cleanly at rear corners — ZERO overlap!)
  buildCChannelZ(gOuter, xLandEnd, -1, yMidBeamTop, 0.25, 0.09, chWebT, chFlgT, zOut2, zOut1, stringerOutMat);
  buildCChannelX(gOuter, xMidBeamBack, xLandEnd - 0.09, yMidBeamTop, 0.25, 0.09, chWebT, chFlgT, zOut1, -1, stringerOutMat);
  buildCChannelX(gOuter, xMidBeamBack, xLandEnd - 0.09, yMidBeamTop, 0.25, 0.09, chWebT, chFlgT, zOut2, 1, stringerOutMat);

  // Mid-Landing Floor Sub-Joists (C-100×50 @420) trimmed cleanly between H-250 back face & rear C-250 flange
  const joistX0 = xMidBeamBack + 0.004;
  const joistX1 = xLandEnd - 0.092;
  const joistLen = joistX1 - joistX0;
  for (let zJ = zOut2 + 0.42; zJ <= zOut1 - 0.36; zJ += 0.42) {
    if (Math.abs(zJ) < colHalf + 0.06) continue; // Keep clear of Column 2!
    const joist = new THREE.Mesh(new THREE.BoxGeometry(joistLen, 0.10, 0.05), colSteelMat);
    joist.position.set((joistX0 + joistX1) / 2, yMidBeamTop - 0.055, zJ);
    gOuter.add(joist);
    // Joist end hanger clips L-50×50
    for (const hx of [joistX0 + 0.012, joistX1 - 0.012]) {
      const hClip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.09, 0.065), gussetMat);
      hClip.position.set(hx, yMidBeamTop - 0.055, zJ);
      gOuter.add(hClip);
    }
  }

  // Upper 2FL Landing Stub True C-Channels [-250×90]
  buildCChannelX(gOuter, xTopEnd, xTopBeamBack, yTopBeamTop, 0.25, 0.09, chWebT, chFlgT, zOut2, 1, stringerOutMat);
  buildCChannelX(gOuter, xTopEnd, xTopBeamBack, yTopBeamTop, 0.25, 0.09, chWebT, chFlgT, zIn2, -1, stringerOutMat);

  // -----------------------------------------------------------------------
  // 6. Treads, True L-40 Two-Leg Cleats, Non-Slip Nosings & Notched Landings (7 + 9 = 16 risers)
  // -----------------------------------------------------------------------
  const gTreads = new THREE.Group();

  function buildFlightSteps(x0, y0, dirX, risers, zMin, zMax) {
    const zCenter = (zMin + zMax) / 2;
    const w = zMax - zMin;
    for (let i = 0; i < risers; i++) {
      const yStepTop = y0 + (i + 1) * R;
      const xRiser = x0 + dirX * i * T;
      const xTreadMid = xRiser + dirX * (T / 2);

      if (!isChecker) {
        const riser = new THREE.Mesh(new THREE.BoxGeometry(0.010, R, w), treadSteelMat);
        riser.position.set(xRiser, yStepTop - R / 2, zCenter);
        riser.castShadow = true;
        gTreads.add(riser);
      }

      if (i < risers - 1) {
        // True two-leg L-40×40×5 cleats welded directly to inside face of stringer webs!
        const yUnder = yStepTop - (isChecker ? 0.014 : 0.040);
        for (const [zSide, inDir] of [[zMin, 1], [zMax, -1]]) {
          const vLeg = new THREE.Mesh(new THREE.BoxGeometry(T - 0.03, 0.040, 0.006), gussetMat);
          vLeg.position.set(xTreadMid, yUnder - 0.020, zSide + inDir * 0.003);
          const hLeg = new THREE.Mesh(new THREE.BoxGeometry(T - 0.03, 0.006, 0.036), gussetMat);
          hLeg.position.set(xTreadMid, yUnder - 0.003, zSide + inDir * 0.021);
          gTreads.add(vLeg, hLeg);
        }

        if (isChecker) {
          const plate = new THREE.Mesh(new THREE.BoxGeometry(T + 0.018, 0.014, w), treadSteelMat);
          plate.position.set(xTreadMid, yStepTop - 0.007, zCenter);
          plate.castShadow = plate.receiveShadow = true;
          gTreads.add(plate);
        } else {
          const pan = new THREE.Mesh(new THREE.BoxGeometry(T - 0.010, 0.010, w), treadSteelMat);
          pan.position.set(xTreadMid, yStepTop - 0.035, zCenter);
          gTreads.add(pan);
          const mort = new THREE.Mesh(new THREE.BoxGeometry(T - 0.016, 0.030, w - 0.008), mortarMat);
          mort.position.set(xTreadMid, yStepTop - 0.015, zCenter);
          mort.receiveShadow = true;
          gTreads.add(mort);
          const nose = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.009, w - 0.016), nosingMat);
          nose.position.set(xRiser + dirX * 0.016, yStepTop + 0.002, zCenter);
          gTreads.add(nose);
        }
      }
    }
  }

  // Treads span cleanly between the interior web faces of inner & outer stringers (zero floating gap!)
  buildFlightSteps(xStartF1, 0, 1, f1Risers, zIn1 + webThick + 0.002, zOut1 - webThick - 0.002);
  buildFlightSteps(xMidNose, yMid, -1, f2Risers, zOut2 + webThick + 0.002, zIn2 - webThick - 0.002);

  // Mid-Landing Deck (+1.3125m): Segmented cleanly to NOTCH around Column 2 AND Flight 2 stringer seats (ZERO clash!)
  const deckMat = isChecker ? treadSteelMat : mortarMat;
  const col2Back = col2X + colHalf + 0.012; // +0.6995m
  // 6a. Rear full-width landing deck behind Column 2 (X = col2Back -> xLandEnd - chWebT)
  const rearDeckLen = (xLandEnd - chWebT) - col2Back;
  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(rearDeckLen, 0.05, totalWidth - chWebT * 2), deckMat);
  rearDeck.position.set(col2Back + rearDeckLen / 2, yMid - 0.025, 0);
  rearDeck.receiveShadow = true;
  gTreads.add(rearDeck);
  // 6b. Front-right landing deck strip (Flight 1 arrival side, Z = colHalf + 0.012 -> zOut1 - chWebT, X = xMidNose -> col2Back)
  const f1StripLen = col2Back - xMidNose;
  const f1StripZ0 = colHalf + 0.012;
  const f1StripZ1 = zOut1 - chWebT;
  const f1DeckStrip = new THREE.Mesh(new THREE.BoxGeometry(f1StripLen, 0.05, f1StripZ1 - f1StripZ0), deckMat);
  f1DeckStrip.position.set(xMidNose + f1StripLen / 2, yMid - 0.025, (f1StripZ0 + f1StripZ1) / 2);
  f1DeckStrip.receiveShadow = true;
  gTreads.add(f1DeckStrip);
  // 6c. Front-left landing deck strip (Flight 2 departure clear width, between Flight 2 stringer flanges!)
  const f2StripZ0 = zOut2 + chFlgW + 0.004;
  const f2StripZ1 = zIn2 - chFlgW - 0.004;
  const f2DeckStrip = new THREE.Mesh(new THREE.BoxGeometry(f1StripLen, 0.05, f2StripZ1 - f2StripZ0), deckMat);
  f2DeckStrip.position.set(xMidNose + f1StripLen / 2, yMid - 0.025, (f2StripZ0 + f2StripZ1) / 2);
  f2DeckStrip.receiveShadow = true;
  gTreads.add(f2DeckStrip);
  // 6d. Small infill strip between Column 2 left face and Flight 2 inner stringer back face (X = xMidBeamBack -> col2Back)
  const gapFillLen = col2Back - xMidBeamBack;
  const gapFillZ0 = zIn2 + 0.004;
  const gapFillZ1 = -colHalf - 0.012;
  const gapDeck = new THREE.Mesh(new THREE.BoxGeometry(gapFillLen, 0.05, gapFillZ1 - gapFillZ0), deckMat);
  gapDeck.position.set(xMidBeamBack + gapFillLen / 2, yMid - 0.025, (gapFillZ0 + gapFillZ1) / 2);
  gapDeck.receiveShadow = true;
  gTreads.add(gapDeck);

  // Split Mid-Landing Non-Slip Nosings (Flight 1 arrival edge only — never cuts through Column 2 or stringers!)
  const midNoseF1 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.010, (zOut1 - webThick) - (zIn1 + webThick) - 0.02), nosingMat);
  midNoseF1.position.set(xMidNose + 0.016, yMid + 0.002, (zIn1 + zOut1) / 2);
  gTreads.add(midNoseF1);

  // Upper 2FL Landing Stub (+3.000m) trimmed cleanly between Flight 2 outer & inner webs
  const topDeckW = (zIn2 - webThick) - (zOut2 + webThick);
  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(xTopNose - xTopEnd, 0.05, topDeckW), deckMat);
  topDeck.position.set((xTopNose + xTopEnd) / 2, y2FL - 0.025, (zOut2 + zIn2) / 2);
  topDeck.receiveShadow = true;
  gTreads.add(topDeck);

  // -----------------------------------------------------------------------
  // 7. Steel Handrail (Flush Side-Mounted FB-32×9 Posts + 2-M12 Bolts + Welded Elbows + φ42.7 Top + 2× φ19 Mid)
  // -----------------------------------------------------------------------
  const gRail = new THREE.Group();
  const hSlope = 0.90;
  const hLand = 1.10;
  const gusT = 0.014;
  const postT = 0.012;
  // Flush stack: Outer stringer face (zOut1) -> gusset (zOut1..zOut1+0.014) -> FB post (zOut1+0.014..zOut1+0.026) -> center zOut1+0.020!
  const zR1 = zOut1 + gusT + postT / 2;
  const zR2 = zOut2 - gusT - postT / 2;
  const xRLand = xLandEnd + gusT + postT / 2;

  const railPts = [
    new THREE.Vector3(xStartF1, 0.12 + hSlope, zR1),
    new THREE.Vector3(xMidNose, yMid + hSlope, zR1),
    new THREE.Vector3(xMidNose + 0.06, yMid + hLand, zR1),
    new THREE.Vector3(xRLand, yMid + hLand, zR1),
    new THREE.Vector3(xRLand, yMid + hLand, zR2),
    new THREE.Vector3(xMidNose + 0.06, yMid + hLand, zR2),
    new THREE.Vector3(xMidNose, yMid + hSlope, zR2),
    new THREE.Vector3(xTopNose, y2FL + hSlope, zR2),
    new THREE.Vector3(xTopNose - 0.06, y2FL + hLand, zR2),
    new THREE.Vector3(xTopEnd + 0.06, y2FL + hLand, zR2)
  ];

  for (let i = 0; i < railPts.length - 1; i++) {
    addTube(gRail, railPts[i], railPts[i + 1], 0.021, railMat);
    for (const drop of [-0.32, -0.62]) {
      const m1 = railPts[i].clone().add(new THREE.Vector3(0, drop, 0));
      const m2 = railPts[i + 1].clone().add(new THREE.Vector3(0, drop, 0));
      addTube(gRail, m1, m2, 0.0095, railMat);
    }
  }
  // Welded R-elbow spheres at all handrail joints (zero miter gaps!)
  for (let i = 1; i < railPts.length - 1; i++) {
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.0215, 10, 10), railMat);
    elbow.position.copy(railPts[i]);
    gRail.add(elbow);
  }

  // Side-mounted posts (mode: 'z' on Z-side stringers, 'x' on rear X-side channel)
  // Note: 1F bottom post base sits at Y=0.14m on stringer web (NEVER buried in 1F concrete slab!)
  const postDefs = [
    { x: xStartF1, yBase: 0.14, yTop: 0.12 + hSlope, z: zR1, axis: 'z', sgn: 1 },
    { x: (xStartF1 + xMidNose) / 2, yBase: yMid / 2 - 0.06, yTop: (0.12 + yMid) / 2 + hSlope, z: zR1, axis: 'z', sgn: 1 },
    { x: xMidNose + 0.06, yBase: yMid - 0.12, yTop: yMid + hLand, z: zR1, axis: 'z', sgn: 1 },
    { x: xLandEnd - 0.08, yBase: yMid - 0.12, yTop: yMid + hLand, z: zR1, axis: 'z', sgn: 1 },
    { x: xRLand, yBase: yMid - 0.12, yTop: yMid + hLand, z: 0.55, axis: 'x', sgn: 1 },
    { x: xRLand, yBase: yMid - 0.12, yTop: yMid + hLand, z: -0.55, axis: 'x', sgn: 1 },
    { x: xLandEnd - 0.08, yBase: yMid - 0.12, yTop: yMid + hLand, z: zR2, axis: 'z', sgn: -1 },
    { x: xMidNose + 0.06, yBase: yMid - 0.12, yTop: yMid + hLand, z: zR2, axis: 'z', sgn: -1 },
    { x: (xMidNose + xTopNose) / 2, yBase: (yMid + y2FL) / 2 - 0.08, yTop: (yMid + y2FL) / 2 + hSlope, z: zR2, axis: 'z', sgn: -1 },
    { x: xTopNose - 0.06, yBase: y2FL - 0.12, yTop: y2FL + hLand, z: zR2, axis: 'z', sgn: -1 },
    { x: xTopEnd + 0.06, yBase: y2FL - 0.12, yTop: y2FL + hLand, z: zR2, axis: 'z', sgn: -1 }
  ];

  for (const p of postDefs) {
    const pLen = p.yTop - p.yBase;
    if (p.axis === 'z') {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.032, pLen, postT), railMat);
      post.position.set(p.x, p.yBase + pLen / 2, p.z);
      post.castShadow = true;
      gRail.add(post);
      const baseG = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.12, gusT), gussetMat);
      baseG.position.set(p.x, p.yBase + 0.06, p.z - p.sgn * (postT / 2 + gusT / 2));
      gRail.add(baseG);
      addHexBolt(gRail, p.x, p.yBase + 0.032, p.z - p.sgn * (postT / 2 + gusT / 2), 'z', 0.034, 0.007);
      addHexBolt(gRail, p.x, p.yBase + 0.088, p.z - p.sgn * (postT / 2 + gusT / 2), 'z', 0.034, 0.007);
    } else {
      const post = new THREE.Mesh(new THREE.BoxGeometry(postT, pLen, 0.032), railMat);
      post.position.set(p.x, p.yBase + pLen / 2, p.z);
      post.castShadow = true;
      gRail.add(post);
      const baseG = new THREE.Mesh(new THREE.BoxGeometry(gusT, 0.12, 0.068), gussetMat);
      baseG.position.set(p.x - p.sgn * (postT / 2 + gusT / 2), p.yBase + 0.06, p.z);
      gRail.add(baseG);
      addHexBolt(gRail, p.x - p.sgn * (postT / 2 + gusT / 2), p.yBase + 0.032, p.z, 'x', 0.034, 0.007);
      addHexBolt(gRail, p.x - p.sgn * (postT / 2 + gusT / 2), p.yBase + 0.088, p.z, 'x', 0.034, 0.007);
    }
  }

  // Spatial Labels
  const lbl1F = createPartLabelSprite('1FL ±0（土間コン＋RC小梁・柱脚クリアランス120）', '#f8fafc', '#0f172a');
  lbl1F.position.set(xStartF1 - 0.45, 0.22, zOut1 + 0.34);
  gFound.add(lbl1F);
  const lblBeam = createPartLabelSprite('踊り場受小梁 H-250（端板HTB・座板4-M20定着）', '#fff7ed', '#c2410c');
  lblBeam.position.set(xMidBeam, yMidBeamBot - 0.24, zOut1 + 0.44);
  gLandBeam.add(lblBeam);
  const lblMid = createPartLabelSprite('踊り場 +1,312.5（7段目・柱欠き込み納まり）', '#e0f2fe', '#0369a1');
  lblMid.position.set(xLandEnd + 0.50, yMid + 0.28, 0);
  gTreads.add(lblMid);
  const lbl2F = createPartLabelSprite('2FL +3,000（16段目・受小梁定着）', '#fef3c7', '#b45309');
  lbl2F.position.set(xTopEnd - 0.20, y2FL + 0.35, zOut2);
  gTreads.add(lbl2F);

  registerPart('foundation-slab', gFound);
  registerPart('steel-columns', gCols);
  registerPart('landing-beam', gLandBeam);
  registerPart('inner-stringer', gInner);
  registerPart('outer-stringer', gOuter);
  registerPart('treads-landing', gTreads);
  registerPart('handrail', gRail);
  return null;
}
