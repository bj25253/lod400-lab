import { createS10TBolts, createWeldBeadMesh } from '../../js/pbr-materials.js';

// --- Geometry Helper: Extruded Rounded Hollow Square Tube (BCR/BCP R=2.5t) ---
function createRoundedBoxTubeGeo(width, wallT, height, cornerR) {
  const half = width / 2;
  const r = Math.min(cornerR, half * 0.45);
  function roundedPath(path, halfSize, radius) {
    const k = halfSize - radius;
    path.absarc(k, -k, radius, -Math.PI / 2, 0);
    path.absarc(k, k, radius, 0, Math.PI / 2);
    path.absarc(-k, k, radius, Math.PI / 2, Math.PI);
    path.absarc(-k, -k, radius, Math.PI, Math.PI * 1.5);
    path.closePath();
    return path;
  }
  const shape = roundedPath(new THREE.Shape(), half, r);
  shape.holes.push(roundedPath(new THREE.Path(), half - wallT, Math.max(0.015, r - wallT)));

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 10
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height / 2, 0);
  return geo;
}

// --- Geometry Helper: Through-Diaphragm Plate with Chamfered Corners & Center Air-Vent Hole ---
function createThroughDiaphragmGeo(size, thickness, holeRadius) {
  const h = size / 2;
  const ch = 0.08; // Corner chamfer
  const s = new THREE.Shape();
  s.moveTo(-h + ch, -h);
  s.lineTo(h - ch, -h);
  s.lineTo(h, -h + ch);
  s.lineTo(h, h - ch);
  s.lineTo(h - ch, h);
  s.lineTo(-h + ch, h);
  s.lineTo(-h, h - ch);
  s.lineTo(-h, -h + ch);
  s.closePath();

  if (holeRadius > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeRadius, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 16
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thickness / 2, 0);
  return geo;
}

