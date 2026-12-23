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

function createInsulationHatchMaterial(clipPlane, bg = '#8a8a8a', opts = {}) {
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
  tex.repeat.set(opts.repeatX || 1, opts.repeatY || 6);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86, metalness: 0.0, clippingPlanes: clipPlane ? [clipPlane] : [] });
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
  sp.scale.set(0.92, 0.142, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'urethane-spray';
  const isXPS = mode === 'xps-board';

  // Scale: 1 unit = 1000mm (1m)
  // X-axis (Exterior -> Interior):
  //   X = 0.000 : Exterior face of ALC panel & RC Curb
  //   X = 0.000..0.100 : ALC Panel (t=100mm)
  //   RC Curb: X = 0.000..0.150 (W=150mm), Y = 0.000..0.180 (H=180mm above SL±0)
  //   ALC sits on RC Curb top via 20mm leveling mortar (Y = 0.180..0.200 -> ALC Y = 0.200..2.200)
  //   Interior Insulation:
  //     - On ALC interior face: X = 0.100 .. 0.100 + insT (35mm urethane or 40mm XPS)
  //     - Wraps down RC Curb interior face: X = 0.150 .. 0.150 + insCurbT (25mm)
  //   Clearance Cavity: 25mm clear gap from RC Curb insulation face to LGS back face!
  //     Let's align LGS cleanly:
  //     xAlcOut = 0.000, xAlcIn = 0.100
  //     xCurbIn = 0.150 (RC curb projects 50mm inward from ALC interior face for secure seat + L-angle!)
  //     xInsIn  = isXPS ? 0.140 : 0.135 (on ALC face); on RC curb face X = 0.150..0.175
  //     xLgsBack = 0.200 (25mm clear gap from RC curb insulation X=0.175, and 60-65mm clear from ALC insulation!)
  //     xLgsFront = 0.265 (LGS-65: 65mm depth)
  //     PB Layer 1 (捨張り): X = 0.265..0.2775 (12.5mm)
  //     PB Layer 2 (上張り): X = 0.2775..0.290 (12.5mm)
  const L = 1.80;           // Section width along Z = 1,800mm (3 ALC modules × 600mm)
  const wallH = 2.25;       // Total model height above SL±0 = 2,250mm

  const curbW = 0.150;
  const curbH = 0.180;
  const mortarT = 0.020;
  const alcT = 0.100;
  const alcBotY = curbH + mortarT; // +0.200m
  const insT = isXPS ? 0.040 : 0.035;
  const insCurbT = 0.025;
  const clearGap = 0.025;
  const xLgsBack = curbW + insCurbT + clearGap; // 0.150 + 0.025 + 0.025 = 0.200m
  const lgsD = 0.065;
  const xLgsFront = xLgsBack + lgsD;            // 0.265m
  const pbT = 0.0125;

  // Materials
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 2.5, repeatY: 2.5 });
  const rcBodyMat = createSmartMaterial('concrete', 0x94a3b8, { roughness: 0.88, metalness: 0.02 });
  const rebarMat = createSmartMaterial('steel', 0xb91c1c, { roughness: 0.45, metalness: 0.65 });
  const mortarMat = createSmartMaterial('mortar', 0xb8b2a6, { roughness: 0.90, metalness: 0.0 });
  const alcMat = createSmartMaterial('concrete', 0xe2e8f0, { roughness: 0.82, metalness: 0.01 });
  const alcCutMat = createSmartMaterial('concrete', 0xd6dde6, { roughness: 0.86, metalness: 0.01 });
  const sealMat = createSmartMaterial('rubber', 0x1e293b, { roughness: 0.55, metalness: 0.05 });
  const metalMat = createSmartMaterial('steel', 0x475569, { roughness: 0.38, metalness: 0.74 });
  const flashMat = createSmartMaterial('steel', 0xcbd5e1, { roughness: 0.30, metalness: 0.82 });
  const insCutMat = createInsulationHatchMaterial(clipPlane, '#f3f4f6', { repeatX: 1, repeatY: 8 });
  const insBodyMat = createSmartMaterial('insulation', 0xe5e7eb, { roughness: 0.88, metalness: 0.0 });
  const lgsMat = createSmartMaterial('steel', 0x0284c7, { roughness: 0.34, metalness: 0.76 });
  const pb1Mat = createSmartMaterial('gypsum', 0xe7d3b0, { roughness: 0.86, metalness: 0.0 });
  const pb2Mat = createSmartMaterial('gypsum', 0xf8f1e5, { roughness: 0.82, metalness: 0.0 });
  const baseboardMat = createSmartMaterial('rubber', 0x334155, { roughness: 0.55, metalness: 0.05 });

  // -----------------------------------------------------------------------
  // 1. RC Slab (t=180) + Perimeter Beam (400×600) + RC 立上り (150×180) + 3D Rebar
  // -----------------------------------------------------------------------
  const gRC = new THREE.Group();
  const slabW = 1.05;
  const slabT = 0.180;
  const beamW = 0.400;
  const beamD = 0.600;

  // RC Floor Slab (X = 0 -> 1.05, Y = -0.18 -> 0)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabT, L), [rcBodyMat, rcBodyMat, rcBodyMat, rcBodyMat, rcCutMat, rcCutMat]);
  slab.position.set(slabW / 2, -slabT / 2, 0);
  slab.receiveShadow = true;
  gRC.add(slab);

  // RC Perimeter Beam under exterior edge (X = 0 -> 0.40, Y = -0.60 -> -0.18)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(beamW, beamD - slabT, L), [rcBodyMat, rcBodyMat, rcBodyMat, rcBodyMat, rcCutMat, rcCutMat]);
  beam.position.set(beamW / 2, -slabT - (beamD - slabT) / 2, 0);
  beam.castShadow = beam.receiveShadow = true;
  gRC.add(beam);

  // RC 立上り Curb (X = 0 -> 0.150, Y = 0 -> 0.180)
  const curb = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, L), [rcBodyMat, rcBodyMat, rcBodyMat, rcBodyMat, rcCutMat, rcCutMat]);
  curb.position.set(curbW / 2, curbH / 2, 0);
  curb.castShadow = curb.receiveShadow = true;
  gRC.add(curb);

  // 3D Rebar inside RC Curb & Slab (visible at +Z cut face!)
  for (const [rx, ry] of [[0.045, 0.135], [0.105, 0.135], [0.045, 0.045], [0.105, 0.045]]) {
    const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, L + 0.004, 8), rebarMat);
    hBar.rotation.x = Math.PI / 2;
    hBar.position.set(rx, ry, 0);
    gRC.add(hBar);
  }
  for (let rz = -L / 2 + 0.15; rz <= L / 2 - 0.15; rz += 0.25) {
    // Inverted U-bar anchoring curb into slab
    const topU = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.010, 0.010), rebarMat);
    topU.position.set(0.075, 0.145, rz);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.28, 0.010), rebarMat);
    leg1.position.set(0.045, 0.005, rz);
    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.28, 0.010), rebarMat);
    leg2.position.set(0.105, 0.005, rz);
    gRC.add(topU, leg1, leg2);
  }
  // Slab double rebar stubs
  for (let sx = 0.20; sx <= 0.96; sx += 0.18) {
    for (const sy of [-0.04, -0.14]) {
      const sBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, L + 0.004, 8), rebarMat);
      sBar.rotation.x = Math.PI / 2;
      sBar.position.set(sx, sy, 0);
      gRC.add(sBar);
    }
  }

  // -----------------------------------------------------------------------
  // 2. ALC Exterior Panels (t=100mm × W=600mm × 3 modules) + Leveling Mortar + L-Angle + Water-Drip Flashing
  // -----------------------------------------------------------------------
  const gALC = new THREE.Group();

  // Leveling mortar bed (敷モルタル t=20mm) on top of RC 立上り
  const bedMortar = new THREE.Mesh(new THREE.BoxGeometry(alcT - 0.008, mortarT, L - 0.01), mortarMat);
  bedMortar.position.set(alcT / 2, curbH + mortarT / 2, 0);
  gALC.add(bedMortar);

  // 3 Vertical ALC Panels (W=588mm + 12mm sealant joint = 600mm pitch)
  const modW = 0.600;
  const jointW = 0.012;
  const panelW = modW - jointW;
  const alcH = wallH - alcBotY;
  for (let i = 0; i < 3; i++) {
    const pz = -L / 2 + modW / 2 + i * modW;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(alcT, alcH, panelW),
      [alcMat, alcMat, alcCutMat, alcCutMat, alcCutMat, alcCutMat]
    );
    panel.position.set(alcT / 2, alcBotY + alcH / 2, pz);
    panel.castShadow = panel.receiveShadow = true;
    gALC.add(panel);

    // Interior base L-angle fastener (L-65×65×6) pinning ALC bottom to RC curb top!
    const vLeg = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.065, 0.12), metalMat);
    vLeg.position.set(alcT + 0.003, alcBotY + 0.0325, pz);
    const hLeg = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.006, 0.12), metalMat);
    hLeg.position.set(alcT + 0.024, curbH + 0.003, pz);
    gALC.add(vLeg, hLeg);

    // Upper slide clip hardware (Z-clip / ロッキング金物) near top
    const topClip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.08), metalMat);
    topClip.position.set(alcT + 0.0275, wallH - 0.12, pz);
    gALC.add(topClip);
  }

  // Vertical Sealant Joints (2-part polyurethane sealant between ALC panels)
  for (const jz of [-0.30, 0.30]) {
    const seal = new THREE.Mesh(new THREE.BoxGeometry(0.016, alcH, jointW), sealMat);
    seal.position.set(0.008, alcBotY + alcH / 2, jz);
    gALC.add(seal);
  }

  // Exterior Bottom Water-Drip Flashing (アルミ水切り + シーリング) covering ALC-to-RC curb joint!
  const flashBack = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.055, L), flashMat);
  flashBack.position.set(-0.002, curbH + 0.022, 0);
  const flashSlope = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.004, L), flashMat);
  flashSlope.position.set(-0.019, curbH - 0.004, 0);
  flashSlope.rotation.z = 0.28;
  const flashDrip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.024, L), flashMat);
  flashDrip.position.set(-0.037, curbH - 0.020, 0);
  gALC.add(flashBack, flashSlope, flashDrip);

  const botSeal = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, L), sealMat);
  botSeal.position.set(0.005, curbH + 0.010, 0);
  gALC.add(botSeal);

  // -----------------------------------------------------------------------
  // 3. Interior Insulation (Bonded Directly to ALC Interior Face + RC Curb Wrap!)
  //    Cut back slightly on +Z (front cutaway) so ALC & insulation layers read clearly!
  // -----------------------------------------------------------------------
  const gIns = new THREE.Group();
  const insLen = L - 0.18; // Stepped cutaway by 180mm on +Z side
  const insZMid = -0.09;

  // Main vertical insulation bonded directly onto ALC interior face (X = 0.100 .. 0.100+insT, Y = 0.200 .. wallH)
  const mainIns = new THREE.Mesh(
    new THREE.BoxGeometry(insT, alcH, insLen),
    [insBodyMat, insBodyMat, insBodyMat, insBodyMat, insCutMat, insCutMat]
  );
  mainIns.position.set(alcT + insT / 2, alcBotY + alcH / 2, insZMid);
  gIns.add(mainIns);

  // Horizontal & vertical thermal-bridge wrap on RC Curb top step & interior vertical face!
  const curbTopIns = new THREE.Mesh(
    new THREE.BoxGeometry(curbW - alcT + insCurbT, 0.022, insLen),
    [insBodyMat, insBodyMat, insBodyMat, insBodyMat, insCutMat, insCutMat]
  );
  curbTopIns.position.set(alcT + (curbW - alcT + insCurbT) / 2, curbH + 0.011, insZMid);
  gIns.add(curbTopIns);

  const curbSideIns = new THREE.Mesh(
    new THREE.BoxGeometry(insCurbT, curbH, insLen),
    [insBodyMat, insBodyMat, insBodyMat, insBodyMat, insCutMat, insCutMat]
  );
  curbSideIns.position.set(curbW + insCurbT / 2, curbH / 2, insZMid);
  gIns.add(curbSideIns);

  // -----------------------------------------------------------------------
  // 4. Light-Gauge Steel Framing LGS-65 (Strict 25mm Clearance from Insulation!)
  // -----------------------------------------------------------------------
  const gLGS = new THREE.Group();
  const lgsLen = L - 0.36; // Stepped cutaway 360mm on +Z so Insulation + 25mm Clearance is crystal clear!
  const lgsZ0 = -L / 2;
  const lgsZ1 = lgsZ0 + lgsLen;
  const lgsZMid = (lgsZ0 + lgsZ1) / 2;

  // Bottom Runner U-65×40 pinned directly to RC floor slab (Y = 0)
  const botRunWeb = new THREE.Mesh(new THREE.BoxGeometry(lgsD, 0.004, lgsLen), lgsMat);
  botRunWeb.position.set(xLgsBack + lgsD / 2, 0.002, lgsZMid);
  const botRunL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.040, lgsLen), lgsMat);
  botRunL.position.set(xLgsBack + 0.002, 0.020, lgsZMid);
  const botRunR = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.040, lgsLen), lgsMat);
  botRunR.position.set(xLgsFront - 0.002, 0.020, lgsZMid);
  gLGS.add(botRunWeb, botRunL, botRunR);

  // Top Runner U-65×40 at wallH
  const topRunWeb = new THREE.Mesh(new THREE.BoxGeometry(lgsD, 0.004, lgsLen), lgsMat);
  topRunWeb.position.set(xLgsBack + lgsD / 2, wallH - 0.002, lgsZMid);
  const topRunL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.040, lgsLen), lgsMat);
  topRunL.position.set(xLgsBack + 0.002, wallH - 0.020, lgsZMid);
  const topRunR = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.040, lgsLen), lgsMat);
  topRunR.position.set(xLgsFront - 0.002, wallH - 0.020, lgsZMid);
  gLGS.add(topRunWeb, topRunL, topRunR);

  // Vertical Studs C-65×45 @303mm
  for (let sz = lgsZ0 + 0.06; sz <= lgsZ1 - 0.03; sz += 0.303) {
    const sWeb = new THREE.Mesh(new THREE.BoxGeometry(lgsD - 0.006, wallH - 0.008, 0.004), lgsMat);
    sWeb.position.set(xLgsBack + lgsD / 2, wallH / 2, sz);
    const sFlg1 = new THREE.Mesh(new THREE.BoxGeometry(0.004, wallH - 0.008, 0.045), lgsMat);
    sFlg1.position.set(xLgsBack + 0.005, wallH / 2, sz + 0.0205);
    const sFlg2 = new THREE.Mesh(new THREE.BoxGeometry(0.004, wallH - 0.008, 0.045), lgsMat);
    sFlg2.position.set(xLgsFront - 0.005, wallH / 2, sz + 0.0205);
    gLGS.add(sWeb, sFlg1, sFlg2);
  }

  // Horizontal Brace Channel (振れ止め C-19×10) at Y = 1.15m
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, lgsLen), metalMat);
  brace.position.set(xLgsBack + lgsD / 2, 1.15, lgsZMid);
  gLGS.add(brace);

  // -----------------------------------------------------------------------
  // 5. Interior Double Gypsum Board (PB-12.5 × 2 Layers, Staggered Cutaway!) + Baseboard
  // -----------------------------------------------------------------------
  const gPB = new THREE.Group();
  const pbGapBot = 0.010; // 10mm bottom moisture gap above RC slab
  const pbH = wallH - pbGapBot;

  // Layer 1 (捨張り PB-12.5mm) — stepped cutaway at -0.58m from +Z end
  const pb1Len = L - 0.62;
  const pb1ZMid = -L / 2 + pb1Len / 2;
  const pb1 = new THREE.Mesh(new THREE.BoxGeometry(pbT, pbH, pb1Len), pb1Mat);
  pb1.position.set(xLgsFront + pbT / 2, pbGapBot + pbH / 2, pb1ZMid);
  pb1.castShadow = pb1.receiveShadow = true;
  gPB.add(pb1);

  // Layer 2 (上張り PB-12.5mm, staggered cutaway showing both layers distinctly!)
  const pb2Len = L - 0.90;
  const pb2ZMid = -L / 2 + pb2Len / 2;
  const pb2 = new THREE.Mesh(new THREE.BoxGeometry(pbT, pbH, pb2Len), pb2Mat);
  pb2.position.set(xLgsFront + pbT * 1.5, pbGapBot + pbH / 2, pb2ZMid);
  pb2.castShadow = pb2.receiveShadow = true;
  gPB.add(pb2);

  // Soft Baseboard (ソフト巾木 H=60×t=3mm) along Layer 2 interior bottom
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.060, pb2Len), baseboardMat);
  baseboard.position.set(xLgsFront + pbT * 2 + 0.0025, 0.030, pb2ZMid);
  gPB.add(baseboard);

  // Spatial Callout Labels
  const lblExt = createPartLabelSprite('外部（ALC t=100 縦張り＋水切り）', '#f8fafc', '#0f172a');
  lblExt.position.set(-0.36, 1.35, 0.45);
  gALC.add(lblExt);

  const lblCurb = createPartLabelSprite('RC立上り 150×180（ALC受・配筋）', '#f1f5f9', '#334155');
  lblCurb.position.set(-0.34, 0.14, 0.52);
  gRC.add(lblCurb);

  const lblIns = createPartLabelSprite(isXPS ? '内断熱 XPS t=40（ALC裏面密着）' : '内断熱 発泡ウレタン t=35（ALC裏面密着）', '#e0f2fe', '#0369a1');
  lblIns.position.set(0.14, wallH + 0.18, 0.55);
  gIns.add(lblIns);

  const lblClear = createPartLabelSprite('クリアランス 25mm → LGS-65形', '#fef3c7', '#b45309');
  lblClear.position.set(0.24, wallH + 0.36, 0.25);
  gLGS.add(lblClear);

  const lblPB = createPartLabelSprite('室内側（石膏ボード PB-12.5×2層 千鳥張り）', '#f0fdf4', '#15803d');
  lblPB.position.set(0.68, 1.25, -0.30);
  gPB.add(lblPB);

  registerPart('rc-curb-slab', gRC);
  registerPart('alc-panel', gALC);
  registerPart('interior-insulation', gIns);
  registerPart('lgs-framing', gLGS);
  registerPart('double-pb', gPB);
  return null;
}


