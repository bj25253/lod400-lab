// --- Procedural PBR Texture Generator (Zero External Assets) ---
const PBR_TEXTURES = {};
export function createProceduralTextures() {
  // 1. Shot-blasted Mill-scale Steel (Bump + Roughness + Albedo)
  function makeNoiseCanvas(size, baseRGB, variance, streakDir) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    let seed = 1337;
    const rand = function () {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let y = 0; y < size; y++) {
      const rowBias = streakDir === 'h' ? (rand() - 0.5) * variance * 0.5 : 0;
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const n = (rand() - 0.5) * variance + rowBias;
        d[i] = Math.max(0, Math.min(255, baseRGB[0] + n));
        d[i + 1] = Math.max(0, Math.min(255, baseRGB[1] + n));
        d[i + 2] = Math.max(0, Math.min(255, baseRGB[2] + n));
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function toTex(canvasEl, repX, repY) {
    const t = new THREE.CanvasTexture(canvasEl);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX || 2, repY || 2);
    return t;
  }

  // Mill-scale raw steel
  PBR_TEXTURES.steelMap = toTex(makeNoiseCanvas(256, [78, 88, 102], 24, 'h'), 2, 2);
  PBR_TEXTURES.steelBump = toTex(makeNoiseCanvas(256, [128, 128, 128], 60, 'h'), 3, 3);
  PBR_TEXTURES.steelRough = toTex(makeNoiseCanvas(256, [130, 130, 130], 55, 'h'), 2, 2);

  // Anti-rust Primer (Japanese Red-Oxide / Sabidome #7c352c)
  PBR_TEXTURES.primerMap = toTex(makeNoiseCanvas(256, [132, 56, 46], 16, null), 2, 2);
  PBR_TEXTURES.primerRough = toTex(makeNoiseCanvas(256, [175, 175, 175], 30, null), 2, 2);

  // Faying Surface (Unpainted Shot-blasted / Red-rust Friction Zone)
  PBR_TEXTURES.fayingMap = toTex(makeNoiseCanvas(256, [106, 76, 60], 42, null), 3, 3);
  PBR_TEXTURES.fayingBump = toTex(makeNoiseCanvas(256, [128, 128, 128], 110, null), 4, 4);

  // Weld Bead Ripples (Multi-pass layered fish-scale pattern)
  const wc = document.createElement('canvas');
  wc.width = 256; wc.height = 128;
  const wctx = wc.getContext('2d');
  wctx.fillStyle = '#8b8378';
  wctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 12) {
    const grad = wctx.createLinearGradient(x, 0, x + 12, 0);
    grad.addColorStop(0, '#5c554c');
    grad.addColorStop(0.45, '#d6c7b2');
    grad.addColorStop(0.75, '#9d8974');
    grad.addColorStop(1, '#524b43');
    wctx.fillStyle = grad;
    wctx.beginPath();
    wctx.ellipse(x + 6, 64, 8, 56, 0, 0, Math.PI * 2);
    wctx.fill();
  }
  PBR_TEXTURES.weldMap = toTex(wc, 4, 1);
  PBR_TEXTURES.weldBump = toTex(wc, 4, 1);

  // Machined / Bright Steel (Diaphragm cut edge & backing bar)
  PBR_TEXTURES.machinedMap = toTex(makeNoiseCanvas(256, [122, 132, 146], 20, 'h'), 2, 2);
}

