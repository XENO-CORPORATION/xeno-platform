/* canvas-director3d.js — Interactive Three.js 3D Director Console (Scene3D Editor) for XENO Canvas.
 *
 * Lazy-loads /workspace/vendor/three-director.js (Three.js + OrbitControls + TransformControls + GLTFLoader)
 * on first open so initial /workspace boot pays 0 KB. Persists full scene state inside the canvas node's
 * `scene3d` object and outputs real `Take photo` PNG and `Export video` WebM assets straight back to
 * XENO Storage and onto the Canvas as wired nodes.
 */
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);

  const SCRIPT_SRC = document.currentScript?.src;
  let threePromise = null;
  function loadThree() {
    if (window.XENO_THREE) return Promise.resolve(window.XENO_THREE);
    if (!threePromise) {
      threePromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = new URL('vendor/three-director.js', SCRIPT_SRC || new URL('/workspace/', location.href)).href;
        s.onload = () => (window.XENO_THREE ? resolve(window.XENO_THREE) : reject(new Error('Three.js bundle failed to initialize')));
        s.onerror = () => { threePromise = null; reject(new Error('Could not load 3D engine')); };
        document.head.appendChild(s);
      });
    }
    return threePromise;
  }

  const ICON_3D = '<svg class="xd3-card-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2"/><path d="M12 7v6m0-4l-4 1.5M12 9l4 1.5M12 13l-2.5 5M12 13l2.5 5"/><path d="M4.5 16.5c0 2 3.4 3.5 7.5 3.5s7.5-1.5 7.5-3.5" stroke-dasharray="2 2"/></svg>';

  function defaultScene3d() {
    return {
      label: '3D Director Console',
      fps: 30,
      duration: 5,
      background: { mode: 'studio', color: '#18181b' },
      ground: { visible: true, snap: true, opacity: 0.85, height: 0 },
      keyLight: { visible: true, intensity: 3.0, color: '#ffffff', azimuth: 32, elevation: 48 },
      cameras: [{ id: 'cam-1', name: 'Camera', position: [0, 1.75, 5.2], target: [0, 1.05, 0], fov: 45, visible: true, keyframes: [] }],
      characters: [{ id: 'char-1', name: 'Character', preset: 'adult_woman', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, pose: 'idle', color: '#4b83f2', visible: true, keyframes: [] }],
      objects: [],
      lastSnapshotFileId: null,
      lastVideoFileId: null,
    };
  }

  function renderNode(n, ctx) {
    const sc = n.scene3d || defaultScene3d();
    const snap = sc.lastSnapshotFileId ? ctx.fileOf(sc.lastSnapshotFileId) : null;
    const snapUrl = snap?.version ? `/api/library/assets/${esc(snap.version)}/content` : '';
    const counts = `${(sc.cameras || []).length} cam · ${(sc.characters || []).length} char · ${(sc.objects || []).length} prop`;
    return `<div class="xd3-card" data-xd3-card="${esc(n.id)}">
      ${snapUrl ? `<img class="xd3-card-bg" alt="" src="${snapUrl}">` : ''}
      ${ICON_3D}
      <button class="xd3-open-btn" data-xd3-open="${esc(n.id)}">Open 3D Director Console</button>
      <p>Position characters, arrange scenes, and plan camera movements.</p>
      <span class="xd3-card-meta">${esc(counts)}</span>
    </div>`;
  }

  function actionBar(n, ctx) {
    return `
      <button class="xn-actbtn" data-xd3-open="${esc(n.id)}">Open 3D Console</button>
      <span class="xn-actsep"></span>
      <button class="xn-actbtn xn-actbtn--icon" data-cv-act="dup-node" data-arg="${esc(n.id)}" title="Duplicate 3D Console">${ctx.ic('layers')}</button>
      <button class="xn-actbtn xn-actbtn--icon xn-actbtn--danger" data-cv-act="delete" title="Remove">${ctx.ic('trash')}</button>
    `;
  }

  // ── Procedural Articulated 3D Character Rigs ─────────────────────────────────
  const POSES = {
    idle:   { lArm: [0.06, 0, 0.14], rArm: [0.06, 0, -0.14], lFore: [-0.14, 0, 0], rFore: [-0.14, 0, 0], lLeg: [0, 0, 0.04], rLeg: [0, 0, -0.04], lShin: [0.05, 0, 0], rShin: [0.05, 0, 0], torso: [0, 0, 0], head: [0, 0, 0] },
    walk:   { lArm: [0.42, 0, 0.1],  rArm: [-0.45, 0, -0.1], lFore: [-0.35, 0, 0], rFore: [-0.2, 0, 0],  lLeg: [-0.38, 0, 0.02], rLeg: [0.35, 0, -0.02], lShin: [0.22, 0, 0], rShin: [0.45, 0, 0], torso: [0.06, 0.08, 0], head: [0, -0.05, 0] },
    run:    { lArm: [0.95, 0, 0.12], rArm: [-0.85, 0, -0.12], lFore: [-1.1, 0, 0], rFore: [-0.95, 0, 0], lLeg: [-0.72, 0, 0.02], rLeg: [0.68, 0, -0.02], lShin: [0.45, 0, 0], rShin: [1.05, 0, 0], torso: [0.22, 0.12, 0], head: [-0.12, 0, 0] },
    punch:  { lArm: [-1.35, 0.2, 0.25], rArm: [-0.55, -0.4, -0.3], lFore: [-0.15, 0, 0], rFore: [-1.2, 0, 0], lLeg: [-0.28, 0, 0.14], rLeg: [0.32, 0, -0.14], lShin: [0.3, 0, 0], rShin: [0.25, 0, 0], torso: [0.12, -0.35, 0], head: [0, 0.25, 0] },
    hero:   { lArm: [0.1, 0, 0.36],  rArm: [0.1, 0, -0.36], lFore: [-0.65, 0, -0.4], rFore: [-0.65, 0, 0.4], lLeg: [0, 0, 0.12], rLeg: [0, 0, -0.12], lShin: [0.04, 0, 0], rShin: [0.04, 0, 0], torso: [-0.06, 0, 0], head: [-0.06, 0.08, 0] },
    crouch: { lArm: [-0.45, 0, 0.22], rArm: [-0.45, 0, -0.22], lFore: [-0.9, 0, 0], rFore: [-0.9, 0, 0], lLeg: [-0.85, 0, 0.12], rLeg: [-0.75, 0, -0.12], lShin: [1.25, 0, 0], rShin: [1.15, 0, 0], torso: [0.35, 0, 0], head: [-0.25, 0, 0] },
    point:  { lArm: [-1.45, -0.1, 0.08], rArm: [0.1, 0, -0.16], lFore: [-0.06, 0, 0], rFore: [-0.25, 0, 0], lLeg: [-0.08, 0, 0.06], rLeg: [0.08, 0, -0.06], lShin: [0.08, 0, 0], rShin: [0.06, 0, 0], torso: [0.04, -0.18, 0], head: [0, -0.14, 0] },
  };

  function buildSingleMannequin(THREE, spec, colorHex) {
    const root = new THREE.Group();
    const isMech = spec.preset === 'bunkerguard';
    const scaleH = spec.preset === 'girl' || spec.preset === 'boy' ? 0.78 : spec.preset === 'adult_man' ? 1.04 : isMech ? 1.12 : 1.0;
    const shoulderW = spec.preset === 'adult_man' ? 0.42 : isMech ? 0.5 : spec.preset === 'adult_woman' ? 0.34 : 0.32;
    const hipW = spec.preset === 'adult_woman' ? 0.24 : 0.21;

    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex || '#4b83f2'), roughness: isMech ? 0.35 : 0.42, metalness: isMech ? 0.55 : 0.12 });
    const jointMat = new THREE.MeshStandardMaterial({ color: isMech ? 0x1e2026 : new THREE.Color(colorHex || '#4b83f2').multiplyScalar(0.76), roughness: 0.5, metalness: 0.25 });
    const addMesh = (parent, geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    const pelvis = new THREE.Group();
    pelvis.position.y = 0.94 * scaleH;
    root.add(pelvis);
    addMesh(pelvis, isMech ? new THREE.BoxGeometry(hipW * 1.4, 0.18, 0.2) : new THREE.SphereGeometry(hipW * 0.65, 16, 12), mat, 0, 0, 0, 1.15, 0.85, 0.92);

    const torso = new THREE.Group();
    torso.position.y = 0.12;
    pelvis.add(torso);
    // Waist + Chest
    addMesh(torso, new THREE.CylinderGeometry(shoulderW * 0.34, hipW * 0.45, 0.22, 14), jointMat, 0, 0.1, 0);
    addMesh(torso, isMech ? new THREE.BoxGeometry(shoulderW * 0.95, 0.36, 0.26) : new THREE.SphereGeometry(shoulderW * 0.46, 18, 14), mat, 0, 0.34, 0, 1.0, 1.15, 0.72);
    if (isMech) {
      addMesh(torso, new THREE.BoxGeometry(0.14, 0.14, 0.18), mat, -shoulderW * 0.58, 0.44, 0);
      addMesh(torso, new THREE.BoxGeometry(0.14, 0.14, 0.18), mat, shoulderW * 0.58, 0.44, 0);
    }

    const head = new THREE.Group();
    head.position.y = 0.56;
    torso.add(head);
    addMesh(head, new THREE.CylinderGeometry(0.055, 0.065, 0.1, 12), jointMat, 0, 0.04, 0);
    addMesh(head, isMech ? new THREE.BoxGeometry(0.2, 0.22, 0.22) : new THREE.SphereGeometry(0.115, 18, 14), mat, 0, 0.18, 0, 0.92, 1.12, 0.96);
    if (isMech) {
      addMesh(head, new THREE.BoxGeometry(0.17, 0.05, 0.04), new THREE.MeshStandardMaterial({ color: 0xfafafa, emissive: 0xffffff, emissiveIntensity: 0.5 }), 0, 0.19, 0.11);
    }

    const makeArm = (side) => {
      const sh = new THREE.Group();
      sh.position.set(side * (shoulderW * 0.54), 0.44, 0);
      torso.add(sh);
      addMesh(sh, new THREE.SphereGeometry(0.062, 12, 10), jointMat, 0, 0, 0);
      addMesh(sh, new THREE.CapsuleGeometry(0.046, 0.2, 6, 12), mat, 0, -0.15, 0);
      const elbow = new THREE.Group();
      elbow.position.y = -0.3;
      sh.add(elbow);
      addMesh(elbow, new THREE.SphereGeometry(0.045, 10, 8), jointMat, 0, 0, 0);
      addMesh(elbow, new THREE.CapsuleGeometry(0.038, 0.19, 6, 12), mat, 0, -0.14, 0);
      addMesh(elbow, new THREE.BoxGeometry(0.05, 0.1, 0.07), jointMat, 0, -0.29, 0.01);
      return { sh, elbow };
    };
    const lArm = makeArm(-1);
    const rArm = makeArm(1);

    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * (hipW * 0.52), -0.05, 0);
      pelvis.add(hip);
      addMesh(hip, new THREE.SphereGeometry(0.075, 12, 10), jointMat, 0, 0, 0);
      addMesh(hip, new THREE.CapsuleGeometry(0.068, 0.3, 6, 12), mat, 0, -0.22, 0);
      const knee = new THREE.Group();
      knee.position.y = -0.44;
      hip.add(knee);
      addMesh(knee, new THREE.SphereGeometry(0.055, 10, 8), jointMat, 0, 0, 0);
      addMesh(knee, new THREE.CapsuleGeometry(0.052, 0.3, 6, 12), mat, 0, -0.22, 0);
      addMesh(knee, new THREE.BoxGeometry(0.095, 0.065, 0.21), jointMat, 0, -0.42, 0.04);
      return { hip, knee };
    };
    const lLeg = makeLeg(-1);
    const rLeg = makeLeg(1);

    const p = POSES[spec.pose] || POSES.idle;
    torso.rotation.set(...p.torso);
    head.rotation.set(...p.head);
    lArm.sh.rotation.set(...p.lArm);
    rArm.sh.rotation.set(...p.rArm);
    lArm.elbow.rotation.set(...p.lFore);
    rArm.elbow.rotation.set(...p.rFore);
    lLeg.hip.rotation.set(...p.lLeg);
    rLeg.hip.rotation.set(...p.rLeg);
    lLeg.knee.rotation.set(...p.lShin);
    rLeg.knee.rotation.set(...p.rShin);
    if (spec.pose === 'crouch') pelvis.position.y *= 0.72;

    root.scale.setScalar(scaleH);
    return root;
  }

  function buildCharacterRig(THREE, spec) {
    const wrap = new THREE.Group();
    if (spec.preset === 'crowd') {
      const offsets = [[0, 0, 0], [-0.95, 0, -0.6], [0.95, 0, -0.55], [-0.55, 0, -1.35], [0.6, 0, -1.3]];
      offsets.forEach(([ox, oy, oz], idx) => {
        const m = buildSingleMannequin(THREE, { ...spec, preset: idx % 2 === 0 ? 'adult_man' : 'adult_woman' }, spec.color);
        m.position.set(ox, oy, oz);
        wrap.add(m);
      });
    } else {
      wrap.add(buildSingleMannequin(THREE, spec, spec.color));
    }
    return wrap;
  }

  function buildPropMesh(THREE, spec) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.color || '#9ca3af'), roughness: 0.5, metalness: 0.15 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.6, metalness: 0.25 });
    const add = (geo, m, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    switch (spec.preset) {
      case 'cone': add(new THREE.ConeGeometry(0.5, 1.1, 24), mat, 0, 0.55, 0); break;
      case 'cylinder': add(new THREE.CylinderGeometry(0.45, 0.45, 1.0, 24), mat, 0, 0.5, 0); break;
      case 'capsule': add(new THREE.CapsuleGeometry(0.35, 0.65, 10, 20), mat, 0, 0.68, 0); break;
      case 'sphere': add(new THREE.SphereGeometry(0.5, 24, 18), mat, 0, 0.5, 0); break;
      case 'wall': add(new THREE.BoxGeometry(3.6, 2.4, 0.18), mat, 0, 1.2, 0); break;
      case 'pillar': add(new THREE.CylinderGeometry(0.28, 0.32, 2.8, 18), mat, 0, 1.4, 0); break;
      case 'crate': add(new THREE.BoxGeometry(0.9, 0.9, 0.9), mat, 0, 0.45, 0); break;
      case 'pedestal':
        add(new THREE.CylinderGeometry(0.55, 0.62, 0.2, 20), darkMat, 0, 0.1, 0);
        add(new THREE.CylinderGeometry(0.45, 0.45, 0.7, 20), mat, 0, 0.55, 0);
        break;
      case 'table':
        add(new THREE.BoxGeometry(1.5, 0.08, 0.8), mat, 0, 0.76, 0);
        [[-0.65, -0.32], [0.65, -0.32], [-0.65, 0.32], [0.65, 0.32]].forEach(([lx, lz]) => add(new THREE.BoxGeometry(0.07, 0.74, 0.07), darkMat, lx, 0.37, lz));
        break;
      case 'guitar':
        add(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 20), mat, 0, 0.32, 0);
        add(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 20), mat, 0, 0.58, 0);
        add(new THREE.BoxGeometry(0.07, 0.65, 0.04), darkMat, 0, 0.95, 0);
        break;
      case 'keyboard':
        add(new THREE.BoxGeometry(1.25, 0.12, 0.36), darkMat, 0, 0.78, 0);
        add(new THREE.BoxGeometry(1.12, 0.04, 0.14), mat, 0, 0.85, 0.08);
        add(new THREE.BoxGeometry(0.06, 0.76, 0.3), darkMat, -0.5, 0.38, 0);
        add(new THREE.BoxGeometry(0.06, 0.76, 0.3), darkMat, 0.5, 0.38, 0);
        break;
      default:
        add(new THREE.BoxGeometry(1, 1, 1), mat, 0, 0.5, 0);
    }
    return group;
  }

  function lerpVec3(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  function sampleKeyframes(kfs, time) {
    if (!kfs || !kfs.length) return null;
    if (kfs.length === 1 || time <= kfs[0].time) return kfs[0];
    const last = kfs[kfs.length - 1];
    if (time >= last.time) return last;
    for (let i = 0; i < kfs.length - 1; i += 1) {
      const a = kfs[i], b = kfs[i + 1];
      if (time >= a.time && time <= b.time) {
        const span = Math.max(0.0001, b.time - a.time);
        const u = (time - a.time) / span;
        const smooth = u * u * (3 - 2 * u);
        return {
          position: lerpVec3(a.position, b.position, smooth),
          ...(a.target && b.target ? { target: lerpVec3(a.target, b.target, smooth), fov: (a.fov || 45) + ((b.fov || 45) - (a.fov || 45)) * smooth } : {}),
          ...(a.rotation && b.rotation ? { rotation: lerpVec3(a.rotation, b.rotation, smooth) } : {}),
        };
      }
    }
    return last;
  }

  // ── Full Interactive 3D Director Console Modal ───────────────────────────────
  let activeModal = null;

  async function openModal(nodeId, ctx) {
    const node = ctx.nodeById(nodeId);
    if (!node || node.type !== 'director3d') return;
    if (activeModal) activeModal.close();

    ctx.toast('Opening 3D Director Console…');
    let lib;
    try { lib = await loadThree(); }
    catch (err) { return ctx.toast(err.message || 'Could not load 3D engine'); }

    const { THREE, OrbitControls, TransformControls, GLTFLoader } = lib;
    const sc = JSON.parse(JSON.stringify(node.scene3d || defaultScene3d()));
    const st = {
      view: 'director',       // 'director' | 'camera'
      leftTab: 'characters',  // 'characters' | 'props' | 'cameras'
      tool: 'translate',      // 'select' | 'translate' | 'rotate' | 'scale'
      selKind: sc.characters.length ? 'character' : 'camera',
      selId: sc.characters[0]?.id || sc.cameras[0]?.id || null,
      showPip: true,
      showFreeWalk: true,
      searchTree: '',
      time: 0,
      playing: false,
      loop: true,
      busy: false,
    };

    const modal = document.createElement('div');
    modal.className = 'xd3-modal';
    modal.dataset.xd3Modal = nodeId;
    modal.innerHTML = `
      <div class="xd3-top">
        <button class="xd3-btn" data-d3="close">&larr; Canvas</button>
        <div class="xd3-title"><b>3D Director Console</b><span>· Scene3D Editor</span></div>
        <div class="xd3-view-seg" role="tablist">
          <button class="on" data-d3-view="director">Director view</button>
          <button data-d3-view="camera">Camera view</button>
        </div>
        <button class="xd3-btn" data-d3="export-video">Export video</button>
        <button class="xd3-btn xd3-btn--primary" data-d3="take-photo">Take photo</button>
      </div>
      <div class="xd3-main">
        <aside class="xd3-left">
          <div class="xd3-sec-h"><span>Assets</span></div>
          <div class="xd3-tabs">
            <button class="on" data-d3-ltab="characters">Characters</button>
            <button data-d3-ltab="props">Props</button>
            <button data-d3-ltab="cameras">Cameras</button>
          </div>
          <div class="xd3-left-body" data-d3-assets></div>
        </aside>
        <section class="xd3-viewport" data-d3-vp>
          <canvas class="xd3-gl" data-d3-gl></canvas>
          <div class="xd3-pip" data-d3-pip>
            <canvas data-d3-pip-gl></canvas>
            <div class="xd3-pip-bar">
              <button data-d3="swap-cam">Camera view</button>
              <button data-d3="toggle-pip">Hide</button>
            </div>
          </div>
          <div class="xd3-nav-cluster">
            <canvas class="xd3-gizmo" width="76" height="76" data-d3-gizmo></canvas>
            <button class="xd3-btn" data-d3="reset-view">Reset view</button>
            <div class="xd3-freewalk" data-d3-fw>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <b style="color:var(--text)">Free walk</b>
                <button style="border:0;background:none;color:var(--dim);cursor:pointer;padding:0" data-d3="toggle-fw">&times;</button>
              </div>
              <div class="xd3-keys">
                <span><i class="xd3-kbd">W</i> <i class="xd3-kbd">A</i> <i class="xd3-kbd">S</i> <i class="xd3-kbd">D</i> Move</span>
                <span><i class="xd3-kbd">E</i> <i class="xd3-kbd">Q</i> Elev</span>
              </div>
            </div>
          </div>
          <div class="xd3-tools">
            <button data-d3-tool="select" title="Select (Q)">Select</button>
            <button class="on" data-d3-tool="translate" title="Move (W)">Move</button>
            <button data-d3-tool="rotate" title="Rotate (E)">Rotate</button>
            <button data-d3-tool="scale" title="Scale (R)">Scale</button>
          </div>
        </section>
        <aside class="xd3-right">
          <div class="xd3-sec-h"><span>Scene</span></div>
          <div class="xd3-right-body" data-d3-right></div>
        </aside>
      </div>
      <div class="xd3-tl">
        <div class="xd3-tl-bar">
          <b style="color:var(--text)">Timeline</b>
          <button class="xd3-btn" data-d3="play" style="height:24px;padding:0 9px">Play</button>
          <button class="xd3-btn" data-d3="add-kf" style="height:24px;padding:0 9px">+ Keyframe</button>
          <span data-d3-tc>00:00.00 · 0 Frame / 00:05.00</span>
          <span style="flex:1"></span>
          <span>30 fps</span>
          <label style="display:inline-flex;align-items:center;gap:5px">Duration
            <input type="number" min="2" max="30" step="1" value="${sc.duration}" data-d3-dur style="width:48px;height:22px;padding:0 5px;border:1px solid var(--n38);border-radius:3px;background:var(--n14);color:var(--text)"> s
          </label>
        </div>
        <div class="xd3-tl-track" data-d3-tl-track>
          <div data-d3-kfs></div>
          <div class="xd3-tl-head" data-d3-tl-head style="left:0%"></div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    // ── Three.js Renderer, Scene, Lights, Ground, Cameras ──────────────────────
    const vp = modal.querySelector('[data-d3-vp]');
    const glCanvas = modal.querySelector('[data-d3-gl]');
    const pipCanvas = modal.querySelector('[data-d3-pip-gl]');
    const gizmoCanvas = modal.querySelector('[data-d3-gizmo]');
    const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const pipRenderer = new THREE.WebGLRenderer({ canvas: pipCanvas, antialias: true, preserveDrawingBuffer: true });
    pipRenderer.setPixelRatio(1);
    pipRenderer.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    const dirCam = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 200);
    dirCam.position.set(3.4, 2.6, 6.2);

    const activeCamSpec = () => sc.cameras[0] || { id: 'cam-1', name: 'Camera', position: [0, 1.75, 5.2], target: [0, 1.05, 0], fov: 45, keyframes: [] };
    const shotCam = new THREE.PerspectiveCamera(activeCamSpec().fov || 45, 16 / 9, 0.1, 150);
    shotCam.position.set(...activeCamSpec().position);
    shotCam.lookAt(...activeCamSpec().target);
    scene.add(shotCam);

    const camHelper = new THREE.CameraHelper(shotCam);
    scene.add(camHelper);

    // Camera visual body proxy in Director view so user can select & drag the shot camera
    const camRig = new THREE.Group();
    camRig.position.copy(shotCam.position);
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.44), new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.4, metalness: 0.5 }));
    const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25, metalness: 0.7 }));
    camLens.rotation.x = Math.PI / 2;
    camLens.position.z = -0.26;
    camRig.add(camBody, camLens);
    scene.add(camRig);

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.9);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffffff, sc.keyLight.intensity);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 40;
    const d = 10;
    keyLight.shadow.camera.left = -d; keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d; keyLight.shadow.camera.bottom = -d;
    scene.add(keyLight);

    const groundGroup = new THREE.Group();
    const grid = new THREE.GridHelper(32, 32, 0x71717a, 0x3f3f46);
    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.92, metalness: 0, transparent: true, opacity: sc.ground.opacity }),
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = -0.005;
    groundPlane.receiveShadow = true;
    groundGroup.add(groundPlane, grid);
    scene.add(groundGroup);

    const orbit = new OrbitControls(dirCam, glCanvas);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.target.set(0, 1.0, 0);

    const transform = new TransformControls(dirCam, glCanvas);
    transform.addEventListener('dragging-changed', (ev) => { orbit.enabled = !ev.value; });
    transform.addEventListener('objectChange', () => syncFromMesh());
    scene.add(transform);

    const gltfLoader = new GLTFLoader();
    const meshes = new Map(); // entityId -> THREE.Object3D

    function applyEnvironment() {
      const isDark = !document.documentElement.classList.contains('light') && document.documentElement.dataset.theme !== 'light';
      const studioBg = isDark ? 0x18181b : 0xe5e7eb;
      scene.background = new THREE.Color(sc.background.mode === 'color' ? sc.background.color : studioBg);
      groundGroup.visible = sc.ground.visible !== false;
      groundGroup.position.y = sc.ground.height || 0;
      groundPlane.material.opacity = sc.ground.opacity ?? 0.85;
      groundPlane.material.color.setHex(isDark ? 0x222226 : 0xe4e4e7);
      keyLight.visible = sc.keyLight.visible !== false;
      keyLight.intensity = sc.keyLight.intensity ?? 3.0;
      keyLight.color.set(sc.keyLight.color || '#ffffff');
      const az = ((sc.keyLight.azimuth ?? 32) * Math.PI) / 180;
      const el = ((sc.keyLight.elevation ?? 48) * Math.PI) / 180;
      const dist = 12;
      keyLight.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    }

    function syncShotCam() {
      const c = activeCamSpec();
      shotCam.fov = c.fov || 45;
      shotCam.position.set(...c.position);
      shotCam.lookAt(...c.target);
      shotCam.updateProjectionMatrix();
      camRig.position.copy(shotCam.position);
      camRig.lookAt(...c.target);
      camHelper.update();
    }

    function rebuildEntities() {
      for (const obj of meshes.values()) scene.remove(obj);
      meshes.clear();
      for (const ch of sc.characters) {
        const g = ch.preset === 'custom' && ch.fileId ? new THREE.Group() : buildCharacterRig(THREE, ch);
        g.position.set(...ch.position);
        g.rotation.set(...ch.rotation);
        g.scale.setScalar(ch.scale || 1);
        g.visible = ch.visible !== false;
        g.userData = { kind: 'character', id: ch.id };
        scene.add(g);
        meshes.set(ch.id, g);
        if (ch.preset === 'custom' && ch.fileId) {
          const f = ctx.fileOf(ch.fileId);
          if (f?.version) {
            gltfLoader.load(`/api/library/assets/${f.version}/content`, (gltf) => {
              const box = new THREE.Box3().setFromObject(gltf.scene);
              const size = box.getSize(new THREE.Vector3());
              const norm = 1.75 / Math.max(0.01, size.y);
              gltf.scene.scale.setScalar(norm);
              gltf.scene.position.y = -box.min.y * norm;
              g.add(gltf.scene);
            });
          }
        }
      }
      for (const ob of sc.objects) {
        const g = ob.preset === 'custom' && ob.fileId ? new THREE.Group() : buildPropMesh(THREE, ob);
        g.position.set(...ob.position);
        g.rotation.set(...ob.rotation);
        const s = Array.isArray(ob.scale) ? ob.scale : [ob.scale || 1, ob.scale || 1, ob.scale || 1];
        g.scale.set(s[0], s[1], s[2]);
        g.visible = ob.visible !== false;
        g.userData = { kind: 'object', id: ob.id };
        scene.add(g);
        meshes.set(ob.id, g);
        if (ob.preset === 'custom' && ob.fileId) {
          const f = ctx.fileOf(ob.fileId);
          if (f?.version) {
            gltfLoader.load(`/api/library/assets/${f.version}/content`, (gltf) => {
              const box = new THREE.Box3().setFromObject(gltf.scene);
              const size = box.getSize(new THREE.Vector3());
              const norm = 1.2 / Math.max(0.01, Math.max(size.x, size.y, size.z));
              gltf.scene.scale.setScalar(norm);
              gltf.scene.position.y = -box.min.y * norm;
              g.add(gltf.scene);
            });
          }
        }
      }
      syncShotCam();
      attachTransform();
    }

    function selectedEntity() {
      if (st.selKind === 'camera') return sc.cameras.find((c) => c.id === st.selId) || null;
      if (st.selKind === 'character') return sc.characters.find((c) => c.id === st.selId) || null;
      if (st.selKind === 'object') return sc.objects.find((o) => o.id === st.selId) || null;
      return null;
    }

    function attachTransform() {
      if (st.view !== 'director' || st.tool === 'select') {
        transform.detach();
        return;
      }
      transform.setMode(st.tool);
      if (st.selKind === 'camera') {
        transform.attach(camRig);
      } else {
        const m = meshes.get(st.selId);
        if (m) transform.attach(m);
        else transform.detach();
      }
    }

    function syncFromMesh() {
      const ent = selectedEntity();
      if (!ent) return;
      if (st.selKind === 'camera') {
        ent.position = [camRig.position.x, camRig.position.y, camRig.position.z].map((v) => Math.round(v * 100) / 100);
        syncShotCam();
      } else {
        const m = meshes.get(ent.id);
        if (!m) return;
        if (sc.ground.snap && m.position.y < (sc.ground.height || 0)) m.position.y = sc.ground.height || 0;
        ent.position = [m.position.x, m.position.y, m.position.z].map((v) => Math.round(v * 100) / 100);
        ent.rotation = [m.rotation.x, m.rotation.y, m.rotation.z].map((v) => Math.round(v * 100) / 100);
        if (st.selKind === 'character') ent.scale = Math.round(m.scale.x * 100) / 100;
        else ent.scale = [m.scale.x, m.scale.y, m.scale.z].map((v) => Math.round(v * 100) / 100);
      }
      renderRightPanel();
    }

    function applyTime(t) {
      st.time = Math.max(0, Math.min(sc.duration, t));
      for (const cam of sc.cameras) {
        const s = sampleKeyframes(cam.keyframes, st.time);
        if (s) {
          cam.position = s.position;
          if (s.target) cam.target = s.target;
          if (s.fov) cam.fov = Math.round(s.fov);
        }
      }
      syncShotCam();
      for (const ch of sc.characters) {
        const s = sampleKeyframes(ch.keyframes, st.time);
        const m = meshes.get(ch.id);
        if (s && m) {
          ch.position = s.position;
          m.position.set(...s.position);
          if (s.rotation) { ch.rotation = s.rotation; m.rotation.set(...s.rotation); }
        }
      }
      for (const ob of sc.objects) {
        const s = sampleKeyframes(ob.keyframes, st.time);
        const m = meshes.get(ob.id);
        if (s && m) {
          ob.position = s.position;
          m.position.set(...s.position);
          if (s.rotation) { ob.rotation = s.rotation; m.rotation.set(...s.rotation); }
        }
      }
      updateTimelineUi();
    }

    function updateTimelineUi() {
      const tc = modal.querySelector('[data-d3-tc]');
      const fr = Math.round(st.time * (sc.fps || 30));
      const pad = (v) => String(Math.floor(v)).padStart(2, '0');
      const fmt = (sec) => `${pad(sec / 60)}:${pad(sec % 60)}.${String(Math.floor((sec % 1) * 100)).padStart(2, '0')}`;
      if (tc) tc.textContent = `${fmt(st.time)} · ${fr} Frame / ${fmt(sc.duration)}`;
      const head = modal.querySelector('[data-d3-tl-head]');
      if (head) head.style.left = `${(st.time / Math.max(0.1, sc.duration)) * 100}%`;
      const kfsBox = modal.querySelector('[data-d3-kfs]');
      if (kfsBox) {
        const dur = Math.max(1, sc.duration || 5);
        const ticks = [];
        for (let sec = 0; sec <= dur; sec += 1) {
          const lbl = `00:${String(sec).padStart(2, '0')}`;
          if (sec === dur) ticks.push(`<span class="xd3-tl-tick" style="left:auto;right:4px;border-left:0;padding-left:0">${lbl}</span>`);
          else ticks.push(`<span class="xd3-tl-tick" style="left:${(sec / dur) * 100}%">${lbl}</span>`);
        }
        const all = [...sc.cameras.flatMap((c) => c.keyframes || []), ...sc.characters.flatMap((c) => c.keyframes || []), ...sc.objects.flatMap((o) => o.keyframes || [])];
        kfsBox.innerHTML = ticks.join('') + all.map((k) => `<i class="xd3-kf" style="left:${(k.time / dur) * 100}%"></i>`).join('');
      }
    }

    const CHAR_ICONS = {
      adult_woman: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="9.5" y="3" width="5" height="5" rx="1"/><path d="M8.5 10h7l1.5 6.5h-10L8.5 10z"/><path d="M10.5 16.5V21M13.5 16.5V21"/></svg>',
      adult_man: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="9.5" y="3" width="5" height="5" rx="1"/><rect x="8" y="9.5" width="8" height="6.5" rx="1"/><path d="M10 16v5M14 16v5M6 10.5v4M18 10.5v4"/></svg>',
      girl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="10" y="5" width="4" height="4" rx="1"/><path d="M9 11h6l1 5.5H8L9 11z"/><path d="M10.5 16.5V21M13.5 16.5V21"/></svg>',
      boy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="10" y="5" width="4" height="4" rx="1"/><rect x="9" y="10.5" width="6" height="5.5" rx="1"/><path d="M10.5 16v5M13.5 16v5"/></svg>',
      bunkerguard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="9" y="2.5" width="6" height="4.5" rx="1"/><path d="M10.5 4.8h3"/><path d="M5.5 8.5h13v5.5h-13z"/><rect x="8.5" y="14" width="7" height="3.5" rx=".5"/><path d="M10 17.5V21.5M14 17.5V21.5"/></svg>',
      crowd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="10" y="3" width="4" height="4" rx="1"/><rect x="9" y="8.5" width="6" height="8" rx="1"/><rect x="4" y="6" width="3.5" height="3.5" rx=".8"/><rect x="3.5" y="11" width="4.5" height="6.5" rx=".8"/><rect x="16.5" y="6" width="3.5" height="3.5" rx=".8"/><rect x="16" y="11" width="4.5" height="6.5" rx=".8"/></svg>',
    };

    function renderLeftPanel() {
      const host = modal.querySelector('[data-d3-assets]');
      if (!host) return;
      if (st.leftTab === 'characters') {
        const presets = [
          ['adult_woman', 'Adult woman', 'Character'],
          ['adult_man', 'Adult man', 'Character'],
          ['girl', 'Girl', 'Character'],
          ['boy', 'Boy', 'Character'],
          ['bunkerguard', 'BunkerGuard', 'Armored rig'],
          ['crowd', 'Crowd', '5-figure block'],
        ];
        host.innerHTML = `
          <button class="xd3-upload-btn" data-d3="upload-char">+ Add character (.glb)</button>
          <div class="xd3-asset-grid">${presets.map(([k, name, sub]) => `<button class="xd3-asset" data-d3-add-char="${k}">${CHAR_ICONS[k] || ICON_3D}<b>${esc(name)}</b><small>${esc(sub)}</small></button>`).join('')}</div>
        `;
      } else if (st.leftTab === 'props') {
        const props = [
          ['cube', 'Cube'], ['cone', 'Cone'], ['cylinder', 'Cylinder'], ['capsule', 'Capsule'],
          ['sphere', 'Sphere'], ['wall', 'Stage Wall'], ['pillar', 'Pillar'], ['crate', 'Crate'],
          ['table', 'Table'], ['pedestal', 'Pedestal'], ['guitar', 'Guitar'], ['keyboard', 'Keyboard'],
        ];
        host.innerHTML = `
          <button class="xd3-upload-btn" data-d3="upload-prop">+ Add prop (.glb)</button>
          <div class="xd3-asset-grid">${props.map(([k, name]) => `<button class="xd3-asset" data-d3-add-prop="${k}"><b>${esc(name)}</b><small>Object</small></button>`).join('')}</div>
        `;
      } else {
        const lenses = [['24', '24mm Wide', 74], ['35', '35mm Cinema', 54], ['50', '50mm Standard', 45], ['85', '85mm Portrait', 28]];
        host.innerHTML = `
          <div class="xd3-asset-grid">${lenses.map(([, name, fov]) => `<button class="xd3-asset" data-d3-lens="${fov}"><b>${esc(name)}</b><small>FOV ${fov}°</small></button>`).join('')}</div>
        `;
      }
    }

    function renderRightPanel() {
      const host = modal.querySelector('[data-d3-right]');
      if (!host) return;
      const ent = selectedEntity();
      const row = (kind, item) => `<div class="xd3-tree-item${st.selKind === kind && st.selId === item.id ? ' on' : ''}" data-d3-sel="${kind}:${esc(item.id)}">
        <span>${esc(item.name)}</span>
        ${kind !== 'camera' ? `<button data-d3-vis="${kind}:${esc(item.id)}" title="${item.visible === false ? 'Show' : 'Hide'}"><i class="xd3-vis-sq${item.visible === false ? ' off' : ''}"></i></button><button data-d3-del="${kind}:${esc(item.id)}" title="Delete">&times;</button>` : ''}
      </div>`;

      const selProps = ent ? `<div class="xd3-prop-box">
        <div class="xd3-prop-h">${esc(ent.name)}</div>
        <div class="xd3-vec3">
          <label>X<input type="number" step="0.1" data-d3-pos="0" value="${ent.position[0]}"></label>
          <label>Y<input type="number" step="0.1" data-d3-pos="1" value="${ent.position[1]}"></label>
          <label>Z<input type="number" step="0.1" data-d3-pos="2" value="${ent.position[2]}"></label>
        </div>
        ${st.selKind === 'camera' ? `<label class="xd3-field">Lens FOV<input type="range" min="18" max="95" value="${ent.fov || 45}" data-d3-fov></label>` : ''}
        ${st.selKind === 'character' ? `<label class="xd3-field">Pose<select data-d3-pose>${Object.keys(POSES).map((p) => `<option value="${p}"${ent.pose === p ? ' selected' : ''}>${p[0].toUpperCase() + p.slice(1)}</option>`).join('')}</select></label>` : ''}
        ${st.selKind !== 'camera' ? `<label class="xd3-field">Color<input type="color" value="${ent.color || '#4b83f2'}" data-d3-color></label>` : ''}
      </div>` : '';

      host.innerHTML = `
        <div class="xd3-tree-grp"><div class="xd3-tree-hd"><span>Cameras</span><span>${sc.cameras.length}</span></div>${sc.cameras.map((c) => row('camera', c)).join('')}</div>
        <div class="xd3-tree-grp"><div class="xd3-tree-hd"><span>Characters</span><span>${sc.characters.length}</span></div>${sc.characters.map((c) => row('character', c)).join('') || '<small class="tk-dim" style="padding:2px 6px">None yet</small>'}</div>
        <div class="xd3-tree-grp"><div class="xd3-tree-hd"><span>Objects</span><span>${sc.objects.length}</span></div>${sc.objects.map((o) => row('object', o)).join('') || '<small class="tk-dim" style="padding:2px 6px">None yet</small>'}</div>
        ${selProps}
        <div class="xd3-prop-box">
          <div class="xd3-prop-h">Background</div>
          <label class="xd3-field">Mode
            <select data-d3-env="bg-mode"><option value="studio"${sc.background.mode === 'studio' ? ' selected' : ''}>Studio</option><option value="color"${sc.background.mode === 'color' ? ' selected' : ''}>Color</option></select>
          </label>
          <label class="xd3-field">Color<input type="color" value="${sc.background.color}" data-d3-env="bg-color"></label>
        </div>
        <div class="xd3-prop-box">
          <div class="xd3-prop-h">Ground</div>
          <label class="xd3-field">Visible<input type="checkbox" ${sc.ground.visible ? 'checked' : ''} data-d3-env="g-vis"></label>
          <label class="xd3-field">Snap to ground<input type="checkbox" ${sc.ground.snap ? 'checked' : ''} data-d3-env="g-snap"></label>
          <label class="xd3-field">Opacity<input type="range" min="0" max="1" step="0.05" value="${sc.ground.opacity}" data-d3-env="g-op"></label>
          <label class="xd3-field">Height<input type="range" min="-3" max="3" step="0.1" value="${sc.ground.height}" data-d3-env="g-h"></label>
        </div>
        <div class="xd3-prop-box">
          <div class="xd3-prop-h">Key light</div>
          <label class="xd3-field">Display<input type="checkbox" ${sc.keyLight.visible ? 'checked' : ''} data-d3-env="l-vis"></label>
          <label class="xd3-field">Intensity<input type="range" min="0" max="6" step="0.1" value="${sc.keyLight.intensity}" data-d3-env="l-int"></label>
          <label class="xd3-field">Color<input type="color" value="${sc.keyLight.color}" data-d3-env="l-col"></label>
          <label class="xd3-field">Horizontal<input type="range" min="-180" max="180" step="2" value="${sc.keyLight.azimuth}" data-d3-env="l-az"></label>
          <label class="xd3-field">Elevation<input type="range" min="5" max="88" step="2" value="${sc.keyLight.elevation}" data-d3-env="l-el"></label>
        </div>
      `;
    }

    function drawGizmo(cam) {
      const g = gizmoCanvas.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, 76, 76);
      const q = cam.quaternion.clone().invert();
      const axes = [
        { v: new THREE.Vector3(1, 0, 0), c: '#ef4444', l: 'X' },
        { v: new THREE.Vector3(0, 1, 0), c: '#22c55e', l: 'Y' },
        { v: new THREE.Vector3(0, 0, 1), c: '#3b82f6', l: 'Z' },
      ].map((a) => ({ ...a, p: a.v.clone().applyQuaternion(q) })).sort((a, b) => a.p.z - b.p.z);
      const cx = 38, cy = 38, r = 24;
      for (const a of axes) {
        const x = cx + a.p.x * r, y = cy - a.p.y * r;
        g.strokeStyle = a.c; g.lineWidth = 2;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke();
        g.fillStyle = a.c;
        g.beginPath(); g.arc(x, y, 6.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.font = 'bold 8.5px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(a.l, x, y + 0.5);
      }
    }

    // Free-walk WASD + EQ keyboard flight
    const heldKeys = new Set();
    const onKeyDown = (e) => {
      if (e.target.closest?.('input,select,textarea')) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'q', 'e'].includes(k)) heldKeys.add(k);
      if (e.key === 'Escape') closeModal();
      if (k === ' ') { e.preventDefault(); togglePlay(); }
    };
    const onKeyUp = (e) => heldKeys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Click-to-select objects in 3D viewport
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = null;
    glCanvas.addEventListener('pointerdown', (e) => { downPos = { x: e.clientX, y: e.clientY }; });
    glCanvas.addEventListener('pointerup', (e) => {
      if (!downPos || Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 4 || st.view !== 'director') return;
      const rect = glCanvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, dirCam);
      const targets = [...meshes.values(), camRig];
      const hits = raycaster.intersectObjects(targets, true);
      if (!hits.length) return;
      let cur = hits[0].object;
      while (cur && !cur.userData?.id && cur !== camRig) cur = cur.parent;
      if (cur === camRig) { st.selKind = 'camera'; st.selId = sc.cameras[0].id; }
      else if (cur?.userData?.id) { st.selKind = cur.userData.kind; st.selId = cur.userData.id; }
      attachTransform();
      renderRightPanel();
    });

    function persistToCanvas(label) {
      const liveNode = ctx.nodeById(nodeId);
      if (!liveNode) return;
      ctx.before();
      liveNode.scene3d = JSON.parse(JSON.stringify(sc));
      ctx.change(label);
    }

    async function takePhoto() {
      if (st.busy) return;
      st.busy = true;
      ctx.toast('Capturing 3D Camera photo…');
      try {
        const capCanvas = document.createElement('canvas');
        capCanvas.width = 1280;
        capCanvas.height = 720;
        const capRenderer = new THREE.WebGLRenderer({ canvas: capCanvas, antialias: true, preserveDrawingBuffer: true });
        capRenderer.setSize(1280, 720, false);
        capRenderer.shadowMap.enabled = true;
        capRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        camHelper.visible = false; camRig.visible = false; transform.visible = false;
        shotCam.aspect = 1280 / 720; shotCam.updateProjectionMatrix();
        capRenderer.render(scene, shotCam);
        camHelper.visible = st.view === 'director'; camRig.visible = st.view === 'director'; transform.visible = st.view === 'director';
        const blob = await new Promise((res) => capCanvas.toBlob(res, 'image/png'));
        capRenderer.dispose();
        if (!blob) throw new Error('Could not encode PNG');
        const now = new Date();
        const tag = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
        const file = new File([blob], `3D-Shot-${tag}.png`, { type: 'image/png' });
        const uploaded = await ctx.uploadFile(file);
        if (!uploaded) return;
        sc.lastSnapshotFileId = uploaded.id;
        persistToCanvas('3D scene photo captured');
        const liveNode = ctx.nodeById(nodeId);
        if (liveNode) {
          ctx.spawnMediaOutput({
            fromNodeId: liveNode.id,
            kind: 'image',
            fileId: uploaded.id,
            label: `${sc.label || '3D Shot'} Photo`,
            ratio: '16:9',
            x: liveNode.x + liveNode.width + 80,
            y: liveNode.y,
          });
        }
        ctx.toast('Photo added to Canvas and XENO Storage');
      } catch (err) {
        ctx.toast(err.message || 'Photo capture failed');
      } finally {
        st.busy = false;
      }
    }

    async function exportVideo() {
      if (st.busy) return;
      if (typeof MediaRecorder === 'undefined') return ctx.toast('This browser does not support video capture');
      st.busy = true;
      const btn = modal.querySelector('[data-d3="export-video"]');
      if (btn) { btn.disabled = true; btn.textContent = 'Recording…'; }
      ctx.toast(`Recording ${sc.duration}s 3D Camera sequence…`);
      try {
        const capCanvas = document.createElement('canvas');
        capCanvas.width = 960;
        capCanvas.height = 540;
        const capRenderer = new THREE.WebGLRenderer({ canvas: capCanvas, antialias: true, preserveDrawingBuffer: true });
        capRenderer.setSize(960, 540, false);
        capRenderer.shadowMap.enabled = true;
        capRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
        const stream = capCanvas.captureStream(sc.fps || 30);
        const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_200_000 });
        const chunks = [];
        rec.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data); };
        const done = new Promise((res) => { rec.onstop = res; });
        rec.start();

        const durMs = Math.max(1000, Math.min(20000, (sc.duration || 5) * 1000));
        const startT = performance.now();
        camHelper.visible = false; camRig.visible = false; transform.visible = false;
        shotCam.aspect = 960 / 540; shotCam.updateProjectionMatrix();
        await new Promise((res) => {
          const tick = (now) => {
            const elapsed = (now - startT) / 1000;
            const t = Math.min(sc.duration, elapsed);
            // Gently orbit camera if no camera keyframes exist so every exported 3D video has smooth cinematic motion
            if (!(sc.cameras[0]?.keyframes?.length)) {
              const base = activeCamSpec();
              const angle = (t / Math.max(1, sc.duration)) * 0.45 - 0.22;
              const rad = Math.hypot(base.position[0] - base.target[0], base.position[2] - base.target[2]) || 5;
              shotCam.position.set(base.target[0] + Math.sin(angle) * rad, base.position[1], base.target[2] + Math.cos(angle) * rad);
              shotCam.lookAt(...base.target);
            } else {
              applyTime(t);
            }
            capRenderer.render(scene, shotCam);
            if (now - startT < durMs) requestAnimationFrame(tick);
            else res();
          };
          requestAnimationFrame(tick);
        });
        rec.stop();
        await done;
        capRenderer.dispose();
        camHelper.visible = st.view === 'director'; camRig.visible = st.view === 'director'; transform.visible = st.view === 'director';
        syncShotCam();

        const blob = new Blob(chunks, { type: 'video/webm' });
        const file = new File([blob], `3D-Director-Clip-${Date.now()}.webm`, { type: 'video/webm' });
        const uploaded = await ctx.uploadFile(file);
        if (!uploaded) return;
        sc.lastVideoFileId = uploaded.id;
        persistToCanvas('3D scene video exported');
        const liveNode = ctx.nodeById(nodeId);
        if (liveNode) {
          ctx.spawnMediaOutput({
            fromNodeId: liveNode.id,
            kind: 'video',
            fileId: uploaded.id,
            label: `${sc.label || '3D Shot'} Clip`,
            ratio: '16:9',
            x: liveNode.x + liveNode.width + 80,
            y: liveNode.y + 40,
          });
        }
        ctx.toast('3D video clip added to Canvas and XENO Storage');
      } catch (err) {
        ctx.toast(err.message || 'Video export failed');
      } finally {
        st.busy = false;
        if (btn) { btn.disabled = false; btn.textContent = 'Export video'; }
      }
    }

    function togglePlay() {
      st.playing = !st.playing;
      const b = modal.querySelector('[data-d3="play"]');
      if (b) b.textContent = st.playing ? 'Pause' : 'Play';
    }

    // UI event delegation inside modal
    modal.addEventListener('click', (e) => {
      const act = e.target.closest?.('[data-d3]')?.dataset.d3;
      if (act === 'close') return closeModal();
      if (act === 'take-photo') return takePhoto();
      if (act === 'export-video') return exportVideo();
      if (act === 'play') return togglePlay();
      if (act === 'reset-view') { dirCam.position.set(3.4, 2.6, 6.2); orbit.target.set(0, 1.0, 0); orbit.update(); return; }
      if (act === 'toggle-pip') { st.showPip = !st.showPip; modal.querySelector('[data-d3-pip]').hidden = !st.showPip; return; }
      if (act === 'toggle-fw') { st.showFreeWalk = false; modal.querySelector('[data-d3-fw]').hidden = true; return; }
      if (act === 'swap-cam') {
        st.view = 'camera';
        modal.querySelectorAll('[data-d3-view]').forEach((b) => b.classList.toggle('on', b.dataset.d3View === 'camera'));
        attachTransform();
        return;
      }
      if (act === 'add-kf') {
        const ent = selectedEntity();
        if (!ent) return;
        ent.keyframes = ent.keyframes || [];
        const t = Math.round(st.time * 100) / 100;
        const idx = ent.keyframes.findIndex((k) => Math.abs(k.time - t) < 0.05);
        const kf = st.selKind === 'camera'
          ? { time: t, position: [...ent.position], target: [...ent.target], fov: ent.fov || 45 }
          : { time: t, position: [...ent.position], rotation: [...(ent.rotation || [0, 0, 0])] };
        if (idx >= 0) ent.keyframes[idx] = kf; else ent.keyframes.push(kf);
        ent.keyframes.sort((a, b) => a.time - b.time);
        updateTimelineUi();
        ctx.toast(`Keyframe recorded at ${t}s for ${ent.name}`);
        return;
      }
      if (act === 'upload-char' || act === 'upload-prop') {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.glb,.gltf,model/gltf-binary';
        inp.onchange = async () => {
          const f = inp.files?.[0]; if (!f) return;
          const up = await ctx.uploadFile(f); if (!up) return;
          if (act === 'upload-char') {
            const c = { id: uid(), name: f.name.replace(/\.(glb|gltf)$/i, ''), preset: 'custom', fileId: up.id, position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, pose: 'idle', color: '#4b83f2', visible: true, keyframes: [] };
            sc.characters.push(c); st.selKind = 'character'; st.selId = c.id;
          } else {
            const o = { id: uid(), name: f.name.replace(/\.(glb|gltf)$/i, ''), preset: 'custom', fileId: up.id, position: [1, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], color: '#9ca3af', visible: true, keyframes: [] };
            sc.objects.push(o); st.selKind = 'object'; st.selId = o.id;
          }
          rebuildEntities(); renderRightPanel();
        };
        inp.click();
        return;
      }

      const vBtn = e.target.closest?.('[data-d3-view]');
      if (vBtn) {
        st.view = vBtn.dataset.d3View;
        modal.querySelectorAll('[data-d3-view]').forEach((b) => b.classList.toggle('on', b === vBtn));
        modal.querySelector('[data-d3-pip]').hidden = st.view === 'camera' || !st.showPip;
        attachTransform();
        return;
      }
      const lTab = e.target.closest?.('[data-d3-ltab]');
      if (lTab) {
        st.leftTab = lTab.dataset.d3Ltab;
        modal.querySelectorAll('[data-d3-ltab]').forEach((b) => b.classList.toggle('on', b === lTab));
        renderLeftPanel();
        return;
      }
      const tBtn = e.target.closest?.('[data-d3-tool]');
      if (tBtn) {
        st.tool = tBtn.dataset.d3Tool;
        modal.querySelectorAll('[data-d3-tool]').forEach((b) => b.classList.toggle('on', b === tBtn));
        attachTransform();
        return;
      }
      const addCh = e.target.closest?.('[data-d3-add-char]');
      if (addCh) {
        const preset = addCh.dataset.d3AddChar;
        const slots = [0, 1.25, -1.25, 2.3, -2.3];
        const slotX = slots[sc.characters.length % slots.length];
        const c = { id: uid(), name: addCh.querySelector('b')?.textContent || 'Character', preset, position: [slotX, 0, 0], rotation: [0, 0, 0], scale: 1, pose: 'idle', color: preset === 'bunkerguard' ? '#52525b' : '#4b83f2', visible: true, keyframes: [] };
        sc.characters.push(c); st.selKind = 'character'; st.selId = c.id;
        rebuildEntities(); renderRightPanel();
        return;
      }
      const addPr = e.target.closest?.('[data-d3-add-prop]');
      if (addPr) {
        const preset = addPr.dataset.d3AddProp;
        const o = { id: uid(), name: addPr.querySelector('b')?.textContent || 'Object', preset, position: [1.4 + (sc.objects.length % 3) * 0.8, 0, -0.5], rotation: [0, 0, 0], scale: [1, 1, 1], color: '#9ca3af', visible: true, keyframes: [] };
        sc.objects.push(o); st.selKind = 'object'; st.selId = o.id;
        rebuildEntities(); renderRightPanel();
        return;
      }
      const lens = e.target.closest?.('[data-d3-lens]');
      if (lens) {
        sc.cameras[0].fov = Number(lens.dataset.d3Lens) || 45;
        syncShotCam(); renderRightPanel();
        return;
      }
      const del = e.target.closest?.('[data-d3-del]');
      if (del) {
        const [kind, id] = del.dataset.d3Del.split(':');
        if (kind === 'character') sc.characters = sc.characters.filter((x) => x.id !== id);
        if (kind === 'object') sc.objects = sc.objects.filter((x) => x.id !== id);
        if (st.selId === id) { st.selKind = 'camera'; st.selId = sc.cameras[0].id; }
        rebuildEntities(); renderRightPanel();
        return;
      }
      const vis = e.target.closest?.('[data-d3-vis]');
      if (vis) {
        const [kind, id] = vis.dataset.d3Vis.split(':');
        const list = kind === 'character' ? sc.characters : sc.objects;
        const item = list.find((x) => x.id === id);
        if (item) { item.visible = item.visible === false; rebuildEntities(); renderRightPanel(); }
        return;
      }
      const selRow = e.target.closest?.('[data-d3-sel]');
      if (selRow) {
        const [kind, id] = selRow.dataset.d3Sel.split(':');
        st.selKind = kind; st.selId = id;
        attachTransform(); renderRightPanel();
      }
    });

    modal.addEventListener('input', (e) => {
      const env = e.target.dataset?.d3Env;
      if (env) {
        if (env === 'bg-mode') sc.background.mode = e.target.value;
        if (env === 'bg-color') { sc.background.color = e.target.value; sc.background.mode = 'color'; }
        if (env === 'g-vis') sc.ground.visible = e.target.checked;
        if (env === 'g-snap') sc.ground.snap = e.target.checked;
        if (env === 'g-op') sc.ground.opacity = Number(e.target.value);
        if (env === 'g-h') sc.ground.height = Number(e.target.value);
        if (env === 'l-vis') sc.keyLight.visible = e.target.checked;
        if (env === 'l-int') sc.keyLight.intensity = Number(e.target.value);
        if (env === 'l-col') sc.keyLight.color = e.target.value;
        if (env === 'l-az') sc.keyLight.azimuth = Number(e.target.value);
        if (env === 'l-el') sc.keyLight.elevation = Number(e.target.value);
        applyEnvironment();
        return;
      }
      const ent = selectedEntity();
      if (e.target.dataset?.d3Pos != null && ent) {
        ent.position[Number(e.target.dataset.d3Pos)] = Number(e.target.value) || 0;
        if (st.selKind === 'camera') syncShotCam(); else meshes.get(ent.id)?.position.set(...ent.position);
      } else if (e.target.dataset?.d3Fov != null && ent) {
        ent.fov = Number(e.target.value) || 45;
        syncShotCam();
      } else if (e.target.dataset?.d3Pose != null && ent) {
        ent.pose = e.target.value;
        rebuildEntities();
      } else if (e.target.dataset?.d3Color != null && ent) {
        ent.color = e.target.value;
        rebuildEntities();
      } else if (e.target.dataset?.d3Dur != null) {
        sc.duration = Math.max(2, Math.min(30, Number(e.target.value) || 5));
        updateTimelineUi();
      }
    });

    // Timeline scrubber drag
    const tlTrack = modal.querySelector('[data-d3-tl-track]');
    let scrubbing = false;
    const scrub = (cx) => {
      const r = tlTrack.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width)));
      applyTime(frac * sc.duration);
    };
    tlTrack.addEventListener('pointerdown', (e) => { scrubbing = true; scrub(e.clientX); });
    const onWinMove = (e) => { if (scrubbing) scrub(e.clientX); };
    const onWinUp = () => { scrubbing = false; };
    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);

    function resize() {
      const w = vp.clientWidth || 800, h = vp.clientHeight || 500;
      renderer.setSize(w, h, false);
      dirCam.aspect = w / h; dirCam.updateProjectionMatrix();
      shotCam.aspect = w / h; shotCam.updateProjectionMatrix();
      pipRenderer.setSize(214, 122, false);
    }
    const ro = new ResizeObserver(resize);
    ro.observe(vp);

    applyEnvironment();
    rebuildEntities();
    renderLeftPanel();
    renderRightPanel();
    updateTimelineUi();
    resize();

    let alive = true, lastFrame = performance.now(), rafId = 0;
    const forward = new THREE.Vector3(), right = new THREE.Vector3();
    function loop(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      if (st.playing) {
        let next = st.time + dt;
        if (next > sc.duration) next = st.loop ? 0 : sc.duration;
        applyTime(next);
        if (!st.loop && next >= sc.duration) togglePlay();
      }
      // Free-walk keyboard camera movement
      if (heldKeys.size && st.view === 'director') {
        const speed = 3.8 * dt;
        dirCam.getWorldDirection(forward); forward.y = 0; forward.normalize();
        right.crossVectors(forward, dirCam.up).normalize();
        const delta = new THREE.Vector3();
        if (heldKeys.has('w')) delta.addScaledVector(forward, speed);
        if (heldKeys.has('s')) delta.addScaledVector(forward, -speed);
        if (heldKeys.has('d')) delta.addScaledVector(right, speed);
        if (heldKeys.has('a')) delta.addScaledVector(right, -speed);
        if (heldKeys.has('e')) delta.y += speed;
        if (heldKeys.has('q')) delta.y -= speed;
        dirCam.position.add(delta);
        orbit.target.add(delta);
      }
      orbit.update();
      const useCam = st.view === 'camera' ? shotCam : dirCam;
      camHelper.visible = st.view === 'director';
      camRig.visible = st.view === 'director';
      transform.visible = st.view === 'director' && st.tool !== 'select';
      renderer.render(scene, useCam);
      drawGizmo(useCam);

      if (st.view === 'director' && st.showPip) {
        camHelper.visible = false; camRig.visible = false; transform.visible = false;
        const prevAspect = shotCam.aspect;
        shotCam.aspect = 214 / 122; shotCam.updateProjectionMatrix();
        pipRenderer.render(scene, shotCam);
        shotCam.aspect = prevAspect; shotCam.updateProjectionMatrix();
      }
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    function closeModal() {
      if (!alive) return;
      alive = false;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      persistToCanvas('3D scene updated');
      renderer.dispose();
      pipRenderer.dispose();
      modal.remove();
      activeModal = null;
    }

    activeModal = { close: closeModal };
  }

  function bindEvents(ctx) {
    if (bindEvents.bound) return;
    bindEvents.bound = true;
    document.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-xd3-open]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      openModal(btn.dataset.xd3Open, ctx);
    });
  }

  window.XENO_CANVAS_DIRECTOR3D = {
    defaultScene3d,
    renderNode,
    actionBar,
    openModal,
    bindEvents,
  };
})();
