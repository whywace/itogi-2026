(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // The same grid gives all four glyphs a common baseline.
  const digits = {
    2: ['011111110','111111111','110000011','000000011','000000111','000011110','001111000','011100000','111000000','111111111','111111111'],
    0: ['011111110','111111111','110000011','110000011','110000011','110000011','110000011','110000011','110000011','111111111','011111110'],
    6: ['001111110','011111111','111000011','110000000','111111110','111111111','110000011','110000011','110000011','111111111','011111110']
  };
  const year = document.querySelector('#year');
  const paths = Array(8).fill('');
  [...year.textContent].forEach((n,index) => {
    digits[n].forEach((row,y) => [...row].forEach((bit,x) => {
      if (bit === '1') paths[(x*3+y*7+index)%8] += `M${index*10+x} ${y}h1v1h-1Z`;
    }));
  });
  year.innerHTML = `<svg viewBox="0 0 39 11" role="img" aria-label="2026" shape-rendering="crispEdges">${paths.map((p,i) => `<path style="--index:${i}" fill="currentColor" d="${p}"/>`).join('')}</svg>`;

  const art = document.querySelector('#art');
  const image = art.querySelector('img');
  const canvas = art.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let glyphs = [];
  let ascii = false;
  let lastFrame = 0;
  let raf;
  let pulse = -2000;
  const pointer = {x:-1000, y:-1000};
  const dust = Array.from({length:190}, (_,i) => {
    const angle = i * 2.4;
    const r = .67 + Math.random() * .48;
    return [500 + Math.cos(angle)*460*r, 390 + Math.sin(angle)*350*r, i%6];
  });

  function draw(time) {
    ctx.clearRect(0,0,1000,800);
    ctx.fillStyle = '#111';
    const age = time - pulse;
    const reduced = motion.matches;
    const amount = reduced ? 0 : Math.max(0,1-age/580);
    ctx.font = '15px monospace';
    dust.forEach(([x,y,i],j) => {
      const distance = Math.hypot(pointer.x-x,pointer.y-y);
      const push = reduced ? 0 : Math.max(0, 1-distance/170);
      const drift = reduced ? 0 : 6*Math.sin(time/1000+j);
      ctx.globalAlpha = .18+i*.085;
      ctx.fillText('·+.#:×'[i],x+(x-pointer.x)*push+drift+Math.sin(j)*amount*50,y+(y-pointer.y)*push+drift);
    });
    ctx.globalAlpha = 1;
    if (!ascii) return;
    ctx.font = 'bold 10px monospace';
    for (const [x,y,char] of glyphs) {
      const dx=x-pointer.x, dy=y-pointer.y;
      const push = reduced ? 0 : Math.max(0,1-(dx*dx+dy*dy)/10500);
      ctx.fillText(char,x+dx*push*.65+amount*Math.sin(y)*55,y+dy*push*.65);
    }
  }
  function loadGlyphs() {
    const sample = document.createElement('canvas');
    sample.width = 150;
    sample.height = 85;
    const buffer = sample.getContext('2d');
    buffer.drawImage(image,0,0,150,85);
    try {
      const pixels = buffer.getImageData(0,0,150,85).data;
      const ramp = '  .:+*%#@█';
      for (let i=0;i<pixels.length;i+=4) {
        const char = ramp[Math.round((255-pixels[i])*9/255)];
        if (char !== ' ') glyphs.push([50+(i/4%150)*6,75+Math.floor(i/600)*7.85,char]);
      }
    } catch {
      // A file: preview may disallow canvas reads. Keep the pixel artwork visible.
      art.disabled = true;
      art.querySelector('.mode').hidden = true;
    }
    draw(performance.now());
  }
  if (image.complete && image.naturalWidth) loadGlyphs();
  else image.onload = loadGlyphs;
  art.onclick = () => {
    ascii = !ascii;
    art.setAttribute('aria-pressed',ascii);
    pulse = performance.now();
    draw(pulse);
  };
  art.onpointermove = event => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = (event.clientX-rect.left)*1000/rect.width;
    pointer.y = (event.clientY-rect.top)*800/rect.height;
  };
  art.onpointerleave = () => { pointer.x = pointer.y = -1000; };
  function tick(time) {
    if (time-lastFrame>40) {
      draw(time);
      lastFrame=time;
    }
    if (!motion.matches) raf=requestAnimationFrame(tick);
  }
  let visible = false;
  function sync() {
    cancelAnimationFrame(raf);
    if (visible) tick(performance.now());
  }
  new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; sync(); }).observe(art);
  motion.addEventListener('change',sync);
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
        if (motion.matches) return;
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
  window.PixelArtwork = PixelArtwork;
})();
