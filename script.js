const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Mobile menu
const menu = document.getElementById('menu'), nav = document.getElementById('nav');
const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'Close' : 'Menu'; };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => e.target.closest('a') && setMenu(false));
addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

const stops = [...document.querySelectorAll('[data-stop]')];
const hotbar = document.getElementById('hotbar');
const slots = stops.map((el, i) => {
  const b = document.createElement('button');
  b.textContent = i + 1; b.title = b.ariaLabel = el.dataset.stop;
  b.onclick = () => el.scrollIntoView();
  return hotbar.appendChild(b);
});
if (!still && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('js');
  const io = new IntersectionObserver(l => l.forEach(x => x.isIntersecting && x.target.classList.add('show')), { rootMargin: '0px 0px -12%' });
  stops.forEach(s => io.observe(s));
}
// Position along the journey, for example 2.5 is halfway between stop 2 and stop 3
function progress() {
  const mid = innerHeight / 2;
  const c = stops.map(s => { const r = s.getBoundingClientRect(); return r.top + Math.min(r.height, innerHeight) / 2; });
  let i = 0; while (i < c.length - 1 && c[i + 1] < mid) i++;
  const p = i + (i < c.length - 1 ? Math.min(1, Math.max(0, (mid - c[i]) / (c[i + 1] - c[i]))) : 0);
  slots.forEach((b, n) => b.classList.toggle('on', n === Math.round(p)));
  return p;
}
addEventListener('scroll', progress, { passive: true });
progress();

