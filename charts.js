(function () {
  function renderMonthlyChart(host, data, mode, readoutEl) {
    const { labels, fullLabels, viwace, vitxt, combined } = data.monthly;
    const maxComb = Math.max(...combined, 1);
    const maxSingle = Math.max(...viwace, ...vitxt, 1);

    if (mode === 'ascii') {
      const pre = document.createElement('pre');
      pre.className = 'ascii-chart-pre';
      const lines = [];
      lines.push('МЕСЯЦ  | viwace (#) + vi.txt (+)                              | ВСЕГО');
      lines.push('-------+------------------------------------------------------+------');
      labels.forEach((lbl, i) => {
        const vBar = '#'.repeat(Math.round((viwace[i] / maxComb) * 44));
        const tBar = '+'.repeat(Math.round((vitxt[i] / maxComb) * 44));
        const bar = (vBar + tBar).padEnd(48, '.');
        lines.push(
          `${lbl}    | ${bar} | ${String(combined[i]).padStart(3, ' ')} (${viwace[i]}+${vitxt[i]})`
        );
      });
      pre.textContent = lines.join('\n');
      host.innerHTML = '';
      host.appendChild(pre);
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'monthly-bars';

    labels.forEach((lbl, i) => {
      const col = document.createElement('div');
      col.className = 'm-col';
      col.tabIndex = 0;

      const num = document.createElement('span');
      num.className = 'm-col-num';
      num.textContent = combined[i];

      const stackWrap = document.createElement('div');
      stackWrap.className = 'm-stack-wrap';

      if (mode === 'compare') {
        const bV = document.createElement('div');
        bV.className = 'm-pair-bar is-v';
        bV.style.height = `${Math.max(2, (viwace[i] / maxSingle) * 100)}%`;
        bV.style.setProperty('--bar-delay', `${i * 28}ms`);

        const bT = document.createElement('div');
        bT.className = 'm-pair-bar is-t';
        bT.style.height = `${Math.max(2, (vitxt[i] / maxSingle) * 100)}%`;
        bT.style.setProperty('--bar-delay', `${i * 28 + 30}ms`);

        stackWrap.appendChild(bV);
        stackWrap.appendChild(bT);
      } else {
        const stackCol = document.createElement('div');
        stackCol.className = 'm-stack-col';
        stackCol.style.height = `${Math.max(3, (combined[i] / maxComb) * 100)}%`;
        stackCol.style.setProperty('--bar-delay', `${i * 28}ms`);

        const segV = document.createElement('div');
        segV.className = 'm-seg-v';
        const pctV = combined[i] > 0 ? (viwace[i] / combined[i]) * 100 : 0;
        segV.style.height = `${pctV}%`;

        const segT = document.createElement('div');
        segT.className = 'm-seg-t';
        const pctT = combined[i] > 0 ? (vitxt[i] / combined[i]) * 100 : 0;
        segT.style.height = `${pctT}%`;

        stackCol.appendChild(segV);
        stackCol.appendChild(segT);
        stackWrap.appendChild(stackCol);
      }

      const labelEl = document.createElement('span');
      labelEl.className = 'm-col-lbl';
      labelEl.textContent = lbl;

      const announce = () => {
        if (readoutEl) {
          readoutEl.textContent = `${fullLabels[i]}: ${combined[i]} всего (viwace ${viwace[i]} · vi.txt ${vitxt[i]})`;
        }
      };
      col.addEventListener('pointerenter', announce);
      col.addEventListener('focus', announce);

      col.appendChild(num);
      col.appendChild(stackWrap);
      col.appendChild(labelEl);
      wrap.appendChild(col);
    });

    host.innerHTML = '';
    host.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('is-ready'));
  }

  function renderHourlyClock(host, weekdayHost, data, readoutEl) {
    const combined = data.hourly.combined;
    const viwace = data.hourly.viwace;
    const vitxt = data.hourly.vitxt;
    const maxVal = Math.max(...combined, 1);

    const size = 290;
    const cx = size / 2;
    const cy = size / 2;
    const innerR = 44;
    const maxBarLen = 62;

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('class', 'clock-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Суточная диаграмма публикаций по часам');

    [innerR, innerR + maxBarLen * 0.5, innerR + maxBarLen].forEach((r) => {
      const c = document.createElementNS(svgNS, 'circle');
      c.setAttribute('cx', cx);
      c.setAttribute('cy', cy);
      c.setAttribute('r', r);
      c.setAttribute('fill', 'none');
      c.setAttribute('stroke', 'rgba(11,11,13,0.11)');
      c.setAttribute('stroke-width', '1');
      svg.appendChild(c);
    });

    // Night arc (22:00 to 05:59) in monochrome dashed line
    const nightStartAngle = ((22 / 24) * 360 - 90) * (Math.PI / 180);
    const nightEndAngle = (((24 + 6) / 24) * 360 - 90) * (Math.PI / 180);
    const arcR = innerR + maxBarLen + 8;
    const x1 = cx + Math.cos(nightStartAngle) * arcR;
    const y1 = cy + Math.sin(nightStartAngle) * arcR;
    const x2 = cx + Math.cos(nightEndAngle) * arcR;
    const y2 = cy + Math.sin(nightEndAngle) * arcR;
    const nightArc = document.createElementNS(svgNS, 'path');
    nightArc.setAttribute('d', `M ${x1} ${y1} A ${arcR} ${arcR} 0 0 1 ${x2} ${y2}`);
    nightArc.setAttribute('fill', 'none');
    nightArc.setAttribute('stroke', '#0b0b0d');
    nightArc.setAttribute('stroke-width', '1.75');
    nightArc.setAttribute('stroke-dasharray', '3 3');
    svg.appendChild(nightArc);

    for (let h = 0; h < 24; h++) {
      const angle = ((h / 24) * 360 - 90) * (Math.PI / 180);
      const val = combined[h];
      const len = Math.max(4, (val / maxVal) * maxBarLen);
      const bx1 = cx + Math.cos(angle) * innerR;
      const by1 = cy + Math.sin(angle) * innerR;
      const bx2 = cx + Math.cos(angle) * (innerR + len);
      const by2 = cy + Math.sin(angle) * (innerR + len);

      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', bx1.toFixed(1));
      line.setAttribute('y1', by1.toFixed(1));
      line.setAttribute('x2', bx2.toFixed(1));
      line.setAttribute('y2', by2.toFixed(1));
      line.setAttribute('stroke', h === 2 ? '#0b0b0d' : val >= 30 ? '#3a3a42' : 'rgba(11,11,13,0.34)');
      line.setAttribute('stroke-width', h === 2 ? '7' : '5');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('class', 'clock-bar');

      const updateHour = () => {
        const hh = String(h).padStart(2, '0');
        if (readoutEl) {
          readoutEl.textContent = `${hh}:00 — ${val} постов (viwace ${viwace[h]} · vi.txt ${vitxt[h]})`;
        }
      };
      line.addEventListener('pointerenter', updateHour);
      svg.appendChild(line);

      if (h % 6 === 0 || h === 2) {
        const lx = cx + Math.cos(angle) * (innerR + maxBarLen + 20);
        const ly = cy + Math.sin(angle) * (innerR + maxBarLen + 20);
        const txt = document.createElementNS(svgNS, 'text');
        txt.setAttribute('x', lx.toFixed(1));
        txt.setAttribute('y', (ly + 3).toFixed(1));
        txt.setAttribute('text-anchor', 'middle');
        txt.setAttribute('font-family', '"JetBrains Mono", monospace');
        txt.setAttribute('font-size', h === 2 ? '10.5' : '9');
        txt.setAttribute('font-weight', h === 2 ? '700' : '400');
        txt.setAttribute('fill', h === 2 ? '#0b0b0d' : '#62626a');
        txt.textContent = String(h).padStart(2, '0');
        svg.appendChild(txt);
      }
    }

    const centerVal = document.createElementNS(svgNS, 'text');
    centerVal.setAttribute('x', cx);
    centerVal.setAttribute('y', cy - 2);
    centerVal.setAttribute('text-anchor', 'middle');
    centerVal.setAttribute('font-family', '"Pixelify Sans", monospace');
    centerVal.setAttribute('font-size', '22');
    centerVal.setAttribute('font-weight', '700');
    centerVal.setAttribute('fill', '#0b0b0d');
    centerVal.textContent = `${data.summary.nightPct}%`;
    svg.appendChild(centerVal);

    const centerSub = document.createElementNS(svgNS, 'text');
    centerSub.setAttribute('x', cx);
    centerSub.setAttribute('y', cy + 14);
    centerSub.setAttribute('text-anchor', 'middle');
    centerSub.setAttribute('font-family', '"JetBrains Mono", monospace');
    centerSub.setAttribute('font-size', '8.5');
    centerSub.setAttribute('fill', '#62626a');
    centerSub.textContent = 'НОЧЬ 22–06';
    svg.appendChild(centerSub);

    host.innerHTML = '';
    host.appendChild(svg);

    // Weekdays
    const wdMax = Math.max(...data.weekdays.combined, 1);
    weekdayHost.innerHTML = '';
    data.weekdays.labels.forEach((lbl, i) => {
      const val = data.weekdays.combined[i];
      const cell = document.createElement('div');
      cell.className = 'wd-cell';
      const isWeekend = i >= 5;
      cell.innerHTML = `
        <span class="mono" style="font-size:10px;color:${isWeekend ? 'var(--ink)' : 'var(--ink-muted)'};font-weight:${isWeekend ? '600' : '400'}">${val}</span>
        <div class="wd-track">
          <div class="wd-fill ${isWeekend ? 'is-weekend' : ''}" style="height:${Math.max(12, (val / wdMax) * 100)}%;--bar-delay:${i * 40}ms"></div>
        </div>
        <span class="mono" style="font-size:10px;color:var(--ink-muted)">${lbl}</span>
      `;
      weekdayHost.appendChild(cell);
    });
  }

  function renderYearMatrix(host, statsEl, data, readoutEl) {
    const grid = document.createElement('div');
    grid.className = 'matrix-grid';

    const firstDay = new Date(2026, 0, 1);
    const jsDay = firstDay.getDay();
    const monOffset = (jsDay + 6) % 7;
    for (let p = 0; p < monOffset; p++) {
      const empty = document.createElement('span');
      empty.style.width = '11px';
      empty.style.height = '11px';
      grid.appendChild(empty);
    }

    data.daily.forEach((item) => {
      const cell = document.createElement('span');
      let lvl = 0;
      if (item.total === 1) lvl = 1;
      else if (item.total >= 2 && item.total <= 3) lvl = 2;
      else if (item.total >= 4 && item.total <= 7) lvl = 3;
      else if (item.total >= 8) lvl = 4;

      cell.className = `mx-cell lvl-${lvl}`;
      cell.title = `${item.d}: ${item.total} (viwace ${item.v}, vi.txt ${item.t})`;
      cell.addEventListener('pointerenter', () => {
        if (readoutEl) {
          readoutEl.textContent = `${item.d}: ${item.total} постов (viwace ${item.v} · vi.txt ${item.t})`;
        }
      });
      grid.appendChild(cell);
    });

    host.innerHTML = '';
    host.appendChild(grid);

    const s = data.summary;
    statsEl.innerHTML = `
      <span>Стрик: <strong style="color:var(--ink)">${s.maxStreak} дн.</strong> (${s.maxStreakStart.slice(5)}..${s.maxStreakEnd.slice(5)})</span>
      <span>Тишина: <strong style="color:var(--ink)">${s.maxGapSilentDays} дн.</strong></span>
      <span>Рекорд дня: <strong style="color:var(--ink)">49</strong> (10.01)</span>
    `;
  }

  function renderAnatomy(mediaEl, reactEl, topEl, lexEl, data) {
    const mc = data.media.combined;
    const total = data.summary.totalPosts;
    const rows = [
      { key: 'text', label: 'Текстовые посты', count: mc.text || 0, color: '#0b0b0d' },
      { key: 'photo', label: 'Фото / графика', count: mc.photo || 0, color: '#52525b' },
      { key: 'audio', label: 'Аудио / треки', count: mc.audio || 0, color: '#8a8a93' },
      { key: 'gif', label: 'GIF / анимации', count: mc.gif || 0, color: '#bcbcc4' },
      {
        key: 'other',
        label: 'Видео, кружки, голос, стикеры',
        count: (mc.video || 0) + (mc.voice || 0) + (mc.circle || 0) + (mc.sticker || 0),
        color: '#e4e4e7',
      },
    ];

    const segBar = document.createElement('div');
    segBar.className = 'seg-bar';
    rows.forEach((r) => {
      const seg = document.createElement('div');
      seg.style.width = `${(r.count / total) * 100}%`;
      seg.style.background = r.color;
      seg.title = `${r.label}: ${r.count}`;
      segBar.appendChild(seg);
    });

    mediaEl.innerHTML = '';
    mediaEl.appendChild(segBar);

    rows.forEach((r) => {
      const pct = ((r.count / total) * 100).toFixed(1);
      const row = document.createElement('div');
      row.className = 'media-row';
      row.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:7px;">
          <span style="width:8px;height:8px;border-radius:2px;background:${r.color};border:1px solid rgba(11,11,13,0.18);display:inline-block;"></span>
          <span>${r.label}</span>
        </span>
        <span class="mono"><strong>${r.count}</strong> <span class="muted">(${pct}%)</span></span>
      `;
      mediaEl.appendChild(row);
    });

    const rx = data.reactions;
    reactEl.innerHTML = `
      <div class="react-pills">
        <span class="react-pill mono">viwace: <strong>${rx.viwaceCustom}</strong> кастом</span>
        <span class="react-pill mono">звёзды TG: <strong>${rx.viwacePaid}</strong></span>
        ${rx.vitxtTop
          .map((e) => `<span class="react-pill mono">${e.emoji} <strong>${e.count}</strong></span>`)
          .join('')}
      </div>
    `;

    topEl.innerHTML = '';
    data.topPosts.slice(0, 7).forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'top-post-row';
      row.innerHTML = `
        <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          <span class="mono muted">${String(idx + 1).padStart(2, '0')}</span>
          <strong style="margin-left:6px;">${p.title}</strong>
          <span class="mono muted" style="font-size:10.5px;margin-left:4px;">[${p.channel}]</span>
        </span>
        <span class="mono" style="color:var(--ink);font-weight:600;white-space:nowrap;">★ ${p.reactions}</span>
      `;
      topEl.appendChild(row);
    });

    const maxLex = Math.max(...data.lexicon.map((l) => l.count), 1);
    lexEl.innerHTML = '';
    data.lexicon.slice(0, 9).forEach((l) => {
      const blocks = '#'.repeat(Math.max(2, Math.round((l.count / maxLex) * 12)));
      const row = document.createElement('div');
      row.className = 'lex-row';
      row.innerHTML = `
        <span class="mono">${l.word}</span>
        <span style="display:inline-flex;align-items:center;gap:8px;">
          <span class="lex-ascii-bar">${blocks}</span>
          <span class="mono muted" style="min-width:22px;text-align:right;">${l.count}</span>
        </span>
      `;
      lexEl.appendChild(row);
    });
  }

  window.ITOGI_CHARTS = {
    renderMonthlyChart,
    renderHourlyClock,
    renderYearMatrix,
    renderAnatomy,
  };
})();
