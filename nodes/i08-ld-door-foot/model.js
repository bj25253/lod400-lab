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
  sp.scale.set(0.40, 0.06, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'sus-threshold';
  const isBarrierFree = mode === 'barrier-free';

  // Exact architectural coordinates (1 unit = 1000mm = 1m)
  const wallHalf = 0.045;
  const frameDepthHalf = 0.049;
  const frameFaceW = 0.032;
  const frameEmbedY = -0.030;
  const jambH = 0.880;
  const doorThick = 0.036;
  const doorClearX = 0.003;     // 3mm hinge-side jamb clearance (チリ)
  const doorClearY = 0.010;     // 10mm undercut above FL ±0
  const doorZCenter = 0.006;    // Seated cleanly against door stop (Z = -0.012..+0.024)

  // Materials
  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 2.5, repeatY: 0.8 });
  const rcMat = createSmartMaterial('concrete', 0xb4b8be, { roughness: 0.88, metalness: 0.02 });
  const mortarMat = createSmartMaterial('mortar', 0xcbd5e1, { roughness: 0.90, metalness: 0.0 });
  const floorFinMat = createSmartMaterial('concrete', 0xe2e8f0, { roughness: 0.65, metalness: 0.04 });
  const rebarMat = createSmartMaterial('steel', 0xb91c1c, { roughness: 0.45, metalness: 0.65 });
  const lgsMat = createSmartMaterial('steel', 0x94a3b8, { roughness: 0.35, metalness: 0.82 });
  const pbMat = createSmartMaterial('gypsum', 0xf1f5f9, { roughness: 0.90, metalness: 0.0 });
  const baseboardMat = createSmartMaterial('rubber', 0x475569, { roughness: 0.72, metalness: 0.05 });
  const sealMat = createSmartMaterial('rubber', 0x1e293b, { roughness: 0.82, metalness: 0.02 });
  const frameMat = createSmartMaterial('steel', 0x334155, { roughness: 0.36, metalness: 0.68 });
  const frameInnerMortarMat = createSmartMaterial('mortar', 0xb8b2a6, { roughness: 0.92, metalness: 0.0 });
  const susMat = createSmartMaterial('steel', 0xdce3ec, { roughness: 0.22, metalness: 0.90 });
  const doorSkinMat = createSmartMaterial('steel', 0x2563eb, { roughness: 0.34, metalness: 0.52 });
  const doorCoreMat = createSmartMaterial('wood', 0xd9a05b, { roughness: 0.86, metalness: 0.0 });
  const doorSteelReinfMat = createSmartMaterial('steel', 0x1e3a5f, { roughness: 0.38, metalness: 0.76 });
  const hingeMat = createSmartMaterial('steel', 0xd97706, { roughness: 0.24, metalness: 0.88 });
  const hingeSleeveMat = createSmartMaterial('steel', 0xb45309, { roughness: 0.26, metalness: 0.86 });
  const bearingMat = createSmartMaterial('rubber', 0x0f172a, { roughness: 0.55, metalness: 0.20 });
  const screwMat = createSmartMaterial('steel', 0x0f172a, { roughness: 0.30, metalness: 0.88 });

  // Helper: Extrude 2D (X_world, Z_world) profile along Y from y0 to y1
  function extrudeAlongY(ptsXZ, y0, y1, mat) {
    const shape = new THREE.Shape();
    shape.moveTo(ptsXZ[0][0], -ptsXZ[0][1]);
    for (let i = 1; i < ptsXZ.length; i++) shape.lineTo(ptsXZ[i][0], -ptsXZ[i][1]);
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, y0, 0);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  // -----------------------------------------------------------------------
  // 1. RC Floor Slab (t=150, Color 8 Gray Triple-Line Cut Hatch) + Leveling Mortar + Floor Finish
  // -----------------------------------------------------------------------
  const gFloor = new THREE.Group();
  const flX0 = -0.64, flX1 = 0.56, flW = flX1 - flX0, flXC = (flX0 + flX1) / 2;
  const flD = 0.76;

  const rcSlab = new THREE.Mesh(
    new THREE.BoxGeometry(flW, 0.150, flD),
    [rcCutMat, rcCutMat, rcMat, rcMat, rcCutMat, rcCutMat]
  );
  rcSlab.position.set(flXC, -0.125, 0);
  rcSlab.receiveShadow = true;
  gFloor.add(rcSlab);

  for (const rz of [-0.28, -0.14, 0, 0.14, 0.28]) {
    const bx = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, flW, 8), rebarMat);
    bx.rotation.z = Math.PI / 2;
    bx.position.set(flXC, -0.095, rz);
    gFloor.add(bx);
  }
  for (const rx of [-0.45, -0.25, -0.05, 0.15, 0.35]) {
    const bz = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, flD, 8), rebarMat);
    bz.rotation.x = Math.PI / 2;
    bz.position.set(rx, -0.110, 0);
    gFloor.add(bz);
  }

  const mBase = new THREE.Mesh(new THREE.BoxGeometry(flW, 0.020, flD), mortarMat);
  mBase.position.set(flXC, -0.040, 0);
  gFloor.add(mBase);
  const mLeft = new THREE.Mesh(new THREE.BoxGeometry(0 - flX0, 0.025, flD), mortarMat);
  mLeft.position.set(flX0 / 2, -0.0175, 0);
  const mRight = new THREE.Mesh(new THREE.BoxGeometry(flX1 - frameFaceW, 0.025, flD), mortarMat);
  mRight.position.set((frameFaceW + flX1) / 2, -0.0175, 0);
  const mFront = new THREE.Mesh(new THREE.BoxGeometry(frameFaceW, 0.025, flD / 2 - frameDepthHalf), mortarMat);
  mFront.position.set(frameFaceW / 2, -0.0175, (frameDepthHalf + flD / 2) / 2);
  const mBack = new THREE.Mesh(new THREE.BoxGeometry(frameFaceW, 0.025, flD / 2 - frameDepthHalf), mortarMat);
  mBack.position.set(frameFaceW / 2, -0.0175, -(frameDepthHalf + flD / 2) / 2);
  gFloor.add(mLeft, mRight, mFront, mBack);

  const sillHalfZ = isBarrierFree ? 0.003 : 0.020;
  const finFrontD = flD / 2 - frameDepthHalf;
  const finFront = new THREE.Mesh(new THREE.BoxGeometry(flW, 0.005, finFrontD), floorFinMat);
  finFront.position.set(flXC, -0.0025, frameDepthHalf + finFrontD / 2);
  finFront.receiveShadow = true;
  const finBack = new THREE.Mesh(new THREE.BoxGeometry(flW, 0.005, finFrontD), floorFinMat);
  finBack.position.set(flXC, -0.0025, -(frameDepthHalf + finFrontD / 2));
  finBack.receiveShadow = true;
  const openStripD = frameDepthHalf - sillHalfZ;
  const finOpenF = new THREE.Mesh(new THREE.BoxGeometry(0 - flX0, 0.005, openStripD), floorFinMat);
  finOpenF.position.set(flX0 / 2, -0.0025, sillHalfZ + openStripD / 2);
  const finOpenB = new THREE.Mesh(new THREE.BoxGeometry(0 - flX0, 0.005, openStripD), floorFinMat);
  finOpenB.position.set(flX0 / 2, -0.0025, -(sillHalfZ + openStripD / 2));
  gFloor.add(finFront, finBack, finOpenF, finOpenB);

  // -----------------------------------------------------------------------
  // 2. Partition Wall: LGS-65 (Doubled Opening Stud) + PB t=12.5×2 + Soft Baseboard H=60
  // -----------------------------------------------------------------------
  const gWall = new THREE.Group();
  const wallX0 = frameFaceW + 0.002;
  const wallX1 = 0.540;
  const wallLen = wallX1 - wallX0;
  const wallXC = (wallX0 + wallX1) / 2;

  const runWeb = new THREE.Mesh(new THREE.BoxGeometry(wallLen, 0.002, 0.065), lgsMat);
  runWeb.position.set(wallXC, 0.001, 0);
  gWall.add(runWeb);
  for (const rz of [-0.0315, 0.0315]) {
    const runFlg = new THREE.Mesh(new THREE.BoxGeometry(wallLen, 0.040, 0.002), lgsMat);
    runFlg.position.set(wallXC, 0.020, rz);
    gWall.add(runFlg);
  }
  for (const px of [0.10, 0.32, 0.48]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 8), screwMat);
    pin.position.set(px, 0.006, 0);
    gWall.add(pin);
  }

  function addLGSStud(xPos, faceDirX) {
    const h = jambH - 0.004;
    const web = new THREE.Mesh(new THREE.BoxGeometry(0.002, h, 0.065), lgsMat);
    web.position.set(xPos, 0.002 + h / 2, 0);
    gWall.add(web);
    for (const sz of [-0.0315, 0.0315]) {
      const flg = new THREE.Mesh(new THREE.BoxGeometry(0.045, h, 0.002), lgsMat);
      flg.position.set(xPos + faceDirX * 0.0225, 0.002 + h / 2, sz);
      gWall.add(flg);
    }
  }
  addLGSStud(wallX0 + 0.004, 1);
  addLGSStud(wallX0 + 0.052, -1);
  addLGSStud(wallX0 + 0.340, 1);

  const pbFront = new THREE.Mesh(new THREE.BoxGeometry(wallLen - 0.14, jambH - 0.010, 0.0125), pbMat);
  pbFront.position.set(wallX0 + 0.14 + (wallLen - 0.14) / 2, 0.010 + (jambH - 0.010) / 2, 0.0325 + 0.00625);
  pbFront.receiveShadow = true;
  const pbFrontLow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.0125), pbMat);
  pbFrontLow.position.set(wallX0 + 0.07, 0.010 + 0.14, 0.0325 + 0.00625);
  const pbBack = new THREE.Mesh(new THREE.BoxGeometry(wallLen, jambH - 0.010, 0.0125), pbMat);
  pbBack.position.set(wallXC, 0.010 + (jambH - 0.010) / 2, -(0.0325 + 0.00625));
  pbBack.receiveShadow = true;
  gWall.add(pbFront, pbFrontLow, pbBack);

  const bbX0 = frameFaceW + 0.010;
  const bbLen = wallX1 - bbX0;
  for (const sgn of [1, -1]) {
    const bb = new THREE.Mesh(new THREE.BoxGeometry(bbLen, 0.060, 0.0025), baseboardMat);
    bb.position.set(bbX0 + bbLen / 2, 0.030, sgn * (wallHalf + 0.00125));
    gWall.add(bb);
    const caulk = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.060, 0.003), sealMat);
    caulk.position.set(bbX0 - 0.0015, 0.030, sgn * (wallHalf + 0.0015));
    gWall.add(caulk);
  }

  // -----------------------------------------------------------------------
  // 3. LD Steel Door Frame (Right Jamb t=1.6, Door Stop, FL-30 Embedment, Internal Mortar & Hinge Reinf)
  // -----------------------------------------------------------------------
  const gFrame = new THREE.Group();
  const frameTotalH = jambH - frameEmbedY;
  const frameYC = (frameEmbedY + jambH) / 2;
  const fT = 0.002;

  for (const sgn of [1, -1]) {
    const face = new THREE.Mesh(new THREE.BoxGeometry(frameFaceW + 0.007, frameTotalH, fT), frameMat);
    face.position.set((frameFaceW + 0.007) / 2, frameYC, sgn * (frameDepthHalf - fT / 2));
    face.castShadow = face.receiveShadow = true;
    gFrame.add(face);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(fT, frameTotalH, 0.005), frameMat);
    lip.position.set(frameFaceW + 0.007 - fT / 2, frameYC, sgn * (frameDepthHalf - 0.0025));
    gFrame.add(lip);
  }
  const rabbetD = frameDepthHalf - (-0.014);
  const rabbet = new THREE.Mesh(new THREE.BoxGeometry(fT, frameTotalH, rabbetD), frameMat);
  rabbet.position.set(fT / 2, frameYC, (-0.014 + frameDepthHalf) / 2);
  rabbet.castShadow = true;
  gFrame.add(rabbet);

  const stopD = (-0.014) - (-frameDepthHalf);
  const stopFront = new THREE.Mesh(new THREE.BoxGeometry(0.015, frameTotalH, fT), frameMat);
  stopFront.position.set(-0.0075, frameYC, -0.014 - fT / 2);
  const stopFace = new THREE.Mesh(new THREE.BoxGeometry(fT, frameTotalH, stopD), frameMat);
  stopFace.position.set(-0.015 + fT / 2, frameYC, (-frameDepthHalf + (-0.014)) / 2);
  const stopBack = new THREE.Mesh(new THREE.BoxGeometry(0.015, frameTotalH, fT), frameMat);
  stopBack.position.set(-0.0075, frameYC, -frameDepthHalf + fT / 2);
  gFrame.add(stopFront, stopFace, stopBack);

  const frameMortar = new THREE.Mesh(new THREE.BoxGeometry(frameFaceW - 0.004, frameTotalH - 0.006, wallHalf * 2 - 0.004), frameInnerMortarMat);
  frameMortar.position.set(frameFaceW / 2, frameYC, 0);
  gFrame.add(frameMortar);

  const footAncV = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.045, 0.055), doorSteelReinfMat);
  footAncV.position.set(frameFaceW + 0.0015, frameEmbedY + 0.0225, 0);
  const footAncH = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.003, 0.055), doorSteelReinfMat);
  footAncH.position.set(frameFaceW + 0.0275, frameEmbedY + 0.0015, 0);
  const footPin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.024, 8), screwMat);
  footPin.position.set(frameFaceW + 0.042, frameEmbedY - 0.008, 0);
  gFrame.add(footAncV, footAncH, footPin);

  for (const ay of [0.16, 0.50, 0.80]) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.036, 0.056), doorSteelReinfMat);
    clip.position.set(frameFaceW + 0.0175, ay, 0);
    gFrame.add(clip);
    for (const sz of [-0.018, 0.018]) {
      const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.014, 6), screwMat);
      sc.rotation.z = Math.PI / 2;
      sc.position.set(frameFaceW + 0.010, ay, sz);
      gFrame.add(sc);
    }
  }

  // Internal Jamb Hinge Reinforcement Plate (枠側丁番補強板 t=3.2 + タップ加工) at Y=200mm
  const jambReinf = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.160, 0.038), doorSteelReinfMat);
  jambReinf.position.set(0.004, 0.200, 0.008);
  gFrame.add(jambReinf);

  // -----------------------------------------------------------------------
  // 4. Threshold Sill (SUS304 Flat Bar + Anchor Lugs) OR Barrier-Free Divider + Auto-Drop Seal
  // -----------------------------------------------------------------------
  const gSill = new THREE.Group();
  const openLen = 0 - flX0;
  if (!isBarrierFree) {
    const sillBar = new THREE.Mesh(new THREE.BoxGeometry(openLen, 0.0035, 0.040), susMat);
    sillBar.position.set(flX0 / 2, 0.00175, 0);
    sillBar.receiveShadow = true;
    gSill.add(sillBar);
    for (const sz of [-0.021, 0.021]) {
      const bev = new THREE.Mesh(new THREE.BoxGeometry(openLen, 0.002, 0.004), susMat);
      bev.position.set(flX0 / 2, 0.001, sz);
      gSill.add(bev);
    }
    for (const ax of [-0.52, -0.30, -0.08]) {
      const lugV = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.032, 0.003), susMat);
      lugV.position.set(ax, -0.016, 0);
      const lugH = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.003, 0.028), susMat);
      lugH.position.set(ax, -0.032, 0);
      gSill.add(lugV, lugH);
    }
  } else {
    const divStrip = new THREE.Mesh(new THREE.BoxGeometry(openLen, 0.005, 0.006), susMat);
    divStrip.position.set(flX0 / 2, -0.0025, 0);
    gSill.add(divStrip);
    const dropLen = 0.57;
    const dropCase = new THREE.Mesh(new THREE.BoxGeometry(dropLen, 0.026, 0.014), susMat);
    dropCase.position.set(-doorClearX - 0.012 - dropLen / 2, doorClearY + 0.014, doorZCenter);
    const dropRubber = new THREE.Mesh(new THREE.BoxGeometry(dropLen - 0.008, 0.012, 0.007), sealMat);
    dropRubber.position.set(-doorClearX - 0.012 - dropLen / 2, doorClearY - 0.004, doorZCenter);
    const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.016, 8), hingeMat);
    plunger.rotation.z = Math.PI / 2;
    plunger.position.set(-doorClearX - 0.004, doorClearY + 0.014, doorZCenter);
    gSill.add(dropCase, dropRubber, plunger);
  }

  // -----------------------------------------------------------------------
  // 5. LD Door Leaf Right-Bottom Corner (t=36mm, Cutaway showing Honeycomb Core & Channels)
  // -----------------------------------------------------------------------
  const gDoor = new THREE.Group();
  const dX1 = -doorClearX;          // -0.003m
  const dX0 = -0.600;
  const dW = dX1 - dX0;
  const dY0 = doorClearY;           // +0.010m
  const dY1 = 0.840;
  const dH = dY1 - dY0;
  const skinT = 0.0015;

  const backSkin = new THREE.Mesh(new THREE.BoxGeometry(dW, dH, skinT), doorSkinMat);
  backSkin.position.set((dX0 + dX1) / 2, dY0 + dH / 2, doorZCenter - doorThick / 2 + skinT / 2);
  backSkin.castShadow = backSkin.receiveShadow = true;
  gDoor.add(backSkin);

  const frontLower = new THREE.Mesh(new THREE.BoxGeometry(dW, 0.34, skinT), doorSkinMat);
  frontLower.position.set((dX0 + dX1) / 2, dY0 + 0.17, doorZCenter + doorThick / 2 - skinT / 2);
  frontLower.castShadow = true;
  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(0.24, dH - 0.34, skinT), doorSkinMat);
  frontRight.position.set(dX1 - 0.12, dY0 + 0.34 + (dH - 0.34) / 2, doorZCenter + doorThick / 2 - skinT / 2);
  frontRight.castShadow = true;
  gDoor.add(frontLower, frontRight);

  const rightStile = new THREE.Mesh(new THREE.BoxGeometry(0.026, dH, doorThick - skinT * 2), doorSteelReinfMat);
  rightStile.position.set(dX1 - 0.013, dY0 + dH / 2, doorZCenter);
  gDoor.add(rightStile);

  const botChH = isBarrierFree ? 0.012 : 0.035;
  const botChY = isBarrierFree ? dY0 + 0.034 : dY0 + botChH / 2;
  const botChannel = new THREE.Mesh(new THREE.BoxGeometry(dW - 0.026, botChH, doorThick - skinT * 2), doorSteelReinfMat);
  botChannel.position.set((dX0 + (dX1 - 0.026)) / 2, botChY, doorZCenter);
  gDoor.add(botChannel);

  const cornerGus = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, doorThick - 0.008), doorSteelReinfMat);
  cornerGus.position.set(dX1 - 0.026 - 0.0475, dY0 + 0.035 + 0.0475, doorZCenter);
  gDoor.add(cornerGus);

  const coreX0 = dX0 + 0.010, coreX1 = dX1 - 0.030;
  const coreY0 = dY0 + 0.042, coreY1 = dY1 - 0.010;
  const coreD = doorThick - skinT * 2 - 0.002;
  for (let cx = coreX0; cx <= coreX1; cx += 0.048) {
    const stripV = new THREE.Mesh(new THREE.BoxGeometry(0.002, coreY1 - coreY0, coreD), doorCoreMat);
    stripV.position.set(cx, (coreY0 + coreY1) / 2, doorZCenter);
    gDoor.add(stripV);
  }
  for (let cy = coreY0; cy <= coreY1; cy += 0.048) {
    const stripH = new THREE.Mesh(new THREE.BoxGeometry(coreX1 - coreX0, 0.002, coreD), doorCoreMat);
    stripH.position.set((coreX0 + coreX1) / 2, cy, doorZCenter);
    gDoor.add(stripH);
  }

  // Door-side internal Hinge Backer Plate (扉側丁番補強板 t=3.2) at Y=200mm
  const doorHingeBack = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.150, 0.030), doorSteelReinfMat);
  doorHingeBack.position.set(dX1 - 0.003, 0.200, doorZCenter);
  gDoor.add(doorHingeBack);

  // -----------------------------------------------------------------------
  // 6. Realistic Mechanical Flag Hinge (SUS304 旗丁番 127×102×3.0mm — Split Lower Pin & Upper Lift-Off Sleeve + Cranked Leaves + 8-M5 Screws!)
  // -----------------------------------------------------------------------
  const gHinge = new THREE.Group();
  const hY = 0.200;        // Standard Japanese lower hinge center height = 200mm from FL
  const hH = 0.127;        // 127mm total barrel height
  const hHalf = hH / 2;    // 0.0635m
  const hXPin = -0.0015;   // Centered in the 3mm jamb clearance (チリ 3mm)
  const hZPin = doorZCenter + doorThick / 2 + 0.010; // +0.034m (projects 10mm clear of door front face for full 180° swing!)
  const barrelR = 0.008;   // φ16mm stainless barrel

  // 6a. Internal Stainless Lift-Off Hinge Shaft Pin (心棒 φ10mm welded into lower jamb barrel, extending into upper sleeve!)
  const innerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, hH - 0.008, 14), susMat);
  innerPin.position.set(hXPin, hY, hZPin);
  gHinge.add(innerPin);

  // 6b. Lower Fixed Barrel (枠側下部ナックル: hY - 0.0635 -> hY - 0.002) + Bottom Finial Cap (擬宝珠)
  const lowBarrelH = hHalf - 0.002;
  const lowBarrel = new THREE.Mesh(new THREE.CylinderGeometry(barrelR, barrelR, lowBarrelH, 16), hingeMat);
  lowBarrel.position.set(hXPin, hY - 0.002 - lowBarrelH / 2, hZPin);
  lowBarrel.castShadow = true;
  const botCap = new THREE.Mesh(new THREE.SphereGeometry(barrelR * 0.96, 12, 10), hingeMat);
  botCap.position.set(hXPin, hY - hHalf, hZPin);
  gHinge.add(lowBarrel, botCap);

  // 6c. Thrust Bearing / Nylon Slip Ring (スラストワッシャー / 樹脂リング @Y=hY) separating lower & upper halves!
  const thrustRing = new THREE.Mesh(new THREE.CylinderGeometry(barrelR + 0.0008, barrelR + 0.0008, 0.004, 16), bearingMat);
  thrustRing.position.set(hXPin, hY, hZPin);
  gHinge.add(thrustRing);

  // 6d. Upper Rotating Sleeve Barrel (扉側上部ナックル: hY + 0.002 -> hY + 0.0635) + Top Finial Cap (擬宝珠)
  const upBarrelH = hHalf - 0.002;
  const upBarrel = new THREE.Mesh(new THREE.CylinderGeometry(barrelR, barrelR, upBarrelH, 16), hingeSleeveMat);
  upBarrel.position.set(hXPin, hY + 0.002 + upBarrelH / 2, hZPin);
  upBarrel.castShadow = true;
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(barrelR * 0.96, 12, 10), hingeSleeveMat);
  topCap.position.set(hXPin, hY + hHalf, hZPin);
  gHinge.add(upBarrel, topCap);

  // 6e. Jamb-Side Cranked Leaf (枠側クランク羽根 t=3.0mm): Welded tangentially to Lower Barrel -> bends cleanly onto X=0 jamb mortise!
  const jambLeafXZ = [
    [hXPin + 0.003, hZPin - 0.003],
    [hXPin + 0.006, hZPin - 0.005],
    [0.001, doorZCenter + doorThick / 2 + 0.002],
    [0.001, -0.008],
    [-0.0012, -0.008],
    [-0.0012, doorZCenter + doorThick / 2 + 0.001]
  ];
  const jambLeafMesh = extrudeAlongY(jambLeafXZ, hY - hHalf + 0.004, hY - 0.003, hingeMat);
  gHinge.add(jambLeafMesh);
  // 4-M5 Countersunk Flat-Head Screws (枠側皿小ねじ 4-M5) threading horizontally into jamb reinforcement plate!
  for (const [sy, sz] of [[-0.048, 0.002], [-0.048, 0.016], [-0.018, 0.002], [-0.018, 0.016]]) {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.012, 8), screwMat);
    sc.rotation.z = Math.PI / 2;
    sc.position.set(0.001, hY + sy, sz);
    gHinge.add(sc);
  }

  // 6f. Door-Side Cranked Leaf (扉側クランク羽根 t=3.0mm): Welded tangentially to Upper Barrel -> bends cleanly onto X=-0.003 door stile mortise!
  const doorLeafXZ = [
    [hXPin - 0.003, hZPin - 0.003],
    [hXPin - 0.006, hZPin - 0.005],
    [dX1 - 0.001, doorZCenter + doorThick / 2 + 0.002],
    [dX1 - 0.001, -0.008],
    [dX1 + 0.0012, -0.008],
    [dX1 + 0.0012, doorZCenter + doorThick / 2 + 0.001]
  ];
  const doorLeafMesh = extrudeAlongY(doorLeafXZ, hY + 0.003, hY + hHalf - 0.004, hingeSleeveMat);
  gHinge.add(doorLeafMesh);
  // 4-M5 Countersunk Flat-Head Screws (扉側皿小ねじ 4-M5) threading horizontally into door stile backer plate!
  for (const [sy, sz] of [[0.018, 0.002], [0.018, 0.016], [0.048, 0.002], [0.048, 0.016]]) {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.012, 8), screwMat);
    sc.rotation.z = Math.PI / 2;
    sc.position.set(dX1 - 0.001, hY + sy, sz);
    gHinge.add(sc);
  }

  // Continuous EPDM Acoustic Gasket (戸当り気密パッキン) along door stop face
  const gasket = new THREE.Mesh(new THREE.BoxGeometry(0.006, jambH - 0.005, 0.004), sealMat);
  gasket.position.set(-0.007, (jambH + 0.005) / 2, -0.012 + 0.002);
  gHinge.add(gasket);

  // Spatial Labels
  const lblFL = createPartLabelSprite('FL ±0（枠FL-30埋込・RC8灰3本斜線）', '#f8fafc', '#0f172a');
  lblFL.position.set(0.28, -0.07, 0.34);
  gFloor.add(lblFL);
  const lblHinge = createPartLabelSprite('SUS304旗丁番（上下分離軸＋スラスト輪＋クランク羽根8-M5）', '#fff7ed', '#c2410c');
  lblHinge.position.set(-0.18, 0.24, 0.26);
  gHinge.add(lblHinge);
  const lblSill = createPartLabelSprite(isBarrierFree ? 'ノン沓摺り＋オートドロップシール（下端10mm）' : 'SUSフラット沓摺り（H=3mm・アンカー足）', '#e0f2fe', '#0369a1');
  lblSill.position.set(-0.34, 0.06, 0.26);
  gSill.add(lblSill);
  const lblWall = createPartLabelSprite('LGS-65開口Wスタッド＋PB12.5＋巾木H=60', '#fef3c7', '#b45309');
  lblWall.position.set(0.32, 0.62, 0.22);
  gWall.add(lblWall);

  registerPart('floor-slab', gFloor);
  registerPart('wall-lgs-pb', gWall);
  registerPart('door-frame', gFrame);
  registerPart('threshold-sill', gSill);
  registerPart('door-leaf', gDoor);
  registerPart('hinge-hardware', gHinge);
  return null;
}


