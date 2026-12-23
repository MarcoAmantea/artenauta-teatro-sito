(() => {
  const root = document.documentElement;
  try { if (sessionStorage.getItem('artenauta:home-cover') === 'personalizzata') root.dataset.coverPending = ''; } catch {}
  const styles = document.querySelector('[data-home-css]');
  if (styles) {
    const apply = () => { styles.media = 'all'; };
    if (styles.sheet) apply();
    else styles.addEventListener('load', apply, {once:true});
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const home = () => !location.hash || location.hash === '#inizio';

  function alreadyEntered() {
    try {
      const seen = sessionStorage.getItem('artenauta:ingresso') === '1';
      sessionStorage.setItem('artenauta:ingresso', '1');
      if (seen) return true;
    } catch {}
    const navigation = performance.getEntriesByType('navigation')[0];
    if (navigation?.type === 'reload' || navigation?.type === 'back_forward') return true;
    return document.referrer && new URL(document.referrer).origin === location.origin;
  }

  if (reduced.matches || !home() || alreadyEntered()) {
    window.artenautaApertura = Promise.resolve(false);
    return;
  }

  // Paint a separate length of velvet for each wing. Each pleat has its own
  // pitch, ridge and shadow. Only regenerate the material on resize.
  function velvet(width, height, side) {
    const fabric = document.createElement('canvas');
    fabric.width = width;
    fabric.height = height;
    const brush = fabric.getContext('2d');
    const count = Math.max(6, Math.min(15, Math.round(innerWidth / 104)));
    const edge = Math.max(8, Math.round(width * .025));
    const span = width - edge;
    let x = 0;
    for (let i=0; i<count; i++) {
      const phase = i * 2.4 + side * .82;
      const right = i===count-1 ? span : span * (i+1 + .13*Math.sin(phase)) / count;
      const ridge = .49 + .15*Math.sin(phase+2);
      const gradient = brush.createLinearGradient(x,0,right,0);
      for (const [at,color] of [
        [0,'#1c030c'],[ridge*.28,'#410815'],[ridge*.72,'#921028'],
        [ridge,'#c12139'],[ridge+.09,'#ae172f'],[ridge+.19,'#700b20'],
        [.91,'#320412'],[1,'#1c030c']
      ]) gradient.addColorStop(at,color);
      brush.fillStyle=gradient;
      brush.fillRect(x,0,right-x+1,height);
      brush.fillStyle='rgba(15,0,8,'+(.09+.08*Math.cos(phase))+')';
      brush.fillRect(x,0,right-x,height);
      x=right;
    }
    const hem=brush.createLinearGradient(span,0,width,0);
    ['#1c030c','#560918','#99162c','#6a081b','#25050c'].forEach((c,i)=>hem.addColorStop(i/4,c));
    brush.fillStyle=hem;
    brush.fillRect(span,0,edge,height);
    // Fine, irregular nap catches the footlights.
    const swatch=document.createElement('canvas');
    swatch.width=swatch.height=96;
    const grain=swatch.getContext('2d');
    const pixels=grain.createImageData(96,96);
    for(let i=0;i<pixels.data.length;i+=4){
      pixels.data[i]=250; pixels.data[i+1]=170; pixels.data[i+2]=148;
      pixels.data[i+3]=Math.random()**3*23;
    }
    grain.putImageData(pixels,0,0);
    brush.fillStyle=brush.createPattern(swatch,'repeat');
    brush.fillRect(0,0,width,height);
    const light=brush.createLinearGradient(0,0,0,height);
    light.addColorStop(0,'#0f0109ab');
    light.addColorStop(.28,'#14000714');
    light.addColorStop(.68,'#23030836');
    light.addColorStop(1,'#0b0009ed');
    brush.fillStyle=light;
    brush.fillRect(0,0,width,height);
    return fabric;
  }

  function drapery(canvas,signal) {
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    let width,height,fabrics;
    function resize(){
      const ratio=Math.min(devicePixelRatio,1.65,1680/innerWidth,1440/innerHeight);
      canvas.width=Math.ceil(innerWidth*ratio/2)*2;
      canvas.height=Math.ceil(innerHeight*ratio);
      width=canvas.width/2; height=canvas.height;
      fabrics=[velvet(width,height,0),velvet(width,height,1)];
    }
    resize();
    window.addEventListener('resize',resize,{signal});
    signal.addEventListener('abort',()=>{canvas.width=canvas.height=0;},{once:true});
    const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
    return elapsed=>{
      ctx.clearRect(0,0,width*2,height);
      for(const [side,fabric] of fabrics.entries()){
        ctx.save();
        if(side){ctx.translate(width*2,0);ctx.scale(-1,1);}
        const cord=new Path2D();
        const step=Math.ceil(height/460);
        const t=(elapsed-2200-side*35)/1810;
        // Tension travels from the rail to the hem. The middle gathers
        // earlier and the heavier skirt follows with a slight swing.
        for(let y=0;y<height+step;y+=step){
          const h=y/height;
          const pull=ease(t*1.28-.23*h+.18*Math.sin(h*Math.PI));
          const tension=Math.sin(pull*Math.PI);
          const swing=Math.sin(6*h-7*t+side*.4)*tension;
          const seam=width*(1-1.08*pull+.026*swing)+1;
          const folds=width*(1.07-.51*pull+.027*Math.sin(h*5-3*t+side)+.013*swing);
          if(seam>0)ctx.drawImage(fabric,0,y,width,step,seam-folds,y,folds,step);
          const trim=seam-Math.max(2,width*.006);
          if(!y)cord.moveTo(trim,y);else cord.lineTo(trim,y);
        }
        ctx.lineWidth=Math.max(1,width*.0025);
        ctx.strokeStyle='#e7ab65a8';
        ctx.stroke(cord);
        ctx.restore();
      }
    };
  }

  root.dataset.intro = 'attesa';
  window.artenautaApertura = new Promise(resolve => {
    const listeners = new AbortController();
    const options = {signal: listeners.signal};
    let blocked = [];
    let skip;
    let closed = false;
    let frame;
    let safety = setTimeout(close, 6500);

    function close(skipped = false) {
      if (closed) return;
      closed = true;
      const restoreFocus = document.activeElement === skip;
      clearTimeout(safety);
      cancelAnimationFrame(frame);
      listeners.abort();
      delete root.dataset.heroReady;
      delete root.dataset.intro;
      delete window.artenautaAvviaSipario;
      blocked.forEach(element => { element.inert = false; });
      if (restoreFocus) document.querySelector('.hero-action')?.focus({preventScroll:true});
      resolve(skipped);
    }

    window.addEventListener('pagehide', () => close(true), options);
    window.addEventListener('hashchange', () => { if (!home()) close(true); }, options);
    reduced.addEventListener('change', event => { if (event.matches) close(); }, options);
    window.artenautaAvviaSipario = async () => {
      if (closed) return;
      const curtain = document.querySelector('.curtain');
      if (!curtain) { close(); return; }
      skip = curtain.querySelector('[data-skip-intro]');
      blocked = [...document.querySelectorAll('.skip,.masthead,#contenuto,.site-footer')].filter(element => !element.inert);
      blocked.forEach(element => { element.inert = true; });
      skip.addEventListener('click', () => close(true), options);
      document.addEventListener('keydown', event => { if (event.key === 'Escape') close(true); }, options);
      let paint;
      try {
        paint = drapery(curtain.querySelector('canvas'),listeners.signal);
        if (paint) {
          paint(0);
          curtain.dataset.painted = '';
        }
      } catch { paint = null; } // CSS wings remain available without a 2D context.
      const mark = curtain.querySelector('.curtain-mark');
      if (typeof mark?.decode === 'function') {
        let imageTimeout;
        const limit = new Promise(resolve => { imageTimeout = setTimeout(resolve, 1000); });
        await Promise.race([mark.decode().catch(() => {}), limit]);
        clearTimeout(imageTimeout);
      }
      if (closed) return;
      clearTimeout(safety);
      safety = setTimeout(close, 5100);
      let start, previous=-100;
      function draw(now) {
        if (closed) return;
        if (start===undefined) {
          start=now;
          root.dataset.intro='apertura';
        }
        const elapsed=now-start;
        if (elapsed>=4100) { close(); return; }
        if (elapsed>=2700 && !root.hasAttribute('data-hero-ready')) root.dataset.heroReady='';
        // Gentle movement during the logo, full frame rate on the pull.
        if (paint && (elapsed>=2100 || elapsed-previous>=50)) {
          paint(elapsed);
          previous=elapsed;
        }
        frame=requestAnimationFrame(draw);
      }
      frame=requestAnimationFrame(draw);
    };
  });
})();
