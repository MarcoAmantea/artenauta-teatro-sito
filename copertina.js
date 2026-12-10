(() => {
  const cms=window.ArtenautaCMS;
  const slot=document.querySelector('[data-page-cover]');
  if(!cms||!slot)return;
  const page=document.body.dataset.page;
  const image=slot.querySelector('img');
  const credit=slot.querySelector('figcaption')||document.querySelector('[data-cover-credit]');
  const mobileFor=key=>matchMedia(key==='index'?'(max-width:700px)':'(max-width:900px)').matches;
  const mobile=matchMedia(page==='index'?'(max-width:700px)':'(max-width:900px)');
  const reference=(cover,key)=>mobileFor(key)&&cover.mobileImage?cover.mobileImage:cover.image;
  let generation=0, shownRef='', cover;

  async function resolveImage(ref,backup) {
    const source=await cms.coverImage(ref);
    return source||((backup!==ref&&backup)?cms.coverImage(backup):'');
  }
  async function paint() {
    if(!cover?.image)return;
    const current=++generation;
    const ref=reference(cover,page);
    if(ref===shownRef)return;
    const source=await resolveImage(ref,cover.image);
    if(!source||current!==generation)return;
    const loaded=new Image();
    loaded.fetchPriority='high';
    loaded.src=source;
    try{await loaded.decode();}catch{return;}
    if(current!==generation)return;
    for(const [name,focus] of [['desktop',cover.desktopFocus],['mobile',cover.mobileFocus]]){
      if(focus)image.style.setProperty('--cover-'+name,focus.map(value=>value+'%').join(' '));
      else image.style.removeProperty('--cover-'+name);
    }
    image.width=loaded.naturalWidth;
    image.height=loaded.naturalHeight;
    image.alt=cover.alt||'';
    image.src=source;
    image.hidden=false;
    if(credit){credit.textContent=cover.credit||'';credit.hidden=!cover.credit;}
    slot.hidden=false;
    shownRef=ref;
  }
  async function load(refresh=false) {
    if(refresh)shownRef='';
    const current=++generation;
    const next=await cms.readPageCover(page,refresh).catch(()=>null);
    if(current!==generation||!next)return;
    cover=next;
    if(!cover.image){slot.hidden=true;return;}
    paint();
  }
  load();
  mobile.addEventListener('change',paint);
  window.addEventListener('pagehide',event=>{
    if(!event.persisted)return;
    generation++;
    cover=null;
    image.hidden=true;
    if(credit)credit.hidden=true;
  });
  window.addEventListener('pageshow',event=>{if(event.persisted)load(true);});

  const connection=navigator.connection;
  if(connection?.saveData||/^(2g|slow-2g)$/.test(connection?.effectiveType||''))return;
  const warmed=new Set();
  let interest;
  async function warm(link) {
    const href=new URL(link.href,location.href);
    if(href.origin!==location.origin)return;
    const key=href.pathname==='/'?'index':href.pathname.replace(/^\//,'').replace(/\.html$/,'');
    if(key===page||!Object.hasOwn(cms.coverPages,key))return;
    const next=await cms.readPageCover(key).catch(()=>null);
    if(!next?.image)return;
    const ref=reference(next,key);
    if(warmed.has(ref))return;
    warmed.add(ref);
    const src=await resolveImage(ref,next.image);
    if(src){
      const prefetch=new Image();
      prefetch.fetchPriority='low';
      prefetch.src=src;
    }
  }
  function intent(event) {
    const link=event.target.closest('a[href]');
    if(!link||link.contains(event.relatedTarget))return;
    clearTimeout(interest);
    interest=setTimeout(()=>warm(link),125);
  }
  document.addEventListener('pointerover',intent);
  document.addEventListener('focusin',intent);
  document.addEventListener('pointerout',event=>{
    if(event.target.closest('a[href]')&&!event.target.closest('a[href]').contains(event.relatedTarget))clearTimeout(interest);
  });
})();
