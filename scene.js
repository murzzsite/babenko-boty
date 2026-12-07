/* 3D: штекер, который можно дотянуть до разъёма. */
const rig = document.getElementById('rig');
const canvas = document.getElementById('scene');
const state = document.getElementById('rigState');
const btn = document.getElementById('plugBtn');
const tagB = document.getElementById('tagB');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let on = false, k = 0, target = 0, v = 0;

function setOn(value) {
  if (on === value) return;
  on = value;
  rig.classList.toggle('is-on', on);
  state.textContent = on ? 'Цепочка замкнута: сигнал дошёл до конца' : 'Потяните жёлтый штекер вправо, до разъёма';
  tagB.textContent = on ? 'Гайд, оплата, доступ: дошло' : 'Гайд, оплата, доступ';
  btn.textContent = on ? 'Разъединить' : 'Соединить';
}
btn.addEventListener('click', () => { target = on ? 0 : 1; if (on) setOn(false); wake(); });
let wake = () => setOn(target === 1);

try {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb0ac, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2, 5, 6);
  scene.add(sun);

  const mat = (c, rough = .4) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: .05 });
  const blue = mat(0x1F4BD8), amber = mat(0xFFB000), ink = mat(0x10201D), steel = mat(0xC7D0CE, .25), green = mat(0x12A472);
  const cyl = (r, len, m, x) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 40), m);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.x = x;
    return mesh;
  };

  const plug = new THREE.Group();
  plug.add(cyl(.55, 1.15, amber, 0), cyl(.62, .18, ink, -.4), cyl(.26, .5, steel, .8), cyl(.3, .4, ink, -.76));
  const socket = new THREE.Group();
  socket.add(cyl(.72, 1.1, blue, .55), cyl(.8, .2, ink, .1), cyl(.3, .05, ink, -.02), cyl(.3, .4, ink, 1.25));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.14, 24, 16), mat(0xC7D0CE));
  lamp.position.set(.6, .82, 0);
  socket.add(lamp);
  const source = cyl(.5, .8, blue, 0);
  scene.add(plug, socket, source);

  const wireA = new THREE.Mesh(undefined, amber), wireB = new THREE.Mesh(undefined, blue);
  scene.add(wireA, wireB);
  const pulses = [0, 1, 2].map(() => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(.21, 20, 14), green);
    p.visible = false;
    scene.add(p);
    return p;
  });

  let W = 8, startX = -1, endX = 1, curveA, builtFor = null;
  const tube = (mesh, curve) => {
    mesh.geometry?.dispose();
    mesh.geometry = new THREE.TubeGeometry(curve, 48, .13, 10);
  };
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

  function layout() {
    const w = rig.clientWidth, h = rig.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    const narrow = w < 560;
    W = narrow ? 7 : 11;
    const dist = (W / 2) / (Math.tan(THREE.MathUtils.degToRad(15)) * cam.aspect);
    cam.position.set(0, .6, Math.max(dist, 9));
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    const half = Math.tan(THREE.MathUtils.degToRad(15)) * cam.position.z * cam.aspect;
    source.position.set(-half + .15, -.1, 0);
    socket.position.set(half - 1.5, 0, 0);
    startX = -half + (narrow ? 1.7 : 3);
    endX = socket.position.x - .85;
    tube(wireB, new THREE.CubicBezierCurve3(V(half - .1, 0), V(half + .4, -.2), V(half + .8, -.8), V(half + 1.5, -.8)));
    builtFor = null;
  }

  function frame(t) {
    const x = startX + (endX - startX) * k;
    const sway = still || on ? 0 : Math.sin(t / 700) * .06;
    plug.position.set(x, (1 - Math.min(1, Math.max(0, k))) * -.35 + sway, 0);
    const key = x.toFixed(3) + plug.position.y.toFixed(3);
    if (key !== builtFor) {
      builtFor = key;
      const a = source.position, b = plug.position;
      const sag = Math.min(1.5, (b.x - a.x) * .35) * (1 - k * .55);
      curveA = new THREE.CubicBezierCurve3(V(a.x + .3, a.y), V(a.x + (b.x - a.x) * .3, a.y - sag), V(b.x - (b.x - a.x) * .4, b.y - sag), V(b.x - .85, b.y));
      tube(wireA, curveA);
    }
    pulses.forEach((p, i) => {
      p.visible = on && !still;
      if (p.visible) p.position.copy(curveA.getPoint((t / 1400 + i / 3) % 1));
    });
    lamp.material = on ? green : steel;
    renderer.render(scene, cam);
  }

  let drag = null, visible = true;
  const ray = new THREE.Raycaster();
  const hit = e => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
    const pt = new THREE.Vector3();
    ray.ray.intersectPlane(new THREE.Plane(V(0, 0, 1), 0), pt);
    return pt;
  };
  const near = p => Math.abs(p.x - plug.position.x) < 1.4 && Math.abs(p.y - plug.position.y) < 1.2;
  canvas.addEventListener('pointerdown', e => {
    const p = hit(e);
    if (!near(p)) return;
    drag = p.x - plug.position.x;
    canvas.setPointerCapture(e.pointerId);
    setOn(false);
  });
  canvas.addEventListener('pointermove', e => {
    const p = hit(e);
    if (drag === null) { canvas.style.cursor = near(p) ? 'grab' : ''; return; }
    canvas.style.cursor = 'grabbing';
    k = target = Math.max(0, Math.min(1, (p.x - drag - startX) / (endX - startX)));
    v = 0;
    wake();
  });
  const drop = () => {
    if (drag === null) return;
    drag = null;
    target = k > .65 ? 1 : 0;
    wake();
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  /* чтобы горизонтальное перетаскивание не отдавалось прокрутке */
  canvas.addEventListener('touchstart', e => { if (near(hit(e.touches[0]))) e.preventDefault(); }, { passive: false });

  const step = () => {
    if (drag !== null) return;
    if (still) k = target;
    else { v = (v + (target - k) * .09) * .78; k += v; }
    if (target === 1 && k > .97) setOn(true);
  };
  const loop = t => {
    if (visible && !document.hidden) { step(); frame(t); }
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(rig);
  new ResizeObserver(() => { layout(); frame(0); }).observe(rig);
  layout();
  if (still) wake = () => { step(); frame(0); };
  else wake = () => {};
  if (still) wake(); else requestAnimationFrame(loop);
} catch (err) {
  rig.classList.add('no-gl');
  wake = () => setOn(target === 1);
  state.textContent = 'Нажмите «Соединить», чтобы замкнуть цепочку';
}
