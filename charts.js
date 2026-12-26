(() => {
  const d = window.ITOGI_DATA;
  const el = id => document.getElementById(id);
  const posts = n => n + ' ' + (n % 100 >= 11 && n % 100 <= 14 ? 'постов' :
    n % 10 === 1 ? 'пост' : [2,3,4].includes(n % 10) ? 'поста' : 'постов');
  const s = d.summary;
  const totals = [
    ['Постов', s.totalPosts, 'M2 3h16v12H9l-5 4v-4H2z M5 7h10M5 11h6'],
    ['Слов', s.totalWords, 'M3 7V3h14v4M10 3v14M6 17h8'],
    ['Реакций', s.totalReactions, 'M2 5h2V3h4v2h4V3h4v2h2v6h-2v2h-2v2h-2v2H8v-2H6v-2H4v-2H2z'],
    ['Активных дней', s.activeDaysCombined, 'M2 4h16v14H2zM6 1v6m8-6v6M2 9h16M6 13h3']
  ];
  el('totals').innerHTML = totals.map(([label,n,path]) => `<div>
    <span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${path}"/></svg>${label}</span>
    <strong>${n.toLocaleString('ru-RU')}</strong></div>`).join('');

  const comparison = [
    ['Посты', s.viwacePosts, s.vitxtPosts],
    ['Реакции', s.viwaceReactions, s.vitxtReactions],
    ['Фотографии', d.media.viwace.photo, d.media.vitxt.photo],
    ['Тексты', d.media.viwace.text, d.media.vitxt.text],
    ['Посты ночью', s.viwaceNightPct.toLocaleString('ru-RU') + '%', s.vitxtNightPct.toLocaleString('ru-RU') + '%']
  ];
  el('comparison').tBodies[0].innerHTML = comparison.map(([name,v,t]) =>
    `<tr><th scope="row">${name}</th><td>${v}</td><td>${t}</td></tr>`).join('');

  function buttons(host, count, update) {
    const cells = [];
    for (let i = 0; i < count; i++) {
      const button = document.createElement('button');
      const select = () => update(i);
      button.onclick = button.onfocus = select;
      button.onpointerenter = e => { if (e.pointerType === 'mouse') select(); };
      host.append(button);
      cells.push(button);
    }
    return cells;
  }
  let channel = 'combined';
  let month = 7;
  function selectMonth(i) {
    month = i;
    months.forEach((b,j) => b.setAttribute('aria-pressed', i === j));
    el('reading').textContent = d.monthly.fullLabels[i] + ' · ' + posts(d.monthly[channel][i]);
  }
  const months = buttons(el('chart'), 12, selectMonth);
  function drawMonths(key) {
    channel = key;
    const values = d.monthly[key];
    const max = Math.max(...values);
    for (const b of el('channels').children) b.setAttribute('aria-pressed', b.dataset.channel === key);
    months.forEach((b,i) => {
      if (!b.children.length) b.innerHTML = '<b></b><i></i><span></span>';
      b.firstChild.textContent = values[i];
      b.querySelector('i').style.height = 76 * values[i] / max + '%';
      b.lastChild.textContent = d.monthly.labels[i];
      b.setAttribute('aria-label', d.monthly.fullLabels[i] + ', ' + posts(values[i]));
    });
    selectMonth(month);
  }
  for (const b of el('channels').children) b.onclick = () => drawMonths(b.dataset.channel);
  drawMonths(channel);

  const hours = buttons(el('clock'),24,i => {
    hours.forEach((b,j) => b.setAttribute('aria-pressed', i === j));
    el('hour').textContent = hours[i].getAttribute('aria-label');
  });
  hours.forEach((b,i) => {
    const n = d.hourly.combined[i];
    const label = String(i).padStart(2,'0');
    b.innerHTML = `<i style="height:${n / s.peakHourCount * 80}%"></i><span>${label}</span>`;
    b.setAttribute('aria-label', label + ':00 · ' + posts(n));
  });
  hours[2].click();
  el('week').innerHTML = d.weekdays.labels.map((label,i) => `<span>${label} <b>${d.weekdays.combined[i]}</b></span>`).join('');

  const days = buttons(el('calendar'),d.daily.length,i => {
    el('day').textContent = days[i].getAttribute('aria-label');
    days.forEach((b,j) => {
      b.setAttribute('aria-pressed', i === j);
      b.tabIndex = i === j ? 0 : -1;
    });
  });
  const fmt = new Intl.DateTimeFormat('ru-RU', { day:'numeric', month:'long', timeZone:'UTC' });
  days.forEach((b,i) => {
    const row = d.daily[i];
    b.style.setProperty('--intensity', row.total ? Math.min(1,0.22 + Math.sqrt(row.total) / 5) : 0.08);
    b.setAttribute('aria-label', fmt.format(new Date(row.d)) + ' · sivelure — ' + row.v + ' · vi.txt — ' + (row.t ?? 'нет данных'));
    b.onkeydown = e => {
      const columns = getComputedStyle(el('calendar')).gridTemplateColumns.split(' ').length;
      const step = {ArrowRight:1,ArrowLeft:-1,ArrowUp:-columns,ArrowDown:columns}[e.key];
      if (step) {
        e.preventDefault();
        days[i + step]?.focus();
      }
    };
  });
  days[9].click();

  const labels = { text:'Тексты', photo:'Фото', audio:'Аудио', voice:'Голосовые', video:'Видео', gif:'GIF', sticker:'Стикеры', circle:'Кружки' };
  el('media').innerHTML = Object.entries(d.media.combined).sort((a,b) => b[1]-a[1]).map(([k,n]) =>
    `<div><span>${labels[k]}</span><i style="--amount:${n / d.media.combined.text * 100}%"></i><b>${n}</b></div>`).join('');
  el('reactions').innerHTML = d.reactions.vitxtTop.map(r => `<span>${r.emoji} ${r.count}</span>`).join('');
  el('best').innerHTML = d.topPosts.map(t => `<p><small>${t.date} · ${t.channel}</small><span>${t.title}</span><b>♡ ${t.reactions}</b></p>`).join('');
  el('words').innerHTML = d.lexicon.map(w => `<span>${w.word} <b>${w.count}</b></span>`).join('');
})();
