
(() => {
  const configurazione=window.artenautaFirebase;
  const overview=document.querySelector('[data-room-list]');
  const programme=document.querySelector('[data-room-programme]');
  if(!configurazione?.projectId||!(overview||programme))return;

  const origin='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(configurazione.projectId)+'/databases/(default)/documents';
  const baseArgs=configurazione.apiKey?{key:configurazione.apiKey}:{};
  const bookingOrigin='https://botteghino.artenautateatro.it';
  const venueDefault='Teatro Comunale Diana';
  const listingFields=['titolo','data','attivo','prenotazioniChiuse','seatMapKey','regista','eventoSpeciale','luogo'];
  const replicaFields=listingFields.concat('prezzoBase','prezzoRidotto','riduzioniAttive');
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
  function showFromDoc(doc){
    const f=doc?.fields;
    const id=doc?.name?.split('/').at(-1);
    if(!f||!byId(id)||f.attivo?.booleanValue===false)return null;
    const title=label(f.titolo);
    const date=Date.parse(f.data?.timestampValue);
    if(!title||!Number.isFinite(date))return null;
    return {
      id,title,date,
      closed:f.prenotazioniChiuse?.booleanValue===true||label(f.seatMapKey)!=='diana-official',
      director:label(f.regista),plot:label(f.descrizione),cast:label(f.attori),
      poster:[f.locandinaUrl,f.locandina,f.imageUrl].map(label).find(allowedImage)||'',
      venue:label(f.luogo)||venueDefault,genre:label(f.genere),duration:label(f.durata),
      full:cents(f.prezzoBase),reduced:f.riduzioniAttive?.booleanValue===true?cents(f.prezzoRidotto):null,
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
    return showFromDoc(await response.json());
  }
  function schedule(shows,render){
    const next=shows.find(show=>show.date>Date.now());
    if(!next)return;
    return setTimeout(render,Math.min(2147483647,Math.max(100,next.date-Date.now()+40)));
  }
  function liveChecks(refresh,render){
    let checkAt=Date.now();
    const update=()=>{
      if(document.hidden)return;
      render();
      if(Date.now()-checkAt>120000){checkAt=Date.now();refresh();}
    };
    document.addEventListener('visibilitychange',update);
    window.addEventListener('pageshow',event=>{if(event.persisted){checkAt=Date.now();refresh();}});
  }

  if(overview){
    const list=overview.querySelector('[data-sala-list-items]');
    const message=overview.querySelector('[data-sala-list-status]');
    const retry=overview.querySelector('[data-sala-list-retry]');
    let shows=[],timer,ready=false,pending=false;
    function render(){
      if(!ready)return;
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
        const action=el('span','sala-list-read');
        const arrow=el('b',null,'↗');
        arrow.setAttribute('aria-hidden','true');
        action.append(el('span',null,'Programma di sala'),arrow);
        anchor.append(tile,info,action);
        entry.append(anchor);
        entry.style.setProperty('--sala-delay',Math.min(index,5)*48+'ms');
        return entry;
      });
      list.replaceChildren(...cards);
      message.textContent=cards.length?'':'Al momento non ci sono spettacoli in programma.';
      message.hidden=cards.length>0;
      timer=schedule(active,render);
    }
    async function refresh(){
      if(pending)return;
      pending=true;
      retry.hidden=true;
      if(!ready){message.hidden=false;message.textContent='Caricamento del cartellone…';}
      try{
        shows=await runQuery({fields:listingFields,sort:true,where:where('data','GREATER_THAN',{timestampValue:iso(Date.now())})},AbortSignal.timeout(8500));
        ready=true;
        render();
      }catch{
        if(!ready){message.hidden=false;message.textContent='Il cartellone è temporaneamente indisponibile.';retry.hidden=false;}
      }finally{pending=false;}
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
    let current=null,replicas=[],timer,pending=false;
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
        const rates=[show.full?'Intero '+euro.format(show.full/100):'',show.reduced?'Under 25 / over 65 '+euro.format(show.reduced/100):''].filter(Boolean);
        if(rates.length)card.append(el('p','sala-rates','Tariffe base · '+rates.join(' · ')));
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
    function show(){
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
      if(location.hash){
        const target=document.getElementById(location.hash.slice(1));
        if(target&&programme.contains(target)&&!target.hidden)target.scrollIntoView();
      }
    }
    async function refresh(){
      if(pending)return;
      if(!byId(showId)){notice('Scegli uno spettacolo dal cartellone.');return;}
      pending=true;
      try{
        const signal=AbortSignal.timeout(8500);
        const anchor=await readShow(showId,signal);
        if(!anchor){clearTimeout(timer);current=null;notice('Questo spettacolo non è presente nel cartellone.');return;}
        const sameTitle=await runQuery({fields:replicaFields,
          where:where('titolo','EQUAL',{stringValue:anchor.title})},signal);
        replicas=[...new Map([...sameTitle.filter(other=>key(other)===key(anchor)),anchor].map(item=>[item.id,item])).values()]
          .sort((a,b)=>a.date-b.date);
        current=anchor;
        show();
      }catch{
        if(!current)notice('Il programma non è disponibile in questo momento.',true);
      }finally{pending=false;}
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
