(() => {
  'use strict';
  const data = window.ITOGI_DATA, s = data.summary;
  const charts = window.ITOGI_CHARTS, fx = window.ITOGI_FX;
  const $ = id => document.getElementById(id);
  const fmt = v => v.toLocaleString('ru-RU');
  const pad = n => String(n).padStart(2,'0');
  const date = str => str.split('-').reverse().join('.');
  const sections = [...document.querySelectorAll('.chapter')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const text = (id, value) => $(id).textContent = value;
  const names = data.identity.viwace;
  const days = data.daily.filter(d => d.total != null).length;

  // Chapter links keep both the original IDs and the shared #stats URL.
  const links = sections.map((sec,i) => {
    const href = i===1 ? '#stats' : '#' + sec.id;
    const label = pad(i)+' · '+sec.dataset.label;
    $('contents').insertAdjacentHTML('beforeend',`<a href="${href}">${label}</a>`);
    const a = document.createElement('a');
    a.href = href;
    a.className='rail-dot';
    a.innerHTML=`<span>${label}</span>`;
    a.setAttribute('aria-label',label);
    $('side-rail').append(a);
    return a;
  });
  function menu(open) {
    $('menu').setAttribute('aria-expanded',open);
    $('contents').hidden=!open;
  }
  $('menu').onclick=()=>menu($('contents').hidden);
  document.addEventListener('click',e=>{ if (!e.target.closest('#menu')) menu(false); });
  document.addEventListener('focusin',e=>{ if(!e.target.closest('.top-hud')) menu(false); });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !$('contents').hidden){ menu(false); $('menu').focus(); }
  });
  let current=-1, queued=false, tops=[];
  function hud() {
    queued=false;
    const max=document.documentElement.scrollHeight-innerHeight;
    if(!tops.length) tops=sections.map(el=>el.getBoundingClientRect().top+scrollY);
    const idx=scrollY>=max-2 ? 8 : Math.max(0,tops.findLastIndex(top=>top<=scrollY+innerHeight*.32));
    $('hud-bar-fill').style.transform=`scaleX(${Math.min(1,Math.max(0,scrollY/max))})`;
    if(current===idx) return;
    current=idx;
    text('hud-counter',`[ ${pad(idx)} / 08 ]`);
    text('hud-chapter-name',sections[idx].dataset.label);
    links.forEach((a,i)=>{
      for(const el of [a,$('contents').children[i]]) {
        if(i===idx) el.setAttribute('aria-current','location');
        else el.removeAttribute('aria-current');
      }
    });
  }
  function schedule() { if (!queued){ queued=true; requestAnimationFrame(hud); } }
  addEventListener('scroll',schedule,{passive:true});
  function relayout(){ tops=[];schedule(); }
  addEventListener('resize',relayout);
  const layout=new ResizeObserver(relayout);
  sections.forEach(section=>layout.observe(section));

  text('range','01.01 — '+date(data.meta.rangeEnd));
  text('lead',`Два канала. За год — ${fmt(s.totalPosts)} публикации.`);
  const counters=[
    [s.totalPosts,'Публикации','M1 1h12v9H6l-3 3v-3H1z M4 4h6M4 7h4'],
    [s.totalWords,'Слова','M1 5V2h12v3M7 2v10M4 12h6'],
    [s.totalReactions,'Реакции','M7 13 1 7V3h2V1h3v2h2V1h3v2h2v4z'],
    [s.activeDaysCombined,'Активные дни','M1 3h12v10H1z M4 1v4M10 1v4M1 6h12M4 9h2M8 9h2']
  ];
  $('cover-telemetry').innerHTML=counters.map(([val,label,path],i)=>`
    <div class="tele-cell"><div class="tele-val"><span>${fmt(val)}</span>${i===3?`<small> / ${days}</small>`:''}</div>
    <div class="tele-lbl mono"><svg aria-hidden="true" viewBox="0 0 14 14"><path d="${path}"/></svg>${label}</div></div>`).join('');
  const duet = [['viwace','sivelure','ОСНОВА · viwace','фото'],['vitxt','n.s.','ДНЕВНИК · vi.txt','текстов']];
  $('channel-duet').innerHTML=duet.map(([key,name,tag,kind],i)=>{
    const values=[s[key+'Posts'],s[key+'Reactions'],data.media[key][i?'text':'photo'],fmt(s[key+'NightPct'])+'%'];
    return `<article class="ch-card ${i?'is-vitxt-card':''}">
      <div class="ch-card-head"><span class="ch-badge"><i class="swatch ${i?'hatch':''}"></i>${name}</span>
      <span class="mono muted">${tag}</span></div>
      <div class="ch-metrics">${['постов','реакций',kind,'22–06 ч'].map((l,j)=>`<div><div class="m-val">${values[j]}</div><div class="m-lbl mono">${l}</div></div>`).join('')}</div></article>`;
  }).join('');
  const m=data.monthly;
  text('peaks',duet.map(([key,name])=>{
    const peak = Math.max(...m[key]);
    return `${name} · ${m.fullLabels[m[key].indexOf(peak)].toLowerCase()} (${peak})`;
  }).join('   /   '));
  function group(selector, prop, render) {
    const buttons=[...document.querySelectorAll(selector)];
    function choose(btn){
      buttons.forEach(b=>{
        b.classList.toggle('is-active',b===btn);
        b.setAttribute('aria-pressed',b===btn);
      });
      render(btn.dataset[prop]);
    }
    buttons.forEach(b=>b.onclick=()=>choose(b));
    choose(buttons[0]);
  }
  group('[data-chart-mode]','chartMode',mode=>charts.renderMonthlyChart($('monthly-chart'),data,mode,$('monthly-hover-readout')));

  // Keep a short, separate queue for each chapter, even when its rows
  // enter in different frames. A long jump must never queue the whole page.
  const nextEntry = new WeakMap();
  function stagger(panel){
    const chapter = panel.closest('.chapter');
    const now = performance.now();
    const start = Math.max(now, nextEntry.get(chapter) || 0);
    // Tighten long sequences instead of giving several cards the same start.
    const step = panel.matches('.id-chip,.branch-card') ? 54 :
                 panel.matches('.tl-card') && start-now >= 400 ? 50 :
                 panel.matches('.tl-card,.tele-cell') ? 112 : 148;
    nextEntry.set(chapter,start + step);
    panel.style.setProperty('--lag', Math.round(start-now)+'ms');
  }
  const timelineObserver=new IntersectionObserver((entries,observer)=>{
    for(const entry of entries) {
      if(entry.isIntersecting && !reduce.matches) stagger(entry.target);
    }
    reveal(entries,observer);
  });
  group('[data-q]','q',filter=>{
    timelineObserver.disconnect();
    nextEntry.delete(sections[2]);
    $('timeline-grid').innerHTML=['Q1','Q2','Q3','Q4'].map((q,index)=>{
      if(filter!=='ALL' && filter!==q) return '';
      const items=data.timeline.filter(t=>t.q===q);
      const count=data.quarterly.combined[index];
      return `<div class="quarter"><div class="quarter-mark"><b>${q}</b><span class="mono">${count} публ.</span></div><div>
        ${items.map(t=>`<article class="tl-card">
          <div class="tl-top mono">${t.date}<span>${t.ch==='both'?'оба канала':t.ch}</span></div>
          <div><h3>${t.title}</h3><p>${t.desc}</p></div>
        </article>`).join('')}</div></div>`;
    }).join('');
    document.querySelectorAll('.tl-card').forEach(card=>timelineObserver.observe(card));
  });
  function reveal(entries, observer) {
    for(const entry of entries) if(entry.isIntersecting) {
      entry.target.classList.add('is-inview');
      observer.unobserve(entry.target);
    }
  }
  text('peak-title',`Всё случается в ${pad(s.peakHour)}:00`);
  text('night',`С 22:00 до 06:00 вышло ${s.nightCount} из ${s.totalPosts} публикаций (${fmt(s.nightPct)} %). Из них ${s.peakHourCount} — между ${pad(s.peakHour)}:00 и ${pad(s.peakHour+1)}:00. Время в экспорте — UTC+5.`);
  charts.renderHourlyClock($('hourly-clock'),$('weekday-strip'),data,$('hourly-readout'));
  charts.renderYearMatrix($('year-matrix'),$('matrix-stats'),data,$('matrix-readout'));
  $('chapter-3').querySelector('.rhythm-grid').insertAdjacentHTML('afterend',`<p class="period mono">Последние публикации &nbsp; sivelure · ${date(data.meta.rangeEnds.viwace)} &nbsp; / &nbsp; n.s. · ${date(data.meta.rangeEnds.vitxt)} &nbsp; · &nbsp; ${s.activeDaysCombined} из ${days} дней с постами (${fmt(+(100*s.activeDaysCombined/days).toFixed(1))} %).</p>`);

  sections[4].querySelector('.ch-desc').textContent=`С января 2025-го у основного канала было ${names.length} названий и ${names.length-1} переименований. 12 октября появилось имя viwace, а 26 декабря — sivelure.`;
  let selected=names.length-1;
  function identity(i,animated=true) {
    const item=names[i];
    selected=i;
    text('id-era-badge',item.idx+' // '+item.era);
    text('id-date-badge',date(item.date));
    text('id-note',item.note);
    $('id-wordmark').setAttribute('aria-label',item.name);
    fx.morph($('id-wordmark'),item.name,animated);
    [...$('identity-rail').children].forEach((chip,j)=>chip.setAttribute('aria-pressed',i===j));
  }
  names.forEach((item,i)=>{
    const btn=document.createElement('button');
    btn.className='id-chip';
    btn.innerHTML=`<span class="mono">${item.idx} · ${date(item.date)}</span><strong>${item.name}</strong>`;
    btn.onclick=()=>identity(i);
    $('identity-rail').append(btn);
  });
  identity(selected,false);
  $('vitxt-branch').innerHTML=data.identity.vitxt.map(b=>`<div class="branch-card">
    <span class="mono">${b.idx} &nbsp; ${b.date?.length===10?date(b.date):b.date||''}</span>
    <strong>${b.name}</strong><p>${b.note}</p></div>`).join('');

  $('releases-grid').innerHTML=data.releases.map(rel=>`
    <article class="release-card">
      <button type="button" class="release-canvas-wrap" aria-label="Детализация обложки ${rel.title}" aria-pressed="false">
        <canvas class="pixel-art-canvas" data-pixel-mode="${rel.mode}" aria-hidden="true"></canvas>
      </button>
      <div class="release-body">
        <div class="release-top mono"><span>${rel.tag}</span><span>${rel.date}</span></div>
        <h3 class="release-title">${rel.title}</h3><p class="release-desc">${rel.desc}</p>
        <div class="release-foot mono"><strong>${rel.metric}</strong><span class="muted">${rel.link}</span></div>
      </div>
    </article>`).join('');
  document.querySelectorAll('.pixel-art-canvas').forEach(c=>new fx.PixelArtwork(c,c.dataset.pixelMode,c.parentElement));

  sections[6].querySelector('.ch-desc').textContent=`В текстах и подписях — ${fmt(s.totalWords)} слов. За год в каналах появилось ${data.media.combined.photo} фото и ${data.media.combined.audio} аудиозаписей. Читатели оставили ${fmt(s.totalReactions)} реакций.`;
  charts.renderAnatomy($('media-breakdown'),$('reaction-dna'),$('top-posts-list'),$('lexicon-ascii'),data);
  sections[6].querySelector('.anatomy-grid').insertAdjacentHTML('afterend','<p class="period mono">Слова считаем по пробелам в обычном тексте и подписях. '+data.meta.richMessageCount+' постов со сложной разметкой входят в статистику публикаций и реакций, но их содержимое не входит в подсчёт слов.</p>');

  $('facts-grid').innerHTML=data.facts.map(f=>`<article class="fact-card">
    <div class="mono muted">${f.code}</div><h3 class="fact-title">${f.title}</h3>
    <div class="fact-stat">${f.stat}</div><p class="fact-text">${f.text}</p></article>`).join('');
  let quote=0;
  function renderQuote(i) {
    const n=data.quotes.length;
    quote=(i+n)%n;
    const q=data.quotes[quote];
    text('quote-text','«'+q.quote+'»');
    text('quote-channel','['+q.channel+']');
    text('quote-date',q.date);
    text('quote-context',q.context);
    text('quote-counter',`${quote+1} / ${n}`);
    $('quote-dots').innerHTML=data.quotes.map((_,j)=>`<i class="${j===quote?'on':''}"></i>`).join('');
    $('quote-text').getAnimations().forEach(a=>a.cancel());
    if(!reduce.matches) $('quote-text').animate([{opacity:.2,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:340,easing:'cubic-bezier(.22,.61,.25,1)'});
  }
  renderQuote(0);
  reduce.addEventListener('change',()=>{
    if(reduce.matches) $('quote-text').getAnimations().forEach(animation=>animation.cancel());
  });
  $('quote-prev').onclick=()=>renderQuote(quote-1);
  $('quote-next').onclick=()=>renderQuote(quote+1);

  fx.init();
  if(document.querySelector('.static-cover')) {
    sections[5].querySelector('.ch-desc').textContent='Шесть работ за год, от своего движка до альбомов.';
  }
  const panels = document.querySelectorAll([
    '.tele-cell', '.ch-card', '.chart-panel', '.rhythm-left', '.rhythm-right',
    '.identity-prism', '.id-chip', '.branch-card', '.release-card', '.microsites-strip',
    '.anatomy-col', '.fact-card', '.quote-prism'
  ].join(','));
  if (!reduce.matches) {
    const entrance = new IntersectionObserver(entries => {
      entries.forEach(({target,isIntersecting}) => {
        if(!isIntersecting) return;
        entrance.unobserve(target);
        target.classList.remove('awaiting-entry');
        if (reduce.matches || target.matches(':focus-within')) return;
        stagger(target);
        target.classList.add('assembling');
      });
    });
    panels.forEach(panel => {
      panel.classList.add('awaiting-entry');
      entrance.observe(panel);
    });
    function finish(el) {
      el.classList.remove('assembling','awaiting-entry');
      el.style.removeProperty('--lag');
    }
    for(const event of ['animationend','animationcancel']){
      $('stage').addEventListener(event,e=>{if(e.animationName==='assemble') finish(e.target);});
    }
    reduce.addEventListener('change',()=>{
      entrance.disconnect();
      panels.forEach(finish);
    },{once:true});
  }
  const observer=new IntersectionObserver((entries,obs)=>{
    reveal(entries,obs);
    for(const entry of entries) if(entry.isIntersecting) {
      const i=+entry.target.dataset.chapter;
      if(i===0) document.querySelectorAll('.tele-val span').forEach((el,k)=>fx.counter(el,counters[k][0]));
      if(i===4 && selected===names.length-1) fx.morph($('id-wordmark'),'sivelure',true,'viwace');
      if(i===8) fx.morph($('final-name'),'sivelure',true,'viwace');
    }
  },{rootMargin:'0px 0px -12% 0px'});
  sections.forEach(sec=>observer.observe(sec));
  hud();
})();