// ---------- Block world ----------
(() => {
  const canvas = document.getElementById('world');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) { return canvas.remove(); }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 1, 600);
  const sun = new THREE.DirectionalLight(0xfff1d0, .9); sun.position.set(-4, 6, 8);
  scene.add(sun, new THREE.HemisphereLight(0xcfe4ff, 0x3a2b20, .75));

  // 16x16 pixel textures generated in the browser
  function tex(hex, fringe) {
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const g = c.getContext('2d');
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
      const green = fringe && y < 3 + (x * 7 % 3);
      g.fillStyle = green ? '#5d9c3c' : hex; g.fillRect(x, y, 1, 1);
      g.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '0,0,0'},${Math.random() * .2})`; g.fillRect(x, y, 1, 1);
    }
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
  }
  const mat = (hex, fringe) => new THREE.MeshLambertMaterial({ map: tex(hex, fringe) });
  const M = {};
  Object.entries({ dirt: '#866043', stone: '#7f7f7f', wood: '#6b4a2b', plank: '#b8945f', leaf: '#3f7f2c', brick: '#a4503c', sand: '#dbcf8e', water: '#2f6fd8', snow: '#eef6ff', iron: '#d8af93', gold: '#f9d849', gem: '#4ee0d8', ruby: '#d63b3b', emerald: '#2fd06a', lapis: '#2b4fc4', dark: '#241a35', chest: '#a8702c' })
    .forEach(([k, v]) => M[k] = mat(v));
  M.lamp = new THREE.MeshBasicMaterial({ map: tex('#ffd86b') });
  const top = mat('#5d9c3c'), side = mat('#866043', true);
  M.grass = [side, side, top, M.dirt, side, side];

  const cube = new THREE.BoxGeometry(1, 1, 1);
  // Collect blocks by type, then draw each type in one call
  function build(group, list) {
    const by = {};
    list.forEach(b => (by[b[3]] ||= []).push(b));
    Object.entries(by).forEach(([k, l]) => {
      const m = new THREE.InstancedMesh(cube, M[k], l.length), t = new THREE.Matrix4();
      l.forEach(([x, y, z], i) => m.setMatrixAt(i, t.makeTranslation(x, y, z)));
      group.add(m);
    });
    return group;
  }
  const block = (g, type, x, y, z, s = 1) => { const m = new THREE.Mesh(cube, M[type]); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); return m; };
  function island(r, cap = 'grass') {
    const l = [];
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
      const d = Math.hypot(x, z); if (d > r + .3) continue;
      const depth = Math.max(1, Math.round((r - d) * 1.1 + Math.abs(x * 7 + z * 3) % 3));
      for (let y = 0; y < depth; y++) l.push([x, -y, z, y === 0 ? cap : y < 3 ? 'dirt' : 'stone']);
    }
    return l;
  }
  function tree(l, x, z, h = 4) {
    for (let y = 1; y <= h; y++) l.push([x, y, z, 'wood']);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = 0; c < 3; c++)
      if (Math.abs(a) + Math.abs(b) + c < 4) l.push([x + a, h + c, z + b, 'leaf']);
  }

  const places = [
    g => { // Earth made of blocks
      const l = [], n = (x, y, z) => Math.sin(x * 2.3 + Math.sin(y * 3.1)) + Math.sin(y * 2.7 + Math.sin(z * 2.2)) + Math.sin(z * 2.9 + Math.sin(x * 3.7));
      for (let x = -9; x <= 9; x++) for (let y = -9; y <= 9; y++) for (let z = -9; z <= 9; z++) {
        const r = Math.hypot(x, y, z); if (r > 9.3 || r < 7.8) continue;
        const v = n(x / r, y / r, z / r);
        l.push([x, y, z, Math.abs(y / r) > .84 ? 'snow' : v > .9 ? 'leaf' : v > .45 ? 'emerald' : v > .25 ? 'sand' : 'water']);
      }
      build(g, l);
      const moon = block(g, 'stone', 0, 0, 0, 2.2);
      return t => moon.position.set(Math.cos(t * .4) * 13, 3, Math.sin(t * .4) * 13);
    },
    g => { // village house
      const l = island(7);
      for (let x = -3; x <= 2; x++) for (let z = -3; z <= 1; z++) for (let y = 1; y <= 3; y++) {
        const ex = x === -3 || x === 2, ez = z === -3 || z === 1;
        if ((ex || ez) && !(z === 1 && x === 0 && y < 3)) l.push([x, y, z, ex && ez ? 'wood' : y === 2 && (x === -2 || z === -1) ? 'lamp' : 'plank']);
      }
      for (let k = 0; k < 3; k++) for (let x = -4 + k; x <= 3 - k; x++) for (let z = -4 + k; z <= 2 - k; z++) l.push([x, 4 + k, z, 'brick']);
      tree(l, 5, 2); build(g, l);
    },
    g => { // minecart queue
      const l = island(7);
      for (let i = -5; i <= 5; i++) l.push([i, 1, 5, 'stone'], [i, 1, -5, 'stone'], [5, 1, i, 'stone'], [-5, 1, i, 'stone']);
      for (let y = 1; y < 4; y++) l.push([0, y, 0, y === 3 ? 'lamp' : 'brick']);
      build(g, l);
      const carts = Array.from({ length: 6 }, (_, i) => { const c = new THREE.Group(); block(c, 'dark', 0, 0, 0, 1.3); block(c, ['gold', 'gem', 'ruby'][i % 3], 0, .9, 0, .8); g.add(c); return c; });
      return t => carts.forEach((c, i) => {
        const s = (t * 3 + i * 40 / 6) % 40, side = Math.floor(s / 10), a = s % 10 - 5;
        c.position.set([a, 5, -a, -5][side], 2.1, [5, -a, -5, a][side]);
      });
    },
    g => { // append-only stack of chests
      build(g, island(5, 'stone'));
      const c = Array.from({ length: 6 }, () => block(g, 'chest', 0, 0, 0, 2));
      return t => c.forEach((m, i) => { const n = (i + t * .7) % 6; m.position.set(0, 1.5 + n * 2.05, 0); m.scale.setScalar(Math.min(2, n * 3 + .1, (6 - n) * 4)); });
    },
    g => { // windmill
      const l = island(7);
      for (let y = 1; y <= 7; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) l.push([x, y, z, y === 7 ? 'brick' : 'plank']);
      tree(l, -5, 1, 3); tree(l, 5, -2); build(g, l);
      const fan = new THREE.Group(); fan.position.set(0, 6, 2.2); g.add(fan);
      for (let i = 1; i <= 4; i++) [[i, 0], [-i, 0], [0, i], [0, -i]].forEach(([x, y]) => block(fan, 'snow', x, y, 0, .95));
      return t => fan.rotation.z = t;
    },
    g => { // ore mine, one ore for each skill group
      const l = island(7, 'stone'), ores = ['gem', 'gold', 'ruby', 'emerald', 'lapis', 'iron'];
      for (let x = -4; x <= 4; x++) for (let z = -4; z <= 2; z++) {
        const h = Math.max(0, 5 - Math.round(Math.hypot(x, z + 2)));
        for (let y = 1; y <= h; y++) l.push([x, y, z, (x * 5 + y * 3 + z * 7 & 7) < 3 ? ores[Math.abs(x + y * 2 + z) % 6] : 'stone']);
      }
      build(g, l);
      const f = ores.map(o => block(g, o, 0, 0, 0, 1.2));
      return t => f.forEach((m, i) => { const a = t * .4 + i * 1.05; m.position.set(Math.cos(a) * 7, 5 + Math.sin(t * 2 + i), Math.sin(a) * 7); m.rotation.y = a * 2; });
    },
    g => { // big tree and pond
      const l = island(7).filter(([x, y, z]) => !(y === 0 && x > 1 && z > 1));
      island(7).forEach(([x, y, z]) => y === 0 && x > 1 && z > 1 && l.push([x, -.2, z, 'water']));
      tree(l, -1, -1, 7); tree(l, -5, 2, 3); l.push([2, 1, -2, 'wood'], [2, 2, -2, 'lamp']); build(g, l);
    },
    g => { // study tower
      const l = island(6);
      for (let y = 1; y <= 9; y++) for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++)
        if (Math.abs(x) === 2 || Math.abs(z) === 2) l.push([x, y, z, y % 3 === 2 && (x === 0 || z === 0) ? 'lamp' : 'stone']);
      for (let k = 0; k < 4; k++) for (let x = -3 + k; x <= 3 - k; x++) for (let z = -3 + k; z <= 3 - k; z++) l.push([x, 10 + k, z, 'lapis']);
      build(g, l); const s = block(g, 'gold', 0, 15.5, 0, 1.4);
      return t => s.rotation.y = t;
    },
    g => { // beacon
      const l = island(7);
      for (let k = 0; k < 3; k++) for (let x = -3 + k; x <= 3 - k; x++) for (let z = -3 + k; z <= 3 - k; z++) l.push([x, 1 + k, z, k === 2 ? 'dark' : 'iron']);
      build(g, l); const core = block(g, 'gem', 0, 4.5, 0, 1.6);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(.8, 40, .8), new THREE.MeshBasicMaterial({ color: 0x8ffcf4, transparent: true, opacity: .55 })); beam.position.y = 24; g.add(beam);
      return t => core.rotation.y = beam.rotation.y = t;
    }
  ];
  const GAP = 45;
  const world = places.map(make => { const g = new THREE.Group(), update = make(g); scene.add(g); return { g, update }; });
  const clouds = [], stars = [];
  for (let i = 0; i < 70; i++) {
    const c = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .14 }));
    c.scale.set(5 + Math.random() * 6, 1.2, 3); c.position.set((Math.random() - .5) * 130, 20 - Math.random() * GAP * 9.5, -35 - Math.random() * 25);
    scene.add(c); clouds.push(c);
  }
  for (let i = 0; i < 1800; i++) stars.push((Math.random() - .5) * 220, 70 - Math.random() * GAP * 10, -70);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .4 })));

  // Sky colour changes from night to day to dusk along the journey
  const skies = ['#0d1526', '#3f74b8', '#4a86c5', '#2a3550', '#4a86c5', '#171722', '#3f74b8', '#4b3a6b', '#0d1526'].map(c => new THREE.Color(c));
  scene.background = new THREE.Color();
  let p = progress(), offX = 0, offY = 0, size = 1, turn = 0, drag = null;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const halfH = Math.tan(20 * Math.PI / 180) * 55, halfW = halfH * camera.aspect;
    if (w > 900) { offX = halfW * .5; offY = -1; size = Math.min(1, halfW / 28); }
    else { offX = 0; offY = halfH * .42; size = halfW / 17; }
    draw(0);
  }
  function draw(ms) {
    if (document.body.classList.contains('clean')) return;
    const t = still ? 0 : ms / 1000, target = progress();
    p += (target - p) * (still ? 1 : .08);
    const i = Math.min(Math.floor(p), skies.length - 2);
    scene.background.lerpColors(skies[i], skies[i + 1], p - i);
    camera.position.set(0, -p * GAP, 55);
    world.forEach(({ g, update }, n) => {
      const d = n - p;
      g.visible = Math.abs(d) < 1.2; if (!g.visible) return;
      g.position.set(offX + d * 14, -n * GAP + offY - (n ? 2 * size : 0), 0);
      g.scale.setScalar(size * (1 - Math.min(.5, Math.abs(d) * .5)));
      g.rotation.set(n ? .38 : .2, -.6 + turn + d * 2.4 + (n ? Math.sin(t * .3) * .2 : t * .15), n ? 0 : .3);
      if (update) update(t);
    });
    clouds.forEach((c, n) => c.position.x = ((c.position.x + 65 + (still ? 0 : .01 + n % 3 * .005)) % 130) - 65);
    renderer.render(scene, camera);
  }
  addEventListener('pointerdown', e => { if (!e.target.closest('a,button,header')) drag = e.clientX; });
  addEventListener('pointermove', e => { if (drag !== null) { turn += (e.clientX - drag) * .008; drag = e.clientX; } });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => drag = null));
  addEventListener('resize', resize); resize();
  if (still) addEventListener('scroll', () => draw(0), { passive: true });
  else renderer.setAnimationLoop(draw);
})();
