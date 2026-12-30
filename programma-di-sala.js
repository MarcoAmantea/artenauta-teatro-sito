
(() => {
  const configurazione=window.artenautaFirebase;
  const overview=document.querySelector('[data-room-list]');
  const programme=document.querySelector('[data-room-programme]');
  if(!configurazione?.projectId||!(overview||programme))return;

  const origin='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(configurazione.projectId)+'/databases/(default)/documents';
  const baseArgs=configurazione.apiKey?{key:configurazione.apiKey}:{};
  const bookingOrigin='https://botteghino.artenautateatro.it';
  const venueDefault='Teatro Comunale Diana';
  const listingFields=['titolo','data','attivo','prenotazioniChiuse','seatMapKey','regista','eventoSpeciale','luogo','modalitaCassa'];
  const replicaFields=listingFields.concat('prezzoBase','prezzoRidotto','riduzioniAttive','tariffeRidotte','integrazioneRidotti');
  const detailFields=replicaFields.concat('descrizione','attori','locandinaUrl','locandina','imageUrl','genere','durata');
  const locale={timeZone:'Europe/Rome'};
  const month=new Intl.DateTimeFormat('it-IT',{...locale,month:'short'});
  const day=new Intl.DateTimeFormat('it-IT',{...locale,day:'2-digit'});
  const date=new Intl.DateTimeFormat('it-IT',{...locale,weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const time=new Intl.DateTimeFormat('it-IT',{...locale,hour:'2-digit',minute:'2-digit'});
  const euro=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'});

  function byId(id){return typeof id==='string'&&/^[\w-]{1,120}$/.test(id);}
  function label(value){
    const text=raw=>typeof raw==='string'?raw.trim():'';
    if(value?.arrayValue)return (value.arrayValue.values||[]).map(entry=>text(entry.stringValue)).filter(Boolean).join('\n');
    return text(value?.stringValue);
  }
  function cents(value){
    const amount=Number(value?.integerValue??value?.doubleValue);
    return Number.isSafeInteger(amount)&&amount>0?amount:null;
  }
  function discounts(fields){
    if(fields.riduzioniAttive?.booleanValue!==true)return [];
    const rates=fields.tariffeRidotte?.arrayValue;
    if(!rates){
      const amount=cents(fields.prezzoRidotto);
      return amount?[{name:'Under 25 / over 65',amount,requirement:''}]:[];
    }
    return (rates.values||[]).map(entry=>{
      const rate=entry.mapValue?.fields||{};
      return {name:label(rate.label),amount:cents(rate.priceCents),requirement:label(rate.requirement)};
    }).filter(rate=>rate.name&&rate.amount);
  }
  function showFromDoc(doc){
    const f=doc?.fields;
    const id=doc?.name?.split('/').at(-1);
    if(!f||!byId(id)||f.attivo?.booleanValue===false)return null;
    const title=label(f.titolo);
    const date=Date.parse(f.data?.timestampValue);
    if(!title||!Number.isFinite(date))return null;
    return {
      id,title,date,version:doc.updateTime,
      closed:f.prenotazioniChiuse?.booleanValue===true||label(f.seatMapKey)!=='diana-official',
      director:label(f.regista),plot:label(f.descrizione),cast:label(f.attori),
      poster:[f.locandinaUrl,f.locandina,f.imageUrl].map(label).find(allowedImage)||'',
      venue:label(f.luogo)||venueDefault,genre:label(f.genere),duration:label(f.durata),
      full:cents(f.prezzoBase),discounts:discounts(f),
      topUp:f.integrazioneRidotti?.booleanValue===true,onlineOnly:label(f.modalitaCassa)==='solo-online',cashOnly:label(f.modalitaCassa)==='solo-cassa',
      special:f.eventoSpeciale?.booleanValue===true,
    };
  }
  function allowedImage(src){
    return /^https:\/\/\S+$/i.test(src)||/^data:image\/(?:jpeg|png|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(src);
  }
  function href(id){return 'programma-di-sala.html?show='+encodeURIComponent(id);}
  function bookingHref(id){return bookingOrigin+'/prenota?show='+encodeURIComponent(id);}
  function normalized(value){return value.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('it');}
  function key(show){return normalized(show.title)+'|'+normalized(show.venue);}
  function el(tag,css,text){
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(text)node.textContent=text;
    return node;
  }
  function link(label,url,css){
    const anchor=el('a',css,label);
    anchor.href=url;
    return anchor;
  }
  function fullDate(value){return date.format(value)+' · ore '+time.format(value);}
  function iso(value){return new Date(value).toISOString();}
  function dateTile(value){
    const tile=el('time','sala-date-tile');
    tile.dateTime=iso(value);
    tile.setAttribute('aria-label',fullDate(value));
    tile.append(el('strong',null,day.format(value)),el('span',null,month.format(value).replace('.','')));
    return tile;
  }

  async function runQuery({where,sort,fields},signal){
    const limit=24;
    const structuredQuery={
      from:[{collectionId:'spettacoli'}],
      select:{fields:fields.map(fieldPath=>({fieldPath}))},
      where,limit,
      orderBy:(sort?['data','__name__']:['__name__']).map(fieldPath=>({field:{fieldPath},direction:'ASCENDING'})),
    };
    const documents=[];
    while(!signal.aborted){
      const response=await fetch(origin+':runQuery?'+new URLSearchParams(baseArgs),{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({structuredQuery}),cache:'no-store',signal,
      });
      if(!response.ok)throw Error('Cartellone non disponibile');
      const page=(await response.json()).flatMap(row=>row.document?[row.document]:[]);
      documents.push(...page);
      const last=page.at(-1);
      if(page.length<limit||!last)break;
      structuredQuery.startAt={before:false,values:sort?[last.fields.data,{referenceValue:last.name}]:[{referenceValue:last.name}]};
    }
    signal.throwIfAborted();
    return documents.map(showFromDoc).filter(Boolean);
  }
  function where(fieldPath,op,value){return {fieldFilter:{field:{fieldPath},op,value}};}
  async function readShow(id,signal){
    const query=new URLSearchParams(baseArgs);
    detailFields.forEach(field=>query.append('mask.fieldPaths',field));
    const response=await fetch(origin+'/spettacoli/'+encodeURIComponent(id)+'?'+query,{cache:'no-store',signal});
    if(response.status===404)return null;
    if(!response.ok)throw Error('Spettacolo non disponibile');
    const doc=await response.json();
    return showFromDoc(doc);
  }
  async function checkAvailability(shows,signal){
    await Promise.all(shows.filter(show=>!show.closed&&show.date>Date.now()).map(async show=>{
      const query=new URLSearchParams(baseArgs);
      query.append('mask.fieldPaths','onlineBookingClosed');
      query.append('mask.fieldPaths','onlineBookingRemaining');
      const response=await fetch(origin+'/showAvailability/'+encodeURIComponent(show.id)+'?'+query,{cache:'no-store',signal});
      if(response.status===404)return;
      if(!response.ok)throw Error('Disponibilità non aggiornata');
      const {fields}=await response.json();
      const limit=fields?.onlineBookingClosed?.booleanValue===true||fields?.onlineBookingRemaining?.integerValue==='0';
      show.closed=limit&&show.onlineOnly;
      show.cashOnly=show.cashOnly || (limit&&!show.onlineOnly);
    }));
  }
  function schedule(shows,render){
    const next=shows.find(show=>show.date>Date.now());
    if(!next)return;
    return setTimeout(render,Math.min(2147483647,Math.max(100,next.date-Date.now()+40)));
  }
  function liveChecks(refresh,render){
    const resume=()=>{
      if(document.hidden)return;
      render();
      refresh();
    };
    window.addEventListener('artenauta:cartellone',refresh);
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('pageshow',event=>{if(event.persisted)resume();});
  }

  if(overview){
    const list=overview.querySelector('[data-sala-list-items]');
    const message=overview.querySelector('[data-sala-list-status]');
    const retry=overview.querySelector('[data-sala-list-retry]');
    let shows=[],timer,ready=false,pending=false,queued=false;
    const posters=new Map();
    const previews=new WeakMap();
    async function showPoster(box){
      const first=previews.get(box);
      const revision=first.id+'|'+first.version;
      if(!posters.has(revision)){
        posters.set(revision,readShow(first.id,AbortSignal.timeout(8000))
          .then(show=>show&&key(show)===key(first)?show.poster:'')
          .catch(()=>{posters.delete(revision);return '';}));
      }
      const source=await posters.get(revision);
      if(!source||!box.isConnected)return;
      const image=new Image();
      image.alt='';
      image.src=source;
      try{await image.decode();}catch{return;}
      if(!box.isConnected)return;
      const glow=image.cloneNode();
      glow.className='sala-glow';
      box.replaceChildren(glow,image);
    }
    const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        observer.unobserve(entry.target);
        showPoster(entry.target);
      }
    },{rootMargin:'220px'}):null;
    function render(){
      if(!ready)return;
      observer?.disconnect();
      clearTimeout(timer);
      const active=shows.filter(show=>show.date>Date.now());
      const groups=new Map();
      for(const show of active){
        const id=key(show);
        if(!groups.has(id))groups.set(id,[]);
        groups.get(id).push(show);
      }
      const cards=[...groups.values()].map((replicas,index)=>{
        const first=replicas[0];
        const tile=dateTile(first.date);
        const info=el('div','sala-list-copy');
        const meta=el('p','sala-list-meta',[
          time.format(first.date),
          replicas.length>1?replicas.length+' repliche':'',
          first.special?'Evento speciale':'',
          replicas.every(show=>show.closed)?'Prenotazioni chiuse':'',
        ].filter(Boolean).join(' · '));
        info.append(el('h3',null,first.title),meta);
        const entry=el('li','sala-list-item');
        const anchor=link('',href(first.id),'sala-list-card');
        const preview=el('div','sala-preview');
        const emblem=new Image();
        emblem.src='media/logo-360w.webp';
        emblem.className='sala-emblem';
        emblem.alt='';
        preview.append(emblem);
        previews.set(preview,first);
        const row=el('div','sala-summary');
        row.append(tile,info);
        anchor.append(preview,row);
        const actions=el('div','sala-card-actions');
        const detail=link('Programma di sala ↗',href(first.id),'sala-list-read');
        detail.setAttribute('aria-label','Programma di sala · '+first.title);
        actions.append(detail);
        if(replicas.some(show=>!show.closed)){
          const multiple=replicas.length>1;
          const book=link(multiple?'Date':'Prenota',multiple?href(first.id)+'#date-sala':bookingHref(first.id),'button button-wine');
          book.setAttribute('aria-label',(multiple?'Scegli una data per ':'Prenota ')+first.title);
          actions.append(book);
        }
        entry.append(anchor,actions);
        entry.style.setProperty('--sala-delay',Math.min(index,5)*48+'ms');
        return entry;
      });
      list.replaceChildren(...cards);
      list.querySelectorAll('.sala-preview').forEach(box=>observer?observer.observe(box):showPoster(box));
      message.textContent=cards.length?'':'Al momento non ci sono spettacoli in programma.';
      message.hidden=cards.length>0;
      timer=schedule(active,render);
    }
    async function refresh(){
      if(pending){queued=true;return;}
      pending=true;
      retry.hidden=true;
      if(!ready){message.hidden=false;message.textContent='Caricamento del cartellone…';}
      try{
        let updated=await window.leggiCartellone(AbortSignal.timeout(5000));
        if(!updated){
          updated=await runQuery({fields:listingFields,sort:true,where:where('data','GREATER_THAN',{timestampValue:iso(Date.now())})},AbortSignal.timeout(8500));
          await checkAvailability(updated.filter(show=>show.onlineOnly),AbortSignal.timeout(6500));
        }
        if(ready&&JSON.stringify(updated)===JSON.stringify(shows))return;
        shows=updated;
        ready=true;
        render();
      }catch{
        if(!ready){message.hidden=false;message.textContent='Il cartellone è temporaneamente indisponibile.';retry.hidden=false;}
      }finally{pending=false;if(queued){queued=false;refresh();}}
    }
    retry.addEventListener('click',refresh);
    liveChecks(refresh,render);
    refresh();
  }

  if(programme){
    const get=name=>programme.querySelector('[data-sala-'+name+']');
    const parts=[...programme.querySelectorAll('[data-sala-content]')];
    const loading=get('loading');
    const showId=new URLSearchParams(location.search).get('show');
    let current=null,replicas=[],timer,pending=false,queued=false,calendarVersion;
    const put=(name,text)=>{const node=get(name);node.textContent=text;node.hidden=!text;};
    function notice(message,canRetry=false){
      const area=loading.querySelector('.shell');
      const status=el('p',null,message);status.setAttribute('role','status');
      const next=link('Vedi il cartellone','rassegna.html','button button-ivory');
      const actions=el('div','sala-actions');
      if(canRetry){
        const retry=el('button','button button-ghost','Riprova');
        retry.type='button';retry.addEventListener('click',refresh);actions.append(retry);
      }
      actions.append(next);
      area.replaceChildren(el('h1',null,'Programma di sala'),status,actions);
      loading.hidden=false;
      for(const part of parts)part.hidden=true;
    }
    function credit(name,value){
      const block=get(name);
      block.hidden=!value;
      block.querySelector('dd').textContent=value;
    }
    function poster(){
      const frame=get('poster');
      const fallback=get('fallback');
      const anchor=frame.querySelector('a');
      const image=frame.querySelector('img');
      if(!current.poster){frame.hidden=true;fallback.hidden=false;image.removeAttribute('src');return;}
      if(image.getAttribute('src')===current.poster&&image.complete&&image.naturalWidth===0)return;
      frame.hidden=false;
      fallback.hidden=true;
      anchor.href=current.poster;
      image.alt='Locandina di '+current.title;
      if(image.getAttribute('src')!==current.poster)image.src=current.poster;
    }
    get('poster').querySelector('img').addEventListener('error',()=>{
      get('poster').hidden=true;get('fallback').hidden=false;
    });

    function performance(show,finished){
      const card=el('li','sala-performance');
      card.dataset.finished=String(finished);
      const date=el('time',null,fullDate(show.date));
      date.dateTime=iso(show.date);
      card.append(date);
      if(!finished){
        const rates=el('dl','sala-rates');
        const addRate=(name,amount,requirement)=>{
          const row=el('div');
          const term=el('dt',null,name);
          if(requirement&&normalized(requirement)!==normalized(name))term.append(el('small',null,requirement));
          row.append(term,el('dd',null,euro.format(amount/100)));
          rates.append(row);
        };
        if(show.full)addRate(show.discounts.length?'Intero':'Prezzo base',show.full);
        for(const rate of show.discounts)addRate(rate.name,rate.amount,rate.requirement);
        if(rates.childElementCount)card.append(rates);
        if(show.topUp&&show.discounts.length)card.append(el('p','sala-note','Se manca il requisito per la riduzione, il botteghino può chiedere la differenza.'));
        if(!show.closed)card.append(el('p','sala-note',show.cashOnly?'Pagamento in cassa':show.onlineOnly?'Solo online · +0,50 € a biglietto':'In cassa oppure online (+0,50 € a biglietto)'));
      }
      if(finished||show.closed)card.append(el('p','sala-availability',finished?'Replica conclusa':'Prenotazioni chiuse'));
      else card.append(link('Scegli i posti ↗',bookingHref(show.id),'button button-wine'));
      return card;
    }
    function dates(upcoming,past){
      const box=get('performances');
      const list=el('ol','sala-performances');
      list.append(...(upcoming.length?upcoming:past).map(show=>performance(show,!upcoming.length)));
      box.replaceChildren(list);
      if(upcoming.length&&past.length){
        const details=el('details','sala-past');
        const archive=el('ol','sala-performances');
        archive.append(...past.map(show=>performance(show,true)));
        details.append(el('summary',null,'Repliche concluse ('+past.length+')'),archive);
        box.append(details);
      }
    }
    function renderDates(){
      if(!current)return;
      clearTimeout(timer);
      const now=Date.now();
      const upcoming=replicas.filter(show=>show.date>now);
      const past=replicas.filter(show=>show.date<=now).reverse();
      const next=upcoming[0]||past[0];
      const status=!upcoming.length?'Concluso':upcoming.every(show=>show.closed)?'Prenotazioni chiuse':'In programma';
      get('status').textContent=status;
      get('status').dataset.finished=String(!upcoming.length);
      put('next',fullDate(next.date));
      get('next').dateTime=iso(next.date);
      get('dates').textContent=upcoming.length?'Vedi le date ↓':'Vedi le repliche ↓';
      dates(upcoming,past);
      timer=schedule(upcoming,renderDates);
    }
    function show(firstRender){
      const title=current.title;
      document.title=title+' | Programma di sala · Artenauta Teatro';
      put('title',title);
      put('subtitle',[current.venue,current.genre,current.duration].filter(Boolean).join(' · '));
      put('venue',current.venue);
      const synopsis=get('plot-copy');
      synopsis.replaceChildren(...current.plot.split(/\n\s*\n/).map(text=>text.trim()).filter(Boolean).map(text=>el('p',null,text)));
      get('plot').hidden=get('link-plot').hidden=!current.plot;
      const credits=[current.director?'Regia':'',current.cast?'cast':''].filter(Boolean).join(' e ');
      get('credits').hidden=get('link-credits').hidden=!credits;
      if(credits){
        const heading=credits.charAt(0).toUpperCase()+credits.slice(1);
        get('credits').querySelector('h2').textContent=heading;
        get('link-credits').textContent=heading;
      }
      credit('regia',current.director);credit('cast',current.cast);
      poster();
      renderDates();
      loading.hidden=true;
      for(const part of parts)part.hidden=false;
      if(firstRender&&location.hash){
        const target=document.getElementById(location.hash.slice(1));
        if(target&&programme.contains(target)&&!target.hidden)target.scrollIntoView();
      }
    }
    async function refresh(){
      if(pending){queued=true;return;}
      if(!byId(showId)){notice('Scegli uno spettacolo dal cartellone.');return;}
      pending=true;
      try{
        const signal=AbortSignal.timeout(8500);
        const calendar=await window.leggiCartellone(AbortSignal.timeout(4500));
        const item=calendar?.find(show=>show.id===showId);
        // Only fetch the large poster and editorial details on first view or a new show revision.
        const unchanged=item&&current&&calendarVersion===item.version;
        const anchor=unchanged?current:calendar&&!item?null:await readShow(showId,signal);
        if(!anchor){
          clearTimeout(timer);
          if(current||!calendarVersion)notice('Questo spettacolo non è presente nel cartellone.');
          calendarVersion='absent';
          current=null;
          return;
        }
        let updated;
        if(calendar){
          updated=calendar.filter(other=>key(other)===key(item));
          if(unchanged&&JSON.stringify(updated)===JSON.stringify(replicas))return;
        }else{
          const sameTitle=await runQuery({fields:replicaFields,
            where:where('titolo','EQUAL',{stringValue:anchor.title})},signal);
          updated=[...new Map([...sameTitle.filter(other=>key(other)===key(anchor)),{...anchor}].map(item=>[item.id,item])).values()]
            .sort((a,b)=>a.date-b.date);
          await checkAvailability(updated,signal);
        }
        calendarVersion=item?.version;
        const firstRender=!current;
        replicas=updated;
        current=anchor;
        show(firstRender);
      }catch{
        if(!current)notice('Il programma non è disponibile in questo momento.',true);
      }finally{pending=false;if(queued){queued=false;refresh();}}
    }
    get('share').addEventListener('click',async()=>{
      if(!current)return;
      const url=new URL(href(current.id),location.href).href;
      try{
        if(navigator.share){await navigator.share({title:current.title+' · Artenauta Teatro',url});return;}
        await navigator.clipboard.writeText(url);
        put('feedback','Link copiato.');
      }catch(error){
        if(error.name!=='AbortError'){
          const field=el('input','sala-share-url');
          field.readOnly=true;field.value=url;
          field.setAttribute('aria-label','Indirizzo del programma di sala');
          get('feedback').replaceChildren(field);get('feedback').hidden=false;
          field.focus();field.select();
        }
      }
    });
    liveChecks(refresh,renderDates);
    refresh();
  }
})();
