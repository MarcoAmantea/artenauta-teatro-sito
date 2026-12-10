(() => {
  const cms=window.ArtenautaCMS;
  const types={news:['articoli','Notizia'],press:['articoli','Rassegna stampa'],photo:['media','Foto'],album:['media','Album'],video:['media','Video'],staff:['persone','Staff'],section:['pagine','Approfondimento'],guide:['pagine','Guida'],presskit:['documenti','Materiale stampa']};
  const page=document.body.dataset.page;
  const node=(name,cls,value)=>{const el=document.createElement(name);if(cls)el.className=cls;if(value)el.textContent=value;return el;};
  const button=(label,cls='button-ink')=>{const el=node('button','button '+cls,label);el.type='button';return el;};
  function link(label,href,cls='button-ink'){
    const el=node('a',cls?'button '+cls:'',label);el.href=href;
    if(/^https:/.test(href)&&new URL(href).origin!==location.origin){el.target='_blank';el.rel='noopener noreferrer';}
    return el;
  }
  function playback(item,trigger){
    const dialog=document.querySelector('[data-video-dialog]');
    if(!dialog||dialog.open)return;
    const screen=dialog.querySelector('[data-video-screen]');
    const heading=dialog.querySelector('#video-dialog-title');
    const status=dialog.querySelector('[data-video-status]');
    const close=dialog.querySelector('[data-video-close]');
    heading.textContent=item.title;
    status.textContent='Caricamento del video…';
    const video=node('video','video-player');
    video.controls=true;
    video.playsInline=true;
    video.setAttribute('aria-label',item.title);
    screen.replaceChildren(video);
    let source;
    let active=true;
    function cleanup(){
      active=false;video.pause();video.removeAttribute('src');video.load();
      screen.replaceChildren();source?.dispose();
      trigger?.focus({preventScroll:true});
    }
    dialog.addEventListener('close',cleanup,{once:true});
    video.addEventListener('loadedmetadata',()=>{if(active)status.textContent='';});
    video.addEventListener('error',()=>{if(active)status.textContent='Il video non si è caricato. Chiudi la finestra e riprova.';});
    dialog.showModal();
    close.focus();
    cms.videoSource(item.video.file).then(playable=>{
      if(!active){playable?.dispose();return;}
      if(!playable)throw Error('Missing video');
      source=playable;video.src=source.src;
      return video.play().catch(()=>{});
    }).catch(()=>{if(active)status.textContent='Il video è temporaneamente indisponibile.';});
  }
  function cover(item,trigger){
    const area=node(trigger?'button':'div','video-cover');
    if(trigger){
      area.type='button';
      area.setAttribute('aria-label','Riproduci '+item.title);
      area.addEventListener('click',()=>playback(item,area));
      const play=node('span','video-cover-play');
      play.setAttribute('aria-hidden','true');area.append(play);
      const label=node('span','video-cover-verb','Riproduci');
      label.setAttribute('aria-hidden','true');area.append(label);
    }
    if(item.image){
      cms.publicImage(item.image).then(src=>{
        if(!src)return;
        const img=node('img');img.src=src;img.alt=item.alt;
        img.loading='lazy';img.decoding='async';area.prepend(img);
      });
    }
    return area;
  }
  function mediaCard(item,kind){
    const isVideo=kind==='video';
    const card=node('article',isVideo?'screening-card':'service-media-card');
    card.id=item.id;
    const copy=node('div','service-card-copy');
    copy.append(node('h3',null,item.title));
    if(item.date){
      const time=node('time','service-date',new Intl.DateTimeFormat('it-IT',{dateStyle:'long',timeZone:'UTC'}).format(new Date(item.date+'T12:00:00Z')));
      time.dateTime=item.date;copy.append(time);
    }
    if(isVideo){
      const summary=item.summary||cms.formattedInline(item.body||'').textContent.trim();
      if(summary)copy.append(node('p','video-summary',summary));
      copy.append(link('Apri la scheda',cms.entryUrl(item)));
    }else{
      const body=item.summary||item.body;
      if(body)copy.append(cms.formattedBody(body));
      if(item.document){
        const download=button('Scarica PDF');
        const status=node('p','service-feedback');status.setAttribute('role','status');
        download.addEventListener('click',async()=>{
          download.disabled=true;status.textContent='Preparazione del PDF…';
          try{await cms.downloadDocument(item.document,item.title);status.textContent='Download avviato.';}
          catch{status.textContent='Download non riuscito. Riprova tra poco.';}
          finally{download.disabled=false;}
        });
        copy.append(download,status);
      }
      if(item.link)copy.append(link(item.label||'Apri materiale',item.link));
    }
    if(isVideo||item.image)card.append(cover(item,isVideo));
    card.append(copy);
    return card;
  }
  function collections(data){
    const grid=document.querySelector('[data-service-entries]');
    if(!grid)return;
    const kind=grid.dataset.serviceEntries;
    const entries=data.items.filter(item=>item.kind===kind);
    if(kind==='video')entries.sort((a,b)=>b.date.localeCompare(a.date));
    grid.replaceChildren(...entries.map(item=>mediaCard(item,kind)));
    if(!entries.length&&kind==='video'){
      const copy=node('p','service-empty','I video della compagnia saranno pubblicati qui.');
      grid.append(copy);
    }
    if(location.hash){
      const linked=entries.find(item=>'#'+item.id===location.hash);
      if(linked)document.getElementById(linked.id)?.scrollIntoView({block:'center'});
    }
  }
  function guides(data){
    document.querySelectorAll('[data-guida]').forEach(area=>{
      const entries=data.items.filter(item=>item.kind==='guide'&&item.zone===area.dataset.guida);
      if(!entries.length){area.closest('.service-chapter').hidden=true;document.querySelector('.service-jump a[href="#'+area.dataset.guida+'"]')?.remove();return;}
      for(const entry of entries){
        const copy=node('div','service-guide-copy');
        copy.append(node('h3',null,entry.title),cms.formattedBody(entry.body));
        if(entry.link)copy.append(link(entry.label||'Approfondisci',entry.link));
        area.append(copy);
      }
    });
    document.querySelector('[data-copy-address]')?.addEventListener('click',async()=>{
      const address='Teatro Comunale Diana, Piazza Luigi Guerritore 17, 84014 Nocera Inferiore (SA)';
      const status=document.querySelector('[data-copy-status]');
      try{await navigator.clipboard.writeText(address);status.textContent='Indirizzo copiato.';}
      catch{status.textContent=address;}
    });
  }
  const normalized=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const snippet=value=>String(value||'').replace(/[*_]+/g,'').trim();
  function itemHref(item){
    return cms.entryUrl(item)||({
      staff:'staff.html#'+item.id,photo:'galleria.html',presskit:'area-stampa.html#'+item.id,
      guide: (['arrivo','biglietti','accessibilita'].includes(item.zone)?'prima-volta-al-diana.html':'scuole-famiglie-gruppi.html')+'#'+(item.zone||'arrivo')
    })[item.kind];
  }
  async function search(data){
    const form=document.querySelector('[data-site-search]');
    if(!form)return;
    const input=form.elements.q,select=form.elements.tipo;
    const list=document.querySelector('[data-search-results]');
    const status=document.querySelector('[data-search-status]');
    const more=document.querySelector('[data-search-more]');
    const suggestions=document.querySelector('[data-search-suggestions]');
    const args=new URLSearchParams(location.search);
    input.value=(args.get('q')||'').slice(0,120);select.value=args.get('tipo')||'';
    const dynamic=data.items.map(item=>({href:itemHref(item),title:item.title,description:snippet(item.summary||item.role||item.body).slice(0,178),body:item.body,type:types[item.kind][0],label:types[item.kind][1]})).filter(item=>item.href);
    const pages=await fetch('indice-ricerca.json').then(res=>res.ok?res.json():[]).catch(()=>[]);
    const rows=[...pages.map(item=>({...item,type:'pagine',label:'Pagina'})),...dynamic];
    let matches=[];
    let limit=10;
    function results(){
      list.replaceChildren(...matches.slice(0,limit).map(({entry})=>{
        const li=node('li','search-hit');
        const title=node('h2');
        title.append(link(entry.title,entry.href,''));
        li.append(node('span','service-tag',entry.label),title);
        if(entry.description)li.append(node('p',null,entry.description));
        return li;
      }));
      more.hidden=matches.length<=limit;
    }
    function run(update=false){
      const query=input.value.trim();
      const terms=[...new Set(normalized(query).match(/[\p{L}\d]+/gu)||[])];
      const category=select.value;
      if(update){
        const next=new URL(location.href);
        next.search='';
        if(query)next.searchParams.set('q',query);
        if(category)next.searchParams.set('tipo',category);
        history.replaceState(null,'',next);
      }
      suggestions.hidden=!!(terms.length||category);
      limit=10;
      matches=(terms.length||category)?rows.flatMap(entry=>{
        if(category&&entry.type!==category)return [];
        const fields=[entry.title,entry.description,entry.body].map(normalized);
        const scores=terms.map(term=>fields[0].includes(term)?9:fields[1].includes(term)?4:fields[2].includes(term)?1:0);
        return scores.includes(0)?[]:[{entry,score:scores.reduce((a,b)=>a+b,0)+(terms.length&&fields[0]===normalized(query)?18:0)}];
      }).sort((a,b)=>b.score-a.score||a.entry.title.localeCompare(b.entry.title,'it')):[];
      status.textContent=suggestions.hidden?(matches.length===0?'Nessun risultato. Prova con un’altra parola.':matches.length===1?'1 risultato':matches.length+' risultati'):'';
      results();
    }
    form.addEventListener('submit',event=>{event.preventDefault();run(true);});
    select.addEventListener('change',()=>run(true));
    more.addEventListener('click',()=>{const next=limit;limit+=10;results();list.children[next]?.querySelector('a')?.focus();});
    run();
  }
  (window.ArtenautaPubblici||cms.readPublic()).then(data=>{
    const dialog=document.querySelector('[data-video-dialog]');
    dialog?.querySelector('[data-video-close]').addEventListener('click',()=>dialog.close());
    dialog?.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    guides(data);
    collections(data);
    search(data);
    if(page==='pagina'){
      const entry=cms.routedEntry(data.items);
      const box=document.querySelector('[data-article]');
      if(entry?.kind==='video'&&box){
        const featured=cover(entry,true);featured.classList.add('video-detail-cover');
        box.prepend(featured);
      }
    }
  });
})();
