(() => {
  const d = window.ITOGI_DATA;
  const el = id => document.getElementById(id);
  const date = iso => iso.split('-').reverse().join('.');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const press = (button, state) => button.setAttribute('aria-pressed', state);
  function pop(node) {
    if (!reduced.matches) node.animate([{ opacity: 0.35, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
  }

  const menu = el('menu');
  function toggle(open) {
    menu.setAttribute('aria-expanded', open);
    el('nav').classList.toggle('open', open);
    if (open) el('nav').firstElementChild.focus({preventScroll:true});
  }
  menu.onclick = () => toggle(menu.getAttribute('aria-expanded') !== 'true');
  document.addEventListener('click', e => { if (!menu.contains(e.target)) toggle(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && el('nav').classList.contains('open')) {
      toggle(false);
      menu.focus();
    }
  });
  el('theme').onclick = () => press(el('theme'), document.body.classList.toggle('dark'));
  const links = [...el('nav').children];
  function track() {
    const range = document.documentElement.scrollHeight - innerHeight;
    el('progress').style.transform = 'scaleX(' + Math.max(0, Math.min(1, scrollY / range)) + ')';
    const current = links.filter(a => document.querySelector(a.hash).getBoundingClientRect().top <= 120).at(-1);
    links.forEach(a => a === current ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
  }
  addEventListener('scroll', track, { passive: true });
  addEventListener('resize', track);
  new ResizeObserver(track).observe(document.body);

  // Templates below only use the static, curated data.js, never raw Telegram messages.
  function timeline(q) {
    const rows = d.timeline.filter(t => q === 'all' || t.q === q);
    el('timeline').innerHTML = rows.map(t => `<details>
      <summary><time>${t.date}</time><b>${t.title}</b></summary>
      <p>${t.desc}</p></details>`).join('');
    pop(el('timeline'));
  }
  for (const button of el('quarters').children) button.onclick = () => {
    for (const item of el('quarters').children) press(item, item === button);
    timeline(button.dataset.q);
  };
  timeline('all');

  function choose(item, button) {
    el('when').textContent = date(item.date);
    el('when').dateTime = item.date;
    el('wordmark').textContent = item.name;
    el('wordmark').style.setProperty('--chars', Math.max(8, item.name.length));
    el('name-note').textContent = item.note;
    for (const option of el('names').children) press(option, option === button);
    pop(el('wordmark'));
  }
  for (const item of d.identity.viwace) {
    const button = document.createElement('button');
    button.innerHTML = `<span>${item.name}</span><time>${date(item.date)}</time>`;
    el('names').append(button);
    button.onclick = () => choose(item, button);
  }
  choose(d.identity.viwace.at(-1), el('names').lastElementChild);
  el('second').innerHTML = d.identity.vitxt.map(n => `<p><b>${n.name}</b> · ${date(n.date)}<br>${n.note}</p>`).join('');
  const releaseDate = item => item.date.slice(0,10).split('.').reverse().join('-');
  d.releases.slice().sort((a,b) => releaseDate(a).localeCompare(releaseDate(b))).forEach(item => {
    const project = document.createElement('details');
    project.innerHTML = `<summary><canvas aria-hidden="true"></canvas><small>${item.date}</small>
      <b>${item.title}</b></summary><p>${item.desc}</p><small>${item.metric} · ${item.link}</small>`;
    el('projects').append(project);
    new window.PixelArtwork(project.querySelector('canvas'), item.mode, project);
  });
  el('facts').innerHTML = d.facts.map(f => `<details><summary><b>${f.title}</b></summary><p><small>${f.stat}</small><br>${f.text}</p></details>`).join('');
  let index = 0;
  function quote(step) {
    index = (index + step + d.quotes.length) % d.quotes.length;
    const q = d.quotes[index];
    el('quote').innerHTML = `<blockquote>«${q.quote}»</blockquote><small>${q.channel} · ${q.date} · ${q.context}</small>`;
    pop(el('quote'));
  }
  el('quote-next').onclick = () => quote(1);
  el('quote-prev').onclick = () => quote(-1);
  quote(0);
  function countdown() {
    const s = Math.floor((Date.parse('2030-01-01T00:00:00Z') - Date.now()) / 1000);
    const pad = n => String(Math.floor(n)).padStart(2, '0');
    el('countdown').textContent = s > 0 ? `${Math.floor(s / 86400)} дн ${pad(s / 3600 % 24)}:${pad(s / 60 % 60)}:${pad(s % 60)}` : '2030';
  }
  countdown();
  setInterval(countdown, 1000);
})();
