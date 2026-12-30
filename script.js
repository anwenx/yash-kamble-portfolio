const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Mobile menu
const menu = document.getElementById('menu'), nav = document.getElementById('nav');
const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'Close' : 'Menu'; };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => e.target.closest('a') && setMenu(false));
addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

// Scroll reveal and active nav link
if ('IntersectionObserver' in window) {
  const sections = document.querySelectorAll('main section');
  if (!still) {
    document.documentElement.classList.add('js');
    const reveal = new IntersectionObserver(list => list.forEach(x => x.isIntersecting && x.target.classList.add('show')), { rootMargin: '0px 0px -60px' });
    sections.forEach(s => reveal.observe(s));
  }
  const spy = new IntersectionObserver(list => list.forEach(x => {
    if (x.isIntersecting) nav.querySelectorAll('a').forEach(a => a.classList.toggle('active', a.hash === '#' + x.target.id));
  }), { rootMargin: '-45% 0px -50%' });
  sections.forEach(s => spy.observe(s));
}

// Subtle 3D tilt on project cards
if (!still && matchMedia('(hover: hover)').matches) document.querySelectorAll('.project').forEach(card => {
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    card.style.transform = `perspective(900px) rotateX(${-y * 4}deg) rotateY(${x * 4}deg)`;
  });
  card.addEventListener('pointerleave', () => card.style.transform = '');
});

// 3D crystal: a shaded icosahedron drawn on a 2D canvas, no libraries
const canvas = document.getElementById('crystal'), ctx = canvas.getContext('2d');
const t = (1 + Math.sqrt(5)) / 2, k = 1 / Math.hypot(1, t);
const V = [[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v => v.map(n => n * k));
const F = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
const dots = Array.from({ length: 40 }, () => [Math.random(), Math.random(), Math.random() * 1.4 + .4]);
let w = 0, h = 0, mx = 0, my = 0, ex = 0, ey = 0, visible = true, frame = 0;

function spin([x, y, z], a, b) {
  const x1 = x * Math.cos(a) + z * Math.sin(a), z1 = -x * Math.sin(a) + z * Math.cos(a);
  return [x1, y * Math.cos(b) - z1 * Math.sin(b), y * Math.sin(b) + z1 * Math.cos(b)];
}
const project = ([x, y, z], R, cy) => { const p = 4 / (4 - z); return [w / 2 + x * R * p, cy - y * R * p]; };

function ring(R, cy, time, front) {
  ctx.strokeStyle = front ? '#C4B5FD99' : '#A78BFA40'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const at = n => spin([Math.cos(n / 90 * 6.2832) * 1.45, 0, Math.sin(n / 90 * 6.2832) * 1.45], 0, .35);
    const a = at(i), b = at(i + 1);
    if ((a[2] > 0) === front) { ctx.moveTo(...project(a, R, cy)); ctx.lineTo(...project(b, R, cy)); }
  }
  ctx.stroke();
  const s = spin([Math.cos(time * .6) * 1.45, 0, Math.sin(time * .6) * 1.45], 0, .35);
  if ((s[2] > 0) === front) { ctx.fillStyle = '#F5F1FB'; ctx.beginPath(); ctx.arc(...project(s, R, cy), 4, 0, 6.2832); ctx.fill(); }
}

function draw(ms = 0) {
  const time = ms / 1000, R = Math.min(w, h) * .29, cy = h / 2 + Math.sin(time) * 8;
  ex += (mx - ex) * .05; ey += (my - ey) * .05;
  ctx.clearRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w / 2, cy, 0, w / 2, cy, R * 1.7);
  glow.addColorStop(0, '#7c5cf033'); glow.addColorStop(1, '#7c5cf000');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#C4B5FD66';
  dots.forEach(([x, y, r]) => ctx.fillRect(x * w + ex * r * 14, y * h + ey * r * 14, r, r));
  const P = V.map(v => spin(v, time * .25 + ex, .4 + ey * .6));
  ring(R, cy, time, false);
  F.map(f => f.map(i => P[i])).sort((a, b) => a[0][2] + a[1][2] + a[2][2] - b[0][2] - b[1][2] - b[2][2]).forEach(tri => {
    const n = [0, 1, 2].map(i => (tri[0][i] + tri[1][i] + tri[2][i]) / 3);
    const light = Math.max(0, (-n[0] * .5 + n[1] * .6 + n[2] * .6) / Math.hypot(...n));
    ctx.beginPath(); tri.forEach((v, i) => ctx[i ? 'lineTo' : 'moveTo'](...project(v, R, cy))); ctx.closePath();
    ctx.fillStyle = `hsla(256,70%,${8 + light ** 2 * 52}%,.92)`; ctx.fill();
    ctx.strokeStyle = n[2] > 0 ? '#C4B5FDcc' : '#A78BFA44'; ctx.lineWidth = 1.2; ctx.stroke();
  });
  ring(R, cy, time, true);
}

function loop(ms) { draw(ms); frame = requestAnimationFrame(loop); }
function play() {
  cancelAnimationFrame(frame);
  if (still) draw(); else if (visible) frame = requestAnimationFrame(loop);
}
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  w = canvas.clientWidth; h = canvas.clientHeight;
  canvas.width = w * d; canvas.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
  play();
}
addEventListener('resize', resize);
addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
if ('IntersectionObserver' in window) new IntersectionObserver(([x]) => { visible = x.isIntersecting; play(); }).observe(canvas);
resize();