export function build2DSection({ model, spec }) {
  const mode = (spec && spec.mode) || 'urethane-spray';
  const isXPS = mode === 'xps-board';
  const insT = isXPS ? 40 : 35;
  const specTitle = isXPS
    ? '② 押出法ポリスチレン XPS t=40 接着 ＋ クリアランス25 ＋ LGS65 ＋ PB12.5×2'
    : '① 現場発泡ウレタン吹付 t=35 ＋ クリアランス25 ＋ LGS65 ＋ PB12.5×2';
  const k = 0.85, x0 = 280, y0 = 530;
  const px = mm => +(x0 + mm * k).toFixed(1);
  const py = mm => +(y0 - mm * k).toFixed(1);
  const xALC1 = 100, xIns1 = xALC1 + insT, xLGS0 = xIns1 + 25, xLGS1 = xLGS0 + 65, xPB1 = xLGS1 + 12.5, xPB2 = xLGS1 + 25;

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
      <pattern id="rcHatchE01" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>
      <pattern id="insHatchE01" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#8a8a8a"/><path d="M0,0 L12,12 M12,0 L0,12" stroke="#000000" stroke-width="0.9"/></pattern>
    </defs>
    <rect x="16" y="16" width="1088" height="788" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <text x="36" y="45" font-size="16" font-weight="800" fill="#0f172a">E-01 ALC＋内壁組合せ外壁（RC立上り納まり）縦断面詳細図（S=1/5）</text>
    <text x="36" y="64" font-size="11.5" fill="#475569">${specTitle}</text>
    <rect x="80" y="96" width="84" height="26" rx="4" fill="#f1f5f9" stroke="#64748b" stroke-width="1"/>
    <text x="122" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">外　部</text>
    <rect x="640" y="96" width="84" height="26" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1"/>
    <text x="682" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">室　内</text>
    <polygon points="${px(-10)},${py(-180)} ${px(460)},${py(-180)} ${px(460)},${py(0)} ${px(110)},${py(0)} ${px(110)},${py(180)} ${px(-10)},${py(180)}" fill="url(#rcHatchE01)"/>
    <polyline points="${px(-10)},${py(180)} ${px(-10)},${py(-180)} ${px(460)},${py(-180)}" fill="none" stroke="#0f172a" stroke-width="2.2"/>
    <polyline points="${px(110)},${py(180)} ${px(110)},${py(0)} ${px(460)},${py(0)}" fill="none" stroke="#0f172a" stroke-width="2.0"/>
    <line x1="${px(-10)}" y1="${py(180)}" x2="${px(110)}" y2="${py(180)}" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="6,4"/>
    <line x1="${px(20)}" y1="${py(145)}" x2="${px(20)}" y2="${py(-145)}" stroke="#b91c1c" stroke-width="1.3"/>
    <line x1="${px(80)}" y1="${py(145)}" x2="${px(80)}" y2="${py(-145)}" stroke="#b91c1c" stroke-width="1.3"/>
    <line x1="${px(20)}" y1="${py(-40)}" x2="${px(450)}" y2="${py(-40)}" stroke="#b91c1c" stroke-width="1.3"/>
    <line x1="${px(20)}" y1="${py(-140)}" x2="${px(450)}" y2="${py(-140)}" stroke="#b91c1c" stroke-width="1.3"/>
    <rect x="${px(0)}" y="${py(200)}" width="${px(100) - px(0)}" height="${py(180) - py(200)}" fill="#cbd5e1" stroke="#475569" stroke-width="1"/>
    <polyline points="${px(-28)},${py(158)} ${px(-22)},${py(182)} ${px(10)},${py(196)} ${px(10)},${py(220)}" fill="none" stroke="#0f172a" stroke-width="2.2"/>
    <rect x="${px(0)}" y="${py(560)}" width="${px(xALC1) - px(0)}" height="${py(200) - py(560)}" fill="#f1f5f9" stroke="#0f172a" stroke-width="2.0"/>
    <line x1="${px(30)}" y1="${py(550)}" x2="${px(30)}" y2="${py(215)}" stroke="#64748b" stroke-width="0.9" stroke-dasharray="5,4"/>
    <line x1="${px(70)}" y1="${py(550)}" x2="${px(70)}" y2="${py(215)}" stroke="#64748b" stroke-width="0.9" stroke-dasharray="5,4"/>
    <polyline points="${px(100)},${py(255)} ${px(100)},${py(180)} ${px(145)},${py(180)}" fill="none" stroke="#1e293b" stroke-width="3.2"/>
    <rect x="${px(xALC1)}" y="${py(560)}" width="${px(xIns1) - px(xALC1)}" height="${py(200) - py(560)}" fill="url(#insHatchE01)" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(xIns1)}" y="${py(560)}" width="${px(xLGS0) - px(xIns1)}" height="${py(0) - py(560)}" fill="#f8fafc" stroke="#94a3b8" stroke-width="0.7" stroke-dasharray="3,3"/>
    <rect x="${px(xLGS0)}" y="${py(560)}" width="${px(xLGS1) - px(xLGS0)}" height="${py(0) - py(560)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.5"/>
    <polyline points="${px(xLGS0)},${py(40)} ${px(xLGS0)},${py(0)} ${px(xLGS1)},${py(0)} ${px(xLGS1)},${py(40)}" fill="none" stroke="#0284c7" stroke-width="2.6"/>
    <rect x="${px(xLGS1)}" y="${py(560)}" width="${px(xPB1) - px(xLGS1)}" height="${py(10) - py(560)}" fill="#fef9c3" stroke="#0f172a" stroke-width="1.1"/>
    <rect x="${px(xPB1)}" y="${py(560)}" width="${px(xPB2) - px(xPB1)}" height="${py(10) - py(560)}" fill="#fef08a" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(xPB2)}" y="${py(60)}" width="7" height="${py(0) - py(60)}" fill="#334155"/>
    <line x1="120" y1="${py(0)}" x2="760" y2="${py(0)}" stroke="#0284c7" stroke-width="0.8" stroke-dasharray="10,4,2,4"/>
    <text x="766" y="${py(0) + 4}" font-size="10.5" font-weight="700" fill="#0284c7">SL ±0</text>
    ${dimH(px(0), px(xALC1), py(615), 'ALC 100', py(560), py(560))}
    ${dimH(px(xALC1), px(xIns1), py(615), String(insT), py(560), py(560))}
    ${dimH(px(xIns1), px(xLGS0), py(650), '空隙25', py(560), py(560))}
    ${dimH(px(xLGS0), px(xLGS1), py(615), 'LGS 65', py(560), py(560))}
    ${dimH(px(xLGS1), px(xPB2), py(650), 'PB 25', py(560), py(560))}
    ${dimV(190, py(180), py(0), 'RC立上り 180', px(-10), px(-10), 'left')}
    ${dimV(190, py(0), py(-180), 'スラブ 180', px(-10), px(-10), 'left')}
    ${leader(px(50), py(440), px(420), py(510), 680, 'ALC外壁パネル t=100（縦張り）', 'ベースアングル L-65＋敷モルタル t=20')}
    ${leader(px(xALC1 + insT / 2), py(390), px(420), py(430), 680, isXPS ? '押出法ポリスチレン XPS 3種b t=40' : '現場発泡硬質ウレタン吹付 t=35', 'ALC室内面密着（断熱共通凡例）')}
    ${leader(px(xLGS0 + 32), py(310), px(420), py(350), 680, '軽鉄下地 LGS-65（クリアランス25mm）', '断熱材との干渉回避・ランナーピン留め')}
    ${leader(px(xPB2), py(230), px(420), py(270), 680, '石膏ボード PB-12.5×2（千鳥張り）', '下端クリアランス10mm＋ソフト巾木 H=60')}
    ${leader(px(-15), py(175), px(-120), py(240), 155, 'アルミ水切り＋シール', '雨仕舞い・2面接着')}
    <rect x="760" y="734" width="328" height="56" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
    <text x="774" y="756" font-size="11.5" font-weight="800" fill="#0f172a">LOD 400 LAB ｜ E-01 ALC外壁納まり</text>
    <text x="774" y="776" font-size="10" fill="#475569">尺度：S=1/5　単位：mm　RC・断熱共通凡例準拠</text>
  </svg>`;
}