// All three plates use the same six hole centres relative to the web start.
const boltXs = [0.22, 0.48];
const boltYs = [-0.26, 0, 0.26];
function punchBoltHoles(shape, offsetX = 0) {
  for (const x of boltXs) {
    for (const y of boltYs) {
      const hole = new THREE.Path();
      hole.absarc(x + offsetX, y, 0.044, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
  }
}

// --- Geometry Helper: Beam Web with True Scallops (R=35mm Weld Access Holes) & Bolt Holes ---
function createScallopedWebGeo(length, height, thickness, scallopR) {
  const hh = height / 2;
  const r = scallopR;
  const s = new THREE.Shape();
  // Start bottom-left after scallop
  s.moveTo(r, -hh);
  s.lineTo(length, -hh);
  s.lineTo(length, hh);
  s.lineTo(r, hh);
  // Top-left concave scallop cutout (改良型スカラップ)
  s.absarc(0, hh, r, 0, -Math.PI / 2, true);
  s.lineTo(0, -hh + r);
  // Bottom-left concave scallop cutout
  s.absarc(0, -hh, r, Math.PI / 2, 0, true);
  s.closePath();

  punchBoltHoles(s);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 14
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

// --- Build Model 1: Ultra-Detailed Japanese LOD 400 S-Structure Through-Diaphragm Node ---
export function buildModel({ model, spec, createSmartMaterial, registerPart, clipPlane }) {
  const cW = 0.96 * spec.colSize;        // Column outer width
  const cT = 0.075 * spec.colSize;       // Wall thickness
  const cR = cT * 2.5;                   // Authentic cold-formed corner radius R=2.5t
  const diaY = 0.64;                     // Upper & lower diaphragm Y center
  const diaT = 0.088;                    // Diaphragm thickness (PL-19..25)
  const diaW = cW + 0.24;                // Protruding 25mm each side
  const weldGap = 0.025;                 // CJP groove weld gap

  const getTeach = function (id) {
    return model.parts.find(function (x) { return x.partId === id; }).teachColor;
  };

  // 1. Hollow Box Column (Split into Upper Column, Panel Zone Core, Lower Column!)
  const colGroup = new THREE.Group();
  const colMat = createSmartMaterial('primer', getTeach('column'), { xrayOpacity: 0.22 });
  const upperH = 1.38;
  const coreH = (diaY - diaT / 2 - weldGap) * 2;
  const lowerH = 1.38;

  const upperCol = new THREE.Mesh(createRoundedBoxTubeGeo(cW, cT, upperH, cR), colMat);
  upperCol.position.y = diaY + diaT / 2 + weldGap + upperH / 2;

  const coreCol = new THREE.Mesh(createRoundedBoxTubeGeo(cW, cT, coreH, cR), colMat);
  coreCol.position.y = 0;

  const lowerCol = new THREE.Mesh(createRoundedBoxTubeGeo(cW, cT, lowerH, cR), colMat);
  lowerCol.position.y = -(diaY + diaT / 2 + weldGap + lowerH / 2);

  colGroup.add(upperCol, coreCol, lowerCol);
  registerPart('column', colGroup);

  // 2. Through-Diaphragm Plates (Upper & Lower with center φ40 air-vent hole)
  const diaGroup = new THREE.Group();
  const diaMat = createSmartMaterial('diaphragm', getTeach('diaphragm'), { xrayOpacity: 0.42 });
  const diaGeo = createThroughDiaphragmGeo(diaW, diaT, 0.14);
  const diaTop = new THREE.Mesh(diaGeo, diaMat); diaTop.position.y = diaY;
  const diaBot = new THREE.Mesh(diaGeo, diaMat); diaBot.position.y = -diaY;
  diaGroup.add(diaTop, diaBot);
  registerPart('diaphragm', diaGroup);

  // 3. Internal Column Backing Rings + Beam Flange Backing Bars (FB-9x25)
  const backGroup = new THREE.Group();
  const backMat = createSmartMaterial('backing', getTeach('backing'), { xrayOpacity: 0.55 });
  const innerW = cW - cT * 2 - 0.01;
  const ringGeo = createRoundedBoxTubeGeo(innerW, 0.045, 0.13, Math.max(0.02, cR - cT));
  // 4 internal backing rings (upper/lower of each diaphragm)
  [diaY + diaT / 2 + 0.04, diaY - diaT / 2 - 0.04, -diaY + diaT / 2 + 0.04, -diaY - diaT / 2 - 0.04].forEach(function (ry) {
    const ring = new THREE.Mesh(ringGeo, backMat);
    ring.position.y = ry;
    backGroup.add(ring);
  });
  // Beam flange backing bars (under top & bottom flange groove welds)
  const beamFlangeW = 0.72;
  const fbGeo = new THREE.BoxGeometry(0.11, 0.042, beamFlangeW + 0.14);
  const fbTop = new THREE.Mesh(fbGeo, backMat); fbTop.position.set(diaW / 2 + 0.015, diaY - 0.068, 0);
  const fbBot = new THREE.Mesh(fbGeo, backMat); fbBot.position.set(diaW / 2 + 0.015, -diaY - 0.068, 0);
  backGroup.add(fbTop, fbBot);
  registerPart('backing', backGroup);

  // 4. Gusset Plate (Unpainted Blasted Friction Surface PL-12)
  const gussetGroup = new THREE.Group();
  const gussetMat = createSmartMaterial('faying', getTeach('gusset'), { xrayOpacity: 0.35 });
  const gussetW = 0.82;
  const gussetH = 0.94;
  const gussetT = 0.06;
  // Gusset plate with punched bolt holes matching beam web
  const gShape = new THREE.Shape();
  gShape.moveTo(0, -gussetH / 2 + 0.04);
  gShape.lineTo(gussetW - 0.04, -gussetH / 2);
  gShape.lineTo(gussetW, -gussetH / 2 + 0.04);
  gShape.lineTo(gussetW, gussetH / 2 - 0.04);
  gShape.lineTo(gussetW - 0.04, gussetH / 2);
  gShape.lineTo(0, gussetH / 2 - 0.04);
  gShape.closePath();
  punchBoltHoles(gShape, 0.14);
  const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: gussetT, bevelEnabled: false });
  gGeo.translate(0, 0, -gussetT / 2);
  const gussetMesh = new THREE.Mesh(gGeo, gussetMat);
  gussetMesh.position.set(cW / 2, 0, -0.062);
  gussetGroup.add(gussetMesh);
  registerPart('gusset', gussetGroup);

  // 5. H-Beam (with True Scallops R=35 + Two-Tone Primer & Faying Zone!)
  const beamGroup = new THREE.Group();
  const beamPrimerMat = createSmartMaterial('primer', getTeach('beam'), { xrayOpacity: 0.25 });
  const beamFayingMat = createSmartMaterial('faying', getTeach('beam'), { xrayOpacity: 0.32 });
  const beamStart = diaW / 2 + 0.045; // Flange weld root gap
  const beamLen = 2.15;
  const flangeT = 0.082;
  const webH = diaY * 2 - flangeT;

  // Top & Bottom Flanges
  const flangeGeo = new THREE.BoxGeometry(beamLen, flangeT, beamFlangeW);
  const topF = new THREE.Mesh(flangeGeo, beamPrimerMat); topF.position.set(beamStart + beamLen / 2, diaY, 0);
  const botF = new THREE.Mesh(flangeGeo, beamPrimerMat); botF.position.set(beamStart + beamLen / 2, -diaY, 0);

  // Root Fillets (Flange-to-web triangular fillets for LOD 400 look)
  const filletGeo = new THREE.BoxGeometry(beamLen - 0.16, 0.04, 0.11);
  const filTop = new THREE.Mesh(filletGeo, beamPrimerMat); filTop.position.set(beamStart + 0.16 + (beamLen - 0.16) / 2, diaY - flangeT / 2 - 0.015, 0.02);
  const filBot = new THREE.Mesh(filletGeo, beamPrimerMat); filBot.position.set(beamStart + 0.16 + (beamLen - 0.16) / 2, -diaY + flangeT / 2 + 0.015, 0.02);

  // Scalloped Web (with R35 Weld Access Holes & 6 Bolt Holes)
  const webStart = cW / 2 + 0.14; // Clear visible 施工逃げ from column face
  const webLen = beamStart + beamLen - webStart;
  const webGeo = createScallopedWebGeo(webLen, webH, 0.056, 0.14);
  const webMesh = new THREE.Mesh(webGeo, beamPrimerMat);
  webMesh.position.set(webStart, 0, 0.02);

  // Unpainted Faying Surface Patch on Web around Bolt Group (PBR Realism!)
  const patch = new THREE.Shape();
  patch.moveTo(-0.34, -0.44);
  patch.lineTo(0.34, -0.44);
  patch.lineTo(0.34, 0.44);
  patch.lineTo(-0.34, 0.44);
  patch.closePath();
  punchBoltHoles(patch, -0.36);
  const patchGeo = new THREE.ExtrudeGeometry(patch, { depth: 0.062, bevelEnabled: false });
  patchGeo.translate(0, 0, -0.031);
  const fayingPatch = new THREE.Mesh(patchGeo, beamFayingMat);
  fayingPatch.position.set(webStart + 0.36, 0, 0.02);

  beamGroup.add(topF, botF, filTop, filBot, webMesh, fayingPatch);
  registerPart('beam', beamGroup);

  // 6. Tor-Shear High-Strength Bolts (S10T M20: Round Head + Washer + Hex Nut + Pintail + White Match-Mark!)
  const boltGroup = createS10TBolts(createSmartMaterial, getTeach('bolts'),
    boltXs.map(x => webStart + x), boltYs);
  registerPart('bolts', boltGroup);

  // 7. Multi-Pass Full-Penetration & Fillet Weld Beads (完全溶け込み溶接・隅肉溶接)
  const weldGroup = new THREE.Group();
  const weldMat = createSmartMaterial('weld', getTeach('welds'), { xrayOpacity: 0.65 });

  // Column-to-Diaphragm CJP Welds (4 seams around column perimeter)
  const seamYList = [diaY + diaT / 2 + 0.012, diaY - diaT / 2 - 0.012, -diaY + diaT / 2 + 0.012, -diaY - diaT / 2 - 0.012];
  const seamLen = cW - cR * 0.7;
  seamYList.forEach(function (sy) {
    const wF = createWeldBeadMesh(seamLen, 0.028, weldMat); wF.rotation.z = Math.PI / 2; wF.position.set(0, sy, cW / 2 + 0.008);
    const wB = createWeldBeadMesh(seamLen, 0.028, weldMat); wB.rotation.z = Math.PI / 2; wB.position.set(0, sy, -cW / 2 - 0.008);
    const wL = createWeldBeadMesh(seamLen, 0.028, weldMat); wL.rotation.x = Math.PI / 2; wL.position.set(-cW / 2 - 0.008, sy, 0);
    const wR = createWeldBeadMesh(seamLen, 0.028, weldMat); wR.rotation.x = Math.PI / 2; wR.position.set(cW / 2 + 0.008, sy, 0);
    weldGroup.add(wF, wB, wL, wR);
  });

  // Beam Flange-to-Diaphragm CJP Groove Welds (Top & Bottom)
  const flgWeldTop = createWeldBeadMesh(beamFlangeW + 0.08, 0.044, weldMat);
  flgWeldTop.rotation.x = Math.PI / 2;
  flgWeldTop.position.set(diaW / 2 + 0.02, diaY + 0.018, 0);

  const flgWeldBot = createWeldBeadMesh(beamFlangeW + 0.08, 0.044, weldMat);
  flgWeldBot.rotation.x = Math.PI / 2;
  flgWeldBot.position.set(diaW / 2 + 0.02, -diaY + 0.018, 0);

  // Gusset Plate Vertical Fillet Welds (S=6mm both sides)
  const gWeld1 = createWeldBeadMesh(gussetH - 0.08, 0.026, weldMat); gWeld1.position.set(cW / 2 + 0.01, 0, -0.095);
  const gWeld2 = createWeldBeadMesh(gussetH - 0.08, 0.026, weldMat); gWeld2.position.set(cW / 2 + 0.01, 0, -0.028);

  weldGroup.add(flgWeldTop, flgWeldBot, gWeld1, gWeld2);
  registerPart('welds', weldGroup);

  // 8. End Tabs (エンドタブ on left & right of top & bottom flange welds)
  const tabGroup = new THREE.Group();
  const tabMat = createSmartMaterial('endtab', getTeach('endtabs'), { xrayOpacity: 0.7 });
  const tabGeo = new THREE.BoxGeometry(0.14, 0.11, 0.075);
  [diaY, -diaY].forEach(function (ty) {
    const tL = new THREE.Mesh(tabGeo, tabMat); tL.position.set(diaW / 2 + 0.02, ty, beamFlangeW / 2 + 0.042);
    const tR = new THREE.Mesh(tabGeo, tabMat); tR.position.set(diaW / 2 + 0.02, ty, -(beamFlangeW / 2 + 0.042));
    tabGroup.add(tL, tR);
  });
  registerPart('endtabs', tabGroup);

  // NG Visual Overlay (Pulsing Crimson Stress Zones when Diaphragm is Omitted)
  const ngVisualGroup = new THREE.Group();
  const ngMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.72,
    clippingPlanes: [clipPlane]
  });
  const ngRing1 = new THREE.Mesh(new THREE.BoxGeometry(cW + 0.12, 0.18, cW + 0.12), ngMat);
  ngRing1.position.y = diaY;
  const ngRing2 = new THREE.Mesh(new THREE.BoxGeometry(cW + 0.12, 0.18, cW + 0.12), ngMat);
  ngRing2.position.y = -diaY;
  ngVisualGroup.add(ngRing1, ngRing2);
  return ngVisualGroup;
}
