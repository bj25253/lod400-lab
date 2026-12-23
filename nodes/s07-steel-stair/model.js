// Strict RC Section Cut Hatch: #c0c0c0 fill + pure BLACK (#000000) 45° (/) triple-line hatch (1:1:10 ratio)
function createRCCutHatchMaterial(clipPlane, opts = {}) {
  const P = 256;
  const d = P / 12; // 1:1:10 proportion (d : d : 10d, period 12d)
  const c = document.createElement('canvas');
  c.width = P; c.height = P;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(0, 0, P, P);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.2;
  for (let i = -P; i < P * 2; i += P) {
    for (const k of [0, 1, 2]) {
      const off = i + k * d;
      ctx.beginPath();
      ctx.moveTo(off, P);
      ctx.lineTo(off + P, 0);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeatX || 2, opts.repeatY || 2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.02, clippingPlanes: clipPlane ? [clipPlane] : [] });
}

// Spray-Applied Foam Fireproofing (吹付け耐火被覆・発泡ロックウール): Matte dark gray #5c636e porous foam texture + bumpMap
function createSprayFoamMaterial(clipPlane, opts = {}) {
  const S = 256;
  const cColor = document.createElement('canvas');
  cColor.width = S; cColor.height = S;
  const ctxC = cColor.getContext('2d');
  ctxC.fillStyle = '#5c636e';
  ctxC.fillRect(0, 0, S, S);

  const cBump = document.createElement('canvas');
  cBump.width = S; cBump.height = S;
  const ctxB = cBump.getContext('2d');
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, S, S);

  // Deterministic pseudo-random cellular foam stipple & micro-bubbles
  let seed = 4219;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 2200; i++) {
    const x = rnd() * S, y = rnd() * S, r = 1.0 + rnd() * 3.2;
    const bright = rnd() > 0.45;
    ctxC.fillStyle = bright ? 'rgba(130,138,150,0.34)' : 'rgba(42,47,55,0.42)';
    ctxC.beginPath(); ctxC.arc(x, y, r, 0, Math.PI * 2); ctxC.fill();
    ctxB.fillStyle = bright ? 'rgba(235,235,235,0.55)' : 'rgba(30,30,30,0.55)';
    ctxB.beginPath(); ctxB.arc(x, y, r, 0, Math.PI * 2); ctxB.fill();
  }
  const mapTex = new THREE.CanvasTexture(cColor);
  mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
  mapTex.repeat.set(opts.repeatX || 3, opts.repeatY || 3);
  const bumpTex = new THREE.CanvasTexture(cBump);
  bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(opts.repeatX || 3, opts.repeatY || 3);
  return new THREE.MeshStandardMaterial({
    map: mapTex,
    bumpMap: bumpTex,
    bumpScale: 0.018,
    roughness: 0.96,
    metalness: 0.0,
    clippingPlanes: clipPlane ? [clipPlane] : []
  });
}

// Fireproofing Cut-Section Hatch: #8a8a8a fill + pure BLACK (#000000) uniform 45°×45° X-cross diamond hatch
function createFireproofCutHatchMaterial(clipPlane, opts = {}) {
  const S = 128;
  const step = 24;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.0;
  for (let i = -S; i < S * 2; i += step) {
    ctx.beginPath(); ctx.moveTo(i, S); ctx.lineTo(i + S, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeatX || 2, opts.repeatY || 2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.0, clippingPlanes: clipPlane ? [clipPlane] : [] });
}

