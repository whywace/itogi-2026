(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const config = {
    cell: 8, mobileCell: 6, opacity: .97, density: 1, speed: .00032,
    grain: .1, dither: .14,
    glyphs: ' ·.:-+×*%#@░▒▓█'
  };
  const clamp = x => Math.max(0,Math.min(1,x));
  const noise = (i,j) => { const n=Math.sin(i*12.9898+j*78.233)*43758.5453; return n-Math.floor(n); };
  const glyph = n => config.glyphs[Math.floor(clamp(n)*(config.glyphs.length-1))];
  function fit(canvas,w,h){
    const scale=Math.min(2,devicePixelRatio||1,Math.sqrt(3300000/(w*h)));
    canvas.width=Math.round(w*scale);
    canvas.height=Math.round(h*scale);
    const ctx=canvas.getContext('2d');
    ctx.setTransform(scale,0,0,scale,0,0);
    return ctx;
  }
  // An elliptical band folded around a drifting axis. Sample only once per resize.
  function ribbon(u,v,side,mobile) {
    let x=(u-(side ? .895 : .105))/(mobile ? .51 : .255);
    let y=(v-(side?(mobile ? .24 : .39):(mobile ? .625 : .505)))/(mobile ? .145 : .32);
    if(side){ x=-x; y=-y; }
    const a=x*.86-y*.51;
    const b=(x*.51+y*.86)*1.42;
    const t=Math.atan2(b,a), r=Math.sqrt(a*a+b*b);
    const bend=.13*Math.sin(2*t+.2)+.10*Math.cos(3*t+side)+.05*Math.sin(t*5);
    const wave=.5+.5*Math.cos(2*t+side*.6+.95);
    const z=(r-.83-bend)/(.18+.39*wave);
    const f=1-Math.abs(z);
    if(f<-.34) return 0;
    const light=.55+.45*Math.sin(2*t+1.6*z+side*.7);
    const fold=.5+.5*Math.cos(4*z+3*t+.9*Math.sin(2*t));
    const thread=.5+.5*Math.sin(39*z+7*t+2*Math.sin(t*4));
    const edge=clamp((f+.18)*3.9);
    const core=.14+.46*light+.21*thread+.34*fold;
    return core*edge*(.65+.35*clamp(f*4))+.12*clamp(1-Math.abs(f+.17)*13);
  }

  class Field {
    constructor(canvas) {
      this.canvas=canvas;
      this.finale=canvas.id==='ascii-finale';
      this.ctx=canvas.getContext('2d');
      if(!this.ctx) {
        canvas.classList.add('static-field');
        return;
      }
      this.visible=false;
      this.band=0;
      this.tick=now=>{
        this.frame=0;
        if(!this.visible || document.hidden) return;
        this.draw(now,this.full);
        this.full=false;
        if(!motion.matches) this.request();
      };
      const update=()=>{
        cancelAnimationFrame(this.frame); this.frame=0;
        this.full=true;
        if(this.visible && !document.hidden) this.request();
      };
      new ResizeObserver(()=>{this.build();update();}).observe(canvas);
      new IntersectionObserver(([entry])=>{ this.visible=entry.isIntersecting;update(); }).observe(canvas);
      document.addEventListener('visibilitychange',update);
      motion.addEventListener('change',update);
    }
    request() { if(!this.frame) this.frame=requestAnimationFrame(this.tick); }
    build(){
      const {clientWidth:w,clientHeight:h}=this.canvas;
      if(!w||!h) return;
      const mobile=w<650;
      const size=mobile?config.mobileCell:Math.max(config.cell,Math.ceil(w/210));
      this.ctx=fit(this.canvas,w,h);
      this.size=size;
      this.cells=[];
      const atlas=this.atlas=document.createElement('canvas');
      const ac=fit(atlas,config.glyphs.length*size,size);
      ac.fillStyle='#101011';
      ac.textAlign='center';
      ac.textBaseline='middle';
      ac.font=`bold ${size}px monospace`;
      [...config.glyphs].forEach((c,i)=>ac.fillText(c,(i+.5)*size,size*.52));
      for(let j=0;j<h/size;j++) for(let i=0;i<w/size;i++){
        const x=i*size, y=j*size, u=x/w, v=y/h;
        const k=this.finale ? 1-u : u;
        const vv=this.finale ? 1-v : v;
        const channel=+(k>.5);
        const ink=ribbon(k,vv,channel,mobile);
        const grain=noise(i,j);
        const fade=clamp((Math.abs(u-.5)-(mobile ? .02 : .14))*4.6)*clamp((1-v)*7)*clamp((v-.133)*10);
        const guard=mobile && !this.finale ? 1-.63*clamp((.115-Math.abs(v-.35))*19)*clamp((.46-Math.abs(u-.5))*10) : 1;
        const tone=ink*fade*1.12*guard;
        if(tone<.018 || grain>tone*4.5*config.density) continue;
        const value=tone+(grain-.5)*config.grain+(BAYER_4X4[j%4][i%4]/16-.5)*config.dither;
        this.cells.push({x,y,tone:value,phase:u*10+v*5+grain*.25});
      }
      this.w=w;this.h=h;
      this.full=true;
    }
    draw(now,full){
      if(!this.cells) return;
      const c=this.ctx, cell=this.size;
      const time=motion.matches?0:now*config.speed;
      const sw=this.atlas.width/config.glyphs.length;
      // The two ribbons drift slowly, so refresh the grid in horizontal strips.
      const bands=this.w<650 ? 3 : 6;
      const top=full?0:Math.floor(this.h*this.band/bands);
      const bottom=full?this.h:Math.floor(this.h*(this.band+1)/bands);
      this.band=(this.band+1)%bands;
      const pad=cell*2;
      c.save();
      c.beginPath();
      c.rect(0,top,this.w,bottom-top);
      c.clip();
      c.clearRect(0,0,this.w,this.h);
      for(const point of this.cells){
        let {x,y,tone,phase}=point;
        if(y<top-pad || y>bottom+pad) continue;
        const pulse=Math.sin(time+phase);
        tone+=.05*pulse;
        y+=pulse*cell*.75;
        x+=Math.cos(time*.81+phase)*cell*.6;
        if(tone<.045) continue;
        const index=Math.max(1,Math.floor(clamp(tone)*(config.glyphs.length-1)));
        c.globalAlpha=clamp((tone+.065)*config.opacity);
        c.drawImage(this.atlas,index*sw,0,sw,this.atlas.height,Math.round(x),Math.round(y),cell,cell);
      }
      c.restore();
    }
  }

  // Use the original Pixelify outline as the sampling mask.
  function logo(canvas) {
    const title=canvas.previousElementSibling;
    if(!canvas.getContext('2d')) { canvas.hidden=true; return; }
    let blocks=[],cell,ctx,w,h,start,frame=0,visible=false;
    let pointer={x:0,y:0,at:-1e5};
    function resize(){
      w=canvas.clientWidth;h=canvas.clientHeight;
      if(!w||!h) return;
      ctx=fit(canvas,w,h);
      const off=document.createElement('canvas');
      off.width=w;off.height=h;
      const tmp=off.getContext('2d'), font=parseFloat(getComputedStyle(title).fontSize);
      tmp.font=`700 ${font}px "Pixelify Sans"`;
      tmp.textAlign='center';tmp.textBaseline='middle';
      tmp.fillText('2026',w/2,h/2);
      const pixels=tmp.getImageData(0,0,w,h).data;
      cell=Math.max(3,Math.round(font/26));
      blocks=[];
      for(let y=0;y<h;y+=cell) for(let x=0;x<w;x+=cell){
        const mx=x+Math.floor(cell/2), my=y+Math.floor(cell/2);
        if(mx<w && my<h && pixels[4*(my*w+mx)+3]>95)
          blocks.push({x,y,random:noise(x,y),delay:.4*x/w+.36*noise(y,x)});
      }
      title.classList.toggle('drawn',blocks.length>0);
      draw(performance.now());
    }
    function draw(now){
      cancelAnimationFrame(frame);
      if(!ctx) return;
      if(!start && visible) start=now;
      const progress=motion.matches||!start?1:clamp((now-start)/1160);
      const power=motion.matches?0:clamp(1-(now-pointer.at)/690);
      ctx.clearRect(0,0,w,h);
      ctx.fillStyle='#0b0b0d';ctx.font=`bold ${cell}px monospace`;
      for(const {x,y,random,delay} of blocks){
        const k=clamp((progress-delay)/.24);
        if(k===0) continue;
        const dx=x-pointer.x,dy=y-pointer.y;
        const influence=power*clamp(1-Math.sqrt(dx*dx+dy*dy)/(cell*6));
        const py=y+Math.round((1-k)*3*(random-.5))*cell;
        if(k<.6 || (influence>.22 && random<.44)){
          ctx.fillText(glyph(.35+.45*random),x,py+cell*.85);
        }else{
          ctx.globalAlpha=1-.47*influence;
          const gap=cell>6 ? .37 : .2;
          ctx.fillRect(x,py,cell-gap,cell-gap);
          ctx.globalAlpha=1;
        }
      }
      if(visible && !document.hidden && (progress<1||power>0)) frame=requestAnimationFrame(draw);
    }
    function react(e){
      if(motion.matches) return;
      const r=canvas.getBoundingClientRect();
      pointer={x:e.clientX-r.left,y:e.clientY-r.top,at:performance.now()};
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(draw);
    }
    canvas.addEventListener('pointermove',react,{passive:true});
    canvas.addEventListener('pointerdown',react,{passive:true});
    document.fonts.ready.then(()=>{
      new ResizeObserver(resize).observe(canvas);
      new IntersectionObserver(([e])=>{visible=e.isIntersecting;draw(performance.now());}).observe(canvas);
      motion.addEventListener('change',()=>draw(performance.now()));
      document.addEventListener('visibilitychange',()=>draw(performance.now()));
    });
  }

  const jobs=new WeakMap();
  function morph(el,value,animated,from=el.textContent){
    cancelAnimationFrame(jobs.get(el));
    if(!animated || motion.matches || value===from) {el.textContent=value;return;}
    const long=from==='viwace' && value==='sivelure';
    const start=performance.now();
    const change=now=>{
      const t=clamp((now-start)/(long?1280:520));
      const n=Math.round(from.length+(value.length-from.length)*t);
      el.textContent=Array.from({length:n},(_,i)=>{
        const k=t*1.55-i/n*.54;
        if(k<.15) return from[i]||'·';
        if(k<.62) return glyph(.22+.65*noise(i,Math.floor(t*15)));
        return value[i]||'';
      }).join('');
      if(t===1 || motion.matches) el.textContent=value;
      else jobs.set(el,requestAnimationFrame(change));
    };
    change(start);
  }
  function counter(el,value) {
    if(motion.matches) return;
    const start=performance.now();
    function step(now) {
      const t=clamp((now-start)/810);
      el.textContent=Math.round(value*(1-(1-t)**3)).toLocaleString('ru-RU');
      if(t<1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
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
      if (!this.ctx) {
        const img=document.createElement('img');
        img.className='static-cover';
        img.alt=card.getAttribute('aria-label').replace('Детализация обложки','Обложка');
        img.src='fallback/'+mode+'.png';
        card.replaceWith(img);
        return;
      }
      this.blockSize = 6;
      this.targetBlock = 6;
      this.animating = false;
      this.render();
      let pinned=false;
      const setFocus=focused=>{
        this.targetBlock = focused||pinned ? 2 : 6;
        if (motion.matches) { this.blockSize=this.targetBlock; this.render(); }
        else if(!this.animating) this.step();
      };
      card.onpointerenter=e=>{if(e.pointerType==='mouse')setFocus(true);};
      card.onpointerleave=()=>setFocus(false);
      card.onfocus=()=>{if(card.matches(':focus-visible'))setFocus(true);};
      card.onblur=()=>setFocus(false);
      card.onclick=()=>{
        pinned=!pinned;
        card.setAttribute('aria-pressed',pinned);
        setFocus(pinned);
      };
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
            if (bs===4 || bs===5) {
              ctx.font='bold 6px monospace';
              ctx.fillText(glyph(v),rx*bs,ry*bs+bs);
            } else ctx.fillRect(rx * bs, ry * bs, bs, bs);
          }
        }
      }
    }
  }


  window.ITOGI_FX={morph,counter,PixelArtwork,init(){
    document.querySelectorAll('.ascii-bg-canvas').forEach(c=>new Field(c));
    logo(document.getElementById('pixel-logo-2026'));
  }};
})();
