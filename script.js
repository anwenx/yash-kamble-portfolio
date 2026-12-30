const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Mobile menu
const menu = document.getElementById('menu'), nav = document.getElementById('nav');
const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'Close' : 'Menu'; };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => e.target.closest('a') && setMenu(false));
addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

const panels = [...document.querySelectorAll('[data-model]')];
if (!still && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('js');
  const io = new IntersectionObserver(l => l.forEach(x => x.isIntersecting && x.target.classList.add('show')), { rootMargin: '0px 0px -15%' });
  panels.forEach(p => io.observe(p));
}
let current = panels[0];
function track() {
  const mid = innerHeight / 2;
  current = panels.find(p => { const r = p.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; }) || current;
  const id = current.closest('section').id;
  nav.querySelectorAll('a').forEach(a => a.classList.toggle('active', a.hash === '#' + id));
}
addEventListener('scroll', () => { track(); if (still) frame(0); }, { passive: true });

// ---------- 3D scene ----------
const canvas = document.getElementById('stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
catch (e) { canvas.remove(); }
let frame = () => {};
if (renderer) start();
track();

function start() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
  camera.position.z = 12;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  scene.add(new THREE.HemisphereLight(0xc4b5fd, 0x09070f, .7));
  [[0xffffff, 1, 4, 6, 6], [0x7c3aed, 3, -6, -2, 3], [0xa78bfa, 2, 5, -4, -3]].forEach(([c, i, x, y, z]) => {
    const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l);
  });

  const solid = (color, glow = .08) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, metalness: .65, roughness: .25, flatShading: true });
  const dark = solid(0x2a1b52), violet = solid(0x7c5cf0, .25), light = solid(0xc4b5fd, .5);
  const edge = new THREE.LineBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: .55 });
  function mesh(g, geo, mat, x = 0, y = 0, z = 0, lines = true) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    if (lines) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), edge));
    g.add(m); return m;
  }
  const box = (w, h = w, d = w) => new THREE.BoxGeometry(w, h, d);
  const ball = r => new THREE.IcosahedronGeometry(r, 1);
  const ring = (g, r, rx, ry = 0) => { const m = mesh(g, new THREE.TorusGeometry(r, .018, 8, 120), violet, 0, 0, 0, false); m.rotation.set(rx, ry, 0); return m; };
  const wire = (g, pts) => g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), edge));
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

  // Each builder fills a group and returns its per-frame animation.
  const builders = {
    core(g) {
      const c = mesh(g, new THREE.IcosahedronGeometry(1.7, 0), dark);
      const inner = mesh(g, new THREE.OctahedronGeometry(.8), light);
      const rings = [ring(g, 2.6, 1.3), ring(g, 2.9, .4, .8)];
      const shards = Array.from({ length: 14 }, () => mesh(g, new THREE.TetrahedronGeometry(.18), violet));
      return t => {
        c.rotation.set(t * .15, t * .22, 0); c.material.transparent = true; c.material.opacity = .72; inner.rotation.y = -t * .6;
        rings.forEach((r, i) => r.rotation.z = t * (.15 + i * .1));
        shards.forEach((s, i) => { const a = t * .25 + i * .45; s.position.set(Math.cos(a) * 3, Math.sin(i * 2.1) * 1.6, Math.sin(a) * 3); s.rotation.set(a, a, 0); });
      };
    },
    knot(g) { const k = mesh(g, new THREE.TorusKnotGeometry(1.5, .42, 90, 8), violet); return t => k.rotation.set(t * .2, t * .3, 0); },
    stack(g) {
      const layers = Array.from({ length: 6 }, (_, i) => mesh(g, box(3.2, .22, 3.2), i % 2 ? violet : dark, 0, i * .62 - 1.55));
      return t => layers.forEach((l, i) => { l.rotation.y = Math.sin(t * .6 + i * .5) * .5; });
    },
    queue(g) { // jobs moving along a track through a worker
      ring(g, 2.5, Math.PI / 2);
      const worker = mesh(g, new THREE.OctahedronGeometry(1), dark);
      const jobs = Array.from({ length: 12 }, (_, i) => mesh(g, box(.48), i % 4 ? violet : light));
      return t => { worker.rotation.y = t; jobs.forEach((j, i) => { const a = t * .5 + i * Math.PI / 6; j.position.set(Math.cos(a) * 2.5, 0, Math.sin(a) * 2.5); j.rotation.y = -a; }); };
    },
    log(g) { // append-only log: new records drop onto the end
      const rec = Array.from({ length: 10 }, (_, i) => mesh(g, new THREE.CylinderGeometry(1.5, 1.5, .26, 32), i % 3 ? dark : violet));
      return t => rec.forEach((r, i) => { const n = (i + t * .8) % 10; r.position.y = n * .38 - 1.8; r.scale.setScalar(Math.min(1, n + .1, (10 - n) * 2)); });
    },
    globe(g) { // collection points and a route over them
      mesh(g, ball(1.9), dark);
      const stops = Array.from({ length: 9 }, (_, i) => new THREE.Vector3().setFromSphericalCoords(2.05, .6 + (i % 3) * .8, i * .7));
      stops.forEach(p => mesh(g, ball(.11), light, p.x, p.y, p.z, false));
      const path = new THREE.CatmullRomCurve3(stops.map(p => p.clone().multiplyScalar(1.08)), true);
      wire(g, path.getPoints(200));
      const truck = mesh(g, box(.26), light);
      return t => truck.position.copy(path.getPointAt((t * .08) % 1));
    },
    router(g) { // one message in, three destinations
      mesh(g, new THREE.OctahedronGeometry(.75), violet);
      const src = V(-2.8, 0), out = [V(2.5, 1.8), V(2.8, 0, .8), V(2.5, -1.8)];
      mesh(g, box(.6), light, src.x, 0); wire(g, [src, V(0, 0)]);
      out.forEach(p => { mesh(g, ball(.42), dark, p.x, p.y, p.z); wire(g, [V(0, 0), p]); });
      const msg = mesh(g, ball(.2), light, 0, 0, 0, false);
      return t => { const s = (t * .7) % 2, n = Math.floor(t * .35) % 3; if (s < 1) msg.position.lerpVectors(src, V(0, 0), s); else msg.position.lerpVectors(V(0, 0), out[n], s - 1); };
    },
    sync(g) { // two clients staying in sync
      const a = mesh(g, ball(.9), violet, -2.1), b = mesh(g, ball(.9), violet, 2.1);
      ring(g, 2.1, 1.25);
      const packets = Array.from({ length: 8 }, () => mesh(g, box(.2), light));
      return t => { a.rotation.y = b.rotation.y = t * .5; packets.forEach((p, i) => { const s = (t * .25 + i / 8) % 1, d = i % 2 ? 1 : -1; p.position.set(d * (s * 4.2 - 2.1), d * Math.sin(s * Math.PI) * 1.1, 0); }); };
    },
    orbit(g) {
      const c = mesh(g, new THREE.DodecahedronGeometry(1.2), violet);
      const r = [ring(g, 2, 1.2), ring(g, 2.4, -.6, .5), ring(g, 2.8, .2, 1.2)];
      return t => { c.rotation.y = t * .3; r.forEach((x, i) => x.rotation.y = t * .2 * (i + 1)); };
    },
    peaks(g) {
      const bars = Array.from({ length: 25 }, (_, i) => mesh(g, box(.48, 1, .48), i % 3 ? dark : violet, (i % 5 - 2) * .72, 0, (Math.floor(i / 5) - 2) * .72));
      return t => bars.forEach((b, i) => { const h = .5 + (i % 5 + Math.floor(i / 5)) * .3 + Math.sin(t + i) * .15; b.scale.y = h; b.position.y = h / 2 - 1.8; });
    }
  };
  const models = {};
  Object.entries(builders).forEach(([name, build]) => {
    const g = new THREE.Group(), update = build(g); g.scale.setScalar(.001); scene.add(g); models[name] = { g, update };
  });

  const pts = new Float32Array(2100).map(() => (Math.random() - .5) * 34);
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xa78bfa, size: .045, transparent: true, opacity: .7 }));
  scene.add(stars);
  const floor = new THREE.GridHelper(60, 60, 0x6d4fd6, 0x2a1b52);
  floor.position.y = -4.2; floor.material.transparent = true; floor.material.opacity = .35; scene.add(floor);

  let home = V(0, 0), size = 1, mx = 0, my = 0, dragging = false, lastX = 0, turn = 0, tilt = .3;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const halfH = Math.tan(21 * Math.PI / 180) * 12, halfW = halfH * camera.aspect;
    if (w > 900) { home = V(halfW * .48, 0); size = Math.min(1, halfW / 7.5); }
    else { home = V(0, halfH * .48); size = Math.min(.62, halfW / 3.4); }
    if (still) frame(0);
  }
  addEventListener('pointerdown', e => { if (!e.target.closest('a,button,header')) { dragging = true; lastX = e.clientX; } });
  addEventListener('pointerup', () => dragging = false);
  addEventListener('pointercancel', () => dragging = false);
  addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
    if (dragging) { turn += (e.clientX - lastX) * .01; lastX = e.clientX; }
  });

  frame = ms => {
    const t = ms / 1000, active = current.dataset.model;
    Object.entries(models).forEach(([name, { g, update }]) => {
      const goal = name === active ? size : .001;
      const s = still ? goal : g.scale.x + (goal - g.scale.x) * .09;
      g.scale.setScalar(s); g.visible = s > .02;
      if (!g.visible) return;
      g.position.copy(home); g.rotation.set(tilt + my * .4, turn + mx * .7 + (name === active ? 0 : 2), 0); update(t);
    });
    stars.rotation.y = t * .01; stars.position.y = (scrollY * .0006) % 3;
    renderer.render(scene, camera);
  };
  addEventListener('resize', resize); resize();
  if (!still) renderer.setAnimationLoop(ms => frame(ms));
  else { track(); frame(0); }
}
