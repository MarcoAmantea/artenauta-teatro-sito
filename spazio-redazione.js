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
    const active=refs(data);
    const images=[...active].filter(picture).length;
    const grid=$('capacity-grid'),alert=$('capacity-alert'),warnings=[];
    const stats=[['Contenuti',data.items.length,cms.archiveLimit],['Immagini',images,8000]];
    grid.replaceChildren();
    for(const [name,n,max] of stats){
      const metric=el('div',null,'capacity-metric'),line=el('div'),progress=el('progress');
      const display=n.toLocaleString('it-IT')+' / '+max.toLocaleString('it-IT');
      line.append(el('strong',name),el('span',display));
      progress.max=max;progress.value=n;progress.setAttribute('aria-label',name);
      if(n/max>=.8){metric.dataset.warn='true';warnings.push(name+(n>=max?' al limite':' al '+Math.floor(100*n/max)+'%'));}
      metric.append(line,progress);grid.append(metric);
    }
    alert.hidden=!warnings.length;
    alert.textContent=warnings.join(' · ');
    if($('desk-overview').hidden)return;
    remember(data);
    const links=data.items.filter(item=>item.video?.url).length;
    const stored=[...catalogue.values()].reduce((sum,meta)=>sum+meta[0],0);
    const unknown=[...catalogue.values()].filter(meta=>!meta[0]).length;
    $('capacity-summary').textContent='Testi e schede · '+size(bytes(data))+'   /   File misurati · '+size(stored)+(unknown?' ('+unknown+' esclusi)':'')+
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
        results.append(row);
      }
      if(!cms.local&&unused.length){
        results.append(el('p',adapter.canClean?'Per eliminare i file idonei, scegli Libera spazio nella panoramica.':'Solo un amministratore può liberare spazio.'));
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
  async function localCleanup(request){
    const keys=new Set(await cms.localFiles());
    const {unused,historyOnly}=await inventory();
    const saved=await adapter.load();
    if(saved.revision!==request.revision)throw Error('La bozza è cambiata. Ricarica la redazione.');
    const eligible=unused.filter(ref=>keys.has(keyOf(ref))).sort();
    if(request.action==='preview'){
      const remaining=eligible.filter(key=>key>request.after);
      const files=remaining.slice(0,6).map(ref=>({ref,size:catalogue.get(ref)[0]}));
      return {files,historyOnly,after:remaining.length>6?files.at(-1).ref:''};
    }
    const removed=request.files.map(file=>file.ref);
    if(!request.confirm||!removed.length||removed.some(ref=>!eligible.includes(ref)))throw Error('Un file è tornato in uso. Ripeti il controllo.');
    const source=cms.readLocal('draft')||cms.readLocal('public')||saved;
    if(source.revision!==request.revision)throw Error('La bozza è cambiata. Ricarica la redazione.');
    const data=structuredClone(source.data);
    for(const ref of removed)if(data.fileIndex)delete data.fileIndex[ref];
    const revision=saved.revision+1;
    cms.setLocal('draft',{...saved,data,revision});
    await cms.localFiles(removed.map(keyOf));
    return {removed,failed:[],revision};
  }
  function clean(revision,complete){
    const dialog=$('desk-clean'),summary=$('clean-summary'),box=$('clean-results');
    if(dialog.open||!adapter.canClean)return;
    const close=dialog.querySelector('button');
    const session=new AbortController();
    const active=()=>dialog.open&&!session.signal.aborted;
    const request=data=>cms.local?localCleanup(data):adapter.cleanup(data);
    const total=files=>size(files.reduce((sum,file)=>sum+file.size,0));
    const action=(text,handler,primary=false)=>{
      const button=el('button',text,primary?'desk-primary':'');
      button.type='button';button.addEventListener('click',handler);return button;
    };
    function message(text){
      summary.textContent=text;box.replaceChildren();dialog.scrollTop=0;
    }
    function failure(error){
      if(active())message(error.message||'Controllo interrotto. Ricarica la redazione e riprova.');
    }
    dialog.oncancel=event=>{if(dialog.dataset.saving)event.preventDefault();};
    dialog.addEventListener('close',()=>{session.abort();if(!dialog.open)box.replaceChildren();},{once:true});
    dialog.showModal();
    async function scan(after=''){
      message('Controllo bozza, sito e cronologia…');
      try{
        const result=await request({action:'preview',revision,after});
        if(active())choose(result);
      }catch(error){failure(error);}
    }
    function choose(result,selected=new Set()){
      const {files,after,historyOnly,skipped}=result;
      message(files.length?total(files)+' recuperabili · '+files.length+' file':after?'Nessun file idoneo in questo gruppo.':'Nessun file idoneo tra quelli indicizzati.');
      if(cms.local)box.append(el('p','Prova locale. Solo i file di questo browser.'));
      else if(files.length)box.append(el('p','Solo file indicizzati e creati da almeno 24 ore. Spazio stimato per questo gruppo.'));
      box.append(el('p','Bozze, pubblicazioni e contenuti programmati sono protetti.'+
        (historyOnly?' File conservati per la cronologia · '+historyOnly:'')+
        (skipped?' File recenti o non verificabili esclusi · '+skipped:'')));
      if(files.length){
        const list=el('div',null,'clean-list');
        const inputs=[];
        const checked=()=>files.filter(file=>selected.has(file.ref));
        const all=el('input');all.type='checkbox';
        const label=el('label',null,'clean-all');label.append(all,'Seleziona tutti');
        const review=action('Continua',()=>confirmFiles(result,selected,checked()),true);
        function changed(){
          all.checked=selected.size===files.length;
          all.indeterminate=selected.size>0&&!all.checked;
          review.disabled=!selected.size;
          review.textContent=selected.size?'Libera '+total(checked())+'…':'Seleziona i file';
        }
        all.onchange=()=>{
          inputs.forEach((input,i)=>{
            input.checked=all.checked;
            if(input.checked)selected.add(files[i].ref);else selected.delete(files[i].ref);
          });
          changed();
        };
        if(files.length>1)list.append(label);
        files.forEach((file,i)=>{
          const {ref,created}=file;
          const row=el('div',null,'clean-row'),label=el('label'),check=el('input');
          check.type='checkbox';check.checked=selected.has(ref);inputs.push(check);
          check.onchange=()=>{if(check.checked)selected.add(ref);else selected.delete(ref);changed();};
          const type=picture(ref)?'Foto':ref.startsWith('doc:')?'PDF':'Video';
          const name=el('span',type+' '+(i+1));
          const date=created?new Date(created).toLocaleDateString('it-IT')+' · ':'';
          name.append(el('small',date+size(file.size)+' · '+ref.split(':')[1].slice(0,8)));
          label.append(check,name);row.append(label);
          if(picture(ref)){
            const preview=action('Anteprima',async()=>{
              const old=row.querySelector('img');
              if(old){old.remove();preview.textContent='Anteprima';return;}
              preview.disabled=true;
              try{
                const source=await adapter.image(ref);
                if(!source)throw Error();
                const image=el('img');image.src=source;image.alt='Anteprima foto '+(i+1);
                row.append(image);preview.textContent='Nascondi';
              }catch{preview.textContent='Non disponibile';}
              finally{preview.disabled=false;}
            });
            row.append(preview);
          }
          list.append(row);
        });
        changed();box.append(list,review);
      }
      if(after)box.append(action('Controlla altri file',()=>scan(after)));
    }
    function confirmFiles(result,selected,files){
      if(!files.length)return;
      message('Eliminare '+files.length+' file ('+total(files)+')?');
      box.append(el('p','L’eliminazione è definitiva. Verifica che gli altri redattori abbiano salvato le modifiche.'));
      const back=action('Annulla',()=>choose(result,selected));
      const submit=action('Elimina definitivamente',async()=>{
        if(dialog.dataset.saving||!active())return;
        dialog.dataset.saving='1';close.disabled=true;
        message('Ultimo controllo e rimozione…');
        try{
          const answer=await request({action:'delete',revision,confirm:true,files:files.map(({ref,version})=>({ref,version:version||''}))});
          if(!active())return;
          const removed=files.filter(file=>answer.removed.includes(file.ref));
          for(const {ref} of removed)catalogue.delete(ref);
          revision=answer.revision;
          complete(revision,answer.removed);
          message(removed.length?'Spazio liberato · '+total(removed)+' ('+removed.length+' file)':'Nessun file eliminato.');
          if(answer.failed.length)box.append(el('p','Video non eliminati · '+answer.failed.length+'. Riprova più tardi.'));
          if(revision===null)box.append(el('p','La bozza è cambiata. Ricarica la pagina.'));
          else if(result.after||removed.length<result.files.length)box.append(action('Controlla ancora',()=>scan()));
        }catch(error){failure(error);}
        finally{delete dialog.dataset.saving;close.disabled=false;close.focus();}
      },true);
      const controls=el('div',null,'desk-actions');controls.append(back,submit);box.append(controls);back.focus();
    }
    scan();
  }
  window.ArtenautaSpazio={init,draft,upload,measure,report,update,manage,clean};
})();
