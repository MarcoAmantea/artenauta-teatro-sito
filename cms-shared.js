(() => {
  const local=location.protocol==='file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const config=window.artenautaFirebase || {};
  const kinds=['news','press','photo','album','section','staff'];
  const routes={news:'notizie',press:'stampa',album:'album',section:'sezioni'};
  const storePrefix='artenauta-redazione-v3:';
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
    if (/^\/(?:notizie|stampa|album|sezioni)\/[a-z0-9-]+$/i.test(value)) return value;
    try {
      const parsed=new URL(value);
      return parsed.protocol==='https:' && !parsed.username && !parsed.password ? parsed.href : '';
    } catch {return '';}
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
      summary:text(value.summary,330),date:/^\d{4}-\d{2}-\d{2}$/.test(value.date || '')?value.date:'',
      author:text(value.author,120),source:text(value.source,100),role:text(value.role,130),
      image:media(value.image),alt:text(value.alt,155),link:url(value.link),label:text(value.label,76),
      visible:value.visible===true,home:value.home===true,menu:value.menu===true,
    };
    if (routes[entry.kind]) entry.slug=uid(value.slug)?value.slug.toLowerCase():(entry.title?defaultSlug(entry.title,entry.id):'');
    if (entry.kind==='press') entry.legacyPress=value.legacyPress===true || (!Object.hasOwn(value,'slug') && !entry.body && !!entry.link);
    if (entry.kind==='album') entry.photos=photos(value.photos);
    return entry;
  }
  function normalize(value) {
    const seen=new Set();
    const seenRoutes=new Set();
    const items=[];
    const values=Array.isArray(value?.items)?value.items.slice(0,150):[];
    if (value?.version!==2) values.push(...initialStaff.map(([id,title,role])=>({id:'staff-'+id,kind:'staff',title,role,visible:true})));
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
    return {version:2,featured,items};
  }
  function sanitizePublished(value) {
    const normalized=normalize(value);
    return normalize({...normalized,items:normalized.items.filter(item=>item.visible)});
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
  async function remote(path,timeout=4200) {
    if(!database)return null;
    const controller=new AbortController();
    const timeoutId=setTimeout(()=>controller.abort(),timeout);
    try {
      const response=await fetch(database+path+'?key='+encodeURIComponent(config.apiKey||''),{signal:controller.signal});
      return response.ok?(await response.json()).fields||null:null;
    } catch {return null;} finally {clearTimeout(timeoutId);}
  }
  async function readPublic() {
    if(local)return sanitizePublished(readLocal('public')?.data||seed());
    const fields=await remote('editoriale/public',2300);
    try{return sanitizePublished(fields?.payload?.stringValue?JSON.parse(fields.payload.stringValue):seed());}
    catch{return sanitizePublished(seed());}
  }
  const images=new Map();
  async function publicImage(ref) {
    if(!media(ref))return '';
    if(!ref.startsWith('cms:'))return ref;
    if(images.has(ref))return images.get(ref);
    const id=ref.slice(4);
    const request=(async()=>{
      const image=local?(await localImage(id).catch(()=>null)||readLocal('image:'+id)):(await remote('editorialMedia/'+id))?.image?.stringValue;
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
  window.ArtenautaCMS={local,config,kinds,routes,normalize,item,seed,sanitizePublished,readLocal,setLocal,localImage,readPublic,publicImage,formattedBody,formattedInline,uid,mime,media,url,entryUrl,routedEntry};
})();

