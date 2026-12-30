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

// Hero background: a slow 3D wave of points
(() => {
  const canvas = document.getElementById('wave');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch (e) { return canvas.remove(); }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 100);
  camera.position.set(0, 5, 14); camera.lookAt(0, 0, 0);
  const geo = new THREE.PlaneGeometry(46, 26, 130, 70); geo.rotateX(-Math.PI / 2);
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xa78bfa, size: .06, transparent: true, opacity: .75 })));
  const p = geo.attributes.position, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = true;
  function draw(ms) {
    const t = ms / 1000;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, Math.sin(x * .35 + t * .6) * .7 + Math.cos(z * .5 + t * .4) * .6 - 1);
    }
    p.needsUpdate = true; renderer.render(scene, camera);
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight; camera.updateProjectionMatrix(); draw(0);
  }
  addEventListener('resize', resize); resize();
  if (!still) renderer.setAnimationLoop(ms => visible && draw(ms));
  new IntersectionObserver(([x]) => visible = x.isIntersecting).observe(canvas);
})();