function createPartLabelSprite(text, bg = '#f8fafc', fg = '#0f172a') {
  const c = document.createElement('canvas');
  c.width = 440; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(4, 8, 432, 48);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 8, 432, 48);
  ctx.fillStyle = fg;
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 220, 33);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.98, 0.145, 1);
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
  // 120mm clearance accommodates t=35mm spray-applied foam fireproofing (outer face ±160mm) + 85mm net gap!
  const colW = 0.250;
  const colHalf = colW / 2;               // 0.125m
  const fpColT = 0.035;                   // 35mm spray-applied foam fireproofing on □-250 columns (1-hr rated)
  const fpBeamT = 0.032;                  // 32mm contour-following spray foam fireproofing on H-250 beams
  const colClear = 0.120;                 // 120mm clearance (clears fireproofing ±0.160, grout ±0.240, BP ±0.225, ribs ±0.220!)
  const col2X = 0.5625;
  const col1X = -0.9375;
  const colH = 3.55;

  const chWebT = 0.012;                   // Channel [-250×90 web thickness
  const chFlgW = 0.090;                   // Channel flange width
  const chFlgT = 0.014;                   // Channel flange thickness
  const webThick = isSawtooth ? 0.022 : chWebT;
  const flightW = 1.10;                   // Clear stair width between stringer webs = 1,100mm

  const zIn1 = colHalf + colClear;                    // +0.245m
  const zOut1 = zIn1 + webThick * 2 + flightW;        // +1.369m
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

  const endPlT = 0.012;
  const solePlT = 0.012;
  const floorBpT = 0.016;

  // Materials
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 3.0, repeatY: 1.5 });
  const fpFoamMat = createSprayFoamMaterial(clipPlane, { repeatX: 3.5, repeatY: 3.5 });
  const fpCutMat = createFireproofCutHatchMaterial(clipPlane, { repeatX: 2.0, repeatY: 2.0 });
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

  // Contour-Following Spray Foam Fireproofing Shell for an H-Beam along Z ("和梁形状相同")!
  // Exact hollow H-contour wrap (t = fpBeamT): wraps flange edges/undersides, concave web faces, and bottom flange;
  // stays flush at yTop (under deck) with zero overlap against steel H-beam; beveled foam edges + X-cross cut ends!
  function buildHBeamContourFireproofingZ(group, xCenter, yTop, zMin, zMax, H, B, tw, tf, t) {
    const len = zMax - zMin;
    if (len <= 0.02) return;
    const bf = B / 2;
    const bw = tw / 2;
    const eps = 0.0015; // micro-gap outside steel to prevent Z-fighting
    const s = new THREE.Shape();
    // Outer foam profile (following H-beam contour!)
    s.moveTo(bf + eps, 0);
    s.lineTo(bf + t, 0);
    s.lineTo(bf + t, -tf - t);
    s.lineTo(bw + t, -tf - t);
    s.lineTo(bw + t, -H + tf + t);
    s.lineTo(bf + t, -H + tf + t);
    s.lineTo(bf + t, -H - t);
    s.lineTo(-bf - t, -H - t);
    s.lineTo(-bf - t, -H + tf + t);
    s.lineTo(-bw - t, -H + tf + t);
    s.lineTo(-bw - t, -tf - t);
    s.lineTo(-bf - t, -tf - t);
    s.lineTo(-bf - t, 0);
    s.lineTo(-bf - eps, 0);
    // Inner boundary tracing back along steel H-beam faces
    s.lineTo(-bf - eps, -tf - eps);
    s.lineTo(-bw - eps, -tf - eps);
    s.lineTo(-bw - eps, -H + tf + eps);
    s.lineTo(-bf - eps, -H + tf + eps);
    s.lineTo(-bf - eps, -H - eps);
    s.lineTo(bf + eps, -H - eps);
    s.lineTo(bf + eps, -H + tf + eps);
    s.lineTo(bw + eps, -H + tf + eps);
    s.lineTo(bw + eps, -tf - eps);
    s.lineTo(bf + eps, -tf - eps);
    s.closePath();

    const geom = new THREE.ExtrudeGeometry(s, {
      depth: len,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2
    });
    // ExtrudeGeometry group 0 = front/back cut caps (X-cross hatch), group 1 = side foam surface!
    const mesh = new THREE.Mesh(geom, [fpCutMat, fpFoamMat]);
    mesh.position.set(xCenter, yTop, zMin);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Hollow Square-Tube Contour Spray Foam Fireproofing for □-250 Column Segment (Y0 -> Y1)
  function buildColumnContourFireproofing(group, cx, y0, y1, halfW, t) {
    const h = y1 - y0;
    if (h <= 0.02) return;
    const o = halfW + t;
    const inn = halfW + 0.0015;
    const outer = new THREE.Shape();
    outer.moveTo(-o, -o); outer.lineTo(o, -o); outer.lineTo(o, o); outer.lineTo(-o, o); outer.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-inn, -inn); hole.lineTo(-inn, inn); hole.lineTo(inn, inn); hole.lineTo(inn, -inn); hole.closePath();
    outer.holes.push(hole);
    const geom = new THREE.ExtrudeGeometry(outer, {
      depth: h,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2
    });
    geom.rotateX(-Math.PI / 2); // Extrude +Z becomes +Y!
    const mesh = new THREE.Mesh(geom, [fpCutMat, fpFoamMat]);
    mesh.position.set(cx, y0, 0);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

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

  function addHexBolt(group, x, y, z, axis, span, r = 0.010) {
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r * 0.65, span, 6), boltMat);
    const head1 = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.012, 6), boltMat);
    const head2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.012, 6), boltMat);
    const off = span / 2;
    if (axis === 'z') {
      shank.rotation.x = head1.rotation.x = head2.rotation.x = Math.PI / 2;
      shank.position.set(x, y, z); head1.position.set(x, y, z + off); head2.position.set(x, y, z - off);
    } else if (axis === 'x') {
      shank.rotation.z = head1.rotation.z = head2.rotation.z = Math.PI / 2;
      shank.position.set(x, y, z); head1.position.set(x + off, y, z); head2.position.set(x - off, y, z);
    } else {
      shank.position.set(x, y, z); head1.position.set(x, y + off, z); head2.position.set(x, y - off, z);
    }
    group.add(shank, head1, head2);
  }

  function addSplitHBeamStiffener(group, xBeamCenter, yBeamTop, zPos) {
    const halfW = (beamB - beamTw) / 2 - 0.002;
    const hClear = beamH - beamTf * 2 - 0.002;
    for (const sgn of [-1, 1]) {
      const stiff = new THREE.Mesh(new THREE.BoxGeometry(halfW, hClear, 0.010), gussetMat);
      stiff.position.set(xBeamCenter + sgn * (beamTw / 2 + halfW / 2), yBeamTop - beamH / 2, zPos);
      group.add(stiff);
    }
  }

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

  function buildFlight1Stringer(group, zWebFace, flangeDirZ, mat) {
    const m = R / T;
    const xEnd = xMidBeamFront - endPlT;
    const yTopAtBeam = yMidBeamTop + 0.04;
    const yBotAtBeam = yMidBeamBot;
    const xBotFloor = xEnd - (yBotAtBeam - floorBpT) / m;
    const xToe = xStartF1 - 0.06;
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

  function buildFlight2Stringer(group, zWebFace, flangeDirZ, mat) {
    const m = R / T;
    const xEnd2FL = xTopBeamFront + endPlT;
    const ySeat = yMidBeamTop + solePlT;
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

  function addPlumbBeamAnchor(group, xBeamFace, yBeamTop, zWebFace, flangeDirZ, sideSignX) {
    const zMid = zWebFace + flangeDirZ * (chFlgW / 2);
    const endPl = new THREE.Mesh(new THREE.BoxGeometry(endPlT, 0.22, chFlgW + 0.012), gussetMat);
    endPl.position.set(xBeamFace + sideSignX * (endPlT / 2), yBeamTop - 0.125, zMid);
    group.add(endPl);
    // Vertical fillet weld bead between stringer end & end-plate
    const wb = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.21, 0.006), weldMat);
    wb.position.set(xBeamFace + sideSignX * (endPlT + 0.002), yBeamTop - 0.125, zWebFace + flangeDirZ * (webThick + 0.003));
    group.add(wb);
    const zClip = zWebFace + flangeDirZ * (webThick + 0.007);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.19, 0.012), gussetMat);
    clip.position.set(xBeamFace + sideSignX * (endPlT + 0.0375), yBeamTop - 0.125, zClip);
    group.add(clip);
    for (let i = 0; i < 3; i++) {
      const by = yBeamTop - 0.185 + i * 0.060;
      addHexBolt(group, xBeamFace + sideSignX * 0.002, by, zMid + 0.026, 'x', 0.036, 0.010);
      addHexBolt(group, xBeamFace + sideSignX * 0.002, by, zMid - 0.026, 'x', 0.036, 0.010);
    }
    const xBeamCenter = xBeamFace - sideSignX * (beamB / 2);
    addSplitHBeamStiffener(group, xBeamCenter, yBeamTop, zMid);
  }

  function addTopFlangeSeatAnchor(group, xBeamCenter, yBeamTop, zWebFace, flangeDirZ) {
    const zMid = zWebFace + flangeDirZ * (chFlgW / 2);
    const solePl = new THREE.Mesh(new THREE.BoxGeometry(beamB, solePlT, chFlgW + 0.030), gussetMat);
    solePl.position.set(xBeamCenter, yBeamTop + solePlT / 2, zMid);
    group.add(solePl);
    for (const bx of [-0.038, 0.038]) {
      for (const bz of [-0.044, 0.044]) {
        addHexBolt(group, xBeamCenter + bx, yBeamTop + 0.004, zMid + bz, 'y', 0.042, 0.009);
      }
    }
    addSplitHBeamStiffener(group, xBeamCenter, yBeamTop, zMid);
  }

  function addColumnStandoffBracket(group, cx, cy, colSideSign) {
    const zColFace = colSideSign * colHalf;
    const zStrBack = colSideSign * (colHalf + colClear);
    const zMidGap = (zColFace + zStrBack) / 2;
    const colPl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.012), gussetMat);
    colPl.position.set(cx, cy, zColFace + colSideSign * 0.006);
    group.add(colPl);
    for (const wx of [-0.092, 0.092]) {
      const wb = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.17, 0.006), weldMat);
      wb.position.set(cx + wx, cy, zColFace + colSideSign * 0.003);
      group.add(wb);
    }
    const spanZ = colClear - 0.024;
    for (const ry of [-0.055, 0.055]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, spanZ), gussetMat);
      rib.position.set(cx, cy + ry, zMidGap);
      group.add(rib);
    }
    const cWeb = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.10, spanZ), gussetMat);
    cWeb.position.set(cx, cy, zMidGap);
    group.add(cWeb);
    const strPl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.012), gussetMat);
    strPl.position.set(cx, cy, zStrBack - colSideSign * 0.006);
    group.add(strPl);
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

  for (const rz of [-0.11, 0, 0.11]) {
    for (const ry of [-0.21, -0.68]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, slabLen - 0.02, 8), rebarMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(-0.20, ry, rz);
      gFound.add(bar);
    }
  }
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
  // 2. Two □-250×250×9 Steel Columns + Ribbed Baseplates + Fillet Welds + Diaphragms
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

    // Column-to-baseplate perimeter fillet weld collar (9mm leg)
    for (const [wx, wz, lx, lz] of [
      [0, colHalf + 0.004, colW + 0.012, 0.008],
      [0, -colHalf - 0.004, colW + 0.012, 0.008],
      [colHalf + 0.004, 0, 0.008, colW + 0.012],
      [-colHalf - 0.004, 0, 0.008, colW + 0.012]
    ]) {
      const wb = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.008, lz), weldMat);
      wb.position.set(cx + wx, 0.059, wz);
      gCols.add(wb);
    }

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
  buildHBeamZ(gLandBeam, xMidBeam, yMidBeamTop, colHalf, zOut1, beamH, beamB, beamTw, beamTf, landBeamMat);
  buildHBeamZ(gLandBeam, xMidBeam, yMidBeamTop, zOut2, -colHalf, beamH, beamB, beamTw, beamTf, landBeamMat);

  for (const sgn of [1, -1]) {
    const gPl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.21, 0.095), gussetMat);
    gPl.position.set(xMidBeam + beamTw / 2 + 0.006, yMidBeamTop - 0.125, sgn * (colHalf + 0.048));
    gLandBeam.add(gPl);
    for (let i = 0; i < 4; i++) {
      addHexBolt(gLandBeam, xMidBeam + 0.004, yMidBeamTop - 0.192 + i * 0.045, sgn * (colHalf + 0.068), 'x', 0.036, 0.009);
    }
  }

  buildHBeamZ(gLandBeam, xTopBeam, yTopBeamTop, zOut2, zIn2, beamH, beamB, beamTw, beamTf, landBeamMat);

  // -----------------------------------------------------------------------
  // 4. Contour-Following Spray-Applied Foam Fireproofing (吹付け耐火被覆 — 和梁形状相同!)
  // -----------------------------------------------------------------------
  const gFireproof = new THREE.Group();
  // 4a. Mid-Landing H-250×125 Beam: Exact H-profile spray foam wrapping clear spans between inner & outer stringer anchors!
  const fpZ1Start = zIn1 + chFlgW + 0.035;  // +0.370m (clears inner end-plate & stiffener)
  const fpZ1End = zOut1 - chFlgW - 0.035;   // +1.244m (clears outer end-plate & stiffener)
  buildHBeamContourFireproofingZ(gFireproof, xMidBeam, yMidBeamTop, fpZ1Start, fpZ1End, beamH, beamB, beamTw, beamTf, fpBeamT);

  const fpZ2Start = zOut2 + chFlgW + 0.035; // -1.244m (clears outer sole-plate & stiffener)
  const fpZ2End = zIn2 - chFlgW - 0.035;    // -0.370m (clears inner sole-plate & stiffener)
  buildHBeamContourFireproofingZ(gFireproof, xMidBeam, yMidBeamTop, fpZ2Start, fpZ2End, beamH, beamB, beamTw, beamTf, fpBeamT);

  // 4b. 2FL Upper Landing H-250×125 Beam: Exact H-profile spray foam wrapping clear span!
  buildHBeamContourFireproofingZ(gFireproof, xTopBeam, yTopBeamTop, fpZ2Start, fpZ2End, beamH, beamB, beamTw, beamTf, fpBeamT);

  // 4c. □-250 Steel Columns: Contour-following t=35mm spray foam (with clean stop-offs at baseplates, diaphragms & standoff brackets!)
  // Column 1: above Flight 1 standoff bracket (Y = 0.34 -> 2.30) & above Flight 2 standoff bracket (Y = 2.54 -> 3.50)
  buildColumnContourFireproofing(gFireproof, col1X, 0.34, 2.30, colHalf, fpColT);
  buildColumnContourFireproofing(gFireproof, col1X, 2.54, 3.50, colHalf, fpColT);
  // Column 2: above baseplate ribs (Y = 0.22 -> yMidBeamBot - 0.05) & above Flight 2 standoff bracket (Y = 1.52 -> 3.50)
  buildColumnContourFireproofing(gFireproof, col2X, 0.22, yMidBeamBot - 0.05, colHalf, fpColT);
  buildColumnContourFireproofing(gFireproof, col2X, 1.52, 3.50, colHalf, fpColT);

  // Fireproofing stop-off edge trim collars (ラス見切り) at baseplate transition on Column 2
  const trimCol2 = new THREE.Mesh(new THREE.BoxGeometry(colW + fpColT * 2 + 0.008, 0.010, colW + fpColT * 2 + 0.008), gussetMat);
  trimCol2.position.set(col2X, 0.215, 0);
  gFireproof.add(trimCol2);

  // -----------------------------------------------------------------------
  // 5. Inner Stringers (120mm Column Clearance + Standoff Brackets + Mitered H-Beam Anchors)
  // -----------------------------------------------------------------------
  const gInner = new THREE.Group();
  buildFlight1Stringer(gInner, zIn1, 1, stringerInMat);
  buildFlight2Stringer(gInner, zIn2, -1, stringerInMat);

  addPlumbBeamAnchor(gInner, xMidBeamFront, yMidBeamTop, zIn1, 1, -1);
  addTopFlangeSeatAnchor(gInner, xMidBeam, yMidBeamTop, zIn2, -1);
  addPlumbBeamAnchor(gInner, xTopBeamFront, yTopBeamTop, zIn2, -1, 1);

  addColumnStandoffBracket(gInner, col1X, 0.22, 1);
  addColumnStandoffBracket(gInner, col2X, yMidBeamTop + 0.125, -1);
  addColumnStandoffBracket(gInner, col1X, 2.42, -1);

  const bpIn1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, floorBpT, 0.16), gussetMat);
  bpIn1.position.set(xStartF1 + 0.06, floorBpT / 2, zIn1 + chFlgW / 2 + 0.015);
  gInner.add(bpIn1);
  for (const bx of [-0.095, 0.095]) {
    for (const bz of [-0.055, 0.055]) {
      addHexBolt(gInner, xStartF1 + 0.06 + bx, floorBpT + 0.012, zIn1 + chFlgW / 2 + 0.015 + bz, 'y', 0.028, 0.008);
    }
  }

  // -----------------------------------------------------------------------
  // 6. Outer Stringers (Mitered Anchors) + True C-Channel Landing Frame & C-100 Sub-Joists
  // -----------------------------------------------------------------------
  const gOuter = new THREE.Group();
  buildFlight1Stringer(gOuter, zOut1, -1, stringerOutMat);
  buildFlight2Stringer(gOuter, zOut2, 1, stringerOutMat);

  addPlumbBeamAnchor(gOuter, xMidBeamFront, yMidBeamTop, zOut1, -1, -1);
  addTopFlangeSeatAnchor(gOuter, xMidBeam, yMidBeamTop, zOut2, 1);
  addPlumbBeamAnchor(gOuter, xTopBeamFront, yTopBeamTop, zOut2, 1, 1);

  const bpOut1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, floorBpT, 0.18), gussetMat);
  bpOut1.position.set(xStartF1 + 0.06, floorBpT / 2, zOut1 - chFlgW / 2 - 0.015);
  gOuter.add(bpOut1);
  for (const bx of [-0.095, 0.095]) {
    for (const bz of [-0.062, 0.062]) {
      addHexBolt(gOuter, xStartF1 + 0.06 + bx, floorBpT + 0.012, zOut1 - chFlgW / 2 - 0.015 + bz, 'y', 0.028, 0.008);
    }
  }

  buildCChannelZ(gOuter, xLandEnd, -1, yMidBeamTop, 0.25, 0.09, chWebT, chFlgT, zOut2, zOut1, stringerOutMat);
  buildCChannelX(gOuter, xMidBeamBack, xLandEnd - 0.09, yMidBeamTop, 0.25, 0.09, chWebT, chFlgT, zOut1, -1, stringerOutMat);
  buildCChannelX(gOuter, xMidBeamBack, xLandEnd - 0.09, yMidBeamTop, 0.25, 0.09, chWebT, chFlgT, zOut2, 1, stringerOutMat);

  const joistX0 = xMidBeamBack + 0.004;
  const joistX1 = xLandEnd - 0.092;
  const joistLen = joistX1 - joistX0;
  for (let zJ = zOut2 + 0.42; zJ <= zOut1 - 0.36; zJ += 0.42) {
    if (Math.abs(zJ) < colHalf + fpColT + 0.04) continue;
    const joist = new THREE.Mesh(new THREE.BoxGeometry(joistLen, 0.10, 0.05), colSteelMat);
    joist.position.set((joistX0 + joistX1) / 2, yMidBeamTop - 0.055, zJ);
    gOuter.add(joist);
    for (const hx of [joistX0 + 0.012, joistX1 - 0.012]) {
      const hClip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.09, 0.065), gussetMat);
      hClip.position.set(hx, yMidBeamTop - 0.055, zJ);
      gOuter.add(hClip);
    }
  }

  buildCChannelX(gOuter, xTopEnd, xTopBeamBack, yTopBeamTop, 0.25, 0.09, chWebT, chFlgT, zOut2, 1, stringerOutMat);
  buildCChannelX(gOuter, xTopEnd, xTopBeamBack, yTopBeamTop, 0.25, 0.09, chWebT, chFlgT, zIn2, -1, stringerOutMat);

  // -----------------------------------------------------------------------
  // 7. Treads, L-40 Cleats, Under-Tread Stiffener Ribs & Notched Landings (7 + 9 = 16 risers)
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
        const yUnder = yStepTop - (isChecker ? 0.014 : 0.040);
        // Two-leg L-40×40×5 cleats welded directly to inside face of stringer webs
        for (const [zSide, inDir] of [[zMin, 1], [zMax, -1]]) {
          const vLeg = new THREE.Mesh(new THREE.BoxGeometry(T - 0.03, 0.040, 0.006), gussetMat);
          vLeg.position.set(xTreadMid, yUnder - 0.020, zSide + inDir * 0.003);
          const hLeg = new THREE.Mesh(new THREE.BoxGeometry(T - 0.03, 0.006, 0.036), gussetMat);
          hLeg.position.set(xTreadMid, yUnder - 0.003, zSide + inDir * 0.021);
          gTreads.add(vLeg, hLeg);
        }
        // Under-tread anti-drumming stiffener rib FB-32×6 spanning across mid-tread!
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.028, w - 0.09), gussetMat);
        rib.position.set(xTreadMid, yUnder - 0.015, zCenter);
        gTreads.add(rib);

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

  buildFlightSteps(xStartF1, 0, 1, f1Risers, zIn1 + webThick + 0.002, zOut1 - webThick - 0.002);
  buildFlightSteps(xMidNose, yMid, -1, f2Risers, zOut2 + webThick + 0.002, zIn2 - webThick - 0.002);

  // Mid-Landing Deck (+1.3125m): Notched cleanly around fireproofed Column 2 (±168mm) AND Flight 2 stringer seats!
  const deckMat = isChecker ? treadSteelMat : mortarMat;
  const col2FpHalf = colHalf + fpColT + 0.008; // 0.168m (clears t=35mm column fireproofing!)
  const col2Back = col2X + col2FpHalf;         // +0.7305m
  const rearDeckLen = (xLandEnd - chWebT) - col2Back;
  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(rearDeckLen, 0.05, totalWidth - chWebT * 2), deckMat);
  rearDeck.position.set(col2Back + rearDeckLen / 2, yMid - 0.025, 0);
  rearDeck.receiveShadow = true;
  gTreads.add(rearDeck);

  const f1StripLen = col2Back - xMidNose;
  const f1StripZ0 = col2FpHalf;
  const f1StripZ1 = zOut1 - chWebT;
  const f1DeckStrip = new THREE.Mesh(new THREE.BoxGeometry(f1StripLen, 0.05, f1StripZ1 - f1StripZ0), deckMat);
  f1DeckStrip.position.set(xMidNose + f1StripLen / 2, yMid - 0.025, (f1StripZ0 + f1StripZ1) / 2);
  f1DeckStrip.receiveShadow = true;
  gTreads.add(f1DeckStrip);

  const f2StripZ0 = zOut2 + chFlgW + 0.004;
  const f2StripZ1 = zIn2 - chFlgW - 0.004;
  const f2DeckStrip = new THREE.Mesh(new THREE.BoxGeometry(f1StripLen, 0.05, f2StripZ1 - f2StripZ0), deckMat);
  f2DeckStrip.position.set(xMidNose + f1StripLen / 2, yMid - 0.025, (f2StripZ0 + f2StripZ1) / 2);
  f2DeckStrip.receiveShadow = true;
  gTreads.add(f2DeckStrip);

  const gapFillLen = col2Back - xMidBeamBack;
  const gapFillZ0 = zIn2 + 0.004;
  const gapFillZ1 = -col2FpHalf;
  if (gapFillZ1 - gapFillZ0 > 0.01) {
    const gapDeck = new THREE.Mesh(new THREE.BoxGeometry(gapFillLen, 0.05, gapFillZ1 - gapFillZ0), deckMat);
    gapDeck.position.set(xMidBeamBack + gapFillLen / 2, yMid - 0.025, (gapFillZ0 + gapFillZ1) / 2);
    gapDeck.receiveShadow = true;
    gTreads.add(gapDeck);
  }

  const midNoseF1 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.010, (zOut1 - webThick) - (zIn1 + webThick) - 0.02), nosingMat);
  midNoseF1.position.set(xMidNose + 0.016, yMid + 0.002, (zIn1 + zOut1) / 2);
  gTreads.add(midNoseF1);

  const topDeckW = (zIn2 - webThick) - (zOut2 + webThick);
  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(xTopNose - xTopEnd, 0.05, topDeckW), deckMat);
  topDeck.position.set((xTopNose + xTopEnd) / 2, y2FL - 0.025, (zOut2 + zIn2) / 2);
  topDeck.receiveShadow = true;
  gTreads.add(topDeck);

  // -----------------------------------------------------------------------
  // 8. Steel Handrail (Flush Side-Mounted FB-32×9 Posts + R-Elbows + Landing Toe-Board FB-100×4.5)
  // -----------------------------------------------------------------------
  const gRail = new THREE.Group();
  const hSlope = 0.90;
  const hLand = 1.10;
  const gusT = 0.014;
  const postT = 0.012;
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
  for (let i = 0; i < railPts.length; i++) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0215, 10, 10), railMat);
    cap.position.copy(railPts[i]);
    gRail.add(cap);
  }

  // Mid-Landing Perimeter Safety Toe-Board / Kickplate (巾木 FB-100×4.5)
  const toeRear = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.10, totalWidth), railMat);
  toeRear.position.set(xLandEnd + 0.003, yMid + 0.05, 0);
  gRail.add(toeRear);
  for (const [zToe, sgn] of [[zOut1 + 0.003, 1], [zOut2 - 0.003, -1]]) {
    const toeLen = xLandEnd - (xMidNose + 0.06);
    const toeSide = new THREE.Mesh(new THREE.BoxGeometry(toeLen, 0.10, 0.006), railMat);
    toeSide.position.set(xMidNose + 0.06 + toeLen / 2, yMid + 0.05, zToe);
    gRail.add(toeSide);
  }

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
  const lbl1F = createPartLabelSprite('1FL ±0（土間コン・柱クリアランス120mm）', '#f8fafc', '#0f172a');
  lbl1F.position.set(xStartF1 - 0.45, 0.22, zOut1 + 0.36);
  gFound.add(lbl1F);
  const lblFP = createPartLabelSprite('吹付け耐火被覆（H形梁形状追従 t=32 / 柱t=35）', '#f1f5f9', '#334155');
  lblFP.position.set(xMidBeam, yMidBeamBot - 0.28, zOut1 + 0.46);
  gFireproof.add(lblFP);
  const lblMid = createPartLabelSprite('踊り場 +1,312.5（7段目・巾木付）', '#e0f2fe', '#0369a1');
  lblMid.position.set(xLandEnd + 0.52, yMid + 0.28, 0);
  gTreads.add(lblMid);
  const lbl2F = createPartLabelSprite('2FL +3,000（16段目・受小梁定着）', '#fef3c7', '#b45309');
  lbl2F.position.set(xTopEnd - 0.20, y2FL + 0.35, zOut2);
  gTreads.add(lbl2F);

  registerPart('foundation-slab', gFound);
  registerPart('steel-columns', gCols);
  registerPart('landing-beam', gLandBeam);
  registerPart('fireproofing', gFireproof);
  registerPart('inner-stringer', gInner);
  registerPart('outer-stringer', gOuter);
  registerPart('treads-landing', gTreads);
  registerPart('handrail', gRail);
  return null;
}


