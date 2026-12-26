(function () {
  const pad = n => String(n).padStart(2, '0');
  const date = iso => iso.slice(5).split('-').reverse().join('.');
  const peak = values => values.indexOf(Math.max(...values));
  const percent = value => value.toLocaleString('ru', { maximumFractionDigits: 1 }) + '%';

  function add(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text !== undefined) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    parent.appendChild(el);
    return el;
  }

  function detail(title, series, i) {
    return `${title} · ${series.combined[i]} · sivelure\u00a0${series.viwace[i]} · n.s.\u00a0${series.vitxt[i]}`;
  }

  // Each chart takes one Tab stop. Arrow keys move within it, including by week.
  function picker(items, initial, announce, stride = 1) {
    let current;
    function select(i) {
      if (current !== undefined) {
        items[current].tabIndex = -1;
        items[current].setAttribute('aria-pressed', 'false');
      }
      current = Math.max(0, Math.min(items.length - 1, i));
      const item = items[current];
      item.tabIndex = 0;
      item.setAttribute('aria-pressed', 'true');
      announce(current, item.getAttribute('aria-label'));
    }
    items.forEach((item, i) => {
      item.tabIndex = -1;
      item.setAttribute('aria-pressed', 'false');
      item.onpointerenter = e => {
        if (e.pointerType === 'mouse' && !items.includes(document.activeElement)) select(i);
      };
      item.onfocus = item.onclick = () => select(i);
      item.onkeydown = e => {
        const next = {
          ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - stride, ArrowDown: i + stride,
          Home: 0, End: items.length - 1, Enter: i, ' ': i,
        }[e.key];
        if (!Number.isInteger(next)) return;
        e.preventDefault();
        e.stopPropagation();
        items[Math.max(0, Math.min(items.length - 1, next))].focus();
        if (next === i) select(i);
      };
    });
    select(initial);
    return offset => select(current + offset);
  }

  function renderMonthlyChart(host, data, mode, readoutEl) {
    const m = data.monthly;
    const compare = mode === 'compare';
    const ascii = mode === 'ascii';
    const max = Math.max(1, ...(compare ? [...m.viwace, ...m.vitxt] : m.combined));
    const best = peak(m.combined);
    host.replaceChildren();
    const grid = add(host, 'div', 'monthly-bars mode-' + mode);
    const bars = m.labels.map((label, i) => {
      const col = add(grid, 'button', 'm-col' + (best === i ? ' is-peak' : ''));
      col.setAttribute('aria-label', detail(m.fullLabels[i], m, i));
      col.style.setProperty('--delay', (i % 4) * 30 + 'ms');
      if (ascii) {
        add(col, 'span', 'm-label', label);
        const track = add(col, 'span', 'm-print');
        track.setAttribute('aria-hidden', 'true');
        const count = Math.round(26 * m.combined[i] / max);
        const a = Math.round(26 * m.viwace[i] / max);
        add(track, 'b', '', '#'.repeat(a));
        add(track, 'span', '', '+'.repeat(count - a));
        add(track, 'i', '', '.'.repeat(26 - count));
        add(col, 'strong', 'm-count', m.combined[i]);
      } else {
        add(col, 'strong', 'm-count', m.combined[i]);
        const plot = add(col, 'span', 'm-plot');
        const stack = add(plot, 'span', 'm-stack');
        add(stack, 'span', 'm-v').style.height = 100 * m.viwace[i] / max + '%';
        add(stack, 'span', 'm-t').style.height = 100 * m.vitxt[i] / max + '%';
        add(col, 'span', 'm-label', label);
      }
      return col;
    });
    const key = add(host, 'div', 'm-key');
    add(key, 'i', ascii ? '' : 'm-v', ascii ? '#' : '');
    key.append('sivelure');
    add(key, 'i', ascii ? '' : 'm-t', ascii ? '+' : '');
    key.append('n.s.');
    picker(bars, Number(host.dataset.month ?? best), (i, text) => {
      host.dataset.month = i;
      if (readoutEl) readoutEl.textContent = text;
    });
  }

  function renderHourlyClock(host, weekdayHost, data, readoutEl) {
    const hours = data.hourly, days = data.weekdays;
    const max = Math.max(1, ...hours.combined);
    const best = peak(hours.combined);
    // The full 15° sector is selectable, even for an hour with no posts.
    const wedge = 'M-7.7 -58.5 L-20.9 -158.6 A160 160 0 0 1 20.9 -158.6 L7.7 -58.5 A59 59 0 0 0 -7.7 -58.5 Z';
    host.innerHTML = `<svg class="clock-svg" viewBox="-162 -162 324 324" role="group" aria-label="Посты по часам">
      <circle class="dial-ring" r="60"/><circle class="dial-ring" r="93"/><circle class="dial-ring" r="126"/>
      <text class="dial-percent" y="2">${percent(data.summary.nightPct)}</text>
      <text class="dial-sub" y="22">22–06 ч</text>
      ${hours.combined.map((value, h) => {
        const angle = h * 15, length = 65 * value / max;
        const night = h >= 22 || h < 6;
        return `<g role="button" class="dial-hour${night ? ' is-night' : ''}${h === best ? ' is-peak' : ''}" transform="rotate(${angle})">
          <path class="dial-hit" d="${wedge}"/>
          <path class="dial-tick" d="M-16.5 -132 A133 133 0 0 1 16.5 -132"/>
          <rect class="clock-bar" x="-6" width="12" y="${-61-length}" height="${length}"/>
          ${h % 2 === 0 ? `<text transform="translate(0 -149) rotate(${-angle})" y="4">${pad(h)}</text>` : ''}
        </g>`;
      }).join('')}
    </svg>`;
    const wedges = Array.from(host.querySelectorAll('.dial-hour'));
    wedges.forEach((el, h) => el.setAttribute('aria-label', detail(pad(h) + ':00', hours, h)));
    weekdayHost.replaceChildren();
    const maxDay = Math.max(...days.combined, 1);
    const cells = days.labels.map((label, i) => {
      const value = days.combined[i];
      const cell = add(weekdayHost, 'button', 'wd-cell' + (value === maxDay ? ' is-peak' : ''));
      cell.setAttribute('aria-label', detail(label, days, i));
      add(cell, 'strong', '', value);
      const fill = add(add(cell, 'span', 'wd-track'), 'span', 'wd-fill');
      fill.style.height = 100 * value / maxDay + '%';
      add(cell, 'span', 'm-label', label);
      return cell;
    });
    function report(source, i) {
      host.classList.toggle('is-current', source === hours);
      weekdayHost.classList.toggle('is-current', source === days);
      if (!readoutEl) return;
      // Keep the columns aligned while moving between hours and weekdays.
      const field = (value, width) => String(value).padStart(width, '\u2007');
      const label = source === hours ? pad(i) + ':00' : days.labels[i].padEnd(5, '\u2007');
      readoutEl.textContent = `${label} · ${field(source.combined[i],3)} · sivelure ${field(source.viwace[i],2)} · n.s. ${field(source.vitxt[i],3)}`;
    }
    picker(cells, peak(days.combined), i => report(days, i));
    picker(wedges, best, i => report(hours, i));
  }

  function renderYearMatrix(host, statsEl, data, readoutEl) {
    const s = data.summary;
    host.replaceChildren();
    const grid = add(host, 'div', 'matrix-grid');
    const months = data.monthly.labels.map((label, i) => {
      const group = add(grid, 'div', 'mx-month');
      group.style.setProperty('--delay', (i % 4) * 30 + 'ms');
      add(group, 'span', 'mx-label', label);
      return add(group, 'div', 'mx-days');
    });
    const cells = data.daily.map(({ d, total, v, t }) => {
      const level = total === null ? 'na' : total >= 8 ? 4 : total >= 4 ? 3 : total >= 2 ? 2 : total;
      const group = months[Number(d.slice(5, 7)) - 1];
      const partial = total !== null && (v === null || t === null);
      const cell = add(group, 'button', 'mx-cell lvl-' + level + (partial ? ' mx-partial' : ''));
      if (d.endsWith('-01')) cell.style.gridColumnStart = (new Date(d).getUTCDay() + 6) % 7 + 1;
      const values = total === null ? 'нет данных' : `${total} · sivelure\u00a0${v ?? '—'} · n.s.\u00a0${t ?? '—'}`;
      cell.setAttribute('aria-label', date(d) + ' · ' + values + (partial ? ' · неполный день' : ''));
      return cell;
    });
    const foot = add(host, 'div', 'mx-foot');
    const legend = add(foot, 'div', 'mx-legend');
    ['0', '1', '2–3', '4–7', '8+', 'нет данных'].forEach((label, i) => {
      const item = add(legend, 'span', '');
      add(item, 'i', 'lvl-' + (i === 5 ? 'na' : i));
      item.append(label);
    });
    const nav = add(foot, 'div', 'mx-nav');
    const prev = add(nav, 'button', '', '←');
    const selected = add(nav, 'span', '');
    const next = add(nav, 'button', '', '→');
    readoutEl?.setAttribute('aria-live', 'polite');
    readoutEl?.setAttribute('aria-atomic', 'true');
    prev.setAttribute('aria-label', 'Предыдущий день');
    next.setAttribute('aria-label', 'Следующий день');
    const step = picker(cells, peak(data.daily.map(d => d.total)), (i, text) => {
      if (readoutEl) readoutEl.textContent = text;
      selected.textContent = date(data.daily[i].d);
      prev.disabled = i === 0;
      next.disabled = i === cells.length - 1;
    }, 7);
    prev.onclick = () => step(-1);
    next.onclick = () => step(1);
    statsEl.replaceChildren();
    for (const [name, value, info] of [
      ['Рекорд дня', s.peakDayCount, date(s.peakDayDate)],
      ['Дней подряд', s.maxStreak, date(s.maxStreakStart) + ' – ' + date(s.maxStreakEnd)],
      ['Тишина', s.maxGapSilentDays, 'дней без постов'],
    ]) {
      const stat = add(statsEl, 'div', 'mx-stat');
      add(stat, 'span', '', name);
      add(stat, 'strong', '', value);
      add(stat, 'span', '', info);
    }
  }

  function renderAnatomy(mediaEl, reactEl, topEl, lexEl, data) {
    const labels = { text: 'Текст', photo: 'Фото', audio: 'Аудио', gif: 'GIF', video: 'Видео',
      voice: 'Голосовые', circle: 'Кружки', sticker: 'Стикеры' };
    mediaEl.replaceChildren();
    const strip = add(mediaEl, 'div', 'media-strip');
    const formats = Object.entries(data.media.combined).sort((a, b) => b[1] - a[1]);
    formats.forEach(([key, value], i) => {
      const color = 'hsl(0 0% ' + (5 + i * 11) + '%)';
      const segment = add(strip, 'span', '');
      segment.style.flex = value;
      segment.style.background = color;
      const row = add(mediaEl, 'div', 'format-row');
      add(row, 'i', '').style.background = color;
      add(row, 'span', '', labels[key] || key);
      add(row, 'strong', '', value);
      add(row, 'span', 'format-percent', percent(100 * value / data.summary.totalPosts));
    });
    const rx = data.reactions;
    reactEl.replaceChildren();
    const custom = add(reactEl, 'div', 'reaction-line');
    add(custom, 'b', '', 'sivelure');
    add(custom, 'span', '', 'Свои эмодзи · ' + rx.viwaceCustom);
    add(custom, 'span', '', '★ ' + rx.viwacePaid);
    const popular = add(reactEl, 'div', 'reaction-line');
    add(popular, 'b', '', 'n.s.');
    for (const { emoji, count } of rx.vitxtTop) {
      const item = add(popular, 'span', '');
      add(item, 'span', 'rx-emoji', emoji);
      item.append(' ' + count);
    }
    const rest = add(reactEl, 'details', 'more-emoji');
    add(rest, 'summary', '', 'Ещё ' + rx.vitxtOther.length + ' эмодзи');
    const extras = add(rest, 'div', 'reaction-line');
    for (const { emoji, count } of rx.vitxtOther) {
      const item = add(extras, 'span', '');
      add(item, 'span', 'rx-emoji', emoji);
      item.append(' ' + count);
    }
    topEl.replaceChildren();
    data.topPosts.slice(0, 8).forEach(({ date: day, channel, title, reactions }, i) => {
      const row = add(topEl, 'div', 'rank-row');
      add(row, 'span', 'rank-n', pad(i + 1));
      const body = add(row, 'div', '');
      add(body, 'strong', '', title);
      add(body, 'span', '', date(day) + ' · ' + channel);
      add(row, 'b', 'rank-count', reactions);
    });
    const diary = data.topPosts.find(post => post.key === 'vitxt');
    if(diary) {
      const highlight = add(topEl, 'div', 'diary-peak');
      add(highlight,'span','','Рекорд n.s. · ' + date(diary.date));
      add(highlight,'strong','',diary.reactions);
    }
    lexEl.replaceChildren();
    const words = [...data.lexicon].sort((a, b) => b.count - a.count).slice(0, 12);
    words.forEach(({ word, count }, i) => {
      const row = add(lexEl, 'div', 'word-row');
      add(row, 'span', '', word);
      const plot = add(row, 'span', 'word-print');
      plot.setAttribute('aria-hidden', 'true');
      const length = Math.round(18 * count / words[0].count);
      add(plot, 'b', '', '#'.repeat(length));
      add(plot, 'i', '', '·'.repeat(18 - length));
      add(row, 'strong', '', count);
      row.style.setProperty('--delay', (i % 4) * 30 + 'ms');
    });
  }

  window.ITOGI_CHARTS = { renderMonthlyChart, renderHourlyClock, renderYearMatrix, renderAnatomy };
})();
