/**
 * 按药典性状重建的当归教学示意模型。
 * 部位：归头、归身、归尾、须根，并可切换断面观察。
 */

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function noise3(x, y, z) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = fade(x - xi);
  const yf = fade(y - yi);
  const zf = fade(z - zi);
  const n = (i, j, k) => hash(i * 157 + j * 113 + k * 271);
  const x00 = n(xi, yi, zi) * (1 - xf) + n(xi + 1, yi, zi) * xf;
  const x10 = n(xi, yi + 1, zi) * (1 - xf) + n(xi + 1, yi + 1, zi) * xf;
  const x01 = n(xi, yi, zi + 1) * (1 - xf) + n(xi + 1, yi, zi + 1) * xf;
  const x11 = n(xi, yi + 1, zi + 1) * (1 - xf) + n(xi + 1, yi + 1, zi + 1) * xf;
  const y0 = x00 * (1 - yf) + x10 * yf;
  const y1 = x01 * (1 - yf) + x11 * yf;
  return y0 * (1 - zf) + y1 * zf;
}

function fbm(x, y, z) {
  return (
    noise3(x, y, z) * 0.55 +
    noise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 +
    noise3(x * 4.3, y * 4.3, z * 4.3) * 0.15
  );
}

function createBarkMaterial(THREE, maps, tint) {
  const material = new THREE.MeshStandardMaterial({
    color: tint,
    map: maps.bark || null,
    bumpMap: maps.bump || null,
    bumpScale: 0.038,
    roughness: 0.78,
    metalness: 0.03
  });
  if (maps.bark) {
    maps.bark.wrapS = THREE.RepeatWrapping;
    maps.bark.wrapT = THREE.RepeatWrapping;
    maps.bark.repeat.set(1.8, 2.6);
    maps.bark.colorSpace = THREE.SRGBColorSpace;
  }
  if (maps.bump) {
    maps.bump.wrapS = THREE.RepeatWrapping;
    maps.bump.wrapT = THREE.RepeatWrapping;
    maps.bump.repeat.set(1.8, 2.6);
  }
  return material;
}

function createWrinkledTube(THREE, curve, radiusFn, options = {}) {
  const tubularSegments = options.tubularSegments ?? 72;
  const radialSegments = options.radialSegments ?? 18;
  const wrinkle = options.wrinkle ?? 0.012;
  const lump = options.lump ?? 0.018;
  const twist = options.twist ?? 0;
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const point = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = radiusFn(t);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2 + twist * t;
      const nx = Math.cos(theta) * N.x + Math.sin(theta) * B.x;
      const ny = Math.cos(theta) * N.y + Math.sin(theta) * B.y;
      const nz = Math.cos(theta) * N.z + Math.sin(theta) * B.z;
      const wr = Math.sin(theta * 9 + t * 16) * wrinkle;
      const lg = (fbm(point.x * 5.5, point.y * 5.5, point.z * 5.5) - 0.5) * lump;
      const r = Math.max(0.005, radius + wr + lg);
      positions.push(point.x + nx * r, point.y + ny * r, point.z + nz * r);
      normals.push(nx, ny, nz);
      uvs.push(u * 1.4, t * 2.4);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createRootHeadGeometry(THREE) {
  const points = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * 0.26;
    let radius = 0.158 + Math.sin(t * Math.PI) * 0.038;
    if (t < 0.12) radius = 0.15 + t * 0.08;
    if (t > 0.78) radius *= 1 - (t - 0.78) * 2.4;
    points.push(new THREE.Vector2(Math.max(radius, 0.03), y));
  }
  points.push(new THREE.Vector2(0.001, 0.275));
  const geometry = new THREE.LatheGeometry(points, 40);
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const rings = Math.sin(v.y * 52) * 0.008;
    const lumps = (fbm(v.x * 7, v.y * 7, v.z * 7) - 0.5) * 0.028;
    const radial = Math.hypot(v.x, v.z) || 1;
    const scale = 1 + (rings + lumps) / radial;
    pos.setXYZ(i, v.x * scale, v.y, v.z * scale * 0.96);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function addStemScar(THREE, parent, material, x, z, scale = 1) {
  const scar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032 * scale, 0.048 * scale, 0.07 * scale, 10),
    material
  );
  scar.position.set(x, 0.56, z);
  scar.scale.set(0.85, 0.7, 0.85);
  scar.rotation.z = x * 0.7;
  scar.rotation.x = z * 0.5;
  scar.castShadow = true;
  parent.add(scar);
}

