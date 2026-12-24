/**
 * 3D 查看器：教学重建模型 + 部位高亮 + 断面观察 + 引线标注
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDangguiModel, setModelMode, highlightPart } from './danggui-model.js';

(function () {
  const container = document.getElementById('viewerStage');
  if (!container) return;

  const loadingEl = document.getElementById('viewerLoading');
  const infoEl = document.getElementById('viewerInfo');

  let scene, camera, renderer, controls, modelBundle;
  let hotspots = [];
  let labelsVisible = true;
  let currentMode = 'whole';
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();

  const hotspotDefs = {
    'root-head': {
      title: '归头',
      desc: '根头直径 1.5～4 cm，具环纹，上端圆钝，或有数个明显突出的根茎痕，并可见紫色或黄绿色茎叶残基。',
      labelDir: new THREE.Vector3(-0.85, 0.45, 0.15)
    },
    'main-root': {
      title: '归身',
      desc: '主根略呈圆柱形，表面凹凸不平，是全长 15～25 cm 的主体部分。',
      labelDir: new THREE.Vector3(0.9, 0.25, 0.1)
    },
    'lateral-root': {
      title: '归尾',
      desc: '下部支根 3～5 条或更多，直径 0.3～1 cm，上粗下细，多扭曲，有少数须根痕。',
      labelDir: new THREE.Vector3(0.85, -0.45, 0.2)
    },
    bark: {
      title: '表面',
      desc: '表面浅棕色至棕褐色，具纵皱纹和横长皮孔样突起。只看颜色不能确定是当归。',
      labelDir: new THREE.Vector3(-0.9, -0.15, 0.2)
    },
    section: {
      title: '断面',
      desc: '断面黄白色或淡黄棕色，皮部厚，有裂隙及多数棕色点状分泌腔；木部色较淡，形成层环黄棕色。',
      labelDir: new THREE.Vector3(0.95, 0.15, 0.1)
    },
    'fibrous-root': {
      title: '须根痕',
      desc: '支根末端可见少数须根或须根痕。采收加工时常除去须根，观察时不要把它当成主根。',
      labelDir: new THREE.Vector3(0.15, -0.95, 0.2)
    }
  };

  const viewPresets = {
    front: { position: new THREE.Vector3(0.22, -0.02, container.clientWidth < 520 ? 2.55 : 3.15), target: new THREE.Vector3(0, -0.1, 0) },
    side: { position: new THREE.Vector3(3.05, 0.02, 0.2), target: new THREE.Vector3(0, -0.1, 0) },
    top: { position: new THREE.Vector3(0.1, 2.55, 0.45), target: new THREE.Vector3(0, 0.0, 0) },
    section: { position: new THREE.Vector3(1.05, 0.08, 2.35), target: new THREE.Vector3(0.28, -0.02, 0.05) },
    'root-head': { position: new THREE.Vector3(0.18, 0.62, 1.35), target: new THREE.Vector3(0.02, 0.48, 0) },
    'main-root': { position: new THREE.Vector3(0.35, 0.22, 1.35), target: new THREE.Vector3(0, 0.18, 0) },
    'lateral-root': { position: new THREE.Vector3(0.4, -0.45, 1.45), target: new THREE.Vector3(0.05, -0.5, 0) },
    bark: { position: new THREE.Vector3(-0.55, 0.2, 1.25), target: new THREE.Vector3(-0.05, 0.16, 0) },
    'fibrous-root': { position: new THREE.Vector3(0.25, -0.85, 1.2), target: new THREE.Vector3(0.05, -0.95, 0) }
  };

  function loadTexture(url) {
    return new Promise((resolve) => {
      new THREE.TextureLoader().load(
        url,
        (tex) => resolve(tex),
        undefined,
        () => resolve(null)
      );
    });
  }

  async function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8E2D8');

    const rect = container.getBoundingClientRect();
    camera = new THREE.PerspectiveCamera(42, rect.width / Math.max(rect.height, 1), 0.1, 100);
    const startZ = rect.width < 520 ? 2.55 : 3.15;
    camera.position.set(0.22, -0.02, startZ);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(rect.width, rect.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.insertBefore(renderer.domElement, loadingEl);

    scene.add(new THREE.AmbientLight(0xfff6ea, 0.85));

    const keyLight = new THREE.DirectionalLight(0xfff4e4, 1.15);
    keyLight.position.set(2.2, 3.4, 2.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffe2c4, 0.45);
    fillLight.position.set(-2.4, 1.2, -1.2);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xffffff, 0.35);
    rimLight.position.set(0, 1.6, -2.2);
    scene.add(rimLight);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 48),
      new THREE.MeshStandardMaterial({ color: 0xd9d0c2, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.12;
    ground.receiveShadow = true;
    scene.add(ground);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.1;
    controls.maxDistance = 5.5;
    controls.maxPolarAngle = Math.PI / 1.7;
    controls.target.set(0, -0.08, 0);
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.8;

    if (loadingEl) loadingEl.textContent = '正在重建当归模型…';
    const [bark, bump, section] = await Promise.all([
      loadTexture('assets/textures/danggui-bark.jpg'),
      loadTexture('assets/textures/danggui-bark-bump.jpg'),
      loadTexture('assets/textures/danggui-section.jpg')
    ]);

    modelBundle = createDangguiModel(THREE, { bark, bump, section });
    scene.add(modelBundle.group);
    createHotspots();
    setLabelsVisible(true);

    if (loadingEl) loadingEl.style.display = 'none';
    if (infoEl) {
      infoEl.innerHTML = '<p>教学重建模型已就绪。可旋转观察归头、归身、归尾，或切换到断面。</p>';
    }

    window.addEventListener('resize', onResize);
    container.addEventListener('click', onClick);
    container.addEventListener('mousemove', onMouseMove);
    bindControls();
    animate();
  }

  function createHotspots() {
    Object.entries(hotspotDefs).forEach(([id, def]) => {
      const pos = modelBundle.anchors[id].clone();
      const hotspot = createHotspotGroup(pos, id, def);
      scene.add(hotspot.group);
      hotspots.push(hotspot);
    });
  }

  function createHotspotGroup(position, id, def) {
    const group = new THREE.Group();
    group.position.copy(position);

    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xA23B2A })
    );
    dot.userData = { isHotspot: true, hotspotId: id };
    group.add(dot);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.046, 0.056, 32),
      new THREE.MeshBasicMaterial({ color: 0xA23B2A, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    ring.userData = { isPulse: true };
    group.add(ring);

    const labelEnd = def.labelDir.clone().normalize().multiplyScalar(0.42);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), labelEnd]),
      new THREE.LineBasicMaterial({ color: 0xA23B2A, transparent: true, opacity: 0.85 })
    );
    group.add(line);

    const label = createLabelSprite(def.title);
    label.position.copy(labelEnd);
    group.add(label);

    return { id, dot, line, label, group };
  }

  function createLabelSprite(title) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const dpr = 2;
    const padding = 12;
    ctx.font = 'bold 22px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    const titleWidth = ctx.measureText(title).width;
    const width = Math.ceil(titleWidth + padding * 2);
    const height = 44;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = 'rgba(139, 74, 47, 0.92)';
    roundRect(ctx, 0, 0, width, height, 8);
    ctx.fill();
    ctx.fillStyle = '#FDF8F0';
    ctx.font = 'bold 22px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, padding, height / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0.95 }));
    const labelScale = container.clientWidth < 520 ? 0.0026 : 0.0018;
    sprite.scale.set(width * labelScale, height * labelScale, 1);
    return sprite;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function setLabelsVisible(visible) {
    labelsVisible = visible;
    hotspots.forEach((h) => {
      const hideSectionAnchor = currentMode !== 'section' && h.id === 'section';
      h.group.visible = visible && !hideSectionAnchor;
    });
  }

  function onResize() {
    const rect = container.getBoundingClientRect();
    camera.aspect = rect.width / Math.max(rect.height, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(rect.width, rect.height);
  }

  function pointerToMouse(event) {
    const rect = container.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function onMouseMove(event) {
    pointerToMouse(event);
    raycaster.setFromCamera(mouse, camera);
    const dots = hotspots.filter((h) => h.group.visible).map((h) => h.dot);
    container.style.cursor = raycaster.intersectObjects(dots, true).length ? 'pointer' : 'default';
  }

  function onClick(event) {
    pointerToMouse(event);
    raycaster.setFromCamera(mouse, camera);
    const dots = hotspots.filter((h) => h.group.visible).map((h) => h.dot);
    const hit = raycaster.intersectObjects(dots, true)[0];
    if (hit) {
      const hotspot = hotspots.find((h) => h.dot === hit.object);
      if (hotspot) activateHotspot(hotspot.id);
    }
  }

  function activateHotspot(id) {
    const def = hotspotDefs[id];
    if (!def) return;

    document.querySelectorAll('.hotspot-buttons button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.hotspot === id);
    });

    if (infoEl) infoEl.innerHTML = `<strong>${def.title}</strong><p>${def.desc}</p>`;
    highlightPart(modelBundle.parts, id);

    hotspots.forEach((h) => {
      const active = h.id === id;
      h.line.material.opacity = active ? 1 : 0.35;
      h.label.material.opacity = active ? 1 : 0.4;
      h.dot.material.color.setHex(active ? 0xC9A86C : 0xA23B2A);
    });

    if (id === 'section' && currentMode !== 'section') {
      setViewerMode('section');
    } else {
      if (currentMode !== 'whole') setViewerMode('whole', false);
      if (viewPresets[id]) tweenCamera(id);
    }
  }

  function tweenCamera(presetName) {
    const preset = viewPresets[presetName];
    if (!preset) return;
    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const duration = 700;
    const start = performance.now();

    function tween(now) {
      const t = Math.min((now - start) / duration, 1);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      camera.position.lerpVectors(startPos, preset.position, ease);
      controls.target.lerpVectors(startTarget, preset.target, ease);
      controls.update();
      if (t < 1) requestAnimationFrame(tween);
    }
    requestAnimationFrame(tween);
  }

  function setViewerMode(mode, moveCamera = true) {
    currentMode = mode;
    setModelMode(modelBundle.parts, mode);
    setLabelsVisible(labelsVisible);
    document.querySelectorAll('.mode-buttons button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    if (!moveCamera) return;
    if (mode === 'section') {
      tweenCamera('section');
      if (infoEl) {
        infoEl.innerHTML = '<strong>断面观察</strong><p>对照断面图，看皮部厚度、棕色分泌腔、黄棕色形成层环和较淡的木部。</p>';
      }
    } else {
      tweenCamera('front');
      if (infoEl) {
        infoEl.innerHTML = '<p>教学重建模型已就绪。可旋转观察归头、归身、归尾，或切换到断面。</p>';
      }
    }
  }

  function bindControls() {
    document.querySelectorAll('.hotspot-buttons button').forEach((btn) => {
      btn.addEventListener('click', () => activateHotspot(btn.dataset.hotspot));
    });

    document.querySelectorAll('.view-buttons button').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (currentMode !== 'whole') setViewerMode('whole', false);
        tweenCamera(btn.dataset.view);
        document.querySelectorAll('.view-buttons button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    document.querySelectorAll('.mode-buttons button').forEach((btn) => {
      btn.addEventListener('click', () => setViewerMode(btn.dataset.mode));
    });

    document.getElementById('hotspotToggle')?.addEventListener('change', (e) => {
      setLabelsVisible(e.target.checked);
    });

    document.getElementById('autoRotateToggle')?.addEventListener('change', (e) => {
      controls.autoRotate = e.target.checked;
    });

    document.getElementById('resetViewBtn')?.addEventListener('click', () => {
      setViewerMode('whole');
      tweenCamera('front');
    });
  }

  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    const time = performance.now() * 0.003;
    hotspots.forEach((h) => {
      h.group.children.forEach((child) => {
        if (child.userData.isPulse) {
          child.scale.setScalar(1 + Math.sin(time + h.group.position.x) * 0.2);
        }
      });
      h.ring?.lookAt?.(camera.position);
      h.group.children.forEach((child) => {
        if (child.userData.isPulse) child.lookAt(camera.position);
      });
    });
    renderer.render(scene, camera);
  }

  const startWhenVisible = () => {
    init().catch((error) => {
      console.error(error);
      if (loadingEl) loadingEl.textContent = '3D 模型加载失败，请刷新页面重试。';
    });
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        io.disconnect();
        startWhenVisible();
      }
    }, { rootMargin: '200px' });
    io.observe(container);
  } else {
    startWhenVisible();
  }
})();
