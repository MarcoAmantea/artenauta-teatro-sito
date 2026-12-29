(() => {
  const local=location.protocol==='file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const config=window.artenautaFirebase || {};
  const coverPages=window.artenautaPagine||{};
  const kinds=['news','press','photo','album','section','staff','guide','presskit','video','production','tour'];
  const routes={news:'notizie',press:'stampa',album:'album',section:'sezioni',video:'filmati',production:'produzioni'};
  const storePrefix='artenauta-redazione-v3:';
  const previewKey=storePrefix+'preview-mode';
  let localPreview=location.protocol==='file:';
  if(local&&location.protocol!=='file:'){
    const mode=new URLSearchParams(location.search).get('anteprima');
    try{
      if(mode==='bozza'||mode==='pubblico')sessionStorage.setItem(previewKey,mode);
      localPreview=sessionStorage.getItem(previewKey)==='bozza';
    }catch{localPreview=mode==='bozza';}
  }
  const uid=value=>/^[a-z0-9][a-z0-9-]{0,88}$/i.test(value || '');
  const mime=/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/;
  const initialGallery=[
    ['antigone-scena','Scena tratta da La Piccola Antigone','media/galleria-1.webp'],
    ['antigone','Anna Sole Tortora interpreta La Piccola Antigone','media/galleria-2.webp'],
    ['movimento-teatrale','Movimento teatrale','media/galleria-3.webp'],
  ];
  const initialStaff=[
    ['simona-tortora','Simona Tortora','Direzione artistica, recitazione e regia'],
    ['carolina-damiani','Carolina Damiani','Recitazione e teatro sociale'],
    ['antonello-ronga','Antonello Ronga','Recitazione e regia'],
        ['marco-amantea','Marco Amantea','Recitazione e sito web'],

    ['umberto-canfora','Umberto Canfora','Sezione Nutri-Menti'],
    ['giuseppe-citarella','Giuseppe Citarella','Recitazione e organizzazione'],
    ['patrizia-fedele','Patrizia Fedele','Organizzazione Civico Teatro'],
        ['gaia-antonia-cuccurullo','Gaia Antonia Cuccurullo','Psicologia dei contesti formativi e recitazione'],

    ['peppe-petti','Peppe Petti','Disegno luci'],
    ['davide-speranza','Davide Speranza','Ufficio stampa'],
  ];
  function text(value,max) { return typeof value==='string'?value.trim().slice(0,max):''; }
  function url(value) {
    value=text(value,720);
    if (!value || /[\\\s]/.test(value)) return '';
    if (/^#[\w-]+$|^[\w][\w/-]*\.html(?:[?#][^\s]*)?$/i.test(value)) return value;
    if (/^\/(?:notizie|stampa|album|sezioni|filmati|produzioni)\/[a-z0-9-]+$/i.test(value)) return value;
    try {
      const parsed=new URL(value);
      return parsed.protocol==='https:' && !parsed.username && !parsed.password ? parsed.href : '';
    } catch {return '';}
  }

  const tourNames={platea:'Platea',quinte:'Quinte',palcoscenico:'Palcoscenico'};
  const guideNames={arrivo:'Come arrivare',biglietti:'Prima dello spettacolo',accessibilita:'Accessibilità',scuole:'Scuole',famiglie:'Famiglie',gruppi:'Gruppi'};
  const initialGuides=[
    ['arrivo','Piazza Luigi Guerritore 17','Il Teatro Comunale Diana si trova nel centro di Nocera Inferiore. Apri le indicazioni dal punto in cui ti trovi e considera il tempo per raggiungere il teatro a piedi dopo aver parcheggiato.','https://www.google.com/maps/dir/?api=1&destination=Teatro+Comunale+Diana%2C+Piazza+Luigi+Guerritore+17%2C+Nocera+Inferiore','Apri le indicazioni'],
    ['biglietti','Organizza la serata','Controlla data, orario e posti nella biglietteria. Porta con te il riepilogo della prenotazione. Per informazioni sul ritiro o per esigenze particolari, contatta il botteghino prima della serata.','contatti.html','Contatta il botteghino'],
    ['accessibilita','Prima di venire','Per informazioni su accesso alla sala, posti riservati e accompagnatori, scrivi al botteghino. Indicaci lo spettacolo e la data per cui ti serve assistenza.','contatti.html?argomento=accessibilita#contatto','Chiedi informazioni sull’accesso'],
    ['scuole','Un percorso per la classe','Civico Teatro propone un incontro con la scena per le scuole. Scrivici indicando istituto, fascia d’età, numero di studenti e periodo di interesse.','contatti.html?argomento=scuole#contatto','Scrivi per una classe'],
    ['famiglie','A teatro con i più piccoli','Famiglie a Teatro avvicina bambini e adulti alla scena. Per scegliere una proposta adatta, chiedici informazioni sulle fasce d’età e sui prossimi appuntamenti.','contatti.html?argomento=famiglie#contatto','Chiedi informazioni per la famiglia'],
    ['gruppi','Una visita per il tuo gruppo','Associazioni e gruppi possono contattare la compagnia per organizzare una serata. Indicaci quante persone partecipano e quali date ti interessano.','contatti.html?argomento=gruppi#contatto','Organizza la visita del gruppo']
  ];
  const studioKinds=new Set(['news','press','video','presskit','section','guide','production']);
  function isoDate(value){return typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))?value:'';}
  function documentRef(value){return typeof value==='string'&&/^doc:[a-z0-9-]{1,89}$/.test(value)?value:'';}
  const videoLimit=300*1024*1024;
  function videoRef(value){
    return typeof value==='string'&&/^video:[a-f0-9-]{36}\/video\.(mp4|webm)$/.test(value)?value:'';
  }
  // Store a canonical URL only. Never pass arbitrary editor input to an iframe.
  function externalVideo(input){
    if(typeof input!=='string'||input.length>2048)return null;
    const raw=input.trim();
    let url;
    try{url=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);}catch{return null;}
    if(url.username||url.password||url.port||/[\\\s]/.test(raw))return null;
    const host=url.hostname.replace(/^www\./,'');
    const path=url.pathname.replace(/\/$/,'');
    let id;
    if(host==='youtu.be')id=path.slice(1);
    else if(['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host)){
      id=path==='/watch'?url.searchParams.get('v'):path.match(/^\/(?:shorts|embed|live)\/([\w-]+)$/)?.[1];
    }else if(host==='vimeo.com'||host==='player.vimeo.com'){
      const match=path.match(/^\/(?:video\/)?([1-9]\d{0,14})(?:\/([a-zA-Z0-9]{6,64}))?$/);
      if(!match)return null;
      const hash=match[2]||url.searchParams.get('h');
      if(hash&&!/^[a-zA-Z0-9]{6,64}$/.test(hash))return null;
      return {provider:'Vimeo',url:'https://vimeo.com/'+match[1]+(hash?'/'+hash:''),
        embed:'https://player.vimeo.com/video/'+match[1]+'?dnt=1&autoplay=1'+(hash?'&h='+hash:'')};
    }
    if(!id||!/^[-_a-zA-Z0-9]{11}$/.test(id))return null;
    return {provider:'YouTube',url:'https://www.youtube.com/watch?v='+id,
      embed:'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&playsinline=1'};
  }
  function showExternalVideo(info,title,screen,status){
    const player=document.createElement('iframe');
    player.src=info.embed;player.title=title||info.provider;
    player.referrerPolicy='strict-origin-when-cross-origin';
    player.allow='autoplay; fullscreen; picture-in-picture; encrypted-media';
    player.allowFullscreen=true;
    const link=document.createElement('a');
    link.href=info.url;link.rel='noopener noreferrer';link.target='_blank';
    link.textContent='Apri su '+info.provider+' ↗';
    status.replaceChildren(link);
    screen.replaceChildren(player);
  }
  function videoData(value){
    const external=externalVideo(value?.url);
    if(external)return {url:external.url};
    const file=videoRef(value?.file);
    if(!file)return null;
    const size=Number.isInteger(value.size)&&value.size>0&&value.size<=videoLimit?value.size:0;
    return {file,name:text(value.name,150),size};
  }
  async function videoSource(ref){
    const file=videoRef(ref);
    if(!file)return null;
    const preview=localPreview?await localImage(file).catch(()=>null):null;
    if(preview instanceof Blob){
      const src=URL.createObjectURL(preview);
      return {src,dispose:()=>URL.revokeObjectURL(src)};
    }
    const bucket=config.storageBucket;
    if(!/^[a-z0-9.-]+$/.test(bucket||''))return null;
    return {
      src:'https://firebasestorage.googleapis.com/v0/b/'+encodeURIComponent(bucket)+'/o/'+encodeURIComponent('editorialVideos/'+file.slice(6))+'?alt=media',
      dispose:()=>{}
    };
  }

  function media(value) {
    value=text(value,160);
    return /^(?:media\/[\w.-]+\.(?:webp|jpe?g|png|avif)|cms:[a-z0-9-]{1,89})$/i.test(value)?value:'';
  }
  function slugify(value) {
    return text(value,150).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,67).replace(/-$/,'');
  }
  function defaultSlug(title,id) {
    return /^[a-f0-9]{8}-[a-f0-9]{4}-/i.test(id) ? (slugify(title)||'contenuto')+'-'+id.slice(0,8) : id.toLowerCase();
  }
  function photos(value) {
    const seen=new Set();
    return (Array.isArray(value)?value:[]).slice(0,50).flatMap(photo=>{
      if(!photo || !uid(photo.id) || !media(photo.image) || seen.has(photo.id))return [];
      seen.add(photo.id);
      return [{id:photo.id,image:media(photo.image),alt:text(photo.alt,155)}];
    });
  }
  function item(value) {
    if (!value || !uid(value.id) || !kinds.includes(value.kind)) return null;
    const entry={
      id:value.id,kind:value.kind,title:text(value.title,130),body:text(value.body,16000),
      summary:text(value.summary,330),date:/^\d{4}-\d{2}-\d{2}$/.test(value.date || '')&&Number.isFinite(Date.parse(value.date))?value.date:'',
      author:text(value.author,120),source:text(value.source,100),role:text(value.role,130),
      image:media(value.image),alt:text(value.alt,155),link:url(value.link),label:text(value.label,76),
      visible:value.visible===true,home:value.home===true,menu:value.menu===true,
    };
    if (routes[entry.kind]) entry.slug=uid(value.slug)?value.slug.toLowerCase():(entry.title?defaultSlug(entry.title,entry.id):'');
    if(['album','press','production'].includes(entry.kind))entry.photos=photos(value.photos);
    if(entry.kind==='production'){
      entry.cast=text(value.cast,2600);
      entry.credits=text(value.credits,4000);
      entry.video=videoData(value.video);
    }
    if(entry.kind==='press')entry.legacyPress=!entry.body&&!entry.photos.length&&!!entry.link;
    if(entry.kind==='video'){
      entry.video=videoData(value.video)||videoData({url:value.link});
      entry.link='';entry.label='';
      if(!entry.video&&value.link)entry.visible=false;
    }
    if(studioKinds.has(entry.kind)&&isoDate(value.scheduledAt)&&(entry.kind!=='video'||entry.video))entry.scheduledAt=value.scheduledAt;
    if(entry.kind==='guide')entry.zone=Object.hasOwn(guideNames,value.zone)?value.zone:'arrivo';
    if(entry.kind==='tour'){
      entry.zone=Object.hasOwn(tourNames,value.zone)?value.zone:'platea';
      entry.video=videoData(value.video);
    }
    if(entry.kind==='presskit')entry.document=documentRef(value.document);
    return entry;
  }
  function coverFocus(value) {
    return Array.isArray(value)&&value.length===2&&value.every(n=>Number.isFinite(n))?
      value.map(n=>Math.max(0,Math.min(100,Math.round(n)))):null;
  }
  function normalizeCovers(value) {
    const covers={};
    for(const key of Object.keys(coverPages)){
      const cover=value?.[key];
      const image=media(cover?.image);
      if(image) covers[key]={
        image,mobileImage:media(cover.mobileImage),alt:text(cover.alt,155),credit:text(cover.credit,100),
        desktopFocus:coverFocus(cover.desktopFocus),mobileFocus:coverFocus(cover.mobileFocus),
      };
      else if(cover?.hidden===true&&coverPages[key].image) covers[key]={hidden:true};
    }
    return covers;
  }

  function normalize(value) {
    const seen=new Set();
    const seenRoutes=new Set();
    const items=[];
    const values=Array.isArray(value?.items)?value.items.slice():[];
    if (value?.version!==2&&value?.version!==3) values.push(...initialStaff.map(([id,title,role])=>({id:'staff-'+id,kind:'staff',title,role,visible:true})));
    if(value?.version!==3)values.push(...initialGuides.map(([zone,title,body,link,label])=>({id:'guida-'+zone,kind:'guide',zone,title,body,link,label,visible:true})));
    for (const raw of values) {
      const entry=item(raw);
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      if (entry.slug) {
        const key=entry.kind+'/'+entry.slug;
        if (seenRoutes.has(key)) entry.slug=defaultSlug(entry.title,entry.id).slice(0,76)+'-'+entry.id.slice(-10);
        seenRoutes.add(entry.kind+'/'+entry.slug);
      }
      items.push(entry);
    }
    const featured=items.some(entry=>entry.kind==='news' && entry.id===value?.featured)?value.featured:'';
    return {version:3,featured,featuredUntil:isoDate(value?.featuredUntil),items,pageCovers:normalizeCovers(value?.pageCovers)};
  }
  function sanitizePublished(value) {
    const normalized=normalize(value);
    return normalize({...normalized,items:normalized.items.filter(item=>item.visible&&item.kind!=='presskit'&&!item.scheduledAt&&(item.kind!=='video'||item.video)).map(item=>item.video?.file?{...item,video:{file:item.video.file}}:item)});
  }
  // Archive pages are immutable. Only the small directory changes on publication.
  const archiveKinds=['news','press','video','album','photo','production'];
  const archiveLimit=5000;
  const encoder=new TextEncoder();
  const lengthOf=value=>encoder.encode(JSON.stringify(value)).length;
  function routeCode(text){
    let hash=0;
    for(const c of text)hash=(Math.imul(31,hash)+c.codePointAt(0))>>>0;
    return hash.toString(36);
  }
  async function pageKey(payload){
    const hash=await crypto.subtle.digest('SHA-256',encoder.encode(payload));
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function parallel(values,task){
    let next=0;
    const out=[];
    await Promise.all(Array.from({length:Math.min(4,values.length)},async()=>{
      while(next<values.length){const i=next++;out[i]=await task(values[i]);}
    }));
    return out;
  }
  function partition(data){
    if(data.items.length>archiveLimit)throw Error('L’archivio supera 5.000 contenuti. La versione salvata è rimasta intatta.');
    const root={...data,items:[]},groups=new Map(),parts=[];
    for(const entry of data.items){
      if(entry.scheduledAt||!archiveKinds.includes(entry.kind))root.items.push(entry);
      else{
        if(!groups.has(entry.kind))groups.set(entry.kind,[]);
        groups.get(entry.kind).push(entry);
      }
    }
    let used=lengthOf(root);
    for(const [kind,entries] of groups){
      const size=lengthOf(entries);
      if(entries.length<=24&&used+size<=160000){
        root.items.push(...entries);used+=size;continue;
      }
      if(kind!=='photo')entries.sort((a,b)=>b.date.localeCompare(a.date));
      // Fill from the oldest end: prepending a new item leaves full pages intact.
      const pages=[];
      let batch=[],bytes=2;
      for(let i=entries.length-1;i>=0;i--){
        const n=lengthOf(entries[i])+1;
        if(n>300000)throw Error('Una scheda è troppo grande. Riduci il testo o gli allegati.');
        if(batch.length&&(batch.length>=36||bytes+n>180000)){
          pages.unshift(batch.reverse());batch=[];bytes=2;
        }
        batch.push(entries[i]);bytes+=n;
      }
      if(batch.length)pages.unshift(batch.reverse());
      for(const rows of pages)parts.push({kind,rows});
    }
    if(!parts.length)return {root:data,parts};
    root.highlights=data.items.filter(e=>e.kind==='news'&&e.visible&&!e.scheduledAt)
      .sort((a,b)=>b.date.localeCompare(a.date)).filter((e,i)=>i<3||e.id===data.featured)
      .map(({id,kind,slug,title,date,image,alt,visible})=>({id,kind,slug,title,date,image,alt,visible}));
    return {root,parts};
  }
  async function splitArchive(data,write,privateDraft=false){
    const {root,parts}=partition(data);
    if(!parts.length)return root;
    if(privateDraft)delete root.highlights;
    root.archive=await parallel(parts,async({kind,rows})=>{
      const payload=JSON.stringify(rows);
      const key=await pageKey(payload);
      await write(key,payload);
      if(privateDraft)return {key,kind,count:rows.length};
      return {key,kind,count:rows.length,years:[...new Set(rows.map(e=>e.date.slice(0,4)).filter(Boolean))],
        codes:rows.flatMap(e=>e.slug&&e.slug!==e.id?[routeCode(e.slug),routeCode(e.id)]:[routeCode(e.id)])};
    });
    if(root.archive.length>600)throw Error('Archivio troppo grande. Nessuna versione è stata sostituita.');
    return root;
  }
  async function readPage(part,read){
    if(!/^[a-f0-9]{64}$/.test(part.key)||!archiveKinds.includes(part.kind))throw Error('Indice di archivio non valido.');
    const payload=await read(part.key);
    if(typeof payload!=='string'||await pageKey(payload)!==part.key)throw Error('Pagina di archivio incompleta. Riprova prima di salvare.');
    const entries=JSON.parse(payload);
    if(!Array.isArray(entries)||entries.length!==part.count||entries.some(e=>e.kind!==part.kind||!uid(e.id)))throw Error('Pagina di archivio non valida.');
    return entries;
  }
  async function expandArchive(data,read){
    if(!Array.isArray(data?.items)||(data.version!=null&&![1,2,3].includes(data.version)))throw Error('Archivio non leggibile. Salvataggio bloccato.');
    if(!data.archive){
      if(data.version===3&&normalize(data).items.length!==data.items.length)throw Error('Schede incomplete o duplicate. Controlla la versione prima di salvare.');
      return data;
    }
    const {archive,highlights,...root}=data;
    if(!Array.isArray(archive)||!archive.length||archive.length>600)throw Error('Indice di archivio non valido.');
    const parts=await parallel(archive,part=>readPage(part,read));
    root.items=[...root.items,...parts.flat()];
    if(normalize(root).items.length!==root.items.length)throw Error('Archivio incompleto o duplicato. Salvataggio bloccato.');
    return root;
  }
  const remotePage=async key=>(await requestDocument('editorialPages/'+key,10000))?.payload?.stringValue;
  const localPage=async key=>await localImage('page:'+key)||remotePage(key);
  async function publicArchive(root,read,page,address=location){
    if(!root.archive)return sanitizePublished(root);
    const pending=root.archive.slice();
    const visible=sanitizePublished(root);
    const loaded=new Set(visible.items.map(entry=>entry.id));
    const append=async part=>{
      const rows=await readPage(part,read);
      for(const entry of sanitizePublished({version:3,items:rows}).items){
        if(!loaded.has(entry.id)){visible.items.push(entry);loaded.add(entry.id);}
      }
      pending.splice(pending.indexOf(part),1);
    };
    visible.featured=root.featured;
    if(page==='index'){
      for(const row of root.highlights||[])if(!loaded.has(row.id)&&row.visible)visible.items.push(item(row));
    }
    if(page==='pagina'&&!routedEntry(visible.items,address)){
      const path=address.pathname.split('/').filter(Boolean);
      const id=new URLSearchParams(address.search).get('id')||path[1];
      if(id)for(const part of [...pending]){
        if(!part.codes.includes(routeCode(id)))continue;
        await append(part);
        if(routedEntry(visible.items,address))break;
      }
    }
    visible.pending=pending;
    visible.more=async(kind,year='')=>{
      const part=pending.find(p=>(!kind||p.kind===kind)&&(!year||p.years.includes(year)));
      if(part)await append(part);
    };
    const types={notizie:['news'],'rassegna-stampa':['press'],video:['video'],archivio:['production'],galleria:['photo','album']};
    for(const kind of types[page]||[]){
      while(pending.some(p=>p.kind===kind)&&visible.items.filter(e=>e.kind===kind).length<12)await visible.more(kind);
    }
    return visible;
  }
  function seed() {
    const source=window.artenautaContenuti || {};
    const feature=source.evidenza;
    const items=initialGallery.map(([id,title,image])=>({id,kind:'photo',title,image,alt:title,source:'© Massimiliano Marolda',visible:true}));
    if (feature?.titolo) items.unshift({
      id:feature.id||'rassegna',kind:'news',title:feature.titolo,body:feature.testo,
      image:feature.immagine,alt:feature.alt||'Locandina della rassegna L’essere e l’umano',
      link:feature.link==='#rassegna'?'rassegna.html':feature.link,label:feature.etichetta,visible:feature.attiva===true,
    });
    for(const entry of source.sezioni || []) items.push({
      id:entry.id,kind:entry.tipo==='sezione'?'section':'news',title:entry.titolo,body:entry.testo,
      image:entry.immagine,alt:entry.alt,link:entry.link,label:entry.etichetta,home:entry.tipo==='sezione',visible:entry.attiva!==false,
    });
    return normalize({items,featured:feature?.attiva ? feature.id||'rassegna':''});
  }
  function entryUrl(entry) {
    if(!routes[entry.kind])return '';
    if(location.protocol==='file:')return 'pagina.html?id='+encodeURIComponent(entry.id);
    return '/'+routes[entry.kind]+'/'+encodeURIComponent(entry.slug||entry.id);
  }
  function routedEntry(entries, address=location) {
    const parts=address.pathname.split('/').filter(Boolean);
    const kind=Object.keys(routes).find(key=>routes[key]===parts[0]);
    if(kind && parts.length===2 && uid(parts[1]))return entries.find(entry=>entry.kind===kind && (entry.slug===parts[1]||entry.id===parts[1]));
    const id=new URLSearchParams(address.search).get('id');
    return uid(id) ? entries.find(entry=>entry.id===id && routes[entry.kind]) : undefined;
  }
  function readLocal(key) {
    try{return JSON.parse(localStorage.getItem(storePrefix+key)||'null');}catch{return null;}
  }
  function setLocal(key,value){localStorage.setItem(storePrefix+key,JSON.stringify(value));}
  let localDatabase;
  function openLocalImages() {
    localDatabase ||= new Promise((resolve,reject)=>{
      const request=indexedDB.open('artenauta-redazione-immagini',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('immagini');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    return localDatabase;
  }
  async function localFiles(remove=[]){
    if(!local)throw Error('Disponibile solo nella prova locale.');
    const database=await openLocalImages();
    return new Promise((resolve,reject)=>{
      const tx=database.transaction('immagini',remove.length?'readwrite':'readonly');
      const store=tx.objectStore('immagini');
      const request=remove.length?null:store.getAllKeys();
      for(const key of remove)store.delete(key);
      tx.oncomplete=()=>resolve(request?.result);
      tx.onabort=()=>reject(tx.error);
    });
  }
  async function localImage(id,image) {
    const database=await openLocalImages();
    return new Promise((resolve,reject)=>{
      const tx=database.transaction('immagini',image?'readwrite':'readonly');
      const collection=tx.objectStore('immagini');
      const request=image?collection.put(image,id):collection.get(id);
      tx.oncomplete=()=>resolve(request.result);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
  }
  const database=config.projectId?'https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(config.projectId)+'/databases/(default)/documents/':'';
  async function requestDocument(path,timeout=6500,priority='auto') {
    if(!database)throw Error('Configurazione Firebase assente.');
    const address=database+path+'?key='+encodeURIComponent(config.apiKey||'');
    const response=await fetch(address,{signal:AbortSignal.timeout(timeout),priority});
    if(response.status===404)return null;
    if(!response.ok)throw Error('Firebase non disponibile ('+response.status+').');
    return (await response.json()).fields||null;
  }
  async function remote(path,timeout=6500) {
    try{return await requestDocument(path,timeout);}catch{return null;}
  }
  let publishedRequest;
  function publishedSnapshot(refresh=false){
    if(location.protocol==='file:')return Promise.resolve(null);
    const key='ultima-pubblicazione:'+config.projectId;
    if(refresh){publishedRequest=null;delete window.artenautaPubblicazioneIniziale;}
    publishedRequest ||= (async()=>{
      try{
        const early=window.artenautaPubblicazioneIniziale;
        const priority=document.body?.dataset.page==='index'?'low':'auto';
        const result=early?await early:{fields:await requestDocument('editoriale/public',8500,priority)};
        if(!result)throw Error('Pubblicazione non disponibile.');
        const fields=result.fields;
        if(!fields){
          try{
            localStorage.removeItem(storePrefix+key);
            localStorage.removeItem(storePrefix+key+':revisione');
          }catch{}
          return null;
        }
        const data=JSON.parse(fields.payload.stringValue);
        if(!Array.isArray(data.items))throw Error('La pubblicazione non è leggibile.');
        const snapshot={data,revision:Number(fields.revision?.integerValue)||0,updatedAt:Date.parse(fields.updatedAt?.timestampValue)||0};
        try{
          const marker=storePrefix+key+':revisione';
          if(localStorage.getItem(marker)!==String(snapshot.revision)){
            setLocal(key,snapshot);
            localStorage.setItem(marker,String(snapshot.revision));
          }
        }catch{}
        return snapshot;
      }catch(error){
        const cached=readLocal(key);
        if(cached?.data)return {...cached,offline:true};
        throw error;
      }
    })();
    return publishedRequest;
  }
  async function readPublic() {
    const preview=localPreview&&readLocal('public');

    try{
      const latest=preview?.data?preview:await publishedSnapshot();
      return await publicArchive(latest?.data||seed(),preview?.data?localPage:remotePage,document.body.dataset.page);
    }catch{
      return {...sanitizePublished({version:3,items:seed().items.filter(item=>item.kind==='guide')}),unavailable:true};
    }
  }
  async function readPageCover(key,refresh=false) {
    if(!Object.hasOwn(coverPages,key))return null;
    const preview=localPreview&&readLocal('public');
    const snapshot=preview?.data?preview:await publishedSnapshot(refresh);
    if(snapshot?.offline)return null;
    return normalizeCovers(snapshot?.data?.pageCovers)[key]||coverPages[key];
  }

  async function coverImage(ref) {
    if(!media(ref)||!ref.startsWith('cms:')||local||!('caches' in window))return publicImage(ref);
    const key=new URL('/.cache-artenauta/cover/'+ref.slice(4),location.origin).href;
    const cache=await caches.open('artenauta-hero-v1').catch(()=>null);
    const cached=cache&&await cache.match(key).catch(()=>null);
    if(cached){
      const source=await cached.text().catch(()=>'');
      if(mime.test(source))return source;
    }
    const source=await publicImage(ref);
    if(cache&&source)cache.put(key,new Response(source)).then(async()=>{
      const keys=await cache.keys();
      await Promise.all(keys.slice(0,Math.max(0,keys.length-32)).map(request=>cache.delete(request)));
    }).catch(()=>{});
    return source;
  }
  const images=new Map();
  async function publicImage(ref) {
    if(!media(ref))return '';
    if(!ref.startsWith('cms:'))return ref;
    if(images.has(ref))return images.get(ref);
    const id=ref.slice(4);
    const request=(async()=>{
      const cached=local?(await localImage(id).catch(()=>null)||readLocal('image:'+id)):'';
      if(mime.test(cached||''))return cached;
      const image=(await remote('editorialMedia/'+id))?.image?.stringValue;
      return mime.test(image||'')?image:'';
    })();
    images.set(ref,request);
    return request;
  }

  const highlightColors=new Set(['giallo','rosa','verde','azzurro','lilla']);
  const editorialFonts=new Set(['sans','serif','georgia']);

  function formattedInline(value) {
    const fragment=document.createDocumentFragment();
    const stack=[{node:fragment,marker:''}];
    const current=()=>stack.at(-1);

    function open(tag,source,marker=source,className=''){
      const node=document.createElement(tag);
      if(className)node.className=className;
      stack.push({node,source,marker});
    }

    function close(){
      const frame=stack.pop();
      current().node.append(frame.node);
    }

    const markers=/\*+|\+{2,}|\[(?:(evidenzia|font):([a-z]+)|\/(evidenzia|font))\]/g;
    let offset=0;
    for(const match of value.matchAll(markers)){
      const [token,kind,option,closing]=match;
      current().node.append(value.slice(offset,match.index));
      const end=match.index+token.length;
      const previous=value[match.index-1]||'';
      const afterText=/\S/.test(previous);
      const inlineBoundary=!/[\p{L}\p{N}]/u.test(previous);
      const beforeText=/\S/.test(value[end]||' ');
      if(token[0]==='*'&&token.length<=3){
        let size=token.length;
        while(afterText&&current().marker[0]==='*'&&current().marker.length<=size){
          size-=current().marker.length;
          close();
        }
        if(size&&beforeText&&(inlineBoundary||size===2)){
          if(size>=2)open('strong','**');
          if(size%2)open('em','*');
        }else if(size)current().node.append('*'.repeat(size));
      }else if(token==='++'&&afterText&&current().marker==='++'){
        close();
      }else if(token==='++'&&beforeText&&inlineBoundary){
        open('u',token);
      }else if(kind==='evidenzia'&&highlightColors.has(option)){
        open('mark',token,kind,'editorial-highlight-'+option);
      }else if(kind==='font'&&editorialFonts.has(option)){
        open('span',token,kind,'editorial-font-'+option);
      }else if(closing&&current().marker===closing){
        close();
      }else{
        current().node.append(token);
      }
      offset=end;
    }
    current().node.append(value.slice(offset));
    // Keep incomplete formatting readable as text.
    while(stack.length>1){
      const frame=stack.pop();
      current().node.append(frame.source,...frame.node.childNodes);
    }
    return fragment;
  }

  function formattedBody(body,heading='h2') {
    const make=(tag,cls,value)=>{
      const element=document.createElement(tag);
      if(cls)element.className=cls;
      if(value)element.append(formattedInline(value));
      return element;
    };
    const content=make('div','article-copy');
    for(const text of body.split(/\n\s*\n/).map(block=>block.trim()).filter(Boolean)){
      const lines=text.split('\n');
      if(/^##\s+\S/.test(lines[0])){
        content.append(make(heading,null,lines[0].replace(/^##\s+/,'')));
        if(lines.length>1)content.append(make('p',null,lines.slice(1).join('\n')));
      } else if(lines.every(line=>/^\s*[-•]\s+\S/.test(line))) {
        const list=make('ul');
        lines.forEach(line=>list.append(make('li',null,line.replace(/^\s*[-•]\s+/,''))));
        content.append(list);
      } else {
        content.append(make('p',null,text));
      }
    }
    return content;
  }
  async function publicDocument(ref) {
    if(!documentRef(ref))return '';
    const id=ref.slice(4);
    const cached=local?await localImage('document:'+id).catch(()=>null):'';
    if(cached)return cached;
    const fields=await remote('editorialDocuments/'+id,10000);
    return fields?.pdf?.stringValue||'';
  }
  async function downloadDocument(ref,title,load=publicDocument){
    const content=await load(ref);
    if(!/^JVBERi0[A-Za-z0-9+/=]+$/.test(content))throw Error('Documento al momento non disponibile.');
    const data=Uint8Array.from(atob(content),byte=>byte.charCodeAt(0));
    const blob=new Blob([data],{type:'application/pdf'});
    const address=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=address;
    link.download=(slugify(title)||'artenauta')+'.pdf';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(address),30000);
  }
  window.ArtenautaCMS={archiveLimit,archiveKinds,splitArchive,expandArchive,publicArchive,localPage,remotePage,coverPages,readPageCover,coverImage,videoRef,videoLimit,videoSource,externalVideo,showExternalVideo,publishedSnapshot,local,config,kinds,routes,normalize,item,seed,sanitizePublished,readLocal,setLocal,localImage,localFiles,readPublic,publicImage,downloadDocument,formattedBody,formattedInline,guideNames,tourNames,isoDate,documentRef,uid,mime,media,url,entryUrl,routedEntry};
})();