// --- Studio PMREM Environment Map (Realistic Metallic Reflections) ---
export function buildStudioEnvMap(rendererInstance) {
  const pmrem = new THREE.PMREMGenerator(rendererInstance);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0f172a);

  // Overhead Softbox
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })
  );
  topBox.position.set(0, 10, 0);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  // Warm Key Softbox
  const rightBox = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffedd5, side: THREE.DoubleSide })
  );
  rightBox.position.set(10, 3, 6);
  rightBox.lookAt(0, 0, 0);
  envScene.add(rightBox);

  // Cool Sky Fill Softbox
  const leftBox = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  leftBox.position.set(-10, 2, -5);
  leftBox.lookAt(0, 0, 0);
  envScene.add(leftBox);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export function materialFactory(state, clipPlane) {
  return createSmartMaterial;

  // --- Material Factory (Supports PBR / Teaching / X-Ray) ---
  function createSmartMaterial(role, teachColor, extraOpts) {
    const opts = extraOpts || {};
    const isXray = state.renderMode === 'xray';
    const isTeach = state.renderMode === 'teach';

    if (isXray) {
      return new THREE.MeshStandardMaterial({
        color: teachColor,
        metalness: 0.15,
        roughness: 0.35,
        transparent: true,
        opacity: opts.xrayOpacity !== undefined ? opts.xrayOpacity : 0.26,
        wireframe: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        clippingPlanes: [clipPlane]
      });
    }

    if (isTeach) {
      return new THREE.MeshStandardMaterial({
        color: opts.map ? 0xffffff : teachColor,
        map: opts.map || null,
        metalness: opts.map ? 0.05 : 0.3,
        roughness: opts.map ? 0.88 : 0.42,
        transparent: true,
        opacity: 1.0,
        side: THREE.DoubleSide,
        clippingPlanes: [clipPlane],
        clipShadows: true
      });
    }

    // PBR Realistic Material Presets
    const base = {
      transparent: true,
      opacity: 1.0,
      side: THREE.DoubleSide,
      clippingPlanes: [clipPlane],
      clipShadows: true,
      envMapIntensity: opts.map ? 0.45 : 1.15
    };
    if (opts.map) base.map = opts.map;

    if (role === 'primer') {
      if (state.steelFinish === 'raw') {
        return new THREE.MeshStandardMaterial(Object.assign(base, {
          color: 0x7a8594,
          map: PBR_TEXTURES.steelMap,
          bumpMap: PBR_TEXTURES.steelBump,
          bumpScale: 0.015,
          roughnessMap: PBR_TEXTURES.steelRough,
          metalness: 0.78,
          roughness: 0.44
        }));
      }
      return new THREE.MeshStandardMaterial(Object.assign(base, {
        color: 0xa6463a, // Authentic Japanese Red-Oxide Anti-Rust Primer (赤錆止め)
        map: PBR_TEXTURES.primerMap,
        bumpMap: PBR_TEXTURES.steelBump,
        bumpScale: 0.008,
        roughnessMap: PBR_TEXTURES.primerRough,
        metalness: 0.22,
        roughness: 0.62
      }));
    }

    if (role === 'diaphragm') {
      return new THREE.MeshStandardMaterial(Object.assign(base, {
        color: 0x9aa6b5,
        map: PBR_TEXTURES.machinedMap,
        bumpMap: PBR_TEXTURES.steelBump,
        bumpScale: 0.014,
        metalness: 0.85,
        roughness: 0.34
      }));
    }

    if (role === 'faying') {
      // Unpainted Shot-blasted Friction Surface (摩擦面無塗装ブラスト)
      return new THREE.MeshStandardMaterial(Object.assign(base, {
        color: 0x8f6b55,
        map: PBR_TEXTURES.fayingMap,
        bumpMap: PBR_TEXTURES.fayingBump,
        bumpScale: 0.025,
        metalness: 0.55,
        roughness: 0.78
      }));
    }

    if (role === 'backing') {
      return new THREE.MeshStandardMaterial(Object.assign(base, {
        color: 0x64748b,
        map: PBR_TEXTURES.steelMap,
        metalness: 0.75,
        roughness: 0.48
      }));
    }

    if (role === 'bolt') {
      // S10T Dark Oxide High-Strength Bolt
      return new THREE.MeshStandardMaterial(Object.assign(base, {
        color: 0x262d38,
        metalness: 0.88,
        roughness: 0.28,
        envMapIntensity: 1.35
      }));
    }

    if (role === 'mark') {
      // White JASS 6 Torque Match-Mark Paint
      return new THREE.MeshStandardMaterial(Object.assign(base, {
        color: 0xf8fafc,
        metalness: 0.05,
        roughness: 0.4,
        emissive: 0x334155,
        emissiveIntensity: 0.15
      }));
    }

    if (role === 'weld') {
      // Metallic Multi-pass Weld Bead with subtle heat-affected sheen
      return new THREE.MeshStandardMaterial(Object.assign(base, {
        color: 0xc2ab8e,
        map: PBR_TEXTURES.weldMap,
        bumpMap: PBR_TEXTURES.weldBump,
        bumpScale: 0.032,
        metalness: 0.86,
        roughness: 0.32,
        envMapIntensity: 1.4
      }));
    }

    if (role === 'endtab') {
      return new THREE.MeshStandardMaterial(Object.assign(base, {
        color: 0xd6cfc2, // Flux / ceramic-steel run-off tab look
        bumpMap: PBR_TEXTURES.fayingBump,
        bumpScale: 0.02,
        metalness: 0.25,
        roughness: 0.75
      }));
    }

    // Generic PBR fallback (for cladding model)
    return new THREE.MeshStandardMaterial(Object.assign(base, {
      color: opts.realColor !== undefined ? opts.realColor : teachColor,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.45,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.4
    }));
  }

}

