(() => {
  const cms=window.ArtenautaCMS;
  const $=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{
    const node=document.createElement(tag);
    if(text)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  };
  const enc=new TextEncoder();
  const bytes=value=>enc.encode(JSON.stringify(value)).length;
  const size=n=>n<1024?n+' B':n<1048576?Math.ceil(n/1024)+' KB':
    (n/1048576).toLocaleString('it-IT',{maximumFractionDigits:1})+' MB';
  const picture=ref=>typeof ref==='string'&&/^cms:[a-z0-9-]{1,89}$/.test(ref);
  const valid=ref=>!!(picture(ref)||cms.documentRef(ref)||cms.videoRef(ref));
  const keyOf=ref=>picture(ref)?ref.slice(4):ref.startsWith('doc:')?'document:'+ref.slice(4):ref;
  const refOf=key=>key.startsWith('video:')?key:key.startsWith('document:')?'doc:'+key.slice(9):'cms:'+key;
  const pathOf=ref=>picture(ref)?'editorialMedia/'+ref.slice(4):ref.startsWith('doc:')?'editorialDocuments/'+ref.slice(4):'editorialVideos/'+ref.slice(6);
  const catalogue=new Map(),pending=new Map();
  let adapter,current,reusePhoto,duplicate=false;
  function refs(data){
    const files=new Set();
    function add(ref){if(valid(ref))files.add(ref);}
    for(const entry of [...(data?.items||[]),...Object.values(data?.pageCovers||{})]){
      add(entry?.image);add(entry?.mobileImage);add(entry?.document);add(entry?.video?.file);
      for(const photo of entry?.photos||[])add(photo.image);
    }
    return files;
  }
  function remember(data){
    for(const ref of refs(data))if(!catalogue.has(ref))catalogue.set(ref,[0]);
    for(const entry of data?.items||[]){
      if(cms.videoRef(entry.video?.file)&&entry.video.size)catalogue.set(entry.video.file,[entry.video.size]);
    }
  }
  function init(service,snapshot,live,getState,reuse){
    adapter=service;current=getState;reusePhoto=reuse;
    catalogue.clear();pending.clear();
    const raw=snapshot.payload?JSON.parse(snapshot.payload):snapshot.data;
    for(const [ref,meta] of Object.entries(raw?.fileIndex||{})){
      if(!valid(ref)||!Array.isArray(meta)||!Number.isSafeInteger(meta[0])||meta[0]<0)continue;
      catalogue.set(ref,typeof meta[1]==='string'&&/^[a-f0-9]{64}$/.test(meta[1])?[meta[0],meta[1]]:[meta[0]]);
    }
    remember(snapshot.data);remember(live?.data);
  }
  // Metadata only in the private draft. Keep content saveable even at the payload limit.
  function draft(data){
    const fileIndex=Object.fromEntries(catalogue);
    const result={...data,fileIndex};
    if(bytes(result)<=420000)return result;
    for(const ref in fileIndex)fileIndex[ref]=[fileIndex[ref][0]];
    return bytes(result)<=420000?result:data;
  }
  function measure(ref,source){
    if(source&&picture(ref)&&catalogue.has(ref)&&!catalogue.get(ref)[0])catalogue.set(ref,[source.length]);
  }
  async function upload(content){
    const digest=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(content))),
      b=>b.toString(16).padStart(2,'0')).join(''):'';
    if(digest&&pending.has(digest))return pending.get(digest);
    async function store(){
      for(const [ref,meta] of catalogue){
        if(digest&&picture(ref)&&meta[1]===digest&&await adapter.image(ref)===content){
          duplicate=true;return ref;
        }
      }
      const ref=await adapter.upload(content);
      duplicate=false;
      catalogue.set(ref,digest?[content.length,digest]:[content.length]);
      return ref;
    }
    const task=store();
    if(digest)pending.set(digest,task);
    try{return await task;}finally{pending.delete(digest);}
  }
  function report(file,ref){
    const encoded=catalogue.get(ref)?.[0]||0;
    const optimized=Math.floor((encoded-23)*.75);
    return duplicate?'Foto già in archivio. Riutilizzata senza duplicarla.':
      optimized<file.size?'Foto ottimizzata · '+size(file.size)+' → '+size(optimized):'Foto pronta · '+size(optimized);
  }
  function update(data){
    const normalized=cms.normalize(data);
    remember(normalized);
    const active=refs(normalized);
    const images=[...active].filter(picture).length;
    const links=normalized.items.filter(item=>item.video?.url).length;
    const stored=[...catalogue.values()].reduce((sum,meta)=>sum+meta[0],0);
    const unknown=[...catalogue.values()].filter(meta=>!meta[0]).length;
    const grid=$('capacity-grid'),alert=$('capacity-alert'),warnings=[];
    const stats=[['Contenuti',normalized.items.length,180],['Dati della bozza',bytes(draft(normalized)),420000],['Immagini',images,1200]];
    grid.replaceChildren();
    for(const [name,n,max] of stats){
      const metric=el('div',null,'capacity-metric'),line=el('div'),progress=el('progress');
      const display=max===420000?Math.ceil(n/1000)+' / 420 kB':n+' / '+max.toLocaleString('it-IT');
      line.append(el('strong',name),el('span',display));
      progress.max=max;progress.value=n;progress.setAttribute('aria-label',name);
      if(n/max>=.8){metric.dataset.warn='true';warnings.push(name+(n>=max?' al limite':' al '+Math.floor(100*n/max)+'%'));}
      metric.append(line,progress);grid.append(metric);
    }
    alert.hidden=!warnings.length;
    alert.textContent=warnings.join(' · ');
    $('capacity-summary').textContent='File misurati · '+size(stored)+(unknown?' ('+unknown+' esclusi)':'')+
      (links?'   /   Video esterni · '+links+' (0 MB di filmati su Firebase)':'');
  }
  async function inventory(){
    const [saved,live,history]=await Promise.all([adapter.load(),adapter.live(),adapter.history()]);
    const used=refs(current()),archived=new Set();
    for(const snapshot of [saved,live,...history]){
      remember(snapshot?.data);
      const group=history.includes(snapshot)?archived:used;
      for(const ref of refs(snapshot?.data))group.add(ref);
    }
    if(cms.local){
      for(const key of await cms.localFiles()){
        if(typeof key!=='string')continue;
        const ref=refOf(key);
        if(valid(ref)&&!catalogue.has(ref))catalogue.set(ref,[0]);
        if(valid(ref)&&!catalogue.get(ref)[0]){
          const file=await cms.localImage(key);
          catalogue.set(ref,[file?.size||file?.length||0]);
        }
      }
    }
    const unused=[...catalogue.keys()].filter(ref=>!used.has(ref)&&!archived.has(ref));
    return {unused,historyOnly:[...archived].filter(ref=>!used.has(ref)).length};
  }
  async function manage(busy){
    const dialog=$('desk-media'),results=$('media-results'),summary=$('media-summary');
    if(busy||summary.dataset.busy)return;
    const button=(label,action)=>{
      const control=el('button',label);control.type='button';
      control.addEventListener('click',async()=>{
        control.disabled=true;
        try{await action();}catch(e){summary.textContent=e.message||'Operazione non riuscita.';}
        finally{control.disabled=false;}
      });
      return control;
    };
    results.replaceChildren();
    summary.dataset.busy='1';summary.textContent='Controllo bozza, sito e cronologia…';
    if(!dialog.open)dialog.showModal();
    try{
      const {unused,historyOnly}=await inventory();
      update(current());
      summary.textContent=(unused.length?'File senza collegamenti · '+unused.length:'Nessun file inutilizzato tra quelli indicizzati.')+
        (historyOnly?'   /   Protetti dalla cronologia · '+historyOnly:'');
      results.append(el('p',cms.local?'Questa prova riguarda solo i file del browser.':
        'Sono inclusi i file registrati dalla redazione e quelli trovati nelle versioni salvate. I consumi complessivi di Firebase non sono inclusi.'));
      for(const ref of unused){
        const row=el('div',null,'desk-tool-row media-result');
        const n=catalogue.get(ref)[0];
        row.append(el('span',pathOf(ref)+(n?' · '+size(n):'')));
        if(picture(ref)){
          row.append(button('Mostra foto',async()=>{
            if(row.querySelector('img')){row.querySelector('img').remove();return;}
            const source=await adapter.image(ref);
            if(!source)throw Error('Immagine non disponibile.');
            const photo=el('img');photo.src=source;photo.alt='Anteprima';row.prepend(photo);
          }));
          row.append(button('Riusa in galleria',async()=>{
            if(await reusePhoto(ref))dialog.close();
          }));
        }
        if(cms.local)row.append(button('Elimina dal browser',async()=>{
          if(!confirm('Eliminare questo file inutilizzato dalla prova locale?'))return;
          if(!(await inventory()).unused.includes(ref))throw Error('Il file è tornato in uso.');
          await cms.localFiles(keyOf(ref));catalogue.delete(ref);
          await manage(false);
        }));
        results.append(row);
      }
      if(!cms.local&&unused.length){
        results.append(el('p','Per cancellare file online, passa l’elenco all’amministratore. Prima di rimuoverli ricontrollate eventuali modifiche non salvate su altri dispositivi.'));
        results.append(button('Scarica elenco',()=>{
          const list=unused.map(pathOf).join('\n');
          const url=URL.createObjectURL(new Blob([list],{type:'text/plain;charset=utf-8'}));
          const link=el('a');link.href=url;link.download='artenauta-file-da-verificare.txt';link.click();
          setTimeout(()=>URL.revokeObjectURL(url),2000);
        }));
      }
    }catch{summary.textContent='Controllo incompleto. Verifica la connessione e riprova.';}
    finally{delete summary.dataset.busy;}
  }
  window.ArtenautaSpazio={init,draft,upload,measure,report,update,manage};
})();
