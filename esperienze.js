(() => {
  const cms=window.ArtenautaCMS;
  const types={news:['articoli','Notizia'],press:['articoli','Rassegna stampa'],photo:['media','Foto'],album:['media','Album'],video:['media','Video'],production:['pagine','Spettacolo'],staff:['persone','Staff'],section:['pagine','Approfondimento'],guide:['pagine','Guida']};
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
    const external=cms.externalVideo(item.video?.url);
    if(external){
      dialog.addEventListener('close',()=>{
        screen.replaceChildren();status.replaceChildren();trigger?.focus({preventScroll:true});
      },{once:true});
      dialog.showModal();close.focus();
      cms.showExternalVideo(external,item.title,screen,status);
      return;
    }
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
      const provider=cms.externalVideo(item.video?.url)?.provider;
      area.setAttribute('aria-label','Riproduci '+item.title+(provider?' tramite '+provider:''));
      if(provider&&!item.image)area.classList.add('video-curtain');
      area.addEventListener('click',()=>playback(item,area));
      const play=node('span','video-cover-play');
      play.setAttribute('aria-hidden','true');area.append(play);
      const label=node('span','video-cover-verb',provider?'Riproduci con '+provider:'Riproduci');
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
  function mediaCard(item){
    const card=node('article','screening-card');
    card.id=item.id;
    card.dataset.entryId=item.id;
    const copy=node('div','service-card-copy');
    copy.append(node('h3',null,item.title));
    if(item.date){
      const time=node('time','service-date',new Intl.DateTimeFormat('it-IT',{dateStyle:'long',timeZone:'UTC'}).format(new Date(item.date+'T12:00:00Z')));
      time.dateTime=item.date;copy.append(time);
    }
    const summary=item.summary||cms.formattedInline(item.body||'').textContent.trim();
    if(summary)copy.append(node('p','video-summary',summary));
    copy.append(link('Apri la scheda',cms.entryUrl(item)));
    card.append(cover(item,true),copy);
    return card;
  }
  function archive(data){
    const grid=document.querySelector('[data-archive-entries]');
    if(!grid)return;
    const entries=data.items.filter(item=>item.kind==='production').sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title,'it'));
    const controls=document.querySelector('[data-archive-tools]');
    const status=document.querySelector('[data-archive-status]');
    const query=controls.querySelector('[data-archive-query]');
    const year=controls.querySelector('[data-archive-year]');
    if(!entries.length){
      status.textContent=data.unavailable?'L’archivio è momentaneamente indisponibile.':'Le schede degli spettacoli saranno pubblicate qui.';
      return;
    }
    for(const value of [...new Set(entries.map(item=>item.date.slice(0,4)).filter(Boolean))]){
      const option=node('option',null,value);option.value=value;year.append(option);
    }
    const createCard=item=>{
      const card=node('article','production-card');card.dataset.reveal='';
      const anchor=link(item.title,cms.entryUrl(item),'');
      anchor.textContent='';
      const imageRef=item.image||item.photos[0]?.image;
      if(imageRef){
        const art=node('div','production-image');
        anchor.append(art);
        const load=()=>cms.publicImage(imageRef).then(source=>{
          if(!source)return;
          const image=node('img');image.loading='lazy';image.decoding='async';image.src=source;
          image.alt='';art.append(image);
        });
        if('IntersectionObserver' in window){
          const observer=new IntersectionObserver(records=>{
            if(records.some(record=>record.isIntersecting)){observer.disconnect();load();}
          },{rootMargin:'240px'});
          observer.observe(art);
        }else load();
      }
      const copy=node('div','production-card-copy');
      if(item.date)copy.append(node('p','service-date',item.date.slice(0,4)));
      copy.append(node('h2',null,item.title));
      if(item.summary)copy.append(node('p',null,item.summary));
      const info=[item.photos.length?item.photos.length+' foto':'',item.video?'Video':''].filter(Boolean).join(' · ');
      if(info)copy.append(node('p','production-card-info',info));
      copy.append(node('span','production-card-more','Apri scheda'));
      anchor.append(copy);card.append(anchor);grid.append(card);
      window.artenautaRivela?.(card);
      return {card,item,words:normalized([item.title,item.author,item.cast,item.summary].join(' '))};
    };
    const cards=entries.map(createCard);
    const pending=()=>data.pending?.filter(p=>p.kind==='production')||[];
    const more=button('Mostra altri spettacoli','button-wine archive-next');
    grid.after(more);
    for(const value of [...new Set(pending().flatMap(p=>p.years))].sort().reverse()){
      if(![...year.options].some(o=>o.value===value))year.append(new Option(value,value));
    }
    controls.hidden=false;
    const filter=()=>{
      const terms=normalized(query.value).trim().split(/\s+/).filter(Boolean);
      let count=0;
      for(const {card,item,words} of cards){
        card.hidden=!(terms.every(term=>words.includes(term))&&(!year.value||item.date.startsWith(year.value)));
        if(!card.hidden)count++;
      }
      more.hidden=!pending().some(p=>!year.value||p.years.includes(year.value));
      status.textContent=count===0?(more.hidden?'Nessuno spettacolo corrisponde alla ricerca.':'Nessun risultato nelle pagine caricate.'):
        count===1?'1 spettacolo':count+' spettacoli';
    };
    query.addEventListener('input',filter);
    more.onclick=async()=>{
      more.disabled=true;
      try{
        const before=data.items.length;
        await data.more('production',year.value);
        cards.push(...data.items.slice(before).map(createCard));filter();
      }catch{status.textContent='Pagina non disponibile. Riprova.';}
      finally{more.disabled=false;}
    };
    year.addEventListener('change',filter);
    filter();
  }
  function collections(data){
    const grid=document.querySelector('[data-service-entries]');
    if(!grid)return;
    const kind=grid.dataset.serviceEntries;
    const entries=data.items.filter(item=>item.kind===kind);
    if(kind==='video')entries.sort((a,b)=>b.date.localeCompare(a.date));
    grid.replaceChildren(...entries.map(mediaCard));
    const section=grid.closest('[data-editorial-collection]');
    if(section)section.renderMore=rows=>grid.append(...rows.map(mediaCard));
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
    const guideNav=document.querySelector('.diana-guide nav');
    if(guideNav){
      const chapters=[...guideNav.querySelectorAll('a')];
      const highlight=()=>{
        const current=chapters.find(link=>link.hash===location.hash)||chapters[0];
        for(const link of chapters){
          if(link===current)link.setAttribute('aria-current','location');
          else link.removeAttribute('aria-current');
        }
      };
      highlight();
      window.addEventListener('hashchange',highlight);
    }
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
      staff:'staff.html#'+item.id,photo:'galleria.html',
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
    const dynamic=()=>data.items.filter(item=>Object.hasOwn(types,item.kind)).map(item=>({href:itemHref(item),title:item.title,description:snippet(item.summary||item.role||item.body).slice(0,178),body:item.body,type:types[item.kind][0],label:types[item.kind][1]})).filter(item=>item.href);
    const pages=await fetch('indice-ricerca.json').then(res=>res.ok?res.json():[]).catch(()=>[]);
    const older=button('Cerca anche nell’archivio','button-ink archive-next');
    more.after(older);
    const nextPart=()=>data.pending?.find(p=>!select.value||types[p.kind]?.[0]===select.value);
    older.onclick=async()=>{
      older.disabled=true;
      try{
        for(let i=0;i<5&&nextPart();i++)await data.more(nextPart().kind);
        run();
      }catch{status.textContent='Archivio non disponibile. Riprova.';}
      finally{older.disabled=false;}
    };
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
      older.hidden=!suggestions.hidden||!nextPart();
      const rows=[...pages.map(item=>({...item,type:'pagine',label:'Pagina'})),...dynamic()];
      matches=(terms.length||category)?rows.flatMap(entry=>{
        if(category&&entry.type!==category)return [];
        const fields=[entry.title,entry.description,entry.body].map(normalized);
        const scores=terms.map(term=>fields[0].includes(term)?9:fields[1].includes(term)?4:fields[2].includes(term)?1:0);
        return scores.includes(0)?[]:[{entry,score:scores.reduce((a,b)=>a+b,0)+(terms.length&&fields[0]===normalized(query)?18:0)}];
      }).sort((a,b)=>b.score-a.score||a.entry.title.localeCompare(b.entry.title,'it')):[];
      status.textContent=suggestions.hidden?(matches.length===0?(older.hidden?'Nessun risultato. Prova con un’altra parola.':'Nessun risultato nelle pagine caricate.'):matches.length===1?'1 risultato':matches.length+' risultati'):'';
      results();
    }
    form.addEventListener('submit',event=>{event.preventDefault();run(true);});
    select.addEventListener('change',()=>run(true));
    more.addEventListener('click',()=>{const next=limit;limit+=10;results();list.children[next]?.querySelector('a')?.focus();});
    run();
  }

  function setupTour(){
    const root=document.querySelector('[data-diana-tour]');
    if(!root)return;
    const stops=[...root.querySelectorAll('[data-tour-stop]')];
    const byId=new Map(stops.map(stop=>[stop.id,stop]));
    const entries=[...root.querySelectorAll('.tour-step,.tour-pin')];
    const visited=new Set();
    const progress=root.querySelector('[data-tour-progress]');
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let current;

    function select(id,{scroll=false,animate=false}={}){
      const scene=byId.get(id);
      if(!scene)return;
      const changed=current!==id;
      const firstVisit=!visited.has(id);
      current=id;
      root.dataset.active=id;
      if(scroll||location.hash==='#'+id)visited.add(id);
      for(const stop of stops){
        stop.hidden=stop!==scene;
        stop.classList.remove('tour-entering');
      }
      for(const entry of entries){
        const selected=entry.dataset.tourGo===id;
        entry.classList.toggle('tour-visited',visited.has(entry.dataset.tourGo));
        if(selected)entry.setAttribute('aria-current','step');
        else entry.removeAttribute('aria-current');
      }
      progress.hidden=visited.size===0;
      progress.textContent=visited.size===stops.length?'Hai esplorato tutte le tappe.':visited.size+' di '+stops.length+' tappe esplorate';
      if(animate&&(changed||firstVisit)&&!motion.matches)scene.classList.add('tour-entering');
      if(scroll){
        scene.querySelector('h2').focus({preventScroll:true});
        scene.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
      }
    }
    function sync(){
      const id=location.hash.slice(1);
      if(byId.has(id))select(id,{scroll:true});
      else if(!id)select(stops[0].id);
    }
    root.addEventListener('click',event=>{
      const trigger=event.target.closest('a[data-tour-go]');
      if(!trigger||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      const id=trigger.dataset.tourGo;
      if(location.hash!=='#'+id)history.pushState(null,'','#'+id);
      select(id,{scroll:true,animate:true});
    });
    root.querySelector('.tour-route').addEventListener('keydown',event=>{
      const dir=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0;
      const steps=entries.slice(0,stops.length);
      const index=steps.indexOf(event.target);
      if(!dir||index<0)return;
      event.preventDefault();
      steps[(index+dir+steps.length)%steps.length].focus();
    });
    const map=root.querySelector('.tour-map');
    const rowControl=root.querySelector('[data-tour-rows]');
    const rowPicker=rowControl.querySelector('select');
    rowControl.hidden=false;
    map.classList.add('is-interactive');
    const rows=[...map.querySelectorAll('[data-tour-row]')];
    const sightline=map.querySelector('.tour-sightline');
    function viewRow(label){
      rowPicker.value=label;
      const row=rows.find(entry=>entry.dataset.tourRow===label);
      for(const entry of rows)entry.classList.toggle('tour-row-active',entry===row);
      map.classList.toggle('tour-row-highlight',!!row);
      if(row)sightline.setAttribute('d','M1068 '+(Number(row.querySelector('rect').getAttribute('y'))+19)+' Q1125 220 1068 65');
    }
    rowPicker.addEventListener('change',()=>viewRow(rowPicker.value));
    map.addEventListener('click',event=>{
      if(!event.target.matches('.tour-plan-seat,.tour-plan-accessible'))return;
      viewRow(event.target.closest('[data-tour-row]').dataset.tourRow);
    });
    const chapter=byId.get('palcoscenico');
    const lights=[...chapter.querySelectorAll('[data-tour-light]')];
    chapter.querySelector('.tour-light-controls').hidden=false;
    for(const light of lights)light.addEventListener('click',()=>{
      chapter.dataset.light=chapter.dataset.light===light.dataset.tourLight?'':light.dataset.tourLight;
      for(const control of lights)control.setAttribute('aria-pressed',String(control.dataset.tourLight===chapter.dataset.light));
    });
    window.addEventListener('hashchange',sync);
    const initial=location.hash.slice(1);
    select(byId.has(initial)?initial:stops[0].id);
    if(byId.has(initial))requestAnimationFrame(()=>{
      if(location.hash==='#'+initial)byId.get(initial).scrollIntoView({block:'start',behavior:'instant'});
    });
    return data=>{
      for(const [id,scene] of byId){
        const item=data.items.find(entry=>entry.kind==='tour'&&entry.zone===id&&entry.visible);
        if(!item)continue;
        if(item.title)scene.querySelector('h2').textContent=item.title;
        if(item.body)scene.querySelector('[data-tour-copy]').replaceChildren(cms.formattedBody(item.body,'h3'));
        if(item.image){
          const image=scene.querySelector('img');
          cms.publicImage(item.image).then(src=>{
            if(!src)return;
            const candidate=new Image();
            candidate.src=src;
            return candidate.decode().then(()=>{
              image.src=src;
              image.alt=item.alt;
              scene.querySelector('figcaption').textContent=item.source;
            });
          }).catch(()=>{});
        }
        if(item.video){
          const media=scene.querySelector('[data-tour-media]');
          const provider=cms.externalVideo(item.video.url)?.provider;
          const play=button(provider?'Riproduci con '+provider:'Riproduci dal dietro le quinte','button-ghost');
          play.addEventListener('click',()=>playback(item,play));
          media.append(play);media.hidden=false;
        }
      }
    };
  }
  const updateTour=setupTour();
  (window.ArtenautaPubblici||cms.readPublic()).then(data=>{
    const dialog=document.querySelector('[data-video-dialog]');
    dialog?.querySelector('[data-video-close]').addEventListener('click',()=>dialog.close());
    dialog?.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    updateTour?.(data);
    guides(data);
    collections(data);
    archive(data);
    search(data);
    if(page==='pagina'){
      const entry=cms.routedEntry(data.items);
      const box=document.querySelector('[data-article]');
      if(entry?.video&&box&&['video','production'].includes(entry.kind)){
        const featured=cover(entry,true);featured.classList.add('video-detail-cover');
        if(entry.kind==='production'){
          const section=node('section','production-film');section.append(node('h2',null,'Video dello spettacolo'),featured);box.append(section);
        }else box.prepend(featured);
      }
    }
  });
})();
