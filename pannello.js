(() => {
  const cms=window.ArtenautaCMS;
  const $=selector=>document.querySelector(selector);
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;return node;};
  const form=$('#editor');
  const login=$('#login');
  const preview=$('#anteprima-pagina');
  const categories={news:'Notizie',press:'Rassegna stampa',photo:'Foto singole',album:'Album',section:'Sezioni e menu',staff:'Staff'};
  const values=['title','body','summary','date','source','author','role','link','label','alt','visible','home','menu'];
  const actions=['#nuovo','#salva-bozza','#pubblica'];
  const mediaCache=new Map();
  let adapter,state={items:[],featured:''},published=new Map(),kind='news',selection='',revision=0,dirty=false,busy=false;
  const chosen=()=>state.items.find(item=>item.id===selection);
  const identify=items=>new Map(items.map(item=>[item.id,item]));
  function status(text,error=false){
    $('#messaggio').textContent=text;
    $('#messaggio').dataset.error=String(error);
  }
  function mark(message='Modifiche da salvare.'){dirty=true;status(message);}
  function readable(error){
    const labels={
      'auth/invalid-credential':'Email o password non riconosciute.',
      'auth/too-many-requests':'Troppi tentativi. Attendi prima di riprovare.',
      'auth/unauthorized-domain':'Aggiungi il dominio della redazione nei domini autorizzati di Firebase Authentication.',
      'permission-denied':'La redazione richiede i permessi Firebase e le regole editoriali pubblicate.',
      'unavailable':'Connessione a Firebase non disponibile. Riprova.',
      'QuotaExceededError':'Spazio locale esaurito. Riduci il numero o la dimensione delle foto di prova.',
    };
    return labels[error?.code]||labels[error?.name]||error?.message||'Operazione non riuscita.';
  }
  async function run(task){
    if(busy)return;
    busy=true;
    for(const id of actions)$(id).disabled=true;
    form.querySelector('fieldset').disabled=true;
    try{await task();}catch(error){status(readable(error),true);}
    finally{
      busy=false;
      for(const id of actions)$(id).disabled=false;
      form.querySelector('fieldset').disabled=false;
    }
  }
  function mediaSource(ref){
    if(!mediaCache.has(ref))mediaCache.set(ref,adapter.image(ref).catch(()=> ''));
    return mediaCache.get(ref);
  }

  function staffRow(item,index,total,record){
    const row=el('div','desk-staff-row');
    row.id='staff-order-'+item.id;
    row.append(record);
    for(const direction of [-1,1]){
      const label='Sposta '+(item.title||'questa persona')+(direction===-1?' più in alto':' più in basso');
      const control=iconButton('',()=>{
        if(!move(direction,item))return;
        const movedRow=document.getElementById(row.id);
        const nextControl=movedRow.querySelector('[data-move="'+direction+'"]:not(:disabled)');
        (nextControl||movedRow.querySelector('.desk-record')).focus();
      });
      control.className='desk-staff-move';
      control.dataset.move=direction;
      control.title=label;
      control.setAttribute('aria-label',label);
      control.disabled=direction===-1?index===0:index===total-1;
      row.append(control);
    }
    return row;
  }

  function renderIndex(){
    $('#desk-index-title').textContent=categories[kind];
    const list=$('#elementi');
    list.replaceChildren();
    const filtered=state.items.filter(item=>item.kind===kind);
    $('#staff-order-guide').hidden=kind!=='staff'||filtered.length<2;
    if(!filtered.length){list.append(el('p','desk-empty','Questa sezione è vuota.'));return;}
    for(const [index,item] of filtered.entries()){
      const button=el('button','desk-record');
      button.type='button';
      button.setAttribute('aria-pressed',String(item.id===selection));
      const mark=item.id===state.featured?'In evidenza':published.has(item.id)&&item.visible?'Pubblicato':item.visible?'In attesa di pubblicazione':'Nascosto';
      button.append(el('strong',null,item.title||'Senza titolo'),el('span',null,item.kind==='album'?mark+' · '+item.photos.length+' foto':mark));
      button.addEventListener('click',()=>{if(busy)return;selection=item.id;render();});
      list.append(kind==='staff'?staffRow(item,index,filtered.length,button):button);
    }
  }
  async function renderImage(item){
    const preview=$('#image-preview');
    const ref=item.image||item.photos?.[0]?.image||'';
    $('#campo-alt').hidden=!item.image;
    $('#togli-foto').hidden=!item.image;
    $('#image-status').textContent=item.image?'Foto selezionata':
      item.kind==='staff'?'Foto generica sostituibile':ref?'Copertina automatica dalla prima foto':'Nessuna immagine selezionata';
    preview.hidden=true;
    preview.removeAttribute('src');
    if(!ref){
      if(item.kind==='staff'){preview.src='media/staff-segnaposto.jpg';preview.alt='';preview.hidden=false;}
      return;
    }
    const source=await mediaSource(ref);
    const current=chosen();
    if(current?.id!==item.id||(current.image||current.photos?.[0]?.image||'')!==ref)return;
    if(source){preview.src=source;preview.alt=item.alt;preview.hidden=false;}
    else $('#image-status').textContent='Anteprima della foto non disponibile.';
  }
  function iconButton(label,action){
    const button=el('button',null,label);button.type='button';button.addEventListener('click',action);return button;
  }
  let albumPreviewObserver;
  function renderAlbum(item){
    const box=$('#album-items');
    albumPreviewObserver?.disconnect();
    box.replaceChildren();
    if(kind!=='album')return;
    if('IntersectionObserver' in window)albumPreviewObserver=new IntersectionObserver(records=>records.forEach(record=>{
      if(!record.isIntersecting)return;
      albumPreviewObserver.unobserve(record.target);
      mediaSource(record.target.dataset.image).then(src=>{if(src)record.target.src=src;});
    }),{rootMargin:'140px'});
    $('#album-count').textContent=item.photos.length+' di 50 foto';
    item.photos.forEach((photo,index)=>{
      const row=el('div','desk-album-row');
      const thumbnail=el('img');
      thumbnail.alt='';thumbnail.dataset.image=photo.image;
      const label=el('label',null,'Descrizione foto '+(index+1));
      const field=el('input');field.value=photo.alt;field.maxLength=155;
      field.addEventListener('input',()=>{
        photo.alt=field.value;
        if(item.image===photo.image){item.alt=photo.alt;form.elements.alt.value=photo.alt;}
        mark();
      });
      label.append(field);
      const controls=el('div','desk-actions desk-album-actions');
      const cover=iconButton(item.image===photo.image?'Copertina':'Usa come copertina',()=>{
        item.image=photo.image;item.alt=photo.alt;mark();render();
      });
      const up=iconButton('Sposta su',()=>{[item.photos[index-1],item.photos[index]]=[item.photos[index],item.photos[index-1]];mark();renderAlbum(item);renderImage(item);});
      const down=iconButton('Sposta giù',()=>{[item.photos[index+1],item.photos[index]]=[item.photos[index],item.photos[index+1]];mark();renderAlbum(item);renderImage(item);});
      up.disabled=index===0;down.disabled=index===item.photos.length-1;
      const remove=iconButton('Rimuovi',()=>{
        item.photos.splice(index,1);
        if(item.image===photo.image){item.image='';item.alt='';}
        mark();render();
      });
      controls.append(cover,up,down,remove);
      row.append(thumbnail,label,controls);box.append(row);
      if(albumPreviewObserver)albumPreviewObserver.observe(thumbnail);
      else mediaSource(photo.image).then(src=>{if(src)thumbnail.src=src;});
    });
  }
  function renderLink(item){
    const active=published.get(item.id);
    const href=active?cms.entryUrl(active):'';
    const link=$('#apri-pagina');
    link.hidden=!href;
    $('#copia-pagina').hidden=!href;
    if(href)link.href=href;
    $('#pagina-stato').textContent=href?'Indirizzo permanente della pagina pubblicata.':'L’indirizzo viene creato alla pubblicazione.';
  }
  function render(){
    const item=chosen();
    renderIndex();
    document.querySelectorAll('[data-kind]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.kind===kind)));
    $('#vuoto').hidden=!!item;
    form.hidden=!item;
    if(!item)return;
    for(const key of values){
      const field=form.elements.namedItem(key);
      if(field.type==='checkbox')field.checked=item[key];
      else field.value=item[key]||'';
    }
    form.querySelectorAll('[data-fields]').forEach(node=>{node.hidden=!node.dataset.fields.split(' ').includes(kind);});
    $('#label-title').textContent=kind==='staff'?'Nome e cognome':kind==='album'?'Titolo album':'Titolo';
    $('#label-body').textContent=kind==='staff'?'Breve biografia (facoltativa)':kind==='album'?'Presentazione album (facoltativa)':'Testo completo della pagina';
    $('#label-source').textContent=kind==='press'?'Testata (facoltativa)':'Credito fotografico (facoltativo)';
    $('#label-photo').textContent=kind==='staff'?'Foto del profilo':kind==='album'?'Copertina dell’album':kind==='photo'?'Immagine':'Foto in primo piano';
    $('#in-evidenza').checked=state.featured===item.id;
    $('#carica').value='';
    $('#carica-album').value='';
    renderImage(item);renderAlbum(item);renderLink(item);
  }
  async function open(){
    await run(async()=>{
      const [snapshot,live]=await Promise.all([adapter.load(),cms.readPublic()]);
      state=cms.normalize(snapshot.data);
      published=identify(live.items);
      revision=snapshot.revision;
      dirty=false;
      selection=state.items.find(item=>item.kind===kind)?.id||'';
      $('#accesso').hidden=true;$('#redazione').hidden=false;$('#esci').hidden=cms.local;
      $('#desk-mode').textContent=cms.local?'Prova locale · le modifiche restano in questo browser.':'Gestisci i contenuti del sito istituzionale.';
      $('#pubblica').textContent=cms.local?'Pubblica nell’anteprima':'Pubblica sul sito';
      render();status('');
    });
  }
  document.querySelectorAll('[data-kind]').forEach(tab=>tab.addEventListener('click',()=>{
    if(busy)return;
    kind=tab.dataset.kind;selection=state.items.find(item=>item.kind===kind)?.id||'';render();
  }));
  $('#nuovo').addEventListener('click',()=>{
    if(busy)return;
    if(state.items.length>=150){status('Hai raggiunto il limite di 150 contenuti. Rimuovine uno per continuare.',true);return;}
    const item=cms.item({id:crypto.randomUUID(),kind,visible:false,home:kind==='section'});
    state.items.unshift(item);selection=item.id;mark();render();form.elements.title.focus();
  });
  form.addEventListener('input',event=>{
    const item=chosen();const key=event.target.name;
    if(!item||!values.includes(key))return;
    item[key]=event.target.type==='checkbox'?event.target.checked:event.target.value;mark();
    if(key==='title'||key==='visible')renderIndex();
  });
  $('#in-evidenza').addEventListener('change',event=>{
    const item=chosen();
    state.featured=event.target.checked?item.id:'';
    if(event.target.checked){item.visible=true;form.elements.visible.checked=true;}
    mark();renderIndex();
  });
  $('#togli-foto').addEventListener('click',()=>{
    const item=chosen();if(item){item.image='';item.alt='';mark();render();}
  });
  $('#rimuovi').addEventListener('click',()=>{
    const item=chosen();if(!item||!confirm('Rimuovere questo contenuto dalla bozza?'))return;
    state.items=state.items.filter(entry=>entry.id!==item.id);
    if(state.featured===item.id)state.featured='';
    selection=state.items.find(entry=>entry.kind===kind)?.id||'';
    mark();render();
  });

  function move(direction,item=chosen()){
    if(busy||!item)return false;
    const group=state.items.filter(entry=>entry.kind===item.kind);
    const position=group.indexOf(item)+direction;
    const target=group[position];
    if(!target)return false;
    const index=state.items.indexOf(item),other=state.items.indexOf(target);
    [state.items[index],state.items[other]]=[state.items[other],state.items[index]];
    mark(item.kind==='staff'
      ? (item.title||'Scheda staff')+' in posizione '+(position+1)+'. Pubblica per aggiornare l’ordine sul sito.'
      : undefined);
    renderIndex();
    return true;
  }
  $('#piu-su').addEventListener('click',()=>move(-1));
  $('#piu-giu').addEventListener('click',()=>move(1));
  function insert(text){
    const field=form.elements.body;
    field.setRangeText(text,field.selectionStart,field.selectionEnd,'end');
    field.dispatchEvent(new Event('input',{bubbles:true}));field.focus();
  }
  $('#sottotitolo').addEventListener('click',()=>insert('\n\n## Sottotitolo\n\n'));
  $('#elenco').addEventListener('click',()=>insert('\n\n- Prima voce\n- Seconda voce\n\n'));

  function applyInline(open,close=open){
    const field=form.elements.body;
    const start=field.selectionStart;
    const end=field.selectionEnd;
    const selected=field.value.slice(start,end);
    const lineStart=start===0||field.value[start-1]==='\n';
    const startsBlock=lineStart&&/^(?:##|[-•])\s/.test(selected);
    const bare=selected.trim()===selected&&!selected.includes('\n')&&!startsBlock;
    let wrapped=selected&&bare&&start>=open.length&&
      field.value.slice(start-open.length,start)===open&&field.value.slice(end,end+close.length)===close;
    if(wrapped&&open[0]==='*'){
      const leftRun=field.value.slice(0,start).match(/\*+$/)[0].length;
      const rightRun=field.value.slice(end).match(/^\*+/)[0].length;
      wrapped=leftRun===rightRun&&(leftRun===open.length||leftRun===3);
    }
    if(wrapped){
      field.setRangeText(selected,start-open.length,end+close.length,'select');
    }else{
      const formatted=bare?open+selected+close:selected.split('\n').map(line=>
        line.replace(/^(\s*(?:(?:##|[-•])\s+)?)(\S(?:.*\S)?)(\s*)$/,(_,prefix,text,suffix)=>prefix+open+text+close+suffix)
      ).join('\n');
      if(field.value.length-selected.length+formatted.length>field.maxLength){
        status('Il testo ha raggiunto il limite. Accorcialo prima di aggiungere altra formattazione.',true);
        return;
      }
      field.setRangeText(formatted,start,end,'select');
      if(bare)field.setSelectionRange(start+open.length,end+open.length);
    }
    field.focus();
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }

  form.querySelectorAll('[data-inline]').forEach(button=>button.addEventListener('click',()=>applyInline(button.dataset.inline)));
  for(const [selector,kind] of [['#editor-highlight','evidenzia'],['#editor-typeface','font']]){
    $(selector).addEventListener('change',event=>{
      const {value}=event.target;
      if(value)applyInline('['+kind+':'+value+']','[/'+kind+']');
      event.target.value='';
    });
  }

  async function compress(file){
    if(!/^(image\/jpeg|image\/png|image\/webp|image\/avif)$/.test(file.type)||file.size>12000000)throw Error('Scegli una foto JPG, PNG, WebP o AVIF fino a 12 MB.');
    const bitmap=await createImageBitmap(file);
    try {
      const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
      for(const max of [1500,1200,900,650]){
        const ratio=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
        context.drawImage(bitmap,0,0,canvas.width,canvas.height);
        for(const quality of [.84,.72,.58]){
          const image=canvas.toDataURL('image/webp',quality);
          if(cms.mime.test(image)&&image.length<=300000)return image;
        }
      }
      throw Error('Impossibile ottimizzare questa immagine. Prova con un JPG più piccolo.');
    }finally{bitmap.close();}
  }
  $('#carica').addEventListener('change',event=>{
    const file=event.target.files?.[0],item=chosen();if(!file||!item)return;
    run(async()=>{
      status('Ottimizzazione e caricamento della foto…');
      item.image=await adapter.upload(await compress(file));
      if(!item.alt)item.alt=item.title;
      mark();render();
    });
  });
  $('#carica-album').addEventListener('change',event=>{
    const files=[...event.target.files],item=chosen();if(!files.length||!item||item.kind!=='album')return;
    run(async()=>{
      if(item.photos.length+files.length>50)throw Error('Ogni album può contenere fino a 50 foto. Seleziona un gruppo più piccolo.');
      const rejected=[];
      let completed=0;
      for(const file of files){
        status('Caricamento foto '+(completed+1)+' di '+files.length+'…');
        try {
          const image=await adapter.upload(await compress(file));
          item.photos.push({id:crypto.randomUUID(),image,alt:file.name.replace(/\.[^.]+$/,'').replace(/[-_]+/g,' ').slice(0,155)});
          dirty=true;
        }catch(error){rejected.push(file.name+' ('+readable(error)+')');}
        completed++;
      }
      render();
      status(rejected.length?'Controlla i file da ricaricare: '+rejected.join(', '):completed+' foto aggiunte alla bozza.',!!rejected.length);
    });
  });
  $('#prova-pagina').addEventListener('click',async()=>{
    const item=chosen();if(!item)return;
    $('#anteprima-titolo').textContent=item.title||'Senza titolo';
    $('#anteprima-meta').textContent=[item.date,item.author?'di '+item.author:'',item.source].filter(Boolean).join(' · ');
    const body=$('#anteprima-corpo');body.replaceChildren();
    if(item.summary){
      const summary=el('p','desk-preview-summary');
      summary.append(cms.formattedInline(item.summary));
      body.append(summary);
    }
    if(item.body)body.append(cms.formattedBody(item.body,'h3'));
    if(item.photos?.length)body.append(el('p',null,item.photos.length+' foto nell’album'));
    const image=$('#anteprima-cover');image.hidden=true;
    preview.showModal();
    const ref=item.image||item.photos?.[0]?.image;
    if(ref){const src=await mediaSource(ref);if(src){image.src=src;image.alt=item.alt;image.hidden=false;}}
  });
  $('#chiudi-anteprima').addEventListener('click',()=>preview.close());
  $('#copia-pagina').addEventListener('click',async()=>{
    const href=$('#apri-pagina').href;
    try{await navigator.clipboard.writeText(href);status('Indirizzo copiato.');}
    catch{status('Copia l’indirizzo dalla barra del browser dopo aver aperto la pagina.');}
  });
  function validate(data){
    for(const item of data.items.filter(item=>item.visible)){
      const message=!item.title?'Inserisci un titolo o un nome.':
        item.kind==='photo'&&!item.image?'Carica una foto per la galleria.':
        item.kind==='album'&&!item.photos.length?'Carica almeno una foto per l’album.':
        item.kind==='staff'&&!item.role?'Indica il ruolo della persona.':
        ['news','press','section'].includes(item.kind)&&!item.body&&!item.legacyPress?'Aggiungi il testo completo della pagina.':
        item.image&&!item.alt?'Descrivi la foto per chi usa un lettore di schermo.':'';
      if(message){kind=item.kind;selection=item.id;render();throw Error((item.title||'Contenuto senza titolo')+' · '+message);}
    }
  }
  function save(publish){
    run(async()=>{
      const data=cms.normalize(state);
      if(publish)validate(data);
      status(publish?'Pubblicazione in corso…':'Salvataggio della bozza…');
      revision=await adapter.save(data,revision,publish);
      state=data;
      if(publish)published=identify(cms.sanitizePublished(data).items);
      dirty=false;render();
      status(publish?(cms.local?'Pubblicato nell’anteprima di questo browser.':'Contenuti pubblicati. Apri le pagine per controllarli.'):'Bozza salvata.');
    });
  }
  $('#salva-bozza').addEventListener('click',()=>save(false));
  $('#pubblica').addEventListener('click',()=>save(true));
  form.addEventListener('submit',event=>event.preventDefault());
  let loginRequest=Promise.resolve();
  login.addEventListener('submit',event=>{
    event.preventDefault();
    loginRequest=run(async()=>{
      const fields=new FormData(login);
      status('Accesso in corso…');
      await adapter.login(fields.get('email').trim(),fields.get('password'));
      login.reset();
    });
  });
  $('#esci').addEventListener('click',async()=>{
    if(dirty&&!confirm('Uscire senza salvare le modifiche?'))return;
    try{await adapter.logout();dirty=false;}catch(error){status(readable(error),true);}
  });
  window.addEventListener('beforeunload',event=>{
    if(dirty){event.preventDefault();event.returnValue='';}
  });
  window.ArtenautaDesk().then(async route=>{
    adapter=route;
    if(cms.local){await open();return;}
    adapter.observe(async user=>{
      if(!user){
        $('#redazione').hidden=true;$('#esci').hidden=true;$('#accesso').hidden=false;
        $('#accesso-testo').textContent='Accedi con il tuo account autorizzato.';login.hidden=false;return;
      }
      try{
        if(!await adapter.allowed(user)){
          $('#esci').hidden=false;$('#accesso-testo').textContent='Questo account richiede il ruolo Redazione.';
          login.hidden=true;return;
        }
        await loginRequest;
        await open();
      }catch(error){status(readable(error),true);}
    });
  }).catch(error=>{ $('#accesso-testo').textContent=readable(error); });
})();

