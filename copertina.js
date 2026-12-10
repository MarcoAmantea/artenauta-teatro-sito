(() => {
  const cms=window.ArtenautaCMS;
  const slot=document.querySelector('[data-page-cover]');
  if(!cms||!slot)return;
  const page=document.body.dataset.page;
  const image=slot.querySelector('[data-cover-live]')||slot.querySelector('img');
  const defaultHero=slot.querySelector('[data-cover-default]');
  const credit=slot.querySelector('figcaption')||document.querySelector('[data-cover-credit]');
  const mobileFor=key=>matchMedia(key==='index'?'(max-width:700px)':'(max-width:900px)').matches;
  const mobile=matchMedia(page==='index'?'(max-width:700px)':'(max-width:900px)');
  const reference=(cover,key)=>mobileFor(key)&&cover.mobileImage?cover.mobileImage:cover.image;
  let generation=0, shownRef='', cover;

  function homeCoverState(custom){
    if(!defaultHero)return;
    try{sessionStorage.setItem('artenauta:home-cover',custom?'personalizzata':'originale');}catch{}
    delete document.documentElement.dataset.coverPending;
  }
  function restoreHomeCover(){
    if(!defaultHero)return;
    const original=cms.coverPages[page];
    slot.hidden=false;
    defaultHero.hidden=false;
    image.hidden=true;
    if(credit){credit.textContent=original.credit||'';credit.hidden=!original.credit;}
    homeCoverState(false);
    shownRef='';
  }

  async function resolveImage(ref,backup) {
    const source=await cms.coverImage(ref);
    return source||((backup!==ref&&backup)?cms.coverImage(backup):'');
  }
  async function paint() {
    if(!cover?.image||cover===cms.coverPages.index&&defaultHero)return;
    const current=++generation;
    const ref=reference(cover,page);
    if(ref===shownRef)return;
    const source=await resolveImage(ref,cover.image);
    if(current!==generation)return;
    if(!source){if(image.hidden)restoreHomeCover();return;}
    const loaded=new Image();
    loaded.fetchPriority='high';
    loaded.src=source;
    try{await loaded.decode();}catch{if(current===generation&&image.hidden)restoreHomeCover();return;}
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
    if(defaultHero){defaultHero.hidden=true;homeCoverState(true);}
    if(credit){credit.textContent=cover.credit||'';credit.hidden=!cover.credit;}
    slot.hidden=false;
    shownRef=ref;
  }
  async function load(refresh=false) {
    if(refresh)shownRef='';
    const current=++generation;
    const next=await cms.readPageCover(page,refresh).catch(()=>null);
    if(current!==generation)return;
    if(!next){if(image.hidden)restoreHomeCover();return;}
    cover=next;
    if(defaultHero&&cover===cms.coverPages.index){restoreHomeCover();return;}
    if(!cover.image){slot.hidden=true;if(defaultHero){image.hidden=true;defaultHero.hidden=true;homeCoverState(true);if(credit)credit.hidden=true;}return;}
    paint();
  }
  load();
  mobile.addEventListener('change',paint);
  window.addEventListener('pagehide',event=>{
    if(!event.persisted)return;
    generation++;
    cover=null;
    if(defaultHero&&!defaultHero.hidden)return;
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
