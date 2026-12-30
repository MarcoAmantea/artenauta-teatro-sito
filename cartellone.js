(()=>{
  let latest=null, resolved=false, waiting=false, settle;
  const ready=new Promise(resolve=>{settle=resolve;});
  function update(value){
    const changed=resolved && (value===null || JSON.stringify(latest)!==JSON.stringify(value));
    latest=value;
    if(!resolved){resolved=true;settle();}
    if(changed || waiting)window.dispatchEvent(new Event('artenauta:cartellone'));
    waiting=false;
  }
  function unpack(rows){
    return rows.map(row=>{
        const onlineOnly=row.modalitaCassa==='solo-online';
        return {
          id:row.id,title:row.titolo,date:Date.parse(row.data),version:row.version,
          venue:row.luogo||'Teatro Comunale Diana',director:row.regista||'',special:!!row.eventoSpeciale,
          closed:!!row.prenotazioniChiuse || row.seatMapKey!=='diana-official' || (row.limitReached&&onlineOnly),
          onlineOnly,cashOnly:row.modalitaCassa==='solo-cassa'||(row.limitReached&&!onlineOnly),full:row.prezzoBase,topUp:!!row.integrazioneRidotti,
          discounts:!row.riduzioniAttive?[]:row.tariffeRidotte?.map(rate=>({
            name:rate.label,amount:rate.priceCents,requirement:rate.requirement
          }))??(row.prezzoRidotto?[{name:'Under 25 / over 65',amount:row.prezzoRidotto}]:[])
        };
      });
  }

  // Share one subscription per page. A show edit or a change in online
  // availability invalidates the calendar, never a timer.
  async function connect(){
    const base='https://www.gstatic.com/firebasejs/12.12.0/firebase-';
    const [{initializeApp},{getFirestore,doc,onSnapshot}]=await Promise.all([
      import(base+'app.js'),import(base+'firestore.js')
    ]);
    const app=initializeApp(window.artenautaFirebase,'cartellone');
    const ref=doc(getFirestore(app),'sitePublic','calendar');
    onSnapshot(ref,snapshot=>{
      let value=null;
      try{
        const rows=JSON.parse(snapshot.data()?.payload||'null');
        if(Array.isArray(rows))value=unpack(rows);
      }catch{ /* The direct queries remain available during migration. */ }
      update(value);
    },()=>update(null));
  }
  let started=false;
  window.leggiCartellone=async function(signal){
    if(!started){started=true;connect().catch(()=>update(null));}
    if(!resolved && !signal?.aborted){
      await new Promise(resolve=>{
        const finish=()=>{signal?.removeEventListener('abort',finish);resolve();};
        signal?.addEventListener('abort',finish,{once:true});
        ready.then(finish);
      });
    }
    if(!resolved)waiting=true;
    return latest;
  };
})();
