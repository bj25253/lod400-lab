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

function createInsulationHatchMaterial(clipPlane, opts = {}) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 2;
  for (let i = -128; i < 256; i += 24) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeatX || 3, opts.repeatY || 1);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0.0, clippingPlanes: clipPlane ? [clipPlane] : [] });
}

function createPartLabelSprite(text, bg = '#f8fafc', fg = '#0f172a') {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(4, 8, 312, 48);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 8, 312, 48);
  ctx.fillStyle = fg;
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 33);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.72, 0.145, 1);
  return sp;
}

export function buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial }) {
  const mode = spec.mode || 'asphalt-concrete';
  const S = 1 / 400; // 1m = 2.5 units -> 400mm = 1.0 unit (clean viewport scale)
  const L = 1600 * S; // Section depth along Z = 1600mm

  // Coordinates: X=0 is interior face of parapet wall; X<0 is exterior; X>0 is roof flat
  // Y=0 is top of RC roof slab (RSL)
  const pw = 180 * S;      // Parapet width 180mm
  const ph = 600 * S;      // Parapet height above RSL = 600mm (sloped 1/10 inward: outer +618, inner +600)
  const slabT = 180 * S;   // RC roof slab t=180mm
  const beamW = 400 * S;   // Perimeter beam W=400mm
  const beamD = 650 * S;   // Perimeter beam D=650mm
  const roofW = 1100 * S;  // Roof slab extent into interior

  const rcCutMat = createRCCutHatchMaterial(clipPlane, { repeatX: 2.2, repeatY: 2.2 });
  const rcBodyMat = createSmartMaterial('concrete', 0x94a3b8, { roughness: 0.88, metalness: 0.02 });
  const insCutMat = createInsulationHatchMaterial(clipPlane, { repeatX: 3.5, repeatY: 1.0 });
  const insBodyMat = createSmartMaterial('insulation', 0x7dd3fc, { roughness: 0.82, metalness: 0.0 });
  const mortarMat = createSmartMaterial('mortar', 0xb8b2a6, { roughness: 0.92, metalness: 0.0 });
  const protConcMat = createSmartMaterial('concrete', 0xcbd5e1, { roughness: 0.86, metalness: 0.02 });
  const asphaltMat = createSmartMaterial('rubber', 0x1e293b, { roughness: 0.55, metalness: 0.08 });
  const pvcMat = createSmartMaterial('rubber', 0x94a3b8, { roughness: 0.42, metalness: 0.05 });
  const urethaneMat = createSmartMaterial('rubber', 0x64748b, { roughness: 0.35, metalness: 0.06 });
  const alumMat = createSmartMaterial('steel', 0xdce4ed, { roughness: 0.32, metalness: 0.78 });
  const darkMetalMat = createSmartMaterial('steel', 0x475569, { roughness: 0.4, metalness: 0.7 });
  const sealMat = createSmartMaterial('rubber', 0x334155, { roughness: 0.6, metalness: 0.05 });
  const expJointMat = createSmartMaterial('rubber', 0x0f172a, { roughness: 0.75, metalness: 0.0 });
  const wireMat = createSmartMaterial('steel', 0xef4444, { roughness: 0.45, metalness: 0.6 });

  function addExtruded(group, shape, depth, matCap, matSide, zOffset = -depth / 2) {
    const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geom.translate(0, 0, zOffset);
    const mesh = new THREE.Mesh(geom, [matCap, matSide]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  // 1. RC Structure (Slab + Perimeter Beam + Parapet with inward 1/10 top slope)
  const gRC = new THREE.Group();
  const rcShape = new THREE.Shape();
  rcShape.moveTo(-pw, -beamD);
  rcShape.lineTo(-pw + beamW, -beamD);
  rcShape.lineTo(-pw + beamW, -slabT);
  rcShape.lineTo(roofW, -slabT);
  rcShape.lineTo(roofW, 0);
  rcShape.lineTo(0, 0);
  rcShape.lineTo(0, ph);
  rcShape.lineTo(-pw, ph + 18 * S); // 1/10 inward slope on parapet top
  rcShape.closePath();
  addExtruded(gRC, rcShape, L, rcCutMat, rcBodyMat);

  // LOD 400 RC Rebar Cage exposed cleanly at front/back cut planes (Z = ±L/2)
  const rebarMat = createSmartMaterial('steel', 0xb91c1c, { roughness: 0.45, metalness: 0.65 });
  // Perimeter beam RG-400x650 longitudinal main bars (3 top + 3 bottom)
  for (const bx of [-pw + 60 * S, -pw + beamW / 2, -pw + beamW - 60 * S]) {
    for (const by of [-beamD + 60 * S, -60 * S]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(11 * S, 11 * S, L + 0.008, 8), rebarMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(bx, by, 0);
      gRC.add(b);
    }
  }
  // Roof slab double-layer main bars (top & bottom @200mm)
  for (let rx = beamW - pw + 120 * S; rx < roofW - 40 * S; rx += 180 * S) {
    for (const ry of [-45 * S, -slabT + 45 * S]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(6.5 * S, 6.5 * S, L + 0.008, 8), rebarMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(rx, ry, 0);
      gRC.add(b);
    }
  }
  // Parapet double-face horizontal distribution bars (D13@200) + vertical U-bars
  for (let py = 120 * S; py < ph - 40 * S; py += 160 * S) {
    for (const px of [-pw + 42 * S, -42 * S]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(6.5 * S, 6.5 * S, L + 0.008, 8), rebarMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(px, py, 0);
      gRC.add(b);
    }
  }
  for (let pz = -L * 0.42; pz <= L * 0.43; pz += 220 * S) {
    for (const px of [-pw + 42 * S, -42 * S]) {
      const vb = new THREE.Mesh(new THREE.CylinderGeometry(6.5 * S, 6.5 * S, ph + 140 * S, 8), rebarMat);
      vb.position.set(px, ph / 2 - 70 * S, pz);
      gRC.add(vb);
    }
  }

  // Exterior drip groove (アゴ) along outer beam soffit
  const drip = new THREE.Mesh(new THREE.BoxGeometry(16 * S, 10 * S, L + 0.002), darkMetalMat);
  drip.position.set(-pw + 26 * S, -beamD + 5 * S, 0);
  gRC.add(drip);

  // 2. Insulation (XPS t=50) + Slope Mortar (1/100) + 45x45 Corner Fillet
  const gIns = new THREE.Group();
  const insT = 50 * S;
  const mortarT0 = 32 * S; // at parapet edge
  const mortarT1 = 22 * S; // sloped toward roof drain (right)

  // Slope mortar directly on RC slab
  const mShape = new THREE.Shape();
  mShape.moveTo(0, 0);
  mShape.lineTo(roofW, 0);
  mShape.lineTo(roofW, mortarT1);
  mShape.lineTo(0, mortarT0);
  mShape.closePath();
  addExtruded(gIns, mShape, L - 0.004, mortarMat, mortarMat);

  // XPS insulation t=50 above mortar
  const xpsShape = new THREE.Shape();
  xpsShape.moveTo(0, mortarT0);
  xpsShape.lineTo(roofW, mortarT1);
  xpsShape.lineTo(roofW, mortarT1 + insT);
  xpsShape.lineTo(0, mortarT0 + insT);
  xpsShape.closePath();
  addExtruded(gIns, xpsShape, L - 0.006, insCutMat, insBodyMat);

  // 45x45 Triangular Corner Fillet (入隅面木)
  const yFlatTop = mortarT0 + insT;
  const fil = 45 * S;
  const filShape = new THREE.Shape();
  filShape.moveTo(0, yFlatTop);
  filShape.lineTo(fil, yFlatTop);
  filShape.lineTo(0, yFlatTop + fil);
  filShape.closePath();
  addExtruded(gIns, filShape, L - 0.008, mortarMat, mortarMat);

  // 3. Waterproofing Layer (Mode-specific!)
  const gWP = new THREE.Group();
  const wpUpH = 380 * S; // Upstand height on parapet
  const yWpTop = yFlatTop + wpUpH;
  const wpT = 8 * S;
  const wpMat = mode === 'asphalt-concrete' ? asphaltMat : (mode === 'sheet-exposed' ? pvcMat : urethaneMat);

  // Continuous membrane: roof flat -> 45 deg cove -> parapet vertical upstand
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

  if (mode === 'asphalt-concrete') {
    // Expansion joint (ケンタイト t=15) along parapet edge
    const expW = 15 * S;
    const protT = 60 * S;
    const expMesh = new THREE.Mesh(new THREE.BoxGeometry(expW, protT + 10 * S, L - 0.01), expJointMat);
    expMesh.position.set(wpT + fil + expW / 2, yFlatTop + wpT + protT / 2, 0);
    gWP.add(expMesh);

    // Protection concrete slab (押えコン t=60)
    const pShape = new THREE.Shape();
    pShape.moveTo(wpT + fil + expW, yFlatTop + wpT);
    pShape.lineTo(roofW, mortarT1 + insT + wpT);
    pShape.lineTo(roofW, mortarT1 + insT + wpT + protT);
    pShape.lineTo(wpT + fil + expW, yFlatTop + wpT + protT);
    pShape.closePath();
    addExtruded(gWP, pShape, L - 0.008, protConcMat, protConcMat);

    // Welded wire mesh φ3.2 inside protection concrete (visible on cut edge)
    const yMesh = yFlatTop + wpT + protT * 0.52;
    for (let x = wpT + fil + expW + 60 * S; x < roofW - 30 * S; x += 120 * S) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * S, 3.2 * S, L, 8), wireMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(x, yMesh - (x / roofW) * (mortarT0 - mortarT1), 0);
      gWP.add(bar);
    }
  } else if (mode === 'sheet-exposed') {
    // Mechanically fastened PVC sheet: IH induction discs (φ80) + L-angle steel anchor at base
    for (let z = -L * 0.35; z <= L * 0.35; z += L * 0.35) {
      for (const xPos of [320 * S, 760 * S]) {
        const yDisc = yFlatTop + wpT + 2 * S - (xPos / roofW) * (mortarT0 - mortarT1);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(40 * S, 40 * S, 4 * S, 20), alumMat);
        disc.position.set(xPos, yDisc, z);
        gWP.add(disc);
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(6 * S, 6 * S, 6 * S, 10), darkMetalMat);
        screw.position.set(xPos, yDisc + 1 * S, z);
        gWP.add(screw);
      }
    }
    // L-shaped PVC-coated steel angle at parapet base
    const lAngle = new THREE.Mesh(new THREE.BoxGeometry(28 * S, 6 * S, L - 0.01), darkMetalMat);
    lAngle.position.set(fil + 14 * S, yFlatTop + wpT + 3 * S, 0);
    gWP.add(lAngle);
  } else if (mode === 'urethane-exposed') {
    // Breathable buffer sheet + Stainless steel vent stack (脱気筒)
    const vx = 620 * S;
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

  // 4. Aluminum Coping (笠木) + Brackets + Waterproofing Termination Bar & Sealant
  const gCoping = new THREE.Group();

  // Waterproofing termination bar (アルミ押え金物) + anchor screws @300 + sealant bead at yWpTop
  const termBar = new THREE.Mesh(new THREE.BoxGeometry(10 * S, 32 * S, L - 0.004), alumMat);
  termBar.position.set(wpT + 5 * S, yWpTop - 16 * S, 0);
  gCoping.add(termBar);
  const sealBead = new THREE.Mesh(new THREE.BoxGeometry(12 * S, 10 * S, L - 0.004), sealMat);
  sealBead.position.set(wpT + 6 * S, yWpTop + 4 * S, 0);
  gCoping.add(sealBead);
  for (let z = -L * 0.4; z <= L * 0.41; z += 300 * S) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(4 * S, 4 * S, 14 * S, 8), darkMetalMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(wpT + 9 * S, yWpTop - 16 * S, z);
    gCoping.add(bolt);
  }

  // Parapet top waterproofing wrap (捨て防水シート)
  const topWrap = new THREE.Mesh(new THREE.BoxGeometry(pw + 10 * S, 5 * S, L - 0.004), asphaltMat);
  topWrap.position.set(-pw / 2, ph + 11 * S, 0);
  topWrap.rotation.z = -0.1;
  gCoping.add(topWrap);

  // Coping mounting brackets @900
  for (let z = -L * 0.35; z <= L * 0.36; z += L * 0.7) {
    const brk = new THREE.Mesh(new THREE.BoxGeometry(pw + 24 * S, 24 * S, 45 * S), darkMetalMat);
    brk.position.set(-pw / 2, ph + 26 * S, z);
    brk.rotation.z = -0.09;
    gCoping.add(brk);
  }

  // Aluminum Coping Cap (W=245mm, outer overhang 35mm with drip lip)
  const capW = pw + 65 * S;
  const capShape = new THREE.Shape();
  const xOut = -pw - 35 * S;
  const xIn = 30 * S;
  const yCapOut = ph + 52 * S;
  const yCapIn = ph + 32 * S;
  capShape.moveTo(xOut, yCapOut - 55 * S);
  capShape.lineTo(xOut, yCapOut);
  capShape.lineTo(xIn, yCapIn);
  capShape.lineTo(xIn, yCapIn - 45 * S);
  capShape.lineTo(xIn - 8 * S, yCapIn - 45 * S);
  capShape.lineTo(xIn - 8 * S, yCapIn - 8 * S);
  capShape.lineTo(xOut + 8 * S, yCapOut - 8 * S);
  capShape.lineTo(xOut + 8 * S, yCapOut - 55 * S);
  capShape.closePath();
  addExtruded(gCoping, capShape, L, alumMat, alumMat);

  // Exterior / Interior orientation sprites
  const lblExt = createPartLabelSprite('外部 (OUTSIDE)', '#f8fafc', '#0f172a');
  lblExt.position.set(-pw - 180 * S, ph + 90 * S, 0);
  gRC.add(lblExt);
  const lblInt = createPartLabelSprite('屋上 (ROOF)', '#e0f2fe', '#0369a1');
  lblInt.position.set(540 * S, ph + 90 * S, 0);
  gRC.add(lblInt);

  registerPart('rc-structure', gRC);
  registerPart('insulation-mortar', gIns);
  registerPart('waterproofing', gWP);
  registerPart('coping-flashing', gCoping);
  return null;
}