export function build2DSection({ model, spec }) {
  const mode = (spec && spec.mode) || 'sus-threshold';
  const isBF = mode === 'barrier-free';
  const specTitle = isBF
    ? '② バリアフリー（ノン沓摺り・SUS見切り目地＋扉下端10mm＋オートドロップシール）'
    : '① SUS304フラット沓摺り（H=3mm・アンカー足付・鋼製枠FL-30埋込＋モルタル詰め）';

  // 1mm = 1.65px; X=0 (Door centerline) -> px=440, Y=0 (FL finished floor) -> py=510
  const k = 1.65, x0 = 440, y0 = 510;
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

  const threshSvg = isBF ? `
    <!-- Barrier-free SUS Flat Divider Strip (flush at FL±0) -->
    <rect x="${px(-12)}" y="${py(0)}" width="${px(12) - px(-12)}" height="${py(-12) - py(0)}" fill="#94a3b8" stroke="#0f172a" stroke-width="1.3"/>
    <!-- Auto Drop Seal housed in door leaf bottom (Y=10..42, rubber gasket drops to FL±0) -->
    <rect x="${px(-10)}" y="${py(42)}" width="${px(10) - px(-10)}" height="${py(10) - py(42)}" fill="#475569" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="${px(-5)}" y="${py(10)}" width="${px(5) - px(-5)}" height="${py(0) - py(10)}" fill="#0f172a"/>
  ` : `
    <!-- SUS304 Flat Threshold H=3mm + Anchor Legs embedded in mortar -->
    <rect x="${px(-52)}" y="${py(3)}" width="${px(52) - px(-52)}" height="${py(-6) - py(3)}" fill="#94a3b8" stroke="#0f172a" stroke-width="1.5"/>
    <polyline points="${px(-36)},${py(-6)} ${px(-36)},${py(-28)} ${px(-24)},${py(-28)}" fill="none" stroke="#334155" stroke-width="2.2"/>
    <polyline points="${px(36)},${py(-6)} ${px(36)},${py(-28)} ${px(24)},${py(-28)}" fill="none" stroke="#334155" stroke-width="2.2"/>
  `;

  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 820" style="width:100%;height:100%;background:#ffffff;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;">
    <defs>
      <pattern id="rcHatchI08" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#c0c0c0"/><line x1="0" y1="0" x2="0" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="4" y1="0" x2="4" y2="48" stroke="#000000" stroke-width="0.9"/><line x1="8" y1="0" x2="8" y2="48" stroke="#000000" stroke-width="0.9"/></pattern>
    </defs>
    <rect x="16" y="16" width="1088" height="788" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <text x="36" y="45" font-size="16" font-weight="800" fill="#0f172a">I-08 LD建具（軽量ドア）脚部・沓摺り納まり 縦断面詳細図（S=1/2）</text>
    <text x="36" y="64" font-size="11.5" fill="#475569">${specTitle}</text>

    <rect x="120" y="96" width="84" height="26" rx="4" fill="#f1f5f9" stroke="#64748b" stroke-width="1"/>
    <text x="162" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">廊下側</text>
    <rect x="640" y="96" width="84" height="26" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1"/>
    <text x="682" y="113" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">居室側</text>

    <!-- RC Slab (Y=-140..-45) + Leveling Mortar (Y=-45..-5) + Floor Finish t=5 (Y=-5..0) -->
    <rect x="${px(-210)}" y="${py(-45)}" width="${px(210) - px(-210)}" height="${py(-140) - py(-45)}" fill="url(#rcHatchI08)"/>
    <line x1="${px(-210)}" y1="${py(-140)}" x2="${px(210)}" y2="${py(-140)}" stroke="#0f172a" stroke-width="2.0"/>
    <line x1="${px(-210)}" y1="${py(-45)}" x2="${px(210)}" y2="${py(-45)}" stroke="#0f172a" stroke-width="1.4" stroke-dasharray="6,4"/>
    <rect x="${px(-210)}" y="${py(-5)}" width="${px(210) - px(-210)}" height="${py(-45) - py(-5)}" fill="#e2e8f0" stroke="#64748b" stroke-width="1"/>
    <rect x="${px(-210)}" y="${py(0)}" width="${px(210) - px(-210)}" height="${py(-5) - py(0)}" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.3"/>

    <!-- LD Steel Door Frame Jamb Embedded FL-30 (Background Profile, dashed behind leaf) -->
    <rect x="${px(-55)}" y="${py(220)}" width="${px(55) - px(-55)}" height="${py(-30) - py(220)}" fill="none" stroke="#475569" stroke-width="1.5" stroke-dasharray="5,3"/>
    <!-- Mortar Fill inside Frame Foot (Y=-30..0) -->
    <rect x="${px(-55)}" y="${py(0)}" width="${px(55) - px(-55)}" height="${py(-30) - py(0)}" fill="#94a3b8" fill-opacity="0.35" stroke="#475569" stroke-width="1"/>

    <!-- LD Door Leaf Cut Section (t=40, X=-20..+20, Y=10..220) -->
    <rect x="${px(-20)}" y="${py(220)}" width="${px(20) - px(-20)}" height="${py(10) - py(220)}" fill="#f8fafc" stroke="#0f172a" stroke-width="2.0"/>
    <!-- Internal honeycomb core / bottom rail channel -->
    <rect x="${px(-18)}" y="${py(52)}" width="${px(18) - px(-18)}" height="${py(10) - py(52)}" fill="#cbd5e1" stroke="#334155" stroke-width="1.1"/>
    <!-- Lower Flag Hinge (SUS304) shown at rear -->
    <rect x="${px(-32)}" y="${py(165)}" width="${px(-20) - px(-32)}" height="${py(105) - py(165)}" fill="#64748b" stroke="#0f172a" stroke-width="1.3"/>

    ${threshSvg}

    <!-- FL Datum -->
    <line x1="120" y1="${py(0)}" x2="780" y2="${py(0)}" stroke="#0284c7" stroke-width="0.9" stroke-dasharray="10,4,2,4"/>
    <text x="786" y="${py(0) + 4}" font-size="11" font-weight="700" fill="#0284c7">FL ±0</text>

    <!-- Dimensions -->
    ${dimH(px(-20), px(20), py(245), '扉厚 40', py(220), py(220))}
    ${dimH(px(-55), px(55), py(278), '枠見込 110', py(220), py(220))}
    ${dimV(240, py(10), py(0), 'クリア10', px(-20), px(-55), 'left')}
    ${dimV(240, py(0), py(-30), '枠埋込30', px(-55), px(-55), 'left')}
    ${dimV(240, py(-30), py(-45), 'モルタル', px(-55), px(-210), 'left')}

    <!-- Callouts -->
    ${leader(px(20), py(155), px(120), py(180), 680, 'LD軽量鋼製扉（t=40・鋼板0.8＋コア）', '下框補強チャンネル内蔵')}
    ${leader(px(-26), py(135), px(-120), py(155), 175, '下部旗丁番 SUS304', '鋼製竪枠へビス固定')}
    ${leader(px(15), py(isBF ? 22 : 3), px(130), py(80), 680, isBF ? 'オートドロップシール内蔵（遮音・遮煙）' : 'SUS304フラット沓摺り（H=3mm）', isBF ? 'ノン沓摺り＋SUS見切り目地（FLフラット）' : 'アンカー足付・枠内モルタル充填')}
    ${leader(px(55), py(-18), px(140), py(-70), 680, '鋼製枠脚部 FL-30 埋込納まり', 'RCスラブ上モルタル下地 t=40＋仕上 t=5')}

    <rect x="760" y="734" width="328" height="56" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
    <text x="774" y="756" font-size="11.5" font-weight="800" fill="#0f172a">LOD 400 LAB ｜ I-08 LD建具脚部納まり</text>
    <text x="774" y="776" font-size="10" fill="#475569">尺度：S=1/2　単位：mm　RC境界線ルール準拠</text>
  </svg>`;
}
