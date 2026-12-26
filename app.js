(function () {
  const DATA = window.ITOGI_DATA;
  if (!DATA) return;

  const chapters = Array.from(document.querySelectorAll('.chapter'));
  const totalChapters = chapters.length;
  const sideRail = document.getElementById('side-rail');
  const hudCounter = document.getElementById('hud-counter');
  const hudBarFill = document.getElementById('hud-bar-fill');
  const hudChapterName = document.getElementById('hud-chapter-name');
  const glassCurtain = document.getElementById('glass-curtain');
  const toggleModeBtn = document.getElementById('toggle-mode');
  const toggleModeLbl = document.getElementById('toggle-mode-label');

  let currentIdx = 0;
  let logo2026 = null;
  let logo2030 = null;
  let userModePreference = window.innerWidth >= 960 ? 'deck' : 'scroll';
  let isTransitioning = false;
  let wheelLockUntil = 0;
  let wheelDeltaAcc = 0;
  let currentChartMode = 'stack';
  let currentQuoteIdx = 0;

  chapters.forEach((sec) => {
    const items = sec.querySelectorAll('.reveal-item');
    items.forEach((el, i) => {
      el.style.setProperty('--delay', `${i * 55}ms`);
    });
  });

  // Build Side Rail Dots
  chapters.forEach((sec, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `rail-dot ${idx === 0 ? 'is-active' : ''}`;
    btn.setAttribute('aria-label', `Глава ${idx}: ${sec.dataset.label}`);
    btn.innerHTML = `
      <span class="rail-dot-label">${String(idx).padStart(2, '0')} · ${sec.dataset.label}</span>
      <span class="rail-dot-pip"></span>
    `;
    btn.addEventListener('click', () => navigateTo(idx));
    sideRail.appendChild(btn);
  });

  function updateHud(idx) {
    const num = String(idx).padStart(2, '0');
    const maxNum = String(totalChapters - 1).padStart(2, '0');
    hudCounter.textContent = `[ ${num} / ${maxNum} ]`;
    hudBarFill.style.width = `${((idx + 1) / totalChapters) * 100}%`;
    hudChapterName.textContent = chapters[idx].dataset.label || '';

    const dots = sideRail.querySelectorAll('.rail-dot');
    dots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
  }

  function triggerCurtain(direction) {
    if (!document.body.classList.contains('fx-on')) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    glassCurtain.classList.remove('is-sweeping-down', 'is-sweeping-up');
    void glassCurtain.offsetWidth;
    glassCurtain.classList.add(direction > 0 ? 'is-sweeping-down' : 'is-sweeping-up');
  }

  function triggerChapterCounters(idx) {
    if (!window.ITOGI_FX || !window.ITOGI_FX.animateCount) return;
    const sec = chapters[idx];
    if (!sec || sec.dataset.counted === '1') return;
    const counters = sec.querySelectorAll('[data-count]');
    if (!counters.length) return;
    sec.dataset.counted = '1';
    counters.forEach((el) => {
      const target = Number(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      window.ITOGI_FX.animateCount(el, target, suffix);
    });
  }

  function navigateTo(targetIdx) {
    const clamped = Math.max(0, Math.min(totalChapters - 1, targetIdx));
    if (document.body.classList.contains('mode-scroll')) {
      chapters[clamped].scrollIntoView({ behavior: 'smooth', block: 'start' });
      currentIdx = clamped;
      updateHud(clamped);
      triggerChapterCounters(clamped);
      if (clamped === 0 && logo2026) logo2026.play();
      if (clamped === 8 && logo2030) logo2030.play();
      return;
    }

    if (clamped === currentIdx || isTransitioning) return;
    const dir = clamped > currentIdx ? 1 : -1;
    isTransitioning = true;
    triggerCurtain(dir);

    chapters.forEach((sec, i) => {
      sec.classList.remove('is-active', 'is-above');
      if (i < clamped) sec.classList.add('is-above');
    });

    chapters[clamped].scrollTop = 0;
    chapters[clamped].classList.add('is-active');
    currentIdx = clamped;
    updateHud(clamped);
    triggerChapterCounters(clamped);
    if (clamped === 0 && logo2026) logo2026.play();
    if (clamped === 8 && logo2030) logo2030.play();

    const scrambleEl = chapters[clamped].querySelector('[data-scramble]');
    if (scrambleEl && window.ITOGI_FX) {
      window.ITOGI_FX.scrambleElement(scrambleEl);
    }

    setTimeout(() => {
      isTransitioning = false;
    }, 520);
  }

  function applyLayoutMode(mode) {
    const effective = window.innerWidth < 960 ? 'scroll' : mode;
    document.body.classList.toggle('mode-deck', effective === 'deck');
    document.body.classList.toggle('mode-scroll', effective === 'scroll');
    toggleModeLbl.textContent = effective === 'deck' ? 'СЛАЙДЫ' : 'СКРОЛЛ';
    toggleModeBtn.setAttribute('aria-pressed', String(effective === 'deck'));

    if (effective === 'scroll') {
      chapters.forEach((c) => c.classList.remove('is-above', 'is-active'));
      chapters[currentIdx].scrollIntoView({ behavior: 'auto', block: 'start' });
    } else {
      chapters.forEach((c, i) => {
        c.classList.toggle('is-active', i === currentIdx);
        c.classList.toggle('is-above', i < currentIdx);
      });
    }
  }

  toggleModeBtn.addEventListener('click', () => {
    userModePreference = userModePreference === 'deck' ? 'scroll' : 'deck';
    applyLayoutMode(userModePreference);
  });

  window.addEventListener('resize', () => {
    applyLayoutMode(userModePreference);
  });

  document.getElementById('prev-slide').addEventListener('click', () => navigateTo(currentIdx - 1));
  document.getElementById('next-slide').addEventListener('click', () => navigateTo(currentIdx + 1));
  document.getElementById('start-deck').addEventListener('click', () => navigateTo(1));
  document.getElementById('brand-home').addEventListener('click', () => navigateTo(0));
  document.getElementById('back-to-top').addEventListener('click', () => navigateTo(0));
  document.getElementById('switch-scroll-btn').addEventListener('click', () => {
    userModePreference = 'scroll';
    applyLayoutMode('scroll');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  window.addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('mode-deck')) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      navigateTo(currentIdx + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      navigateTo(currentIdx - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      navigateTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      navigateTo(totalChapters - 1);
    }
  });

  window.addEventListener(
    'wheel',
    (e) => {
      if (!document.body.classList.contains('mode-deck')) return;
      const active = chapters[currentIdx];
      const canScrollInternal = active.scrollHeight > active.clientHeight + 4;
      if (canScrollInternal) {
        const atTop = active.scrollTop <= 2;
        const atBottom = active.scrollTop + active.clientHeight >= active.scrollHeight - 2;
        if ((e.deltaY > 0 && !atBottom) || (e.deltaY < 0 && !atTop)) {
          return;
        }
      }

      const now = Date.now();
      if (now < wheelLockUntil) return;
      wheelDeltaAcc += e.deltaY;
      if (Math.abs(wheelDeltaAcc) >= 48) {
        const dir = wheelDeltaAcc > 0 ? 1 : -1;
        wheelDeltaAcc = 0;
        wheelLockUntil = now + 580;
        navigateTo(currentIdx + dir);
      }
    },
    { passive: true }
  );

  let touchStartY = 0;
  window.addEventListener(
    'touchstart',
    (e) => {
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );
  window.addEventListener(
    'touchend',
    (e) => {
      if (!document.body.classList.contains('mode-deck')) return;
      const dy = touchStartY - e.changedTouches[0].clientY;
      if (Math.abs(dy) > 55) {
        navigateTo(currentIdx + (dy > 0 ? 1 : -1));
      }
    },
    { passive: true }
  );

  const io = new IntersectionObserver(
    (entries) => {
      if (!document.body.classList.contains('mode-scroll')) return;
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-inview');
          const idx = Number(entry.target.dataset.chapter);
          if (!Number.isNaN(idx)) {
            currentIdx = idx;
            updateHud(idx);
            triggerChapterCounters(idx);
            if (idx === 8 && logo2030 && !chapters[8].dataset.logoPlayed) {
              chapters[8].dataset.logoPlayed = '1';
              logo2030.play();
            }
          }
        }
      });
    },
    { threshold: 0.18 }
  );
  chapters.forEach((sec) => io.observe(sec));

  // ---------------- POPULATE CONTENT ---------------- //

  const s = DATA.summary;

  // 00: Cover Telemetry
  const tele = document.getElementById('cover-telemetry');
  const teleItems = [
    { count: s.totalPosts, suffix: '', lbl: 'ПОСТОВ ЗА ГОД (218 + 397)' },
    { count: s.totalWords, suffix: '', lbl: 'СЛОВ НАПИСАНО' },
    { count: s.totalReactions, suffix: '', lbl: 'РЕАКЦИЙ СОБРАНО' },
    { count: s.activeDaysCombined, suffix: ' / 342', lbl: 'АКТИВНЫХ ДНЕЙ' },
  ];
  tele.innerHTML = teleItems
    .map(
      (item, i) => `
      <div class="tele-cell stagger-child" style="--stagger-delay:${120 + i * 50}ms">
        <div class="tele-val" data-count="${item.count}" data-suffix="${item.suffix}">${item.count.toLocaleString('ru-RU')}${item.suffix}</div>
        <div class="tele-lbl mono">${item.lbl}</div>
      </div>
    `
    )
    .join('');

  // 01: Channel Duet & Monthly Chart
  const duet = document.getElementById('channel-duet');
  duet.innerHTML = `
    <div class="ch-card stagger-child" style="--stagger-delay:60ms">
      <div class="ch-card-head">
        <span class="ch-badge"><span class="swatch"></span>viwace</span>
        <span class="mono muted">ОСНОВА · 2025→2026</span>
      </div>
      <div class="ch-metrics">
        <div><div class="m-val" data-count="${s.viwacePosts}">${s.viwacePosts}</div><div class="m-lbl mono">постов в 2026</div></div>
        <div><div class="m-val" data-count="${s.viwaceReactions}">${s.viwaceReactions}</div><div class="m-lbl mono">реакций</div></div>
        <div><div class="m-val">${DATA.media.viwace.photo || 0}</div><div class="m-lbl mono">фото / работ</div></div>
        <div><div class="m-val">${s.viwaceNightPct}%</div><div class="m-lbl mono">после 22:00</div></div>
      </div>
    </div>
    <div class="ch-card is-vitxt-card stagger-child" style="--stagger-delay:120ms">
      <div class="ch-card-head">
        <span class="ch-badge"><span class="swatch hatch"></span>vi.txt</span>
        <span class="mono muted">ДНЕВНИК · С 10.01</span>
      </div>
      <div class="ch-metrics">
        <div><div class="m-val" data-count="${s.vitxtPosts}">${s.vitxtPosts}</div><div class="m-lbl mono">постов за год</div></div>
        <div><div class="m-val" data-count="${s.vitxtReactions}">${s.vitxtReactions}</div><div class="m-lbl mono">реакций</div></div>
        <div><div class="m-val">${DATA.media.vitxt.text || 0}</div><div class="m-lbl mono">текстов</div></div>
        <div><div class="m-val">${s.vitxtNightPct}%</div><div class="m-lbl mono">после 22:00</div></div>
      </div>
    </div>
  `;

  const monthlyHost = document.getElementById('monthly-chart');
  const monthlyReadout = document.getElementById('monthly-hover-readout');
  window.ITOGI_CHARTS.renderMonthlyChart(monthlyHost, DATA, currentChartMode, monthlyReadout);

  document.querySelectorAll('[data-chart-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-chart-mode]').forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      currentChartMode = btn.dataset.chartMode;
      window.ITOGI_CHARTS.renderMonthlyChart(monthlyHost, DATA, currentChartMode, monthlyReadout);
    });
  });

  // 02: Timeline
  const timelineGrid = document.getElementById('timeline-grid');
  function renderTimeline(qFilter) {
    const items = qFilter === 'ALL' ? DATA.timeline : DATA.timeline.filter((i) => i.q === qFilter);
    timelineGrid.innerHTML = items
      .map((item, i) => {
        const tagClass = item.ch === 'vi.txt' ? 'is-vitxt' : item.ch === 'both' ? 'is-both' : '';
        const tagText = item.ch === 'both' ? 'viwace + vi.txt' : item.ch;
        return `
          <article class="tl-card stagger-child" style="--stagger-delay:${i * 28}ms">
            <div class="tl-top">
              <span class="mono" style="color:var(--ink);font-weight:600;">${item.date} · ${item.q}</span>
              <span class="ch-tag mono ${tagClass}">${tagText}</span>
            </div>
            <h3 class="tl-title">${item.title}</h3>
            <p class="tl-desc">${item.desc}</p>
          </article>
        `;
      })
      .join('');
  }
  renderTimeline('ALL');

  document.querySelectorAll('#timeline-filters .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#timeline-filters .seg-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      renderTimeline(btn.dataset.q);
    });
  });

  // 03: Hourly Clock & Year Matrix
  window.ITOGI_CHARTS.renderHourlyClock(
    document.getElementById('hourly-clock'),
    document.getElementById('weekday-strip'),
    DATA,
    document.getElementById('hourly-readout')
  );
  window.ITOGI_CHARTS.renderYearMatrix(
    document.getElementById('year-matrix'),
    document.getElementById('matrix-stats'),
    DATA,
    document.getElementById('matrix-readout')
  );

  // 04: Identity Evolution
  const idRail = document.getElementById('identity-rail');
  const idEra = document.getElementById('id-era-badge');
  const idDate = document.getElementById('id-date-badge');
  const idWord = document.getElementById('id-wordmark');
  const idNote = document.getElementById('id-note');

  let activeIdentityIdx = DATA.identity.viwace.length - 1;
  function selectIdentity(idx) {
    activeIdentityIdx = idx;
    const item = DATA.identity.viwace[idx];
    idEra.textContent = `${item.idx} // ${item.era}`;
    idDate.textContent = item.date;
    idWord.textContent = item.name;
    idNote.textContent = item.note;
    idRail.querySelectorAll('.id-chip').forEach((chip, i) => {
      chip.classList.toggle('is-active', i === idx);
      chip.setAttribute('aria-selected', String(i === idx));
    });
  }

  idRail.innerHTML = DATA.identity.viwace
    .map(
      (item, i) => `
      <button type="button" class="id-chip stagger-child" style="--stagger-delay:${i * 32}ms" role="option" data-id-idx="${i}">
        <span class="mono muted" style="font-size:10px;">${item.idx} · ${item.date.slice(0, 7)}</span>
        <span class="id-chip-name">${item.name}</span>
      </button>
    `
    )
    .join('');

  idRail.querySelectorAll('.id-chip').forEach((btn) => {
    btn.addEventListener('click', () => selectIdentity(Number(btn.dataset.idIdx)));
  });
  selectIdentity(activeIdentityIdx);

  document.getElementById('vitxt-branch').innerHTML = DATA.identity.vitxt
    .map(
      (b, i) => `
      <div class="branch-card stagger-child" style="--stagger-delay:${180 + i * 45}ms">
        <div class="mono muted" style="font-size:10.5px;margin-bottom:4px;">vi.txt // ${b.idx} · ${b.date}</div>
        <strong style="display:block;margin-bottom:3px;font-family:var(--font-display);font-size:15px;">${b.name}</strong>
        <span class="muted">${b.note}</span>
      </div>
    `
    )
    .join('');

  // 05: Releases & Bayer Pixel Art
  const relGrid = document.getElementById('releases-grid');
  relGrid.innerHTML = DATA.releases
    .map(
      (rel, i) => `
      <article class="release-card stagger-child" style="--stagger-delay:${i * 45}ms" tabindex="0">
        <div class="release-canvas-wrap">
          <canvas class="pixel-art-canvas" data-pixel-mode="${rel.mode}" aria-hidden="true"></canvas>
        </div>
        <div class="release-body">
          <div class="release-top mono">
            <span>${rel.tag}</span>
            <span>${rel.date}</span>
          </div>
          <h3 class="release-title">${rel.title}</h3>
          <p class="release-desc">${rel.desc}</p>
          <div class="release-foot mono">
            <strong>${rel.metric}</strong>
            <span class="muted">${rel.link}</span>
          </div>
        </div>
      </article>
    `
    )
    .join('');

  if (window.ITOGI_FX) {
    relGrid.querySelectorAll('.release-card').forEach((card) => {
      const cvs = card.querySelector('.pixel-art-canvas');
      new window.ITOGI_FX.PixelArtwork(cvs, cvs.dataset.pixelMode, card);
    });
  }

  // 06: Anatomy
  window.ITOGI_CHARTS.renderAnatomy(
    document.getElementById('media-breakdown'),
    document.getElementById('reaction-dna'),
    document.getElementById('top-posts-list'),
    document.getElementById('lexicon-ascii'),
    DATA
  );

  // 07: Facts & Quotes
  document.getElementById('facts-grid').innerHTML = DATA.facts
    .map(
      (f, i) => `
      <article class="fact-card prism-hover stagger-child" style="--stagger-delay:${i * 38}ms">
        <div class="mono muted" style="font-size:10px;">${f.code}</div>
        <h3 class="fact-title">${f.title}</h3>
        <div class="fact-stat">${f.stat}</div>
        <p class="fact-text">${f.text}</p>
      </article>
    `
    )
    .join('');

  const qText = document.getElementById('quote-text');
  const qChannel = document.getElementById('quote-channel');
  const qDate = document.getElementById('quote-date');
  const qContext = document.getElementById('quote-context');
  const qCounter = document.getElementById('quote-counter');

  function renderQuote(idx) {
    const list = DATA.quotes;
    currentQuoteIdx = (idx + list.length) % list.length;
    const q = list[currentQuoteIdx];
    qText.style.opacity = '0';
    setTimeout(() => {
      qText.textContent = `«${q.quote}»`;
      qChannel.textContent = `[${q.channel}]`;
      qDate.textContent = q.date;
      qContext.textContent = q.context;
      qCounter.textContent = `${currentQuoteIdx + 1} / ${list.length}`;
      qText.style.opacity = '1';
    }, 110);
  }
  renderQuote(0);
  document.getElementById('quote-prev').addEventListener('click', () => renderQuote(currentQuoteIdx - 1));
  document.getElementById('quote-next').addEventListener('click', () => renderQuote(currentQuoteIdx + 1));

  // 08: Countdown to 2030-01-01
  const cdEl = document.getElementById('countdown-2030');
  const target2030 = new Date('2030-01-01T00:00:00Z').getTime();
  function updateCountdown() {
    const diff = Math.max(0, target2030 - Date.now());
    const days = Math.floor(diff / 86400000);
    const hrs = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    cdEl.textContent = `${days} дн · ${String(hrs).padStart(2, '0')} ч · ${String(mins).padStart(2, '0')} м · ${String(secs).padStart(2, '0')} с`;
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);

  // Initialize Monochrome ASCII Fields & Gradual Pixel Logo Assembly
  if (window.ITOGI_FX) {
    new window.ITOGI_FX.AsciiField(document.getElementById('ascii-cover'), document.getElementById('chapter-0')).start();
    new window.ITOGI_FX.AsciiField(document.getElementById('ascii-finale'), document.getElementById('chapter-8')).start();

    logo2026 = new window.ITOGI_FX.PixelLogoAssembler(
      document.getElementById('pixel-logo-2026'),
      document.querySelector('.cover-title-visual'),
      '2026'
    );
    logo2030 = new window.ITOGI_FX.PixelLogoAssembler(
      document.getElementById('pixel-logo-2030'),
      document.querySelector('.finale-year'),
      '2030'
    );
  }

  applyLayoutMode(userModePreference);
  updateHud(0);
  triggerChapterCounters(0);
})();
