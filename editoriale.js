(() => {
  const cms=window.ArtenautaCMS;
  if(!cms)return;
  const make=(tag,cls,value)=>{
    const element=document.createElement(tag);
    if(cls)element.className=cls;
    if(value)element.textContent=value;
    return element;
  };
  function button(label,href,kind='ink') {
    const anchor=make('a','button button-'+kind,label);
    anchor.href=href;
    return anchor;
  }
  function dateLabel(date) {
    const time=new Date(date+'T12:00:00');
    return Number.isNaN(time.getTime())?'':Intl.DateTimeFormat('it-IT',{dateStyle:'long'}).format(time);
  }
  function details(entry) {
    return [dateLabel(entry.date),entry.author?'di '+entry.author:'',entry.source].filter(Boolean).join(' · ');
  }
  function countPhotos(entry) { return entry.photos.length+' foto'; }
  const coverOf=entry=>entry.image||entry.photos?.[0]?.image||'';

  function setImageSource(image,src,sizes) {
    const poster=document.querySelector('[data-photo="rassegna"]');
    const original=poster?.closest('.stage-frame')?.href;
    if(sizes&&poster?.srcset&&original===new URL(src,document.baseURI).href){
      image.sizes=sizes;
      image.srcset=poster.srcset;
      image.src=poster.src;
    }else{
      image.src=src;
    }
  }

  function loadVisual(entry,node,img,link,reference,sizes) {
    async function load() {
      const src=await cms.publicImage(reference);
      if(!src || !node.isConnected){if(!src)node.remove();return;}
      setImageSource(img,src,sizes);
      if(link){link.href=src;link.removeAttribute('aria-disabled');}
      node.classList.add('visual-ready');
    }
    if(!reference.startsWith('cms:') || !('IntersectionObserver' in window)){load();return;}
    const watcher=new IntersectionObserver(records=>{
      if(!records.some(record=>record.isIntersecting))return;
      watcher.disconnect();load();
    },{rootMargin:'240px'});
    watcher.observe(node);
  }
  function visual(entry,mode='single',credit=false) {
    const frame=make('figure','frame-figure cms-visual');
    const anchor=make('a','stage-frame');
    anchor.dataset.photoOpen=mode;
    if(mode==='gallery')anchor.dataset.gallery='';
    anchor.setAttribute('aria-label','Ingrandisci '+(entry.alt||entry.title));
    anchor.setAttribute('aria-disabled','true');
    const img=make('img');
    img.alt=entry.alt||entry.title;
    img.loading='lazy';
    const zoom=make('span','frame-zoom');
    zoom.setAttribute('aria-hidden','true');
    anchor.append(img,zoom);
    frame.append(anchor);
    if(credit&&entry.source)frame.append(make('figcaption',null,entry.source));
    queueMicrotask(()=>loadVisual(entry,frame,img,anchor,entry.image));
    return frame;
  }
  function tileImage(entry,reference,sizes) {
    const frame=make('div','entry-cover');
    const img=make('img');
    img.alt=entry.alt||'';
    img.loading='lazy';
    img.addEventListener('load',()=>frame.classList.toggle('is-portrait',img.naturalHeight>img.naturalWidth),{once:true});
    frame.append(img);
    queueMicrotask(()=>loadVisual(entry,frame,img,null,reference,sizes));
    return frame;
  }
  function intro(entry,length=205) {
    const source=(entry.summary||entry.body).replace(/^##?\s+/gm,'');
    const plain=cms.formattedInline(source).textContent.replace(/\s+/g,' ').trim();
    return plain.length>length?plain.slice(0,length-1).trimEnd()+'…':plain;
  }

  function list(target,items,kind,featured,append=false) {
    const compact=kind==='home';
    target.classList.toggle('home-news-grid',compact);
    if(!append)target.replaceChildren();
    const section=target.closest('[data-editorial-collection]');
    if(section)section.renderMore=rows=>list(target,rows,kind,null,true);
    if(!items.length&&!append){
      target.append(make('p','entry-empty',kind==='press'?'Gli articoli della rassegna stampa saranno pubblicati qui.':'Gli aggiornamenti saranno pubblicati qui.'));
      return;
    }
    items.forEach((entry,index)=>{
      const article=make('article','entry-card');
      article.dataset.reveal='notizia';
      if(!compact)article.dataset.entryId=entry.id;
      if(compact&&entry===featured)article.dataset.featured='true';
      article.style.setProperty('--entry-delay',Math.min(index,2)*65+'ms');
      const link=make('a','entry-link');
      link.href=cms.entryUrl(entry);
      if(coverOf(entry)){
        const cover=tileImage(entry,coverOf(entry),compact?'(max-width:720px) 91vw, 410px':undefined);
        // Il titolo identifica già la destinazione del collegamento.
        cover.querySelector('img').alt='';
        link.append(cover);
      }
      const copy=make('div','entry-copy');
      const meta=compact?(entry===featured?'In evidenza · ':'')+dateLabel(entry.date):details(entry);
      if(meta)copy.append(make('p','entry-meta',meta));
      copy.append(make('h3',null,entry.title));
      const summary=compact?'':intro(entry,150);
      if(summary)copy.append(make('p','entry-summary',summary));
      const action=make('span','entry-read',kind==='press'?'Leggi l’articolo':'Leggi la notizia');
      const arrow=make('span','entry-arrow');
      arrow.setAttribute('aria-hidden','true');
      action.append(arrow);
      copy.append(action);
      link.append(copy);
      article.append(link);
      target.append(article);
      window.artenautaRivela?.(article);
    });
  }
  function sections(entries) {
    const menu=document.querySelector('[data-cms-menu]');
    const home=document.querySelector('[data-home-sections]');
    for(const entry of entries){
      const href=cms.entryUrl(entry);
      if(menu&&entry.menu)menu.append(Object.assign(make('a',null,entry.title),{href}));
      if(!home||!entry.home)continue;
      const section=make('section','paper-block module-home');
      section.id='sezione-'+entry.id;
      const wrap=make('div',entry.image?'shell split-page':'shell');
      const text=make('div','reading');
      text.append(make('h2',null,entry.title),make('p',null,intro(entry,340)),button('Scopri di più',href,'wine'));
      wrap.append(text);
      if(entry.image)wrap.append(visual(entry));
      section.append(wrap);home.append(section);
    }
    if(menu?.childElementCount)menu.parentElement.hidden=false;
  }
  function gallery(entries, albums) {
    const archive=document.querySelector('[data-cms-gallery]');
    if(!archive)return;
    const singles=entries.filter(entry=>entry.kind==='photo'&&entry.image);
    if(singles.length){
      archive.classList.remove('stage-mosaic');
      archive.replaceChildren(...singles.map(entry=>visual(entry,'gallery',true)));
      document.getElementById('nota-foto')?.remove();
    }
    const albumList=document.querySelector('[data-cms-albums]');
    const grid=document.querySelector('[data-album-list]');
    if(!albumList||!grid||!albums.length)return;
    const cards=albums.map(entry=>{
      const card=make('article','album-card');
      const link=make('a','album-link');
      link.href=cms.entryUrl(entry);
      const photo=coverOf(entry);
      if(photo)link.append(tileImage(entry,photo));
      const label=make('div','album-label');
      label.append(make('h3',null,entry.title),make('p','entry-meta',[countPhotos(entry),dateLabel(entry.date)].filter(Boolean).join(' · ')));
      link.append(label);card.append(link);
      return card;
    });
    grid.replaceChildren(...cards);
    albumList.hidden=false;
  }

  function staff(entries) {
    const grid=document.querySelector('[data-cms-staff]');
    const dialog=document.querySelector('[data-profile]');
    if(!grid||!dialog)return;
    const people=entries.filter(entry=>entry.kind==='staff');
    const profileImage=dialog.querySelector('[data-profile-photo]');
    const profileName=dialog.querySelector('#profilo-nome');
    const profileRole=dialog.querySelector('#profilo-ruolo');
    const biography=dialog.querySelector('[data-profile-bio]');
    const close=dialog.querySelector('[data-profile-close]');
    const placeholder='media/staff-segnaposto.jpg';
    const motion=window.matchMedia('(prefers-reduced-motion:no-preference)');
    const pointerMotion=window.matchMedia('(hover:hover) and (pointer:fine)');
    let active;
    let previousFocus;
    const appear=motion.matches&&'IntersectionObserver' in window?new IntersectionObserver(records=>{
      for(const record of records)if(record.isIntersecting){
        record.target.classList.add('person-enter');
        appear.unobserve(record.target);
      }
    },{threshold:.12}):null;
    close.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    dialog.addEventListener('close',()=>{active=null;previousFocus?.focus({preventScroll:true});});

    function openProfile(entry,img,trigger) {
      previousFocus=trigger;
      active=entry;
      profileName.textContent=entry.title;
      profileRole.textContent=entry.role;
      biography.textContent=entry.body;
      biography.hidden=!entry.body;
      profileImage.src=img.src;
      profileImage.alt=img.alt;
      dialog.showModal();
    }

    const cards=people.map((entry,index)=>{
      const badge=make('article','person-badge');
      badge.id=entry.id;
      const initials=entry.title.split(/\s+/).slice(0,2).map(name=>name[0]).join('').toUpperCase();
      const portrait=make('div','person-portrait');
      const img=make('img');
      img.alt='';
      img.loading='lazy';
      img.src=placeholder;
      portrait.append(img,make('span','person-initials',initials));
      if(entry.image)cms.publicImage(entry.image).then(src=>{
        if(!src)return;
        img.src=src;
        img.alt=entry.alt||entry.title;
        portrait.classList.add('has-portrait');
        if(active===entry){profileImage.src=src;profileImage.alt=img.alt;}
      });
      const caption=make('div','person-caption');
      const trigger=make('button','person-open','Apri scheda');
      trigger.type='button';
      trigger.setAttribute('aria-label','Apri scheda di '+entry.title);
      trigger.addEventListener('click',()=>openProfile(entry,img,trigger));
      caption.append(make('h2',null,entry.title),make('p','person-role',entry.role),trigger);
      badge.append(portrait,caption);
      badge.style.setProperty('--badge-delay',Math.min(index,5)*32+'ms');
      let tiltFrame=0;
      badge.addEventListener('pointermove',event=>{
        if(event.pointerType!=='mouse'||!motion.matches||!pointerMotion.matches)return;
        cancelAnimationFrame(tiltFrame);
        tiltFrame=requestAnimationFrame(()=>{
          const bounds=badge.getBoundingClientRect();
          const x=(event.clientX-bounds.left)/bounds.width-.5;
          const y=(event.clientY-bounds.top)/bounds.height-.5;
          badge.style.setProperty('--badge-tilt-x',(-y*10).toFixed(2)+'deg');
          badge.style.setProperty('--badge-tilt-y',(x*10).toFixed(2)+'deg');
          badge.style.setProperty('--badge-light',(x*100+50).toFixed(1)+'%');
        });
      });
      badge.addEventListener('pointerleave',()=>{
        cancelAnimationFrame(tiltFrame);
        badge.style.removeProperty('--badge-tilt-x');
        badge.style.removeProperty('--badge-tilt-y');
        badge.style.removeProperty('--badge-light');
      });
      return badge;
    });
    grid.replaceChildren(...cards);
    if(!cards.length)grid.append(make('p','entry-empty','Le schede dello staff saranno pubblicate qui.'));
    else if(appear)cards.forEach(card=>appear.observe(card));
    const linked=cards.find(card=>'#'+card.id===location.hash);
    if(linked)linked.scrollIntoView({block:'center'});
  }
  function metadata(entry) {
    document.title=entry.title+' | Artenauta Teatro';
    const description=intro(entry,155)||entry.title+' · Artenauta Teatro';
    for(const [selector,value] of [
      ['meta[name="description"]',description],['meta[property="og:title"]',document.title],
      ['meta[property="og:description"]',description],['meta[property="og:type"]',entry.kind==='news'||entry.kind==='press'?'article':'website']
    ])document.querySelector(selector)?.setAttribute('content',value);
    if(location.protocol!=='file:'){
      const canonical=document.createElement('link');
      canonical.rel='canonical';
      canonical.href='https://artenautateatro.it'+cms.entryUrl(entry);
      document.head.append(canonical);
    }
  }
  function newsReader(entry,box,title,back,category,summary,meta){
    const header=title.closest('.article-intro');
    const shell=title.parentElement;
    header.classList.add('news-intro');
    const bar=make('div','news-tools');
    back.textContent='Tutte le notizie';
    const share=make('button','news-share','Condividi');
    share.type='button';
    share.setAttribute('aria-live','polite');
    share.onclick=async()=>{
      const url=new URL(cms.entryUrl(entry),document.baseURI).href;
      try{
        if(navigator.share){await navigator.share({title:entry.title,url});return;}
        await navigator.clipboard.writeText(url);
        share.textContent='Link copiato';
        setTimeout(()=>share.textContent='Condividi',2300);
      }catch(error){if(error.name!=='AbortError')window.prompt('Copia il link della notizia',url);}
    };
    bar.append(back,share);
    const opening=make('div','news-opening'),text=make('div','news-heading');
    const date=dateLabel(entry.date);
    category.textContent=date||'Artenauta Teatro';
    const minutes=Math.max(1,Math.ceil(entry.body.trim().split(/\s+/).length/210));
    meta.textContent=[entry.author?'di '+entry.author:'',minutes+' min di lettura'].filter(Boolean).join('   ·   ');
    meta.hidden=false;
    text.append(category,title,summary,meta);
    opening.append(text);
    if(entry.image){
      const cover=visual(entry,'single',true);
      const img=cover.querySelector('img');
      img.loading='eager';img.fetchPriority='high';
      img.addEventListener('load',()=>cover.classList.toggle('portrait',img.naturalHeight>img.naturalWidth),{once:true});
      opening.append(cover);
    }else if(entry.source)meta.textContent+=' · '+entry.source;
    shell.replaceChildren(bar,opening);
    const marker=make('div','news-progress');
    marker.setAttribute('aria-hidden','true');
    const masthead=document.querySelector('.site-header');
    masthead.append(marker);
    function progress(){
      const start=masthead.offsetHeight;
      const bottom=box.getBoundingClientRect().bottom+scrollY;
      marker.style.transform='scaleX('+Math.min(1,scrollY/Math.max(1,bottom-innerHeight+start))+')';
    }
    window.addEventListener('scroll',progress,{passive:true});
    window.addEventListener('resize',progress);
    requestAnimationFrame(progress);
    const end=make('div','news-end');
    const toNews=back.cloneNode(true);
    end.append(toNews);
    queueMicrotask(()=>box.append(end));
  }
  function article(entries) {
    const box=document.querySelector('[data-article]');
    if(!box)return;
    if(document.querySelector('base'))document.querySelector('.skip').href=location.pathname+location.search+'#contenuto';
    const entry=cms.routedEntry(entries);
    const title=document.querySelector('[data-article-title]');
    box.replaceChildren();
    if(!entry){
      title.textContent='Contenuto non disponibile';
      const noindex=make('meta');noindex.name='robots';noindex.content='noindex';document.head.append(noindex);
      box.append(button('Torna alle notizie','notizie.html'));return;
    }
    metadata(entry);
    title.textContent=entry.title;
    const category=document.querySelector('[data-article-category]');
    category.textContent={section:'Approfondimenti',album:'Galleria fotografica',press:'Rassegna stampa',news:'Notizie',video:'Video',production:'Archivio spettacoli'}[entry.kind];
    category.hidden=false;
    const meta=document.querySelector('[data-article-meta]');
    meta.textContent=entry.kind==='production'?dateLabel(entry.date):
      entry.kind==='album'?[details(entry),countPhotos(entry)].filter(Boolean).join(' · '):details(entry);
    meta.hidden=!meta.textContent;
    const summary=document.querySelector('[data-article-summary]');
    summary.replaceChildren(cms.formattedInline(entry.summary));
    summary.hidden=!entry.summary;
    const back=document.querySelector('.page-back');
    const path={section:['Home','index.html'],album:['Tutti gli album','galleria.html'],press:['Rassegna stampa','rassegna-stampa.html'],video:['Video','video.html'],production:['Archivio spettacoli','archivio.html']}[entry.kind];
    if(path){back.textContent=path[0];back.href=path[1];}
    if(entry.kind==='album'){
      if(entry.body)box.append(cms.formattedBody(entry.body));
      const grid=make('div','archive-grid album-detail-grid');
      const photos=entry.photos.map((photo,index)=>visual({...photo,title:photo.alt||entry.title+' · Foto '+(index+1)},'gallery'));
      grid.append(...photos);box.append(grid);return;
    }
    if(entry.kind==='news')newsReader(entry,box,title,back,category,summary,meta);
    else if(entry.image&&entry.kind!=='video'&&!entry.photos?.some(photo=>photo.image===entry.image))box.append(visual(entry,'single',false));
    if(entry.body)box.append(cms.formattedBody(entry.body));
    if(entry.kind==='production'&&(entry.cast||entry.credits||entry.author)){
      const credits=make('section','production-credits');
      credits.append(make('h2',null,'Cast e crediti'));
      if(entry.author)credits.append(make('h3',null,'Regia'),make('p',null,entry.author));
      if(entry.cast)credits.append(make('h3',null,'Interpreti'),cms.formattedBody(entry.cast,'h4'));
      if(entry.credits)credits.append(make('h3',null,'Crediti'),cms.formattedBody(entry.credits,'h4'));
      box.append(credits);
    }
    if(['press','production'].includes(entry.kind)&&entry.photos.length){
      const section=make('section','press-scans');
      section.append(make('h2',null,entry.kind==='production'?'Fotografie di scena':'Ritagli e fotografie'));
      const grid=make('div','press-scan-grid');
      entry.photos.forEach((photo,index)=>{
        const description=photo.alt||entry.title+' · Immagine '+(index+1);
        const frame=visual({...photo,title:description},'gallery');
        if(photo.alt)frame.append(make('figcaption',null,photo.alt));
        grid.append(frame);
      });
      section.append(grid);box.append(section);
    }
    if(entry.link&&entry.kind!=='video'){
      const info=make('aside','original-link');
      info.append(button(entry.kind==='press'?'Apri la pubblicazione originale':entry.label||'Scopri di più',entry.link,'wine'));
      box.append(info);
    }
  }
  const publicContent=cms.readPublic();
  window.ArtenautaPubblici=publicContent;
  publicContent.then(data=>{
    if(data.unavailable){
      for(const area of document.querySelectorAll('[data-cms-list],[data-cms-staff],[data-article]')){
        area.replaceChildren(make('p','entry-empty','I contenuti pubblicati sono temporaneamente irraggiungibili. Riprova tra poco.'));
      }
      return;
    }
    const sorted=[...data.items].sort((a,b)=>b.date.localeCompare(a.date));
    const news=sorted.filter(entry=>entry.kind==='news');
    const featured=(!data.featuredUntil||Date.parse(data.featuredUntil)>Date.now())&&news.find(entry=>entry.id===data.featured);
    const homeNews=featured?[featured,...news.filter(entry=>entry!==featured)]:news;
    const press=sorted.filter(entry=>entry.kind==='press');
    document.querySelectorAll('[data-cms-list]').forEach(target=>{
      const kind=target.dataset.cmsList;
      list(target,kind==='press'?press:kind==='home'?homeNews.slice(0,3):news,kind,featured);
    });
    const showGallery=()=>gallery(data.items,data.items.filter(entry=>entry.kind==='album').sort((a,b)=>b.date.localeCompare(a.date)));
    showGallery();
    for(const [kind,selector,label] of [['photo','[data-cms-gallery]','Altre foto'],['album','[data-album-list]','Altri album']]){
      const grid=document.querySelector(selector);
      if(!grid||!data.pending?.some(p=>p.kind===kind))continue;
      const more=make('button','button button-wine archive-next',label);
      more.type='button';grid.after(more);
      more.onclick=async()=>{
        more.disabled=true;
        try{
          await data.more(kind);showGallery();more.textContent=label;
          more.hidden=!data.pending.some(p=>p.kind===kind);
        }catch{more.textContent='Riprova';}
        finally{more.disabled=false;}
      };
    }
    staff(data.items);
    sections(data.items.filter(entry=>entry.kind==='section'));
    article(data.items);
  });
})();

