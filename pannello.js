(() => {
  const cms=window.ArtenautaCMS;
  const space=window.ArtenautaSpazio;
  const $=selector=>document.querySelector(selector);
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;return node;};
  const form=$('#editor');
  const login=$('#login');
  const preview=$('#anteprima-pagina');
  const categories={overview:'Panoramica',news:'Notizie',press:'Rassegna stampa',photo:'Foto singole',album:'Album',section:'Sezioni e menu',staff:'Staff',video:'Video',guide:'Guide al Diana',covers:'Foto delle pagine',production:'Archivio spettacoli',tour:'Dietro il sipario'};
  const values=['title','body','summary','date','source','author','role','link','label','alt','visible','home','menu','zone','cast','credits'];
  const actions=['#nuovo','#salva-bozza','#pubblica','#cronologia'];
  const mediaCache=new Map();
  let adapter,state={items:[],featured:'',pageCovers:{}},published=new Map(),kind='overview',selection='',revision=0,dirty=false,busy=false;
  const coverSelector=$('#desk-cover-page');
  const coverFields=$('#desk-cover-fields');
  const chosen=()=>state.items.find(item=>item.id===selection);
  const identify=items=>new Map(items.map(item=>[item.id,item]));
  function status(text,error=false){
    $('#messaggio').textContent=text;
    $('#messaggio').dataset.error=String(error);
  }
  let capacityTimer;
  function mark(message=''){
    dirty=true;updateIndicator();
    clearTimeout(capacityTimer);
    capacityTimer=setTimeout(()=>space.update(state),250);
    if(message)status(message);
  }
  function readable(error){
    const labels={
      'auth/invalid-credential':'Email o password non riconosciute.',
      'auth/too-many-requests':'Troppi tentativi. Attendi prima di riprovare.',
      'auth/unauthorized-domain':'Aggiungi il dominio della redazione nei domini autorizzati di Firebase Authentication.',
      'permission-denied':'La redazione richiede i permessi Firebase e le regole editoriali pubblicate.',
      'unavailable':'Connessione a Firebase non disponibile. Riprova.',
      'QuotaExceededError':'Spazio locale esaurito. Riduci la dimensione dei file di prova.',
      'storage/unauthorized':'La Redazione non può accedere ai video. Controlla ruolo e regole Storage.',
      'storage/bucket-not-found':'Attiva Storage nel progetto Firebase artenauta-teatro e riprova.',
      'storage/unknown':'Il caricamento non è riuscito. Verifica che Storage sia attivo e riprova.',
      'storage/object-not-found':'Il file video non è più disponibile.' ,
    };
    if(error?.code?.startsWith('auth/'))return labels[error.code]||'Accesso non riuscito. Controlla le credenziali e la connessione.';
    return labels[error?.code]||labels[error?.name]||error?.message||'Operazione non riuscita.';
  }
  async function run(task){
    if(busy)return;
    busy=true;
    for(const id of actions)$(id).disabled=true;
    form.querySelector('fieldset').disabled=true;
    coverFields.disabled=true;
    try{await task();}catch(error){status(readable(error),true);}
    finally{
      busy=false;
      for(const id of actions)$(id).disabled=false;
      form.querySelector('fieldset').disabled=false;
      coverFields.disabled=false;
    }
  }
  function mediaSource(ref){
    if(!mediaCache.has(ref))mediaCache.set(ref,adapter.image(ref).then(source=>{space.measure(ref,source);return source;}).catch(()=> ''));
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

  function updateIndicator(){
    $('#desk-dirty').textContent=dirty?'Modifiche da salvare':revision?'Bozza salvata':'Nessuna modifica in corso';
    $('#desk-dirty').dataset.dirty=String(dirty);
  }
  function signature(item){
    return item?JSON.stringify({...item,video:item.video?.url||item.video?.file}):'';
  }
  function itemState(item){
    const live=published.get(item.id);
    if(item.scheduledAt)return ['scheduled','Programmato'];
    if(live&&!item.visible)return ['draft','Da ritirare'];
    if(live&&signature(live)!==signature(item))return ['draft','Modifiche in bozza'];
    if(live)return ['live',item.id===state.featured?'In evidenza':'Pubblicato'];
    if(item.visible)return ['draft','Pronto da pubblicare'];
    return ['draft','Bozza'];
  }
  function overview(){
    const editable=state.items.filter(item=>Object.hasOwn(categories,item.kind));
    const scheduled=editable.filter(item=>item.scheduledAt).sort((a,b)=>a.scheduledAt.localeCompare(b.scheduledAt));
    const changes=editable.filter(item=>itemState(item)[0]==='draft').length;
    const counts=$('#desk-counts');
    counts.replaceChildren();
    for(const [label,value] of [['Contenuti pubblicati',published.size],['Bozze e modifiche',changes],['In programma',scheduled.length]]){
      const row=el('div','desk-count-row');
      row.append(el('dt',null,label),el('dd',null,String(value)));counts.append(row);
    }
    const next=$('#desk-upcoming');
    next.replaceChildren();
    if(scheduled.length){
      const first=scheduled[0];
      const control=iconButton(first.title,()=>{changeArea(first.kind);selection=first.id;render();});
      control.className='desk-upcoming-link';
      next.append(el('p',null,'Prossima pubblicazione · '+displayDate(first.scheduledAt)),control);
    }
  }
  const normalizedTitle=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  let indexLimit=30,lastFilter='';
  function renderIndex(){
    $('#desk-index-title').textContent=categories[kind];
    $('#tour-desk-guide').hidden=kind!=='tour';
    $('#nuovo').textContent=kind==='tour'?'Aggiungi tappa':'Aggiungi';
    const list=$('#elementi');
    list.replaceChildren();
    const group=state.items.filter(item=>item.kind===kind);
    const query=normalizedTitle($('#cerca-elemento').value.trim());
    const filtered=group.filter(item=>!query||normalizedTitle(item.title).includes(query));
    $('#staff-order-guide').hidden=kind!=='staff'||group.length<2;
    if(!filtered.length){list.append(el('p','desk-empty',query?'Nessun risultato. Prova con un altro titolo.':'Usa Aggiungi per creare il primo contenuto.'));return;}
    if(lastFilter!==kind+'|'+query){indexLimit=30;lastFilter=kind+'|'+query;}
    for(const item of filtered.slice(0,indexLimit)){
      const button=el('button','desk-record');
      button.type='button';
      button.setAttribute('aria-pressed',String(item.id===selection));
      const [style,label]=itemState(item);
      const time=item.scheduledAt?' · '+displayDate(item.scheduledAt):'';
      const count=item.photos?.length?' · '+item.photos.length+' foto':'';
      const indicator=el('span','desk-record-state',(kind==='tour'?cms.tourNames[item.zone]+' · ':'')+label+time+count);
      indicator.dataset.state=style;
      button.append(el('strong',null,item.title||'Senza titolo'),indicator);
      button.addEventListener('click',()=>{
        if(busy)return;
        selection=item.id;render();
        if(matchMedia('(max-width:760px)').matches)form.elements.title.focus();
      });
      list.append(kind==='staff'?staffRow(item,group.indexOf(item),group.length,button):button);
    }
    if(filtered.length>indexLimit){
      const more=iconButton('Mostra altri · '+indexLimit+' di '+filtered.length,()=>{
        const offset=indexLimit;
        indexLimit+=30;renderIndex();
        list.querySelectorAll('.desk-record')[offset]?.focus();
      });
      list.append(more);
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
    if(!['album','press','production'].includes(kind))return;
    $('#album-title').textContent=kind==='press'?'Foto e ritagli di giornale':kind==='production'?'Fotografie di scena':'Foto dell’album';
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
    const publicHref=active?cms.entryUrl(active):'';
    const href=active?.kind==='tour'?'dietro-il-sipario.html'+(cms.local?'?anteprima=bozza':'')+'#'+active.zone:
      publicHref&&cms.local?publicHref+(publicHref.includes('?')?'&':'?')+'anteprima=bozza':publicHref;
    const link=$('#apri-pagina');
    link.hidden=!href;
    $('#copia-pagina').hidden=!href;
    if(href)link.href=href;
    $('#pagina-stato').textContent=item.kind==='tour'?(href?'Link alla tappa pubblicata.':'Il link alla tappa si attiva dopo la pubblicazione.'):
      href?'Indirizzo permanente della pagina pubblicata.':'L’indirizzo viene creato alla pubblicazione.';
  }
  for(const [key,details] of Object.entries(cms.coverPages)){
    const option=el('option',null,details.label);
    option.value=key;
    coverSelector.append(option);
  }
  coverSelector.value='prima-volta-al-diana';

  const coverInputs=[...coverFields.querySelectorAll('[data-cover-focus]')];
  function defaultFocus(page,mode) {
    return cms.coverPages[page][mode]||(mode==='mobileFocus'?(page==='index'?[29,34]:[50,34]):[50,page==='index'?44:40]);
  }
  function showFraming(page,cover) {
    for(const [mode,selector] of [['desktopFocus','#desk-cover-preview'],['mobileFocus','#desk-cover-mobile-preview']]){
      const values=cover[mode]||defaultFocus(page,mode);
      $(selector).style.objectPosition=values.map(value=>value+'%').join(' ');
      coverInputs.filter(input=>input.dataset.coverFocus===mode).forEach(input=>{input.value=values[Number(input.dataset.axis)];});
    }
  }

  async function renderCover() {
    const key=coverSelector.value;
    const defaults=cms.coverPages[key];
    const override=state.pageCovers[key];
    const active=override||defaults;
    const selected=Boolean(active.image);
    const thumbnail=$('#desk-cover-preview');
    const phone=$('#desk-cover-mobile-preview');
    const framing=$('#desk-cover-framing');
    const empty=$('#desk-cover-empty');
    const note=$('#desk-cover-status');
    framing.hidden=true;
    thumbnail.removeAttribute('src');
    phone.removeAttribute('src');
    empty.hidden=false;
    empty.textContent=selected?'Caricamento anteprima…':'Nessuna foto in primo piano';
    note.textContent=selected?(override?'Foto personalizzata':'Foto originale'):'Intestazione solo testo';
    $('#desk-cover-upload-label').textContent=selected?'Sostituisci foto':'Carica una foto';
    $('#desk-cover-remove').hidden=!selected;
    $('#desk-cover-reset').hidden=!(override&&defaults.image);
    $('#desk-cover-details').hidden=!override?.image;
    $('#desk-cover-alt').value=override?.alt||'';
    $('#desk-cover-credit').value=override?.credit||'';
    const link=$('#desk-cover-link');
    link.href=key+'.html'+(cms.local&&cms.readLocal('public')?'?anteprima=bozza':'');
    link.textContent=cms.local&&cms.readLocal('public')?'Apri la prova locale':'Apri la pagina pubblicata';
    if(!selected)return;
    const [source,mobile]=await Promise.all([mediaSource(active.image),mediaSource(active.mobileImage||active.image)]);
    if(coverSelector.value!==key||(state.pageCovers[key]||defaults)!==active)return;
    if(source){
      thumbnail.src=source;phone.src=mobile||source;
      thumbnail.alt=active.alt||'';phone.alt=thumbnail.alt;
      showFraming(key,active);
      framing.hidden=false;
      empty.hidden=true;
    }else{
      empty.textContent='Anteprima della foto non disponibile';
    }
  }

  coverSelector.addEventListener('change',renderCover);
  $('#desk-cover-upload').addEventListener('change',event=>{
    const key=coverSelector.value;
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file)return;
    run(async()=>{
      status('Ottimizzazione e caricamento della foto…');
      const [image,mobileImage]=await Promise.all([
        compress(file).then(content=>space.upload(content)),
        compress(file,false,760).then(content=>space.upload(content)),
      ]);
      state.pageCovers[key]={image,mobileImage,alt:'',credit:''};
      mark('Foto selezionata. Salva la bozza o pubblica le modifiche.');
      renderCover();
    });
  });
  coverInputs.forEach(input=>input.addEventListener('input',()=>{
    const page=coverSelector.value;
    const mode=input.dataset.coverFocus;
    const cover=state.pageCovers[page]||{...cms.coverPages[page]};
    const focus=[...(cover[mode]||defaultFocus(page,mode))];
    focus[Number(input.dataset.axis)]=Number(input.value);
    cover[mode]=focus;
    state.pageCovers[page]=cover;
    showFraming(page,cover);
    $('#desk-cover-status').textContent='Inquadratura personalizzata';
    if($('#desk-cover-details').hidden){
      $('#desk-cover-alt').value=cover.alt||'';
      $('#desk-cover-credit').value=cover.credit||'';
      $('#desk-cover-details').hidden=false;
    }
    $('#desk-cover-reset').hidden=!cms.coverPages[page].image;
    mark();
  }));
  for(const [id,field] of [['#desk-cover-alt','alt'],['#desk-cover-credit','credit']]){
    $(id).addEventListener('input',event=>{
      const cover=state.pageCovers[coverSelector.value];
      if(!cover?.image)return;
      cover[field]=event.target.value;
      if(field==='alt'){ $('#desk-cover-preview').alt=cover.alt; $('#desk-cover-mobile-preview').alt=cover.alt; }
      mark();
    });
  }
  $('#desk-cover-remove').addEventListener('click',()=>{
    const key=coverSelector.value;
    if(cms.coverPages[key].image)state.pageCovers[key]={hidden:true};
    else delete state.pageCovers[key];
    mark('Foto rimossa dalla bozza.');
    renderCover();
    $('#desk-cover-upload').focus();
  });
  $('#desk-cover-reset').addEventListener('click',()=>{
    delete state.pageCovers[coverSelector.value];
    mark('Foto originale ripristinata nella bozza.');
    renderCover();
    $('#desk-cover-upload').focus();
  });

  function render(){
    const item=chosen();
    const dashboard=kind==='overview';
    const covers=kind==='covers';
    $('#desk-overview').hidden=!dashboard;
    $('#desk-covers').hidden=!covers;
    $('#desk-editor-grid').hidden=dashboard||covers;
    $('#desk-heading-title').textContent=categories[kind];
    updateIndicator();
    clearTimeout(capacityTimer);
    space.update(state);
    document.querySelectorAll('[data-kind]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.kind===kind)));
    $('#desk-area').value=kind;
    if(dashboard){overview();return;}
    if(covers){renderCover();return;}
    renderIndex();
    $('#vuoto').hidden=!!item;
    form.hidden=!item;
    if(!item)return;
    if(kind==='guide'||kind==='tour'){
      const zone=$('#guida-sezione');
      const names=kind==='tour'?cms.tourNames:cms.guideNames;
      $('#label-zone').textContent=kind==='tour'?'Tappa del percorso':'Sezione della guida';
      zone.replaceChildren(...Object.entries(names).map(([key,label])=>{
        const option=el('option',null,label);option.value=key;
        option.disabled=kind==='tour'&&state.items.some(entry=>entry.kind==='tour'&&entry.zone===key&&entry.id!==item.id);
        return option;
      }));
    }
    for(const key of values){
      const field=form.elements.namedItem(key);
      if(field.type==='checkbox')field.checked=item[key];
      else field.value=item[key]||'';
    }
    form.querySelectorAll('[data-fields]').forEach(node=>{node.hidden=!node.dataset.fields.split(' ').includes(kind);});
    $('#label-author').textContent=kind==='production'?'Regia (facoltativa)':'Autore';
    $('#label-title').textContent=kind==='staff'?'Nome e cognome':kind==='album'?'Titolo album':'Titolo';
    $('#label-body').textContent=kind==='tour'?'Racconto della tappa (facoltativo)':kind==='video'?'Descrizione (facoltativa)':kind==='guide'?'Descrizione':kind==='staff'?'Breve biografia (facoltativa)':kind==='album'?'Presentazione album (facoltativa)':'Testo completo della pagina';
    $('#label-source').textContent=kind==='press'?'Testata (facoltativa)':'Credito fotografico (facoltativo)';
    $('#label-photo').textContent=kind==='staff'?'Foto del profilo':kind==='album'?'Copertina dell’album':kind==='photo'?'Immagine':kind==='video'?'Copertina del video':'Foto in primo piano';
    $('#in-evidenza').checked=state.featured===item.id;
    $('#carica').value='';
    $('#carica-album').value='';
    renderImage(item);renderAlbum(item);renderLink(item);renderEditorialControls(item);
    if(['video','production','tour'].includes(kind))showVideoControls(item);
  }
  let accessVersion=0;
  async function open(version=accessVersion){
    await run(async()=>{
      const [snapshot,live]=await Promise.all([adapter.load(),adapter.live()]);
      if(version!==accessVersion)return;
      invalidVideos.clear();
      space.init(adapter,snapshot,live,()=>state,async ref=>{
        if(state.items.length>=cms.archiveLimit)throw Error('Limite di 5.000 contenuti raggiunto.');
        if(!await adapter.image(ref))throw Error('Foto non disponibile.');
        kind='photo';newContent();
        chosen().image=ref;mark('Foto recuperata come bozza. Aggiungi titolo e descrizione.');render();
        return true;
      });
      state=cms.normalize(snapshot.data);
      published=identify(live?.data?cms.sanitizePublished(live.data).items:[]);
      $('#free-space').hidden=!adapter.canClean;
      revision=snapshot.revision;
      dirty=false;
      selection=state.items.find(item=>item.kind===kind)?.id||'';
      $('#accesso').hidden=true;$('#redazione').hidden=false;$('#esci').hidden=cms.local;
      $('#desk-mode').textContent=cms.local?'Prova locale. Le modifiche restano in questo browser.':'Gestisci i contenuti del sito istituzionale.';
      if(cms.local){$('#desk-site').href='index.html?anteprima=pubblico';$('#desk-preview-site').hidden=!cms.readLocal('public');}
      $('#pubblica').textContent=cms.local?'Pubblica nell’anteprima':'Pubblica sul sito';
      render();status('');
    });
  }
  function changeArea(area){
    if(busy){$('#desk-area').value=kind;return;}
    kind=area;
    $('#cerca-elemento').value='';
    selection=state.items.find(item=>item.kind===kind)?.id||'';
    render();
  }
  document.querySelectorAll('[data-kind]').forEach(tab=>tab.addEventListener('click',()=>changeArea(tab.dataset.kind)));
  for(const [section,entries] of [
    ['', ['overview']],['Pubblicazioni',['news','press','video','production']],['Galleria',['photo','album']],['Il sito',['covers','staff','section','guide','tour']]
  ]){
    const group=section?el('optgroup'):$('#desk-area');
    if(section)group.label=section;
    for(const entry of entries){const option=el('option',null,categories[entry]);option.value=entry;group.append(option);}
    if(section)$('#desk-area').append(group);
  }
  $('#desk-area').addEventListener('change',event=>changeArea(event.target.value));
  $('#cerca-elemento').addEventListener('input',renderIndex);
  function newContent(){
    if(busy||kind==='overview')return;
    if(state.items.length>=cms.archiveLimit){status('Hai raggiunto il limite di 5.000 contenuti. Rimuovine uno per continuare.',true);return;}
    $('#cerca-elemento').value='';
    const zone=kind==='tour'?Object.keys(cms.tourNames).find(key=>!state.items.some(entry=>entry.kind==='tour'&&entry.zone===key)):undefined;
    if(kind==='tour'&&!zone){status('Le tre tappe sono già presenti. Scegline una per modificarla.',true);return;}
    const item=cms.item({id:crypto.randomUUID(),kind,zone,title:zone?cms.tourNames[zone]:'',visible:false,home:kind==='section'});
    state.items.unshift(item);selection=item.id;mark();render();form.elements.title.focus();
  }
  $('#nuovo').addEventListener('click',newContent);
  document.querySelectorAll('[data-create]').forEach(control=>control.addEventListener('click',()=>{
    if(busy)return;
    changeArea(control.dataset.create);newContent();
  }));
  form.addEventListener('input',event=>{
    const item=chosen();const key=event.target.name;
    if(!item||!values.includes(key))return;
    item[key]=event.target.type==='checkbox'?event.target.checked:event.target.value;mark();
    if(key==='title'||key==='visible'||key==='zone')renderIndex();
  });
  $('#in-evidenza').addEventListener('change',event=>{
    const item=chosen();
    state.featured=event.target.checked?item.id:'';
    state.featuredUntil='';
    renderEditorialControls(item);
    if(event.target.checked){item.visible=true;form.elements.visible.checked=true;}
    mark();renderIndex();
  });
  $('#togli-foto').addEventListener('click',()=>{
    const item=chosen();if(item){item.image='';item.alt='';mark();render();}
  });
  $('#rimuovi').addEventListener('click',()=>{
    const item=chosen();if(!item||!confirm('Rimuovere questo contenuto dalla bozza?'))return;
    invalidVideos.delete(item.id);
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

  async function compress(file,printedPage=false,limit){
    if(!/^(image\/jpeg|image\/png|image\/webp|image\/avif)$/.test(file.type)||file.size>12000000)throw Error('Scegli una foto JPG, PNG, WebP o AVIF fino a 12 MB.');
    const bitmap=await createImageBitmap(file);
    try {
      const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
      context.imageSmoothingEnabled=true;
      context.imageSmoothingQuality='high';
      const budget=printedPage?298000:limit?115000:198000;
      let fallback;
      for(const max of limit?[limit,Math.round(limit*.8)]:printedPage?[2100,1800,1500,1200,900]:[1500,1200,900,650]){
        const ratio=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
        context.imageSmoothingQuality='high';
        context.drawImage(bitmap,0,0,canvas.width,canvas.height);
        for(const quality of printedPage?[.9,.84,.78,.70]:[.86,.8,.74,.68]){
          const image=canvas.toDataURL('image/webp',quality);
          if(!cms.mime.test(image))continue;
          if(image.length<=budget)return image;
          if(image.length<=300000)fallback=image;
        }
      }
      if(fallback)return fallback;
      throw Error('Impossibile ottimizzare questa immagine. Prova con un JPG più piccolo.');
    }finally{bitmap.close();}
  }
  $('#carica').addEventListener('change',event=>{
    const file=event.target.files?.[0],item=chosen();if(!file||!item)return;
    run(async()=>{
      status('Ottimizzazione e caricamento della foto…');
      item.image=await space.upload(await compress(file,item.kind==='press'));
      if(!item.alt)item.alt=item.title;
      mark();render();status(space.report(file,item.image));
    });
  });
  $('#carica-album').addEventListener('change',event=>{
    const files=[...event.target.files],item=chosen();if(!files.length||!item||!['album','press','production'].includes(item.kind))return;
    run(async()=>{
      if(item.photos.length+files.length>50)throw Error('Ogni scheda può contenere fino a 50 foto. Seleziona un gruppo più piccolo.');
      const rejected=[];
      let completed=0;
      for(const file of files){
        status('Caricamento foto '+(completed+1)+' di '+files.length+'…');
        try {
          const image=await space.upload(await compress(file,item.kind==='press'));
          if(item.photos.some(photo=>photo.image===image)){rejected.push(file.name+' (già presente)');continue;}
          item.photos.push({id:crypto.randomUUID(),image,alt:file.name.replace(/\.[^.]+$/,'').replace(/[-_]+/g,' ').slice(0,155)});
          dirty=true;
        }catch(error){rejected.push(file.name+' ('+readable(error)+')');}
        completed++;
      }
      render();
      status(rejected.length?'Controlla i file da ricaricare: '+rejected.join(', '):completed+' foto aggiunte alla bozza.',!!rejected.length);
    });
  });
  $('#free-space').addEventListener('click',()=>{
    if(busy||!adapter.canClean)return;
    if(dirty){status('Salva la bozza prima di liberare spazio.',true);$('#salva-bozza').focus();return;}
    status('');
    space.clean(revision,(next,removed)=>{
      revision=next;
      for(const ref of removed)mediaCache.delete(ref);
      render();
    });
  });
  $('#manage-media').addEventListener('click',()=>space.manage(busy));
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
    for(const [label,value] of [['Regia',item.kind==='production'?item.author:''],['Cast',item.cast],['Crediti',item.credits]]){
      if(value)body.append(el('h3',null,label),cms.formattedBody(value,'h4'));
    }
    if(item.photos?.length)body.append(el('p',null,item.photos.length+' foto allegate'));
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
  function localDate(iso){
    if(!iso)return '';
    const date=new Date(iso);
    return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
  }
  function displayDate(iso){
    return new Intl.DateTimeFormat('it-IT',{dateStyle:'medium',timeStyle:'short'}).format(new Date(iso));
  }
  function renderEditorialControls(item){
    $('#scadenza-evidenza').disabled=state.featured!==item.id;
    $('#scadenza-evidenza').value=state.featured===item.id?localDate(state.featuredUntil):'';
    $('#programma-data').value=localDate(item.scheduledAt);
    $('#programma-stato').textContent=item.scheduledAt?'In programma per '+displayDate(item.scheduledAt)+'.':published.has(item.id)?'Questa scheda è già pubblicata.':'Scegli quando una nuova scheda deve comparire sul sito.';
    $('#programma').disabled=published.has(item.id);
    $('#programma-data').disabled=published.has(item.id);
    $('#annulla-programma').hidden=!item.scheduledAt;
  }
  $('#scadenza-evidenza').addEventListener('change',event=>{
    const value=event.target.value;
    state.featuredUntil=value?new Date(value).toISOString():'';mark();
  });
  $('#programma').addEventListener('click',()=>run(async()=>{
    const item=chosen();
    const date=new Date($('#programma-data').value);
    if(!item||!Number.isFinite(date.getTime())||date.getTime()<=Date.now())throw Error('Scegli una data e un’ora future.');
    if(published.has(item.id))throw Error('Scegli una scheda che non è ancora pubblicata.');
    if(!await adapter.live())throw Error('Pubblica almeno una versione del sito, poi torna qui per programmare i nuovi contenuti.');
    checkVideoLinks();
    const data=cms.normalize(state);
    const queued=data.items.find(entry=>entry.id===item.id);
    queued.visible=true;queued.scheduledAt=date.toISOString();
    validate(data);
    revision=await adapter.save(data,revision,false);
    state=data;dirty=false;render();
    status(cms.local?'Programmazione salvata nella prova locale. La pubblicazione a orario richiede la funzione Firebase.':'Pubblicazione programmata per '+displayDate(queued.scheduledAt)+'.');
  }));
  $('#annulla-programma').addEventListener('click',()=>run(async()=>{
    checkVideoLinks();
    const data=cms.normalize(state);
    const queued=data.items.find(entry=>entry.id===selection);
    if(!queued?.scheduledAt)return;
    delete queued.scheduledAt;queued.visible=false;
    revision=await adapter.save(data,revision,false);
    state=data;dirty=false;render();status('Programmazione annullata. Il contenuto resta in bozza.');
  }));
  $('#cronologia').addEventListener('click',()=>{
    const dialog=$('#desk-cronologia');
    if(dialog.open)return;
    run(async()=>{
      dialog.showModal();
      const list=$('#lista-versioni');
      list.textContent='Caricamento delle versioni…';
      try{
        const versions=await adapter.history();
        list.replaceChildren();
        if(!versions.length)list.textContent='Qui compariranno le versioni precedenti dopo le prossime pubblicazioni.';
        for(const version of versions){
          const row=el('div','desk-tool-row');
          const restore=iconButton('Carica come bozza',()=>{
            if(dirty&&!confirm('Sostituire le modifiche non salvate con questa versione?'))return;
            const restored=cms.normalize(version.data);
            const pending=state.items.filter(entry=>entry.scheduledAt);
            const seen=new Set(pending.map(entry=>entry.id));
            state=cms.normalize({...restored,items:[...restored.items.filter(entry=>!seen.has(entry.id)),...pending]});
            selection=state.items.find(entry=>entry.kind===kind)?.id||'';
            invalidVideos.clear();dialog.close();mark('Versione caricata come bozza. Pubblica quando hai finito di controllarla.');render();
          });
          row.append(el('span',null,'Versione '+version.revision+(version.updatedAt?' · archiviata il '+displayDate(version.updatedAt):'')),restore);list.append(row);
        }
      }catch(error){list.textContent=readable(error);}
    });
  });
  const invalidVideos=new Map();
  function videoFeedback(item){
    const info=cms.externalVideo(item.video?.url);
    const invalid=invalidVideos.has(item.id);
    const note=$('#video-file-stato');
    $('#video-url').setAttribute('aria-invalid',String(invalid));
    const blank=invalid&&!invalidVideos.get(item.id);
    note.textContent=blank?'Incolla un nuovo link o ripristina quello precedente.':
      invalid?'Link non valido. Usa Condividi → Copia link sul singolo video.':
      info?info.provider+' · Link riconosciuto. Verifica l’anteprima.':
      item.video?.file?'Video in archivio. Incolla un link per sostituirlo.':
      'Su YouTube scegli Condividi → Copia link. Usa un video pubblico o non in elenco.';
    $('#prova-video').hidden=!item.video||invalid;
    $('#togli-video').hidden=!item.video&&!invalid;
    $('#togli-video').textContent=blank?'Ripristina link':invalid?'Annulla modifica':'Rimuovi video';
  }
  function showVideoControls(item){
    $('#video-url').value=invalidVideos.get(item.id)??item.video?.url??'';
    videoFeedback(item);
  }
  $('#video-url').addEventListener('input',event=>{
    const item=chosen();
    if(!item||!['video','production','tour'].includes(item.kind))return;
    const raw=event.target.value.trim();
    status('');
    const info=cms.externalVideo(raw);
    if(info){
      invalidVideos.delete(item.id);
      item.video={url:info.url};
    }else if(!raw&&!item.video?.url)invalidVideos.delete(item.id);
    else invalidVideos.set(item.id,raw);
    videoFeedback(item);mark();renderIndex();
  });
  function checkVideoLinks(){
    for(const entry of state.items){
      if(!invalidVideos.has(entry.id))continue;
      kind=entry.kind;selection=entry.id;render();$('#video-url').focus();
      throw Error('Correggi il link del video o annulla la modifica.');
    }
  }
  $('#togli-video').addEventListener('click',()=>{
    const item=chosen();
    if(invalidVideos.delete(item?.id)){status('');showVideoControls(item);return;}
    if(!item?.video)return;
    item.video=null;
    if(item.kind==='video'){item.visible=false;delete item.scheduledAt;}
    mark('Video rimosso dalla bozza. Pubblica per ritirarlo dal sito.');
    render();
  });
  $('#prova-video').addEventListener('click',async event=>{
    const item=chosen();
    if(!item?.video)return;
    const dialog=$('#desk-video-dialog');
    const screen=$('#desk-video-screen');
    const note=$('#desk-video-status');
    const trigger=event.currentTarget;
    let playback,active=true;
    const video=el('video');video.controls=true;video.playsInline=true;
    $('#desk-video-title').textContent=item.title||'Anteprima del video';
    note.textContent='Preparazione del video…';
    screen.replaceChildren();
    dialog.addEventListener('close',()=>{
      active=false;video.pause();video.removeAttribute('src');video.load();
      screen.replaceChildren();note.replaceChildren();playback?.dispose();trigger.focus({preventScroll:true});
    },{once:true});
    dialog.showModal();
    const info=cms.externalVideo(item.video.url);
    if(info){cms.showExternalVideo(info,item.title,screen,note);return;}
    try{
      playback=await adapter.previewVideo(item.video.file);
      if(!active){playback.dispose();return;}
      video.src=playback.src;
      video.addEventListener('loadedmetadata',()=>{note.textContent='';});
      video.addEventListener('error',()=>{note.textContent='Il browser non riesce a riprodurre questo file. Prova con un MP4 H.264.';});
      screen.append(video);await video.play().catch(()=>{});
    }catch(error){if(active)note.textContent=readable(error);}
  });

  function validate(data){
    for(const item of data.items.filter(item=>item.visible&&Object.hasOwn(categories,item.kind))){
      const message=!item.title?'Inserisci un titolo o un nome.':
        item.kind==='tour'&&data.items.some(entry=>entry.id!==item.id&&entry.visible&&entry.kind==='tour'&&entry.zone===item.zone)?'Pubblica un solo contenuto per tappa.':
        item.kind==='photo'&&!item.image?'Carica una foto per la galleria.':
        item.kind==='album'&&!item.photos.length?'Carica almeno una foto per l’album.':
        item.kind==='staff'&&!item.role?'Indica il ruolo della persona.':
        item.kind==='video'&&!item.video?'Incolla il link del video.':
        item.kind==='press'&&!item.body&&!item.photos.length&&!item.link?'Aggiungi il testo, le foto del giornale o un link alla fonte.':
        item.kind==='guide'&&!item.body?'Aggiungi il testo della guida.':
        ['news','section','production'].includes(item.kind)&&!item.body?'Aggiungi il testo completo della pagina.':
        item.image&&!item.alt?'Descrivi la foto per chi usa un lettore di schermo.':'';
      if(message){kind=item.kind;selection=item.id;render();throw Error((item.title||'Contenuto senza titolo')+' · '+message);}
    }
  }
  function save(publish){
    run(async()=>{
      checkVideoLinks();
      const data=cms.normalize(state);
      if(publish||data.items.some(item=>item.scheduledAt))validate(data);
      status(publish?'Pubblicazione in corso…':'Salvataggio della bozza…');
      revision=await adapter.save(data,revision,publish);
      state=data;
      if(publish)published=identify(cms.sanitizePublished(data).items);
      if(publish&&cms.local)$('#desk-preview-site').hidden=false;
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
      try{
        await adapter.login(fields.get('email').trim(),fields.get('password'));
        login.reset();
      }finally{login.elements.namedItem('password').value='';}
    });
  });
  $('#esci').addEventListener('click',async()=>{
    if(dirty&&!confirm('Uscire senza salvare le modifiche?'))return;
    try{await adapter.logout();dirty=false;location.replace(location.pathname);}catch(error){status(readable(error),true);}
  });
  window.addEventListener('beforeunload',event=>{
    if(dirty||busy||$('#desk-clean').dataset.saving){event.preventDefault();event.returnValue='';}
  });
  window.ArtenautaDesk().then(async route=>{
    adapter=route;
    if(cms.local){await open();return;}
    adapter.observe(async user=>{
      const version=++accessVersion;
      $('#redazione').hidden=true;
      $('#free-space').hidden=true;
      $('#desk-clean').close();
      if(!user){
        $('#esci').hidden=true;$('#accesso').hidden=false;
        $('#accesso-testo').textContent='Accedi con il tuo account autorizzato.';login.hidden=false;return;
      }
      try{
        const authorized=await adapter.allowed(user);
        if(version!==accessVersion)return;
        if(!authorized){
          $('#esci').hidden=false;$('#accesso-testo').textContent='Questo account richiede il ruolo Redazione.';
          login.hidden=true;return;
        }
        await loginRequest;
        if(version===accessVersion)await open(version);
      }catch(error){
        if(version!==accessVersion)return;
        $('#accesso').hidden=false;$('#esci').hidden=false;
        status(readable(error),true);
      }
    });
  }).catch(error=>{ $('#accesso-testo').textContent=readable(error); });
})();