export function build2DSection({ model, spec }) {
  const mode = (spec && spec.mode) || 'mortar-tread';
  const isSawtooth = mode === 'sawtooth-stringer';
  const isChecker = mode === 'checker-plate';

  // Coordinate mapping: 1mm = 0.145px; X=0 -> px=480, Y=0 (1FL) -> py=615
  const k = 0.145;
  const x0 = 480;
  const y0 = 615;
  const px = mm => +(x0 + mm * k).toFixed(1);
  const py = mm => +(y0 - mm * k).toFixed(1);

  const R = 187.5, T = 250;
  const yMid = 1312.5, y2FL = 3000;
  const xMidNose = 500, xStartF1 = -1000, xTopNose = -1500, xLandEnd = 1700, xTopEnd = -2220;
  const col1X = -937.5, col2X = 562.5;

  const specTitle = isSawtooth
    ? '③ 稲妻ささら桁 PL-16（端部垂直・水平座カット＋H-250定着）'
    : isChecker
      ? '② 縞鋼板オープン踏板 t=4.5（裏補強リブ＋L-40受アングル）'
      : '① 折曲げ鋼板＋モルタル充填 t=30（ノンスリップ付）';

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

  // Steps SVG (Flight 1: 7 risers 0->1312.5, Flight 2: 9 risers 1312.5->3000)
  let stepsSvg = '';
  for (let i = 0; i < 7; i++) {
    const xR = xStartF1 + i * T;
    const yT = (i + 1) * R;
    if (!isChecker) {
      stepsSvg += `<line x1="${px(xR)}" y1="${py(yT - R)}" x2="${px(xR)}" y2="${py(yT)}" stroke="#0f172a" stroke-width="1.6"/>`;
    }
    if (i < 6) {
      const fill = isChecker ? '#64748b' : '#cbd5e1';
      const thk = isChecker ? 14 : 38;
      stepsSvg += `<rect x="${px(xR)}" y="${py(yT)}" width="${px(xR + T) - px(xR)}" height="${(thk * k).toFixed(1)}" fill="${fill}" stroke="#0f172a" stroke-width="1.2"/>`;
      if (!isChecker) {
        stepsSvg += `<rect x="${px(xR)}" y="${py(yT + 4)}" width="4.5" height="2" fill="#d97706"/>`;
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    const xR = xMidNose - i * T;
    const yT = yMid + (i + 1) * R;
    if (!isChecker) {
      stepsSvg += `<line x1="${px(xR)}" y1="${py(yT - R)}" x2="${px(xR)}" y2="${py(yT)}" stroke="#0f172a" stroke-width="1.6"/>`;
    }
    if (i < 8) {
      const fill = isChecker ? '#64748b' : '#cbd5e1';
      const thk = isChecker ? 14 : 38;
      stepsSvg += `<rect x="${px(xR - T)}" y="${py(yT)}" width="${px(xR) - px(xR - T)}" height="${(thk * k).toFixed(1)}" fill="${fill}" stroke="#0f172a" stroke-width="1.2"/>`;
      if (!isChecker) {
        stepsSvg += `<rect x="${px(xR) - 4.5}" y="${py(yT + 4)}" width="4.5" height="2" fill="#d97706"/>`;
      }
    }
  }

  // Flight 1 & Flight 2 Mitered Stringer Polygons
  const f1StrPts = `${px(-1060)},${py(16)} ${px(-850)},${py(16)} ${px(488)},${py(1012.5)} ${px(488)},${py(1302.5)} ${px(-1060)},${py(200)}`;
  const f2StrPts = `${px(-1488)},${py(2700)} ${px(417)},${py(1274.5)} ${px(625)},${py(1274.5)} ${px(625)},${py(1414.5)} ${px(-1488)},${py(2990)}`;

  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 820" style="width:100%;height:100%;background:#ffffff;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;">
    <defs>
      <pattern id="rcHatchS07" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>
      <pattern id="fpHatchS07" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#8a8a8a"/><path d="M0,0 L12,12 M12,0 L0,12" stroke="#000000" stroke-width="0.9"/></pattern>
    </defs>
    <rect x="16" y="16" width="1088" height="788" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <text x="36" y="45" font-size="16" font-weight="800" fill="#0f172a">S-07 S造 現場鉄骨階段（1F土間〜+3.0m）縦断面詳細図（S=1/25）</text>
    <text x="36" y="64" font-size="11.5" fill="#475569">${specTitle}　｜　1段目7段＋2段目9段＝16段（R=187.5 / T=250）</text>

    <!-- 1F Gravel, Sute-con, RC Foundation Beam FB-350×600 & Doma Slab t=150 -->
    <rect x="${px(-2450)}" y="${py(-750)}" width="${px(2100) - px(-2450)}" height="${py(-900) - py(-750)}" fill="#e5e7eb" stroke="#64748b" stroke-width="0.8"/>
    <rect x="${px(-2400)}" y="${py(-150)}" width="${px(2050) - px(-2400)}" height="${py(-750) - py(-150)}" fill="url(#rcHatchS07)" stroke="#0f172a" stroke-width="1.6"/>
    <rect x="${px(-2450)}" y="${py(0)}" width="${px(2100) - px(-2450)}" height="${py(-150) - py(0)}" fill="url(#rcHatchS07)" stroke="#0f172a" stroke-width="1.8"/>
    <!-- RC Main Rebar D19 -->
    <line x1="${px(-2380)}" y1="${py(-210)}" x2="${px(2030)}" y2="${py(-210)}" stroke="#b91c1c" stroke-width="1.4"/>
    <line x1="${px(-2380)}" y1="${py(-680)}" x2="${px(2030)}" y2="${py(-680)}" stroke="#b91c1c" stroke-width="1.4"/>

    <!-- Two □-250×250 Steel Columns (behind stair, dashed/toned) + Baseplates + Fireproofing -->
    ${[col1X, col2X].map(cx => `
      <rect x="${px(cx - 160)}" y="${py(3550)}" width="${px(cx + 160) - px(cx - 160)}" height="${py(55) - py(3550)}" fill="url(#fpHatchS07)" opacity="0.55" stroke="#475569" stroke-width="0.8"/>
      <rect x="${px(cx - 125)}" y="${py(3550)}" width="${px(cx + 125) - px(cx - 125)}" height="${py(55) - py(3550)}" fill="#cbd5e1" fill-opacity="0.72" stroke="#334155" stroke-width="1.6"/>
      <rect x="${px(cx - 225)}" y="${py(55)}" width="${px(cx + 225) - px(cx - 225)}" height="${py(30) - py(55)}" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="${px(cx - 240)}" y="${py(30)}" width="${px(cx + 240) - px(cx - 240)}" height="${py(0) - py(30)}" fill="#94a3b8" stroke="#475569" stroke-width="0.8"/>
    `).join('')}

    <!-- Mid-Landing H-250×125 Sub-Beam (+1,312.5) + Fireproofing Envelope + 2FL H-250 Beam -->
    <rect x="${px(465)}" y="${py(1295)}" width="${px(660) - px(465)}" height="${py(977) - py(1295)}" fill="url(#fpHatchS07)" stroke="#0f172a" stroke-width="0.9"/>
    <rect x="${px(500)}" y="${py(1262.5)}" width="${px(625) - px(500)}" height="${py(1012.5) - py(1262.5)}" fill="#fb923c" stroke="#0f172a" stroke-width="1.6"/>
    <rect x="${px(-1625)}" y="${py(2950)}" width="${px(-1500) - px(-1625)}" height="${py(2700) - py(2950)}" fill="#fb923c" stroke="#0f172a" stroke-width="1.6"/>

    <!-- Mid-Landing & 2FL Decks + Perimeter Channels -->
    <rect x="${px(625)}" y="${py(1262.5)}" width="${px(xLandEnd) - px(625)}" height="${py(1012.5) - py(1262.5)}" fill="#e2e8f0" stroke="#334155" stroke-width="1.3"/>
    <rect x="${px(xMidNose)}" y="${py(yMid)}" width="${px(xLandEnd) - px(xMidNose)}" height="${py(yMid - 50) - py(yMid)}" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5"/>
    <rect x="${px(xTopEnd)}" y="${py(y2FL)}" width="${px(xTopNose) - px(xTopEnd)}" height="${py(y2FL - 50) - py(y2FL)}" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5"/>

    <!-- Mitered Stringers (Flight 1 & Flight 2) + End-Plates / Sole Plates / 1F Baseplate -->
    <polygon points="${f1StrPts}" fill="#0284c7" fill-opacity="0.28" stroke="#0369a1" stroke-width="2.0"/>
    <polygon points="${f2StrPts}" fill="#334155" fill-opacity="0.25" stroke="#0f172a" stroke-width="2.0"/>
    <rect x="${px(-1080)}" y="${py(16)}" width="${px(-800) - px(-1080)}" height="${py(0) - py(16)}" fill="#1e293b"/>
    <rect x="${px(488)}" y="${py(1250)}" width="3" height="${py(1025) - py(1250)}" fill="#0f172a"/>
    <rect x="${px(500)}" y="${py(1274.5)}" width="${px(625) - px(500)}" height="2.5" fill="#0f172a"/>
    <rect x="${px(-1500)}" y="${py(2940)}" width="3" height="${py(2710) - py(2940)}" fill="#0f172a"/>

    <!-- Steps -->
    ${stepsSvg}

    <!-- Steel Handrail (H=900 slope / H=1,100 landing) -->
    <polyline points="${px(xStartF1)},${py(1020)} ${px(xMidNose)},${py(yMid + 900)} ${px(xMidNose + 60)},${py(yMid + 1100)} ${px(xLandEnd + 20)},${py(yMid + 1100)}" fill="none" stroke="#0f172a" stroke-width="2.2"/>
    <polyline points="${px(xMidNose)},${py(yMid + 900)} ${px(xTopNose)},${py(y2FL + 900)} ${px(xTopEnd + 60)},${py(y2FL + 1100)}" fill="none" stroke="#0f172a" stroke-width="2.2"/>

    <!-- Datum Lines -->
    <line x1="60" y1="${py(0)}" x2="840" y2="${py(0)}" stroke="#0284c7" stroke-width="0.8" stroke-dasharray="10,4,2,4"/>
    <text x="846" y="${py(0) + 4}" font-size="10.5" font-weight="700" fill="#0284c7">1FL ±0</text>
    <line x1="60" y1="${py(yMid)}" x2="840" y2="${py(yMid)}" stroke="#0284c7" stroke-width="0.8" stroke-dasharray="10,4,2,4"/>
    <text x="846" y="${py(yMid) + 4}" font-size="10.5" font-weight="700" fill="#0284c7">踊り場 +1,312.5</text>
    <line x1="60" y1="${py(y2FL)}" x2="840" y2="${py(y2FL)}" stroke="#0284c7" stroke-width="0.8" stroke-dasharray="10,4,2,4"/>
    <text x="846" y="${py(y2FL) + 4}" font-size="10.5" font-weight="700" fill="#0284c7">2FL +3,000</text>

    <!-- Dimensions -->
    ${dimH(px(col1X), px(col2X), py(-980), '柱芯々 1,500', py(-750), py(-750))}
    ${dimH(px(xStartF1), px(xMidNose), py(-1060), '1段目水平 1,500（6踏面）', py(-980), py(-980))}
    ${dimH(px(xMidNose), px(xLandEnd), py(-1060), '踊り場 1,200', py(-980), py(-980))}
    ${dimV(86, py(yMid), py(0), '1,312.5 (7段)', px(xTopEnd), px(xStartF1), 'left')}
    ${dimV(86, py(y2FL), py(yMid), '1,687.5 (9段)', px(xTopEnd), px(xTopEnd), 'left')}
    ${dimV(52, py(y2FL), py(0), '階高 3,000', 86, 86, 'left')}

    <!-- Column Clearance Plan Inset (Right Panel) -->
    <rect x="780" y="96" width="302" height="250" rx="4" fill="#f8fafc" stroke="#334155" stroke-width="1.1"/>
    <text x="794" y="118" font-size="11.5" font-weight="800" fill="#0f172a">【部分詳細】柱〜ささら 120mm クリアランス</text>
    <rect x="885" y="175" width="90" height="90" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.8"/>
    <text x="930" y="224" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0f172a">□-250×250</text>
    <rect x="862" y="152" width="136" height="136" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="4,3"/>
    <!-- Left & Right Standoff Brackets + Inner Stringers -->
    <rect x="828" y="205" width="57" height="30" fill="#475569" stroke="#0f172a" stroke-width="1"/>
    <rect x="975" y="205" width="57" height="30" fill="#475569" stroke="#0f172a" stroke-width="1"/>
    <rect x="814" y="148" width="14" height="145" fill="#0284c7" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="1032" y="148" width="14" height="145" fill="#0284c7" stroke="#0f172a" stroke-width="1.2"/>
    <text x="930" y="314" text-anchor="middle" font-size="10" font-weight="700" fill="#0369a1">クリアランス 120mm ＞ 柱脚BP(100)＋リブ</text>
    <text x="930" y="330" text-anchor="middle" font-size="9.5" fill="#475569">H形持出ブラケット PL-12＋4-M16 無干渉接合</text>

    <!-- Callouts -->
    ${leader(px(562), py(1140), px(1200), py(900), 820, '踊り場受小梁 H-250×125（耐火被覆t=32）', '1段目端板PL-12 HTB ／ 2段目上フランジ座板4-M20')}
    ${leader(px(-940), py(16), px(-1500), py(420), 210, '1F着地 水平カット＋PL-16底板', '4-M16アンカー留め（1号柱脚と無干渉）')}
    ${leader(px(150), py(-450), px(1100), py(-450), 820, '基礎RC小梁 FB-350×600＋土間コンt=150', 'D19主筋・D10あばら筋・4-M24アンカー定着')}

    <rect x="760" y="734" width="328" height="56" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
    <text x="774" y="756" font-size="11.5" font-weight="800" fill="#0f172a">LOD 400 LAB ｜ S-07 S造 現場鉄骨階段</text>
    <text x="774" y="776" font-size="10" fill="#475569">尺度：S=1/25　単位：mm　RC・耐火被覆共通凡例準拠</text>
  </svg>`;
}
