// --- Build Model 2: Corrugated Metal Cladding Corner (500x500mm) ---
export function buildModel({ model, spec, createSmartMaterial, registerPart, clipPlane }) {
  const H = 3.2;

  const makeCladMat = function (id, extra) {
    const p = model.parts.find(function (x) { return x.partId === id; });
    let rc = p.realColor;
    if (id === 'cladding') rc = spec.panelColor;
    if (id === 'trim') rc = spec.trimColor;
    return createSmartMaterial('generic', p.teachColor, Object.assign({ realColor: rc }, extra || {}));
  };

  const frameGroup = new THREE.Group();
  const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, H, 0.75), makeCladMat('frame', { metalness: 0.5, roughness: 0.4 }));
  col.position.set(-0.65, 0, -0.65);
  frameGroup.add(col);
  registerPart('frame', frameGroup);

  const insGroup = new THREE.Group();
  const insMat = makeCladMat('insulation', { metalness: 0.05, roughness: 0.85 });
  const insA = new THREE.Mesh(new THREE.BoxGeometry(2.2, H - 0.08, 0.22), insMat); insA.position.set(-0.05, 0, -0.14);
  const insB = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 0.08, 2.2), insMat); insB.position.set(-0.14, 0, -0.05);
  insGroup.add(insA, insB);
  registerPart('insulation', insGroup);

  const memGroup = new THREE.Group();
  const memMat = makeCladMat('membrane', { metalness: 0.05, roughness: 0.7 });
  const memA = new THREE.Mesh(new THREE.BoxGeometry(2.34, H - 0.04, 0.04), memMat); memA.position.set(0.02, 0, 0.02);
  const memB = new THREE.Mesh(new THREE.BoxGeometry(0.04, H - 0.04, 2.34), memMat); memB.position.set(0.02, 0, 0.02);
  const tapeMat = createSmartMaterial('generic', 0x0ea5e9, { realColor: 0x0284c7, metalness: 0.1, roughness: 0.5 });
  const tapeA = new THREE.Mesh(new THREE.BoxGeometry(0.28, H - 0.02, 0.05), tapeMat); tapeA.position.set(0.08, 0, 0.04);
  const tapeB = new THREE.Mesh(new THREE.BoxGeometry(0.05, H - 0.02, 0.28), tapeMat); tapeB.position.set(0.04, 0, 0.08);
  memGroup.add(memA, memB, tapeA, tapeB);
  registerPart('membrane', memGroup);

  const furGroup = new THREE.Group();
  const furMat = makeCladMat('furring', { metalness: 0.65, roughness: 0.35 });
  [-1.05, 0, 1.05].forEach(function (yr) {
    const rA = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 0.18), furMat); rA.position.set(0.12, yr, 0.18);
    const rB = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 2.35), furMat); rB.position.set(0.18, yr, 0.12);
    furGroup.add(rA, rB);
  });
  registerPart('furring', furGroup);

  const cladGroup = new THREE.Group();
  const cladMat = makeCladMat('cladding', { metalness: 0.72, roughness: 0.32 });
  const ribCount = 10;
  const ribStep = (H - 0.2) / ribCount;
  for (let i = 0; i < ribCount; i++) {
    const yPos = -H / 2 + 0.22 + i * ribStep;
    const depth = i % 2 === 0 ? 0.14 : 0.05;
    const pA = new THREE.Mesh(new THREE.BoxGeometry(2.22, ribStep * 0.88, depth), cladMat); pA.position.set(0.32, yPos, 0.34 + depth / 2);
    const pB = new THREE.Mesh(new THREE.BoxGeometry(depth, ribStep * 0.88, 2.22), cladMat); pB.position.set(0.34 + depth / 2, yPos, 0.32);
    cladGroup.add(pA, pB);
  }
  registerPart('cladding', cladGroup);

  const trimGroup = new THREE.Group();
  const trimMat = makeCladMat('trim', { metalness: 0.72, roughness: 0.3 });
  const tA = new THREE.Mesh(new THREE.BoxGeometry(0.42, H, 0.07), trimMat); tA.position.set(0.36, 0, 0.56);
  const tB = new THREE.Mesh(new THREE.BoxGeometry(0.07, H, 0.42), trimMat); tB.position.set(0.56, 0, 0.36);
  const sealMat = createSmartMaterial('generic', 0xfbbf24, { realColor: 0x334155, roughness: 0.6 });
  const sA = new THREE.Mesh(new THREE.BoxGeometry(0.05, H - 0.06, 0.05), sealMat); sA.position.set(0.15, 0, 0.55);
  const sB = new THREE.Mesh(new THREE.BoxGeometry(0.05, H - 0.06, 0.05), sealMat); sB.position.set(0.55, 0, 0.15);
  trimGroup.add(tA, tB, sA, sB);
  registerPart('trim', trimGroup);

  const ngVisualGroup = new THREE.Group();
  const ngMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.4, transparent: true, opacity: 0.82, clippingPlanes: [clipPlane] });
  for (let k = 0; k < 3; k++) {
    const drop = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 12), ngMat);
    drop.rotation.x = Math.PI;
    drop.position.set(0.18 + k * 0.16, 0.8 - k * 0.7, 0.18 + k * 0.16);
    ngVisualGroup.add(drop);
  }
  return ngVisualGroup;
}