function makeCurve(THREE, points) {
  return new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
}

export function createDangguiModel(THREE, maps = {}) {
  const group = new THREE.Group();
  group.name = 'danggui-root';

  const barkMat = createBarkMaterial(THREE, maps, 0xfff1de);
  const headMat = barkMat.clone();
  headMat.color = new THREE.Color(0xffe6c8);
  const tailMat = barkMat.clone();
  tailMat.color = new THREE.Color(0xf3dcc0);
  const fiberMat = barkMat.clone();
  fiberMat.color = new THREE.Color(0xe4c8a8);
  fiberMat.bumpScale = 0.018;

  const parts = {
    head: new THREE.Group(),
    body: new THREE.Group(),
    tails: new THREE.Group(),
    fibers: new THREE.Group(),
    section: new THREE.Group()
  };
  parts.head.name = '归头';
  parts.body.name = '归身';
  parts.tails.name = '归尾';
  parts.fibers.name = '须根';
  parts.section.name = '断面';

  const headGeo = createRootHeadGeometry(THREE);
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.set(0.01, 0.34, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  head.userData.part = 'head';
  parts.head.add(head);
  addStemScar(THREE, parts.head, headMat, 0.07, 0.02, 1.05);
  addStemScar(THREE, parts.head, headMat, -0.06, 0.05, 0.88);
  addStemScar(THREE, parts.head, headMat, 0.01, -0.07, 0.72);

  const bodyCurve = makeCurve(THREE, [
    [0.00, 0.52, 0.00],
    [0.025, 0.36, 0.015],
    [-0.02, 0.16, -0.01],
    [0.018, -0.02, 0.02],
    [0.00, -0.16, 0.00]
  ]);
  const body = new THREE.Mesh(
    createWrinkledTube(THREE, bodyCurve, (t) => 0.158 - t * 0.038, {
      tubularSegments: 72,
      radialSegments: 22,
      wrinkle: 0.012,
      lump: 0.024
    }),
    barkMat
  );
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.part = 'body';
  parts.body.add(body);

  const tailSpecs = [
    { pts: [[0.04, -0.12, 0.02], [0.12, -0.34, 0.08], [0.18, -0.58, 0.02], [0.14, -0.84, -0.03]], r0: 0.078, r1: 0.032, twist: 1.2 },
    { pts: [[-0.04, -0.12, 0.00], [-0.13, -0.36, -0.06], [-0.20, -0.62, 0.03], [-0.15, -0.88, 0.08]], r0: 0.074, r1: 0.03, twist: -1.1 },
    { pts: [[0.00, -0.13, -0.04], [0.04, -0.38, -0.14], [-0.03, -0.64, -0.20], [0.02, -0.90, -0.15]], r0: 0.07, r1: 0.028, twist: 1.4 },
    { pts: [[0.05, -0.12, 0.01], [0.16, -0.32, -0.07], [0.24, -0.54, -0.02], [0.19, -0.78, 0.06]], r0: 0.066, r1: 0.026, twist: -1.2 },
    { pts: [[-0.04, -0.13, 0.03], [-0.09, -0.36, 0.13], [-0.04, -0.60, 0.19], [-0.10, -0.84, 0.14]], r0: 0.068, r1: 0.027, twist: 1.0 }
  ];

  tailSpecs.forEach((spec, index) => {
    const curve = makeCurve(THREE, spec.pts);
    const mesh = new THREE.Mesh(
      createWrinkledTube(THREE, curve, (t) => spec.r0 * (1 - t) + spec.r1 * t, {
        tubularSegments: 56,
        radialSegments: 14,
        wrinkle: 0.007,
        lump: 0.012,
        twist: spec.twist
      }),
      tailMat
    );
    mesh.castShadow = true;
    mesh.userData.part = 'tails';
    mesh.userData.tailIndex = index;
    parts.tails.add(mesh);
  });

  const fiberSpecs = [
    [[0.10, -0.80, -0.02], [0.13, -0.92, -0.05], [0.11, -1.02, -0.03]],
    [[-0.12, -0.84, 0.07], [-0.15, -0.96, 0.10], [-0.13, -1.06, 0.08]],
    [[0.02, -0.86, -0.13], [0.06, -0.98, -0.16], [0.04, -1.06, -0.14]]
  ];
  fiberSpecs.forEach((pts) => {
    const curve = makeCurve(THREE, pts);
    const mesh = new THREE.Mesh(
      createWrinkledTube(THREE, curve, (t) => 0.011 * (1 - t) + 0.004 * t, {
        tubularSegments: 20,
        radialSegments: 8,
        wrinkle: 0.002,
        lump: 0.003
      }),
      fiberMat
    );
    mesh.castShadow = true;
    mesh.userData.part = 'fibers';
    parts.fibers.add(mesh);
  });

  const sectionMat = new THREE.MeshStandardMaterial({
    map: maps.section || null,
    roughness: 0.68,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  if (maps.section) maps.section.colorSpace = THREE.SRGBColorSpace;
  const sectionDisc = new THREE.Mesh(new THREE.CircleGeometry(0.22, 48), sectionMat);
  sectionDisc.userData.part = 'section';
  const sectionRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.226, 0.226, 0.03, 40, 1, true),
    barkMat
  );
  sectionRim.rotation.x = Math.PI / 2;
  const sectionBack = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 48),
    new THREE.MeshStandardMaterial({ color: 0xc4a574, roughness: 0.8, side: THREE.DoubleSide })
  );
  sectionBack.rotation.y = Math.PI;
  sectionBack.position.z = -0.015;
  sectionDisc.position.z = 0.015;
  parts.section.add(sectionRim, sectionDisc, sectionBack);
  parts.section.position.set(0.58, 0.08, 0.12);
  parts.section.rotation.y = -0.35;
  parts.section.visible = false;

  Object.values(parts).forEach((part) => group.add(part));

  const anchors = {
    'root-head': new THREE.Vector3(0.02, 0.58, 0.1),
    'main-root': new THREE.Vector3(0.15, 0.22, 0.06),
    'lateral-root': new THREE.Vector3(0.16, -0.52, 0.04),
    bark: new THREE.Vector3(-0.15, 0.18, 0.06),
    section: new THREE.Vector3(0.58, 0.08, 0.28),
    'fibrous-root': new THREE.Vector3(0.12, -1.00, -0.03)
  };

  return { group, parts, anchors };
}

export function setModelMode(parts, mode) {
  const showSection = mode === 'section';
  parts.section.visible = showSection;
  parts.head.visible = true;
  parts.body.visible = true;
  parts.tails.visible = true;
  parts.fibers.visible = true;
}

export function highlightPart(parts, partName) {
  const map = {
    'root-head': 'head',
    'main-root': 'body',
    bark: 'body',
    'lateral-root': 'tails',
    'fibrous-root': 'fibers',
    section: 'section'
  };
  const active = map[partName] || null;
  Object.entries(parts).forEach(([name, group]) => {
    group.traverse((child) => {
      if (!child.isMesh || !child.material?.emissive?.setHex) return;
      const on = active === name;
      child.material.emissive.setHex(on ? 0x4a2a16 : 0x000000);
      child.material.emissiveIntensity = on ? 0.28 : 0;
    });
  });
}
