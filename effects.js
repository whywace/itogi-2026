(function () {
  const prefersReduced = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fxEnabled = () => document.body.classList.contains('fx-on') && !prefersReduced();

  // 1. Monochrome Generative ASCII Interference Field
  class AsciiField {
    constructor(canvas, section) {
      this.canvas = canvas;
      this.section = section;
      this.ctx = canvas.getContext('2d');
      this.glyphs = [' ', ' ', ' ', '.', '·', ':', '-', '+', '/', '×', '#'];
      this.mouse = { x: -9999, y: -9999, active: false };
      this.t = 0;
      this.raf = null;
      this.resize();
      window.addEventListener('resize', () => this.resize());
      section.addEventListener('pointermove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;
        this.mouse.active = true;
      });
      section.addEventListener('pointerleave', () => {
        this.mouse.active = false;
      });
    }

    resize() {
      const rect = this.section.getBoundingClientRect();
      this.w = Math.max(320, rect.width || window.innerWidth);
      this.h = Math.max(320, rect.height || window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.w * dpr);
      this.canvas.height = Math.floor(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    start() {
      if (this.raf) return;
      const loop = () => {
        this.raf = requestAnimationFrame(loop);
        if (!fxEnabled()) {
          this.ctx.clearRect(0, 0, this.w, this.h);
          return;
        }
        const isDeck = document.body.classList.contains('mode-deck');
        if (isDeck && !this.section.classList.contains('is-active')) return;
        this.t += 0.022;
        this.draw();
      };
      this.raf = requestAnimationFrame(loop);
    }

    draw() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);
      const stepX = 24;
      const stepY = 26;
      ctx.font = '12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let y = 16; y < this.h; y += stepY) {
        for (let x = 16; x < this.w; x += stepX) {
          let v =
            Math.sin(x * 0.012 + this.t) * Math.cos(y * 0.014 - this.t * 0.8) +
            Math.sin((x + y) * 0.008 - this.t * 0.5) * 0.5;

          let boost = 0;
          if (this.mouse.active) {
            const dx = x - this.mouse.x;
            const dy = y - this.mouse.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 165) {
              boost = (1 - dist / 165) * 0.85;
              v += Math.sin(dist * 0.09 - this.t * 3.2) * boost;
            }
          }

          const norm = Math.max(0, Math.min(1, (v + 1.5) / 3));
          const idx = Math.floor(norm * (this.glyphs.length - 1));
          const ch = this.glyphs[idx];
          if (ch === ' ') continue;

          const alpha = boost > 0.3 ? 0.14 + boost * 0.22 : 0.06 + norm * 0.11;
          ctx.fillStyle = `rgba(11, 11, 13, ${alpha.toFixed(2)})`;
          ctx.fillText(ch, x, y);
        }
      }
    }
  }

  // 2. Monochrome 4x4 Bayer Ordered-Dithering Procedural Pixel Art
  const BAYER_4X4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  class PixelArtwork {
    constructor(canvas, mode, card) {
      this.canvas = canvas;
      this.mode = mode;
      this.card = card;
      this.ctx = canvas.getContext('2d');
      this.blockSize = 6;
      this.targetBlock = 6;
      this.animating = false;
      this.render();

      const setFocus = (focused) => {
        if (prefersReduced()) return;
        this.targetBlock = focused ? 2 : 6;
        if (!this.animating) this.step();
      };
      card.addEventListener('pointerenter', () => setFocus(true));
      card.addEventListener('pointerleave', () => setFocus(false));
      card.addEventListener('focusin', () => setFocus(true));
      card.addEventListener('focusout', () => setFocus(false));
    }

    step() {
      this.animating = true;
      const diff = this.targetBlock - this.blockSize;
      if (Math.abs(diff) < 0.15) {
        this.blockSize = this.targetBlock;
        this.render();
        this.animating = false;
        return;
      }
      this.blockSize += diff * 0.25;
      this.render();
      requestAnimationFrame(() => this.step());
    }

    sampleField(nx, ny) {
      const dx = nx - 0.5;
      const dy = ny - 0.5;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);

      switch (this.mode) {
        case 'nodes': {
          const n1 = Math.hypot(nx - 0.25, ny - 0.35);
          const n2 = Math.hypot(nx - 0.72, ny - 0.62);
          const line = Math.abs((ny - 0.35) - (nx - 0.25) * 0.57);
          const v = Math.min(n1, n2) < 0.11 ? 0.92 : line < 0.03 ? 0.72 : 0.18 + 0.25 * Math.sin(nx * 18) * Math.cos(ny * 12);
          return { v, accent: n2 < 0.14 || line < 0.025 };
        }
        case 'raster': {
          const wave = Math.sin(nx * 16 + Math.sin(ny * 10) * 1.4) * 0.5 + 0.5;
          const band = Math.abs(ny - 0.5 + Math.sin(nx * 14) * 0.18) < 0.08 ? 0.9 : wave * 0.65;
          return { v: band, accent: Math.abs(ny - 0.5) < 0.07 };
        }
        case 'flora': {
          const petals = Math.sin(a * 5) * 0.18 + 0.26;
          const inFlower = r < petals;
          const v = inFlower ? 0.86 - r * 1.1 : 0.12 + 0.22 * Math.sin(r * 28);
          return { v, accent: r < 0.09 || (inFlower && r > petals - 0.05) };
        }
        case 'duality': {
          const split = nx < 0.5 + Math.sin(ny * 10) * 0.04;
          const v = split ? 0.82 - ny * 0.35 : 0.2 + nx * 0.4;
          return { v, accent: !split && r < 0.32 };
        }
        case 'mask': {
          const eyeL = Math.hypot(nx - 0.38, ny - 0.42) < 0.06;
          const eyeR = Math.hypot(nx - 0.62, ny - 0.42) < 0.06;
          const shell = r < 0.34 && r > 0.12;
          const crack = Math.abs((nx - 0.5) + (ny - 0.5) * 0.7) < 0.025;
          const v = crack ? 0.98 : eyeL || eyeR ? 0.08 : shell ? 0.76 : 0.16;
          return { v, accent: crack };
        }
        case 'orbit':
        default: {
          const ring1 = Math.abs(r - 0.34) < 0.035;
          const ring2 = Math.abs(r - 0.2) < 0.025;
          const core = r < 0.07;
          const v = core || ring1 ? 0.92 : ring2 ? 0.62 : 0.14 + (1 - r) * 0.18;
          return { v, accent: core || ring1 };
        }
      }
    }

    render() {
      const w = 360;
      const h = 112;
      if (this.canvas.width !== w) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      const ctx = this.ctx;
      ctx.fillStyle = '#f6f6f4';
      ctx.fillRect(0, 0, w, h);

      const bs = Math.max(2, Math.round(this.blockSize));
      const cols = Math.ceil(w / bs);
      const rows = Math.ceil(h / bs);

      for (let ry = 0; ry < rows; ry++) {
        for (let rx = 0; rx < cols; rx++) {
          const nx = (rx + 0.5) / cols;
          const ny = (ry + 0.5) / rows;
          const { v, accent } = this.sampleField(nx, ny);
          const threshold = (BAYER_4X4[ry % 4][rx % 4] + 0.5) / 16;
          if (v > threshold) {
            ctx.fillStyle = accent ? '#62626a' : '#0b0b0d';
            ctx.fillRect(rx * bs, ry * bs, bs, bs);
          }
        }
      }
    }
  }

  // 3. ASCII Glyph-Scramble Decode
  const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#[]*+';
  function scrambleElement(el) {
    if (!el || prefersReduced() || !fxEnabled()) return;
    const target = el.dataset.scramble || el.textContent;
    el.dataset.scramble = target;
    let frame = 0;
    const totalFrames = 18;
    clearInterval(el._scrambleTimer);
    el._scrambleTimer = setInterval(() => {
      frame += 1;
      const progress = frame / totalFrames;
      const revealCount = Math.floor(progress * target.length);
      let out = '';
      for (let i = 0; i < target.length; i++) {
        const ch = target[i];
        if (i < revealCount || ch === ' ' || ch === '[' || ch === ']') {
          out += ch;
        } else {
          out += SCRAMBLE_CHARS[(frame + i * 7) % SCRAMBLE_CHARS.length];
        }
      }
      el.textContent = out;
      if (frame >= totalFrames) {
        clearInterval(el._scrambleTimer);
        el.textContent = target;
      }
    }, 24);
  }

  // 4. Smooth Ease-Out Counter Rollup
  function animateCount(el, target, suffix = '') {
    if (!el) return;
    if (prefersReduced()) {
      el.textContent = `${target.toLocaleString('ru-RU')}${suffix}`;
      return;
    }
    const duration = 580;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(target * eased);
      el.textContent = `${current.toLocaleString('ru-RU')}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // 5. Gradual Random-Pixel Assembly Logo (2026 / 2030)
  class PixelLogoAssembler {
    constructor(canvas, textEl, text) {
      this.canvas = canvas;
      this.textEl = textEl;
      this.text = text;
      this.stackEl = canvas ? canvas.parentElement : null;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.blocks = [];
      this.ambient = [];
      this.cell = 6;
      this.w = 0;
      this.h = 0;
      this.raf = null;
      this.startTime = 0;
      this.duration = 1650;
      this.ready = false;

      if (!this.canvas || !this.textEl || !this.ctx) return;

      this.canvas.addEventListener('click', () => this.play());

      let resizeTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (this.buildBlocks()) {
            this.drawFrame(1);
          }
        }, 120);
      });

      const init = () => {
        if (this.buildBlocks()) {
          this.ready = true;
          if (this.stackEl) this.stackEl.classList.add('is-pixel-canvas-ready');
          this.play();
        }
      };

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(init);
      } else {
        init();
      }
    }

    buildBlocks() {
      const rect = this.textEl.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w < 12 || h < 12) return false;

      this.w = w;
      this.h = h;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cs = window.getComputedStyle(this.textEl);
      const fontSize = parseFloat(cs.fontSize) || 120;
      const cell = Math.max(4, Math.round(fontSize / 26));
      this.cell = cell;

      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');
      octx.clearRect(0, 0, w, h);
      octx.font = `${cs.fontWeight || '700'} ${fontSize}px ${cs.fontFamily || '"Pixelify Sans", monospace'}`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillStyle = '#0b0b0d';
      octx.fillText(this.text, w / 2, h / 2);

      const img = octx.getImageData(0, 0, w, h).data;
      const blocks = [];

      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const sx = Math.min(w - 1, x + Math.floor(cell / 2));
          const sy = Math.min(h - 1, y + Math.floor(cell / 2));
          const alpha = img[(sy * w + sx) * 4 + 3];
          if (alpha > 85) {
            const appearAt = 0.04 + Math.random() * 0.78;
            const settleDur = 0.14;
            const angle = Math.random() * Math.PI * 2;
            const distCells = 2 + Math.floor(Math.random() * 5);
            const dx = Math.round(Math.cos(angle) * distCells) * cell;
            const dy = Math.round(Math.sin(angle) * distCells) * cell;
            blocks.push({ x, y, dx, dy, appearAt, settleDur });
          }
        }
      }

      const ambient = [];
      const cols = Math.max(1, Math.floor(w / cell));
      const rows = Math.max(1, Math.floor(h / cell));
      const noiseCount = Math.min(60, Math.floor((cols * rows) * 0.06));
      for (let i = 0; i < noiseCount; i++) {
        ambient.push({
          x: Math.floor(Math.random() * cols) * cell,
          y: Math.floor(Math.random() * rows) * cell,
          start: Math.random() * 0.65,
          life: 0.15 + Math.random() * 0.25,
        });
      }

      this.blocks = blocks;
      this.ambient = ambient;
      return blocks.length > 0;
    }

    play() {
      if (!this.blocks.length) {
        if (this.buildBlocks()) {
          this.ready = true;
          if (this.stackEl) this.stackEl.classList.add('is-pixel-canvas-ready');
        } else {
          return;
        }
      }
      if (this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
      if (prefersReduced()) {
        this.drawFrame(1);
        return;
      }
      this.startTime = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - this.startTime) / this.duration);
        this.drawFrame(p);
        if (p < 1) {
          this.raf = requestAnimationFrame(tick);
        } else {
          this.raf = null;
        }
      };
      this.raf = requestAnimationFrame(tick);
    }

    drawFrame(progress) {
      const ctx = this.ctx;
      const cell = this.cell;
      const drawSize = Math.max(2, cell - 0.35);
      ctx.clearRect(0, 0, this.w, this.h);

      // Ambient sparse noise pixels vanishing as assembly nears completion
      if (progress < 0.92) {
        for (let i = 0; i < this.ambient.length; i++) {
          const n = this.ambient[i];
          if (progress >= n.start && progress <= n.start + n.life) {
            ctx.fillStyle = '#d8d8dc';
            ctx.fillRect(n.x, n.y, drawSize, drawSize);
          }
        }
      }

      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i];
        if (progress < b.appearAt) continue;

        const local = Math.min(1, (progress - b.appearAt) / b.settleDur);
        const eased = 1 - Math.pow(1 - local, 3);
        const curX = Math.round((b.x + b.dx * (1 - eased)) / cell) * cell;
        const curY = Math.round((b.y + b.dy * (1 - eased)) / cell) * cell;

        if (local < 0.35) {
          ctx.fillStyle = '#d8d8dc';
        } else if (local < 0.72) {
          ctx.fillStyle = '#6b6b73';
        } else {
          ctx.fillStyle = '#0b0b0d';
        }
        ctx.fillRect(curX, curY, drawSize, drawSize);
      }
    }
  }

  window.ITOGI_FX = {
    AsciiField,
    PixelArtwork,
    PixelLogoAssembler,
    scrambleElement,
    animateCount,
  };
})();
