(() => {
  const panel=document.querySelector('[data-next-performance]');
  const firebase=window.artenautaFirebase;
  if(!panel||!firebase?.projectId)return;

  const start='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(firebase.projectId)+'/databases/(default)/documents';
  const queryKey='?key='+encodeURIComponent(firebase.apiKey||'');
  const booking='https://botteghino.artenautateatro.it';
  const date=new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const hour=new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit'});
  const part=(value,options)=>new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',...options}).format(value);
  let checked=0,pending=false,queued=false,expiration;

  async function nextShow(){
    const calendar=await window.leggiCartellone(AbortSignal.timeout(5000));
    if(calendar){
      const next=calendar.find(show=>show.date>Date.now());
      return next?{...next,time:new Date(next.date)}:null;
    }
    const show=await loadDirectly();
    return show?.time>Date.now()?show:null;
  }

  async function loadDirectly() {
    const now=new Date();
    const pageSize=10;
    const structuredQuery={
      from:[{collectionId:'spettacoli'}],
      select:{fields:['titolo','data','attivo','prenotazioniChiuse','seatMapKey','modalitaCassa'].map(fieldPath=>({fieldPath}))},
      where:{fieldFilter:{field:{fieldPath:'data'},op:'GREATER_THAN',value:{timestampValue:now.toISOString()}}},
      orderBy:[{field:{fieldPath:'data'},direction:'ASCENDING'},{field:{fieldPath:'__name__'},direction:'ASCENDING'}],
      limit:pageSize,
    };
    const signal=AbortSignal.timeout(6500);
    while(!signal.aborted){
      const response=await fetch(start+':runQuery'+queryKey,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({structuredQuery}),cache:'no-store',priority:'low',signal,
      });
      if(!response.ok)throw Error('Cartellone non disponibile');
      const docs=(await response.json()).flatMap(row=>row.document?[row.document]:[]);
      for(const doc of docs){
        const fields=doc.fields||{};
        const title=fields.titolo?.stringValue?.trim();
        const time=new Date(fields.data?.timestampValue);
        const id=doc.name.split('/').at(-1);
        if(!title||!id||fields.attivo?.booleanValue===false||!(time>Date.now()))continue;
        let closed=fields.prenotazioniChiuse?.booleanValue===true||fields.seatMapKey?.stringValue!=='diana-official';
        if(!closed&&fields.modalitaCassa?.stringValue==='solo-online'){
          const availability=await fetch(start+'/showAvailability/'+encodeURIComponent(id)+queryKey,{signal,cache:'no-store',priority:'low'}).catch(()=>null);
          const data=availability?.ok?await availability.json().catch(()=>null):null;
          closed=data?.fields?.onlineBookingClosed?.booleanValue===true||data?.fields?.onlineBookingRemaining?.integerValue==='0';
        }
        return {id,title,time,closed};
      }
      const last=docs.at(-1);
      if(docs.length<pageSize||!last?.fields?.data?.timestampValue)return null;
      structuredQuery.startAt={before:false,values:[last.fields.data,{referenceValue:last.name}]};
    }
    return null;
  }

  async function refresh() {
    if(pending){queued=true;return;}
    pending=true;
    try{
      const show=await nextShow();
      clearTimeout(expiration);
      if(!show){panel.hidden=true;return;}
      const field=key=>panel.querySelector('[data-show-'+key+']');
      field('title').textContent=show.title;
      field('day').textContent=part(show.time,{day:'2-digit'});
      field('month').textContent=part(show.time,{month:'short'}).replace('.','');
      field('date').dateTime=show.time.toISOString();
      field('date').textContent=date.format(show.time)+' · '+hour.format(show.time);
      field('status').textContent=show.closed?'Prenotazioni chiuse':'';
      field('programme').href='programma-di-sala.html?show='+encodeURIComponent(show.id);
      const link=field('link');
      link.href=booking+'/prenota?show='+encodeURIComponent(show.id);
      link.querySelector('span').textContent=show.closed?'Vedi la data':'Apri in biglietteria';
      panel.hidden=false;
      window.artenautaRivela?.(panel);
      expiration=setTimeout(refresh,Math.min(2147483647,Math.max(1000,show.time-Date.now()+100)));
    }catch{panel.hidden=true;}
    finally{pending=false;checked=Date.now();if(queued){queued=false;refresh();}}
  }
  refresh();
  window.addEventListener('artenauta:cartellone',refresh);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&Date.now()-checked>3000)refresh();
  });
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});
})();
