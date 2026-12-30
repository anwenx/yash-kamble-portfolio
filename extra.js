// Clean view toggle, remembered on this device
(() => {
  const b = document.getElementById('mode');
  function set(on) {
    document.body.classList.toggle('clean', on);
    b.textContent = on ? 'Game view' : 'Clean view';
    try { localStorage.setItem('clean', on ? '1' : ''); } catch (e) {}
  }
  let saved = false;
  try { saved = !!localStorage.getItem('clean'); } catch (e) {}
  set(saved);
  b.addEventListener('click', () => set(!document.body.classList.contains('clean')));
})();

// Job queue simulation: two workers, leases, exponential backoff, dead letter
(() => {
  const list = document.getElementById('jobs'), log = document.getElementById('qlog');
  const MAX = 3, jobs = [], keys = new Map();
  let id = 0;
  const say = text => log.textContent = text;
  function add(fails, key) {
    if (key && keys.has(key)) return say(`Key ${key} already exists, so no duplicate was created.`);
    const job = { id: ++id, fails, state: 'queued', tries: 0, wait: 0 };
    jobs.push(job);
    if (key) keys.set(key, job);
    say(`Job ${job.id} stored.`);
    // Keep the list short by dropping the oldest finished job
    if (jobs.length > 6) {
      const i = jobs.findIndex(j => j.state === 'succeeded' || j.state === 'dead');
      if (i > -1) jobs.splice(i, 1);
    }
  }
  function render() {
    list.replaceChildren(...jobs.map(j => {
      const li = document.createElement('li');
      li.className = j.state;
      const a = document.createElement('span'), s = document.createElement('span');
      a.textContent = `Job ${j.id}, attempt ${j.tries}/${MAX}`;
      s.textContent = j.state === 'waiting' ? `retry in ${Math.ceil(j.wait / 2)}s` : j.lost ? 'lease expiring' : j.state;
      li.append(a, s);
      return li;
    }));
  }
  function retry(j, why) {
    if (j.tries >= MAX) { j.state = 'dead'; return say(`Job ${j.id} is out of attempts and moved to dead.`); }
    j.state = 'waiting'; j.wait = 2 ** j.tries;
    say(`Job ${j.id} ${why}. Retrying after a longer delay.`);
  }
  setInterval(() => {
    jobs.forEach(j => {
      if (j.state === 'waiting' && --j.wait <= 0) j.state = 'queued';
      else if (j.state === 'running' && --j.left <= 0) {
        if (j.lost) { j.lost = false; retry(j, 'lost its worker and the lease expired'); }
        else if (j.fails) retry(j, 'failed');
        else { j.state = 'succeeded'; say(`Job ${j.id} succeeded.`); }
      }
    });
    jobs.filter(j => j.state === 'queued').slice(0, Math.max(0, 2 - jobs.filter(j => j.state === 'running').length))
      .forEach(j => { j.state = 'running'; j.tries++; j.left = 5; });
    render();
  }, 500);
  document.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => {
    const q = b.dataset.q;
    if (q === 'ok') add(false);
    else if (q === 'bad') add(true);
    else if (q === 'dup') { const key = 'order-' + (id + 1); add(false, key); add(false, key); }
    else {
      const j = jobs.find(x => x.state === 'running' && !x.lost);
      if (j) { j.lost = true; j.left = 8; say(`The worker running job ${j.id} crashed. The lease will expire.`); }
      else say('No worker is busy. Add a job, then crash it.');
    }
    render();
  }));
})();
