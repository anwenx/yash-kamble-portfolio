const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Mobile menu
const menu = document.getElementById('menu'), nav = document.getElementById('nav');
const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'Close' : 'Menu'; };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => e.target.closest('a') && setMenu(false));
addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

// Highlight the current section in the menu
if ('IntersectionObserver' in window) {
  const spy = new IntersectionObserver(list => list.forEach(x => {
    if (x.isIntersecting) nav.querySelectorAll('a:not(.btn)').forEach(a => a.classList.toggle('active', a.hash === '#' + x.target.id));
  }), { rootMargin: '-45% 0px -50%' });
  document.querySelectorAll('main section').forEach(s => spy.observe(s));
}

// Background: a block-built Earth
(() => {
  const canvas = document.getElementById('earth');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch (e) { return canvas.remove(); }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 1, 500);
  camera.position.z = 70;
  const sun = new THREE.DirectionalLight(0xfff4dd, 1.1); sun.position.set(-3, 2, 4);
  scene.add(sun, new THREE.HemisphereLight(0x9fc4ff, 0x0a0f1c, .65));

  // Continents come from layered waves, so the map is the same on every visit
  const noise = (x, y, z) => Math.sin(x * 2.3 + Math.sin(y * 3.1)) + Math.sin(y * 2.7 + Math.sin(z * 2.2)) + Math.sin(z * 2.9 + Math.sin(x * 3.7)) + .5 * Math.sin((x + y - z) * 6);
  const R = 14, land = [], clouds = [];
  for (let x = -18; x <= 18; x++) for (let y = -18; y <= 18; y++) for (let z = -18; z <= 18; z++) {
    const r = Math.hypot(x, y, z), n = noise(x / r || 0, y / r || 0, z / r || 0);
    const top = n > .45 ? R + 1 : R;
    if (r <= top + .5 && r > top - .8) {
      let color = n > 1.6 ? 0x2f7d32 : n > .65 ? 0x57a639 : n > .45 ? 0xd9c27a : n > -.4 ? 0x2f8fd8 : 0x1f5fb0;
      if (Math.abs(y / r) > .84) color = 0xeef6ff;
      land.push([x, y, z, color]);
    }
    if (Math.abs(r - R - 3.5) < .5 && noise(z / r * 1.7, x / r * 1.7, y / r * 1.7) > 1.7) clouds.push([x, y, z, 0xffffff]);
  }
  function blocks(list, opacity) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ transparent: opacity < 1, opacity }), list.length);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    list.forEach(([x, y, z, color], i) => {
      mesh.setMatrixAt(i, m.makeTranslation(x, y, z));
      mesh.setColorAt(i, c.setHex(color).multiplyScalar(.88 + Math.random() * .24));
    });
    return mesh;
  }
  const world = new THREE.Group(), ground = blocks(land, 1), sky = blocks(clouds, .8);
  world.add(ground, sky); world.rotation.z = .35; scene.add(world);

  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.BufferAttribute(new Float32Array(1800).map((_, i) => i % 3 === 2 ? -80 : (Math.random() - .5) * 220), 3));
  scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xdbe8ff, size: .45 })));

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(ms = 0) {
    ground.rotation.y = 1 + ms * .00006 + scrollY * .0006;
    sky.rotation.y = ms * .0001;
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const halfH = Math.tan(20 * Math.PI / 180) * 70, halfW = halfH * camera.aspect;
    if (w > 860) { world.position.set(halfW * .57, 1, 0); world.scale.setScalar(Math.min(.95, halfW / 42)); }
    else { world.position.set(0, halfH * .5, 0); world.scale.setScalar(halfW / 23); }
    draw();
  }
  const fade = () => { canvas.classList.toggle('dim', scrollY > innerHeight * .6); if (still) draw(); };
  addEventListener('scroll', fade, { passive: true });
  addEventListener('resize', resize); resize(); fade();
  if (!still) renderer.setAnimationLoop(draw);
})();