// --- Geometry Helper: Layered Ripple Weld Bead ---
export function createWeldBeadMesh(length, radius, mat) {
  const grp = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.15, length, 10, 1), mat);
  grp.add(cyl);
  return grp;
}


// S10T M20 — bolt pattern in local coordinates of the joint.
export function createS10TBolts(createSmartMaterial, teachColor, xs, ys) {
  const boltGroup = new THREE.Group();
  const boltMat = createSmartMaterial('bolt', teachColor, { xrayOpacity: 0.72 });
  const markMat = createSmartMaterial('mark', 0xffffff, { xrayOpacity: 0.9 });

  const domeHeadGeo = new THREE.SphereGeometry(0.066, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  domeHeadGeo.rotateX(-Math.PI / 2);
  const flangeUnderHeadGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.018, 16);
  flangeUnderHeadGeo.rotateX(Math.PI / 2);
  const washerGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.018, 18);
  washerGeo.rotateX(Math.PI / 2);
  const hexNutGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.062, 6);
  hexNutGeo.rotateX(Math.PI / 2);
  const shankGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.28, 12);
  shankGeo.rotateX(Math.PI / 2);
  const pintailTipGeo = new THREE.CylinderGeometry(0.028, 0.036, 0.03, 10);
  pintailTipGeo.rotateX(Math.PI / 2);
  const markGeo = new THREE.BoxGeometry(0.014, 0.145, 0.082);

  xs.forEach(function (bx) {
    ys.forEach(function (by) {
      const bUnit = new THREE.Group();
      bUnit.position.set(bx, by, -0.02);

      // Back side (-Z): Tor-Shear Round Button Head (丸頭)
      const headFlange = new THREE.Mesh(flangeUnderHeadGeo, boltMat); headFlange.position.z = -0.08;
      const dome = new THREE.Mesh(domeHeadGeo, boltMat); dome.position.z = -0.085;

      // Shank
      const shank = new THREE.Mesh(shankGeo, boltMat); shank.position.z = 0.01;

      // Front side (+Z): Washer + Hex Nut + Sheared Pintail Tip + White Match-Mark Line
      const washer = new THREE.Mesh(washerGeo, boltMat); washer.position.z = 0.078;
      const nut = new THREE.Mesh(hexNutGeo, boltMat); nut.position.z = 0.118;
      const tip = new THREE.Mesh(pintailTipGeo, boltMat); tip.position.z = 0.16;

      // JASS 6 White Paint Inspection Match-Mark (マーキング線)
      const mark = new THREE.Mesh(markGeo, markMat);
      mark.position.set(0, 0.032, 0.122);
      mark.rotation.z = -0.25;

      bUnit.add(headFlange, dome, shank, washer, nut, tip, mark);
      boltGroup.add(bUnit);
    });
  });
  return boltGroup;
}
