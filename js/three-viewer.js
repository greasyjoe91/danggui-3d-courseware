/**
 * 3D 查看器：加载 GLB 模型 + 引线热点标注 + 视角预设
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

(function () {
  const container = document.getElementById('viewerStage');
  if (!container) return;

  const loadingEl = document.getElementById('viewerLoading');
  const infoEl = document.getElementById('viewerInfo');

  let scene, camera, renderer, controls, model;
  let hotspots = []; // { id, dot, line, label, group }
  let animationId;
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const modelPath = 'assets/models/danggui.glb?v=2';

  // 观察点定义
  const hotspotDefs = {
    'root-head': {
      title: '归头',
      desc: '根头部，有明显密集的环纹，是当归性状鉴定的重要观察点。',
      offset: new THREE.Vector3(0, 0.85, 0),
      labelDir: new THREE.Vector3(-0.8, 0.5, 0.1)
    },
    'main-root': {
      title: '主根',
      desc: '略呈圆柱形，长 15～25 cm，表面黄棕色至棕褐色。',
      offset: new THREE.Vector3(0, 0.1, 0),
      labelDir: new THREE.Vector3(0.85, 0.3, 0.1)
    },
    'lateral-root': {
      title: '支根',
      desc: '下部有支根 3～5 条或更多，帮助认识当归整体形态。',
      offset: new THREE.Vector3(0.5, -0.3, 0),
      labelDir: new THREE.Vector3(0.75, -0.55, 0.2)
    },
    'bark': {
      title: '皮部',
      desc: '皮部厚，断面具裂隙及多数棕色点状分泌腔。',
      offset: new THREE.Vector3(0.55, 0, 0),
      labelDir: new THREE.Vector3(-0.75, -0.4, 0.2)
    },
    'section': {
      title: '断面',
      desc: '断面黄白色或淡黄棕色，形成层环黄棕色，可见“菊花心”。',
      offset: new THREE.Vector3(0, 0, 0.55),
      labelDir: new THREE.Vector3(0.9, 0.0, 0.1)
    },
    'fibrous-root': {
      title: '须根',
      desc: '支根末端常有细小须根，是整体形态的组成部分。',
      offset: new THREE.Vector3(0, -0.75, 0),
      labelDir: new THREE.Vector3(0.0, -0.9, 0.2)
    }
  };

  const viewPresets = {
    front: { position: new THREE.Vector3(0, 0, 2.5), target: new THREE.Vector3(0, 0, 0) },
    side: { position: new THREE.Vector3(2.5, 0, 0), target: new THREE.Vector3(0, 0, 0) },
    top: { position: new THREE.Vector3(0, 2.5, 0), target: new THREE.Vector3(0, 0, 0) }
  };

  function init() {
    // 场景
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8E2D8');

    // 相机
    const rect = container.getBoundingClientRect();
    camera = new THREE.PerspectiveCamera(45, rect.width / rect.height, 0.1, 100);
    camera.position.set(0, 0.5, 2.5);

    // 渲染器
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(rect.width, rect.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.insertBefore(renderer.domElement, loadingEl);

    // 灯光
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
    keyLight.position.set(2, 3, 2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffeedd, 0.5);
    fillLight.position.set(-2, 1, -1);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xffffff, 0.4);
    rimLight.position.set(0, 2, -2);
    scene.add(rimLight);

    // 控制器
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 1;
    controls.maxDistance = 6;
    controls.maxPolarAngle = Math.PI / 1.8;
    controls.target.set(0, 0, 0);

    // 加载模型
    loadModel();

    // 事件
    window.addEventListener('resize', onResize);
    container.addEventListener('click', onClick);
    container.addEventListener('mousemove', onMouseMove);

    // 控制按钮
    bindControls();

    animate();
  }

  function loadModel() {
    const loader = new GLTFLoader();
    loader.load(
      modelPath,
      (gltf) => {
        model = gltf.scene;
        normalizeModel(model);
        scene.add(model);
        createHotspots(model);
        loadingEl.style.display = 'none';
        if (infoEl) infoEl.innerHTML = '<p>模型已加载。拖动旋转，滚轮缩放，点击热点查看说明。</p>';
      },
      (xhr) => {
        const pct = Math.round((xhr.loaded / xhr.total) * 100);
        loadingEl.textContent = `正在加载 3D 模型… ${pct}%`;
      },
      (error) => {
        console.error('模型加载失败:', error);
        loadingEl.textContent = '3D 模型加载失败，显示示意模型。';
        createFallbackModel();
      }
    );
  }

  function normalizeModel(object) {
    // 删除模型中残留的参考图/背景板平面
    removeArtifacts(object);

    // 计算包围盒并居中缩放
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 1.5 / maxDim;
    object.scale.setScalar(scale);

    const center = box.getCenter(new THREE.Vector3());
    object.position.sub(center.multiplyScalar(scale));
  }

  function removeArtifacts(object) {
    const toRemove = [];
    object.traverse((child) => {
      if (!child.isMesh) return;
      const box = new THREE.Box3().setFromObject(child);
      const size = box.getSize(new THREE.Vector3());
      const minDim = Math.min(size.x, size.y, size.z);
      const maxDim = Math.max(size.x, size.y, size.z);
      const midDim = [size.x, size.y, size.z].sort((a, b) => a - b)[1];

      // 删除模型中残留的参考图片/背景板：
      // 某个维度极薄，且另外两个维度明显较大（呈平面状），
      // 通常是图生 3D 工具残留的参考图平面。
      const isThinPlane = minDim < 0.12 && midDim > 0.2 && maxDim > 0.3;

      if (isThinPlane) {
        toRemove.push(child);
      }
    });

    toRemove.forEach((child) => {
      if (child.parent) child.parent.remove(child);
    });
  }

  function createHotspots(model) {
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    Object.entries(hotspotDefs).forEach(([id, def]) => {
      const pos = center.clone().add(def.offset.clone().multiply(size));
      const hotspot = createHotspotGroup(pos, id, def, size);
      // 默认隐藏引线标注，需用户手动开启
      hotspot.group.visible = false;
      scene.add(hotspot.group);
      hotspots.push(hotspot);
    });
  }

  function createHotspotGroup(position, id, def, modelSize) {
    const group = new THREE.Group();
    group.position.copy(position);

    // 核心圆点
    const dotGeo = new THREE.SphereGeometry(0.04, 16, 16);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xA23B2A });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.userData = { isHotspot: true, hotspotId: id };
    group.add(dot);

    // 脉冲环
    const ringGeo = new THREE.RingGeometry(0.05, 0.06, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xA23B2A, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.userData = { isPulse: true };
    group.add(ring);

    // 引线终点：沿 labelDir 方向延伸
    const labelLength = 0.6;
    const labelEnd = position.clone().add(def.labelDir.clone().normalize().multiplyScalar(labelLength).multiply(modelSize));

    // 引线
    const lineGeo = new THREE.BufferGeometry().setFromPoints([position, labelEnd]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xA23B2A, transparent: true, opacity: 0.8, linewidth: 2 });
    const line = new THREE.Line(lineGeo, lineMat);
    group.add(line);

    // 标签只显示标题，描述在右侧信息面板显示
    const label = createLabelSprite(def.title);
    label.position.copy(labelEnd);
    label.position.y += 0.08; // 文字中心微调
    group.add(label);

    const result = { id, dot, line, label, group };
    result.label.positionWorld = labelEnd.clone();
    return result;
  }

  function createLabelSprite(title) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const dpr = 2;
    const padding = 12;

    // 设置字体以测量尺寸
    ctx.font = 'bold 22px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    const titleWidth = ctx.measureText(title).width;
    const width = Math.ceil(titleWidth + padding * 2);
    const height = 44;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);

    // 绘制背景
    ctx.fillStyle = 'rgba(139, 74, 47, 0.92)';
    roundRect(ctx, 0, 0, width, height, 8);
    ctx.fill();

    // 标题
    ctx.fillStyle = '#FDF8F0';
    ctx.font = 'bold 22px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, padding, height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0.95 });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(width * 0.0018, height * 0.0018, 1);
    sprite.userData = { isLabel: true };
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

  function createFallbackModel() {
    const group = new THREE.Group();

    // 主根：圆柱体
    const mainGeo = new THREE.CylinderGeometry(0.18, 0.12, 1.2, 16);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8B5A3C, roughness: 0.8 });
    const main = new THREE.Mesh(mainGeo, mat);
    main.position.y = 0;
    main.castShadow = true;
    group.add(main);

    // 根头：略粗的球体
    const headGeo = new THREE.SphereGeometry(0.22, 16, 16);
    const head = new THREE.Mesh(headGeo, mat);
    head.position.y = 0.65;
    head.scale.y = 0.8;
    group.add(head);

    // 支根：多个圆锥/圆柱
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const branch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.03, 0.7, 8),
        mat
      );
      branch.position.set(Math.cos(angle) * 0.18, -0.55, Math.sin(angle) * 0.18);
      branch.rotation.x = Math.PI / 6;
      branch.rotation.z = Math.cos(angle) * 0.4;
      branch.castShadow = true;
      group.add(branch);
    }

    model = group;
    normalizeModel(model);
    scene.add(model);
    createHotspots(model);
    if (infoEl) infoEl.innerHTML = '<p>当前为示意模型（真实 GLB 加载失败时 fallback）。点击热点可查看说明。</p>';
  }

  function onResize() {
    const rect = container.getBoundingClientRect();
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    renderer.setSize(rect.width, rect.height);
  }

  function onMouseMove(event) {
    const rect = container.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const dots = hotspots.map(h => h.dot);
    const intersects = raycaster.intersectObjects(dots, true);
    container.style.cursor = intersects.length > 0 ? 'pointer' : 'default';
  }

  function onClick(event) {
    const rect = container.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const dots = hotspots.map(h => h.dot);
    const intersects = raycaster.intersectObjects(dots, true);
    if (intersects.length > 0) {
      const dot = intersects[0].object;
      const hotspot = hotspots.find(h => h.dot === dot);
      if (hotspot) activateHotspot(hotspot.id);
    }
  }

  function activateHotspot(id) {
    const def = hotspotDefs[id];
    if (!def) return;

    // 更新按钮高亮
    document.querySelectorAll('.hotspot-buttons button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.hotspot === id);
    });

    if (infoEl) {
      infoEl.innerHTML = `<strong>${def.title}</strong><p>${def.desc}</p>`;
    }

    // 高亮当前引线标签，淡化其他
    hotspots.forEach(h => {
      const active = h.id === id;
      const opacity = active ? 1.0 : 0.35;
      h.line.material.opacity = opacity;
      h.label.material.opacity = opacity;
      h.dot.material.color.setHex(active ? 0xC9A86C : 0xA23B2A);
      h.group.children.forEach(child => {
        if (child.userData.isPulse) {
          child.material.opacity = active ? 0.9 : 0.3;
        }
      });
    });
  }

  function bindControls() {
    // 热点按钮
    document.querySelectorAll('.hotspot-buttons button').forEach(btn => {
      btn.addEventListener('click', () => activateHotspot(btn.dataset.hotspot));
    });

    // 视角按钮
    document.querySelectorAll('.view-buttons button').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = viewPresets[btn.dataset.view];
        if (!preset) return;

        const startPos = camera.position.clone();
        const startTarget = controls.target.clone();
        const endPos = preset.position.clone();
        const endTarget = preset.target.clone();
        const duration = 800;
        const start = performance.now();

        function tween(now) {
          const t = Math.min((now - start) / duration, 1);
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          camera.position.lerpVectors(startPos, endPos, ease);
          controls.target.lerpVectors(startTarget, endTarget, ease);
          controls.update();
          if (t < 1) requestAnimationFrame(tween);
        }
        requestAnimationFrame(tween);

        document.querySelectorAll('.view-buttons button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // 热点切换
    document.getElementById('hotspotToggle')?.addEventListener('change', (e) => {
      hotspots.forEach(h => { h.group.visible = e.target.checked; });
    });
  }

  function animate() {
    animationId = requestAnimationFrame(animate);
    controls.update();

    // 热点脉冲动画
    const time = performance.now() * 0.003;
    hotspots.forEach(h => {
      h.group.children.forEach(child => {
        if (child.userData.isPulse) {
          const scale = 1 + Math.sin(time + h.group.position.x) * 0.2;
          child.scale.setScalar(scale);
        }
      });
      // 标签为 Sprite，始终面向相机，无需手动 lookAt
    });

    renderer.render(scene, camera);
  }

  init();
})();
