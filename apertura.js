
(() => {
  const root=document.documentElement;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const home=()=>!location.hash||location.hash==='#inizio';
  const unit=value=>Math.max(0,Math.min(1,value));


  function alreadyEntered(){
    // Il contrassegno dura quanto la scheda, anche durante il passaggio fra pagine HTML.
    try{
      const seen=sessionStorage.getItem('artenauta:ingresso')==='1';
      sessionStorage.setItem('artenauta:ingresso','1');
      if(seen)return true;
    }catch{}
    const navigation=window.performance?.getEntriesByType?.('navigation')[0];
    if(navigation?.type==='reload'||navigation?.type==='back_forward')return true;
    if(!document.referrer)return false;
    try{return new URL(document.referrer).origin===location.origin;}
    catch{return false;}
  }

  const returning=alreadyEntered();
  if(reduced.matches||!home()||returning){
    window.artenautaApertura=Promise.resolve(false);
    return;
  }

  function velvet(folds,offset) {
    const cloth=document.createElement('canvas');
    cloth.width=384;
    cloth.height=512;
    const context=cloth.getContext('2d');
    const texture=context.createImageData(cloth.width,cloth.height);
    const columns=Array.from({length:cloth.width},(_,x)=>{
      const u=x/(cloth.width-1);
      return {
        fold:u*folds*6.283+Math.sin(u*19+offset)*.54,
        sin:Math.sin(u*12),cos:Math.cos(u*12),
        light:.52+.48*Math.pow(Math.sin(Math.PI*(.1+.8*u)),1.6),
        thread:Math.sin(x*2.95)*1.1,
        hem:u>.984&&u<.991
      };
    });
    let grain=7283+offset*93;
    for(let y=0;y<cloth.height;y++){
      const v=y/(cloth.height-1);
      const drape=Math.sin(Math.PI*v)*.014*folds*6.283;
      const sin=Math.sin(v*5),cos=Math.cos(v*5);
      const rowLight=(1-.45*v*v)*(.80+.20*Math.sin(v*2.7+.3));
      const rowHem=v>.967&&v<.971;
      for(let x=0;x<cloth.width;x++){
        const column=columns[x];
        const fold=column.fold+(column.sin*cos+column.cos*sin)*drape;
        const pleat=.5+.5*Math.cos(fold);
        const ridge=pleat*pleat;
        const glint=Math.pow(.5+.5*Math.cos(fold+.47),11);
        const depth=rowLight*column.light;
        grain=(Math.imul(grain,1664525)+1013904223)|0;
        const fiber=((grain>>>24)/255-.5)*8+column.thread;
        const mark=rowHem||column.hem?8:0;
        const pixel=(y*cloth.width+x)*4;
        texture.data[pixel]=15+depth*(23+114*ridge+48*glint)+fiber+mark;
        texture.data[pixel+1]=5+depth*(4+16*ridge+30*glint)+fiber*.48+mark*.5;
        texture.data[pixel+2]=10+depth*(10+27*ridge+34*glint)+fiber*.63+mark*.54;
        texture.data[pixel+3]=255;
      }
    }
    context.putImageData(texture,0,0);
    return cloth;
  }

  function renderCurtain(canvas,curtain,signal,finish) {
    const context=canvas.getContext('2d',{alpha:true});
    if(!context)return false;
    const cloth=[velvet(14,1),velvet(15,4)];
    let waitingFrame=0;
    let width=0;
    let height=0;
    const slices=88;
    const span=1760;

    function resize(){
      width=curtain.clientWidth;
      height=curtain.clientHeight;
      const ratio=Math.min(window.devicePixelRatio||1,1.35);
      canvas.width=Math.max(1,Math.round(width*ratio));
      canvas.height=Math.max(1,Math.round(height*ratio));
      context.setTransform(ratio,0,0,ratio,0,0);
    }


    function panel(texture,right,elapsed) {
      const half=width/2;
      const bandHeight=height/slices;
      const sourceHeight=texture.height/slices;
      const bounds=[];
      const progress=unit(elapsed/span);
      const tension=Math.sin(progress*Math.PI);
      for(let row=0;row<=slices;row++){
        const y=row/slices;
        // I carrelli tirano subito. Il fondo asseconda il movimento con più inerzia.
        const inertia=y*.14+(right?.018:0);
        const position=unit(progress-inertia*tension);
        const travel=position*(.42+position*(2.16-1.58*position));
        const sway=Math.sin(position*8-y*5)*Math.sin(position*Math.PI)*y*half*.038;
        const edge=Math.max(0,(half+1)*(1-travel)+sway);
        const outside=-Math.max(8,half*.29)*travel;
        bounds.push(right
          ? {left:width-edge,right:width-outside}
          : {left:outside,right:edge});
      }
      if(right?bounds.every(band=>band.left>=width):bounds.every(band=>band.right<=0))return;

      // Il contorno segue una curva continua. Ogni striscia di tessuto si deforma
      // tra i due punti contigui per mantenere allineate pieghe e illuminazione.
      context.save();
      context.beginPath();
      bounds.forEach((band,row)=>context.lineTo(band.left,row*bandHeight));
      for(let row=slices;row>=0;row--)context.lineTo(bounds[row].right,row*bandHeight);
      context.closePath();
      context.clip();

      for(let row=0;row<slices;row++){
        const top=bounds[row];
        const bottom=bounds[row+1];
        const centerTop=(top.left+top.right)/2;
        const centerBottom=(bottom.left+bottom.right)/2;
        const breadth=Math.max(top.right-top.left,bottom.right-bottom.left)+1.4;
        const shear=(centerBottom-centerTop)/bandHeight;
        context.save();
        context.transform(1,0,shear,1,centerTop-breadth/2,row*bandHeight);
        context.drawImage(texture,0,row*sourceHeight,texture.width,sourceHeight,
          0,0,breadth,bandHeight+.35);
        context.restore();
      }
      context.restore();
    }

    function draw(elapsed){
      context.clearRect(0,0,width,height);
      panel(cloth[0],false,elapsed);
      panel(cloth[1],true,elapsed);
    }

    const start=performance.now();
    function step(now){
      if(signal.aborted)return;
      const elapsed=now-start;
      draw(elapsed);
      if(elapsed>=span)finish();
      else waitingFrame=requestAnimationFrame(step);
    }

    resize();
    draw(0);
    curtain.dataset.fabric='true';
    window.addEventListener('resize',resize,{signal});
    signal.addEventListener('abort',()=>cancelAnimationFrame(waitingFrame),{once:true});
    waitingFrame=requestAnimationFrame(step);
    return true;
  }

  window.artenautaApertura=new Promise(resolve=>{
    root.dataset.intro='attesa';
    const listeners=new AbortController();
    const options={signal:listeners.signal};
    let blocked=[];
    let button;
    let closed=false;
    const safety=setTimeout(close,3200);

    function close(skipped=false){
      if(closed)return;
      closed=true;
      const restoreFocus=document.activeElement===button;
      clearTimeout(safety);
      listeners.abort();
      delete window.artenautaAvviaSipario;
      delete root.dataset.intro;
      blocked.forEach(element=>{element.inert=false;});
      if(restoreFocus)document.querySelector('.hero-action')?.focus({preventScroll:true});
      resolve(skipped);
    }

    window.addEventListener('pagehide',()=>close(true),options);
    window.addEventListener('hashchange',()=>{if(!home())close(true);},options);
    reduced.addEventListener('change',event=>{if(event.matches)close();},options);

    function startOpening(){
      if(closed||button)return;
      const curtain=document.querySelector('.curtain');
      if(!curtain){close();return;}
      button=curtain.querySelector('[data-skip-intro]');
      blocked=Array.from(document.querySelectorAll('.skip,.masthead,#contenuto,.site-footer')).filter(element=>!element.inert);
      blocked.forEach(element=>{element.inert=true;});
      button.addEventListener('click',()=>close(true),options);
      document.addEventListener('keydown',event=>{if(event.key==='Escape')close(true);},options);
      root.dataset.intro='apertura';
      try {
        if(renderCurtain(curtain.querySelector('canvas'),curtain,listeners.signal,close))return;
      }catch{
        delete curtain.dataset.fabric;
      }
      curtain.querySelector('.curtain-right').addEventListener('animationend',event=>{
        if(event.animationName==='apri-sipario')close();
      },options);
    }

    window.artenautaAvviaSipario=startOpening;
    document.addEventListener('DOMContentLoaded',startOpening,{...options,once:true});
  });
})();
