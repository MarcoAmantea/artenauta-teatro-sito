(() => {
  const section=document.querySelector('[data-editorial-collection]');
  if(!section)return;
  const normalize=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('it');
  window.ArtenautaPubblici?.then(data=>{
    if(data.unavailable)return;
    const kind=section.dataset.editorialCollection;
    const rows=data.items.filter(e=>e.kind===kind);
    const pages=()=>data.pending?.filter(p=>p.kind===kind)||[];
    if(rows.length<2&&!pages().length)return;
    const form=section.querySelector('[data-editorial-filters]');
    const query=form.elements.q,period=form.elements.anno;
    const feedback=section.querySelector('[data-filter-feedback]');
    const reset=section.querySelector('[data-filter-reset]');
    const more=document.createElement('button');
    more.className='button button-wine archive-next';more.type='button';
    section.append(more);
    const years=new Set([...rows.map(e=>e.date.slice(0,4)),...pages().flatMap(p=>p.years)].filter(Boolean));
    if(years.size>1){
      for(const year of [...years].sort().reverse())period.append(new Option(year,year));
      period.closest('label').hidden=false;
    }
    const indexed=new Map();
    function update(){
      for(const e of data.items)if(e.kind===kind&&!indexed.has(e.id))indexed.set(e.id,{
        year:e.date.slice(0,4),text:normalize([e.title,e.summary,e.body,e.author,e.source].join(' '))
      });
      const terms=normalize(query.value).match(/[\p{L}\d]+/gu)||[];
      const year=period.value;
      let count=0;
      for(const card of section.querySelectorAll('[data-entry-id]')){
        const row=indexed.get(card.dataset.entryId);
        card.hidden=!row||(year&&row.year!==year)||!terms.every(term=>row.text.includes(term));
        if(!card.hidden)count++;
      }
      more.hidden=!pages().some(p=>!year||p.years.includes(year));
      more.textContent=terms.length?'Cerca nelle pagine successive':'Mostra altri'+(year?' del '+year:'');
      feedback.textContent=!terms.length&&!year?'':count===0?(more.hidden?'Nessun risultato.':'Nessun risultato nelle pagine caricate.'):
        count+(count===1?' risultato':' risultati')+(more.hidden?'':' finora');
      reset.hidden=!year&&!terms.length;
      return count;
    }
    async function next(){
      if(more.disabled||more.hidden)return;
      more.disabled=true;
      const year=period.value;
      const previous=new Set(section.querySelectorAll('[data-entry-id]'));
      try{
        for(let i=0;i<(query.value.trim()?4:1);i++){
          if(!pages().some(p=>!year||p.years.includes(year)))break;
          const before=data.items.length;
          await data.more(kind,year);
          section.renderMore(data.items.slice(before).filter(e=>e.kind===kind));
        }
        update();
        const first=[...section.querySelectorAll('[data-entry-id]:not([hidden])')].find(card=>!previous.has(card));
        if(first&&document.activeElement===more)first.querySelector('a,button')?.focus({preventScroll:true});
      }catch{update();feedback.textContent='Pagina non disponibile. Riprova.';}
      finally{more.disabled=false;}
    }
    form.onsubmit=event=>{event.preventDefault();if(!update())next();};
    query.oninput=update;period.onchange=()=>{if(!update())next();};
    more.onclick=next;
    reset.onclick=()=>{form.reset();update();query.focus();};
    form.hidden=false;update();
  });
})();
