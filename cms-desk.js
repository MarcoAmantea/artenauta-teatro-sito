(() => {
  const cms=window.ArtenautaCMS;
  const space=window.ArtenautaSpazio;
  const version='12.12.0';
  const base='https://www.gstatic.com/firebasejs/'+version+'/firebase-';
  const bytes=new TextEncoder();
  const mediaIds=data=>[...new Set([...data.items,...Object.values(data.pageCovers||{})]
    .flatMap(entry=>[entry.image,entry.mobileImage,...(entry.photos||[]).map(photo=>photo.image)])
    .filter(ref=>ref?.startsWith('cms:')).map(ref=>ref.slice(4)))];
  const documentIds=data=>[...new Set(data.items.map(entry=>cms.documentRef(entry.document)).filter(Boolean).map(ref=>ref.slice(4)))];
  const videoPaths=data=>[...new Set(data.items.map(entry=>cms.videoRef(entry.video?.file)).filter(Boolean).map(ref=>ref.slice(6)))];
  function localPlayback(blob){
    if(!(blob instanceof Blob))throw Error('Il file video non è disponibile.');
    const src=URL.createObjectURL(blob);
    return {src,dispose:()=>URL.revokeObjectURL(src)};
  }
  const pack=data=>{
    const payload=JSON.stringify(data);
    if(bytes.encode(payload).length>420000) throw Error('Indice o programmazioni troppo grandi. Riduci le schede programmate insieme. Nessuna versione è stata sostituita.');
    return payload;
  };
  async function expand(snapshot,read){
    if(!snapshot)return snapshot;
    const raw=snapshot.payload?JSON.parse(snapshot.payload):snapshot.data;
    const data=await cms.expandArchive(raw,read);
    return {...snapshot,data};
  }
  async function prepare(data,publish,store){
    const published=publish?cms.sanitizePublished(data):null;
    const assets=published?mediaIds(published):[];
    if(assets.length>8000)throw Error('La pubblicazione contiene più di 8.000 immagini.');
    const pages=new Map();
    const stage=(key,payload)=>pages.set(key,payload);
    const draft=space.draft(await cms.splitArchive(data,stage,true));
    const live=publish?await cms.splitArchive(published,stage):null;
    const payload=pack(draft),publicPayload=publish?pack(live):'';
    const writes=[...pages];
    let cursor=0;
    await Promise.all(Array.from({length:Math.min(writes.length,4)},async()=>{
      while(cursor<writes.length)await store(...writes[cursor++]);
    }));
    return {draft,live,payload,publicPayload,published,assets};
  }
  function localAdapter(){
    const savePage=async(key,payload)=>{
      const name='page:'+key;
      if(await cms.localImage(name)!==payload)await cms.localImage(name,payload);
    };
    return {
      canClean:true,
      async load(){
        const local=cms.readLocal('draft')||cms.readLocal('public');
        if(local)return expand(local,cms.localPage);
        const baseline=await cms.publishedSnapshot();
        return expand({revision:0,data:baseline?.data||cms.seed(),updatedAt:baseline?.updatedAt},cms.localPage);
      },
      async live(){return expand(cms.readLocal('public')||await cms.publishedSnapshot(),cms.localPage);},
      async history(){return Promise.all((cms.readLocal('history')||[]).map(row=>expand(row,cms.localPage)));},
      async save(data,expected,publish){
        const {draft,live}=await prepare(data,publish,savePage);
        const old=publish?(cms.readLocal('public')||await cms.publishedSnapshot()):null;
        const current=cms.readLocal('draft')||cms.readLocal('public')||{revision:0};
        if(current.revision!==expected) throw Error('La bozza è stata modificata in un’altra scheda. Ricarica la redazione.');
        const snapshot={revision:expected+1,data:draft};
        cms.setLocal('draft',snapshot);
        if(publish){
          if(old)cms.setLocal('history',[{...old,updatedAt:old.updatedAt||Date.now()},...(cms.readLocal('history')||[])].slice(0,8));
          cms.setLocal('public',{...snapshot,data:live,updatedAt:Date.now()});
        }
        return snapshot.revision;
      },
      async upload(image){ const id=crypto.randomUUID();await cms.localImage(id,image);return 'cms:'+id; },
      async image(ref){ return cms.publicImage(ref); },
      async uploadDocument(pdf){const id=crypto.randomUUID();await cms.localImage('document:'+id,pdf);return 'doc:'+id;},
      async document(ref){return cms.localImage('document:'+ref.slice(4));},
      async previewVideo(ref){return localPlayback(await cms.localImage(ref));},
    };
  }
  async function firebaseAdapter(){
    if(!cms.config.projectId || !cms.config.apiKey) throw Error('La configurazione Firebase della redazione è incompleta.');
    const [appApi,authApi,dbApi]=await Promise.all([import(base+'app.js'),import(base+'auth.js'),import(base+'firestore.js')]);
    const app=appApi.initializeApp(cms.config,'artenauta-site');
    const auth=authApi.getAuth(app);
    await authApi.setPersistence(auth,authApi.browserSessionPersistence);
    const db=dbApi.getFirestore(app);
    const doc=(...fields)=>dbApi.doc(db,...fields);
    const draft=doc('editoriale','draft');
    const live=doc('editoriale','public');
    const imageDoc=id=>doc('editorialMedia',id);
    const documentDoc=id=>doc('editorialDocuments',id);
    const historyDoc=slot=>doc('editoriale','history-'+slot);
    const storage=()=>import(base+'storage.js');
    const cache=new Map();
    const pageRef=key=>doc('editorialPages',key);
    const loadPage=key=>{
      if(!cache.has(key))cache.set(key,dbApi.getDoc(pageRef(key)).then(s=>s.data()?.payload).catch(err=>{cache.delete(key);throw err;}));
      return cache.get(key);
    };
    async function savePage(key,payload){
      const existing=await loadPage(key);
      if(existing===payload)return;
      if(existing!==undefined)throw Error('Pagina di archivio non valida. Pubblicazione annullata.');
      await dbApi.setDoc(pageRef(key),{payload,createdAt:dbApi.serverTimestamp()});
      cache.set(key,Promise.resolve(payload));
    }
    function unpack(result){
      if(!result.exists()) return null;
      const snapshot=result.data();
      return {revision:snapshot.revision,payload:snapshot.payload,data:JSON.parse(snapshot.payload),updatedAt:snapshot.updatedAt?.toMillis()};
    }
    let administrator=false;
    async function allowed(user) {
      administrator=false;
      if(!user)return false;
      const {claims}=await authApi.getIdTokenResult(user,true);
      administrator=auth.currentUser===user&&(
        claims.admin===true||(claims.siteEditor===true&&claims.editorialAdmin===true)
      );
      return auth.currentUser===user && (claims.siteEditor===true||claims.admin===true);
    }
    return {
      observe:callback=>authApi.onAuthStateChanged(auth,callback),
      login:(email,password)=>authApi.signInWithEmailAndPassword(auth,email,password),
      logout:()=>authApi.signOut(auth),
      allowed,
      get canClean(){return administrator;},
      async cleanup(request){
        if(!administrator||!auth.currentUser)throw Error('Accedi come amministratore.');
        const {getFunctions,httpsCallable}=await import(base+'functions.js');
        const cleanup=httpsCallable(getFunctions(app,'europe-west1'),'cleanupEditorialFiles');
        try{return (await cleanup(request)).data;}
        catch(error){
          if(error.code==='functions/permission-denied')throw Error('Accesso riservato agli amministratori.');
          if(error.code==='functions/failed-precondition'&&/^(La bozza|Salva la bozza|Un file|Controllo incompleto)/.test(error.message))throw error;
          throw Error(request.action==='delete'?'Esito non verificato. Ricarica la redazione prima di riprovare.':'Controllo non disponibile. Verifica la connessione e la funzione di pulizia.');
        }
      },
      async load(){
        return expand(unpack(await dbApi.getDoc(draft))||unpack(await dbApi.getDoc(live))||{revision:0,data:cms.seed()},loadPage);
      },
      async live(){return expand(unpack(await dbApi.getDoc(live)),loadPage);},
      async history(){
        const docs=await Promise.all(Array.from({length:8},(_,slot)=>dbApi.getDoc(historyDoc(slot))));
        return Promise.all(docs.map(unpack).filter(Boolean).sort((a,b)=>b.revision-a.revision).map(row=>expand(row,loadPage)));
      },
      async save(data,expected,publish){
        if(publish && !await allowed(auth.currentUser))throw Error('Accesso scaduto. Accedi con un account autorizzato.');
        const {payload,publicPayload,published,assets,live:directory}=await prepare(data,publish,savePage);
        return dbApi.runTransaction(db,async transaction=>{
          const oldDraft=unpack(await transaction.get(draft));
          const oldPublic=publish || !oldDraft ? unpack(await transaction.get(live)) : null;
          if((oldDraft?.revision ?? oldPublic?.revision ?? 0)!==expected) throw Error('La bozza è stata modificata da un altro redattore. Ricarica la pagina prima di salvare.');
          const revision=expected+1;
          transaction.set(draft,{layout:4,payload,revision,updatedAt:dbApi.serverTimestamp()});
          if(publish){
            if(oldPublic)transaction.set(historyDoc(oldPublic.revision%8),{
              payload:oldPublic.payload,revision:oldPublic.revision,updatedAt:dbApi.serverTimestamp()
            });
            transaction.set(live,{layout:4,pageIds:(directory.archive||[]).map(part=>part.key),payload:publicPayload,revision,mediaIds:assets,documentIds:documentIds(published),videoPaths:videoPaths(published),updatedAt:dbApi.serverTimestamp()});
          }
          return revision;
        });
      },
      async upload(image){
        const id=crypto.randomUUID();
        await dbApi.setDoc(imageDoc(id),{image,published:false,createdAt:dbApi.serverTimestamp()});
        return 'cms:'+id;
      },
      async uploadDocument(pdf){
        const id=crypto.randomUUID();
        await dbApi.setDoc(documentDoc(id),{pdf,createdAt:dbApi.serverTimestamp()});
        return 'doc:'+id;
      },
      async document(ref){return (await dbApi.getDoc(documentDoc(ref.slice(4)))).data()?.pdf||'';},
      async previewVideo(file){
        const value=cms.videoRef(file);
        if(!value)throw Error('Il file video non è disponibile.');
        const {getStorage,ref,getBlob}=await storage();
        return localPlayback(await getBlob(ref(getStorage(app),'editorialVideos/'+value.slice(6)),cms.videoLimit));
      },
      async image(ref){
        if(!ref.startsWith('cms:'))return cms.media(ref);
        const snapshot=await dbApi.getDoc(imageDoc(ref.slice(4)));
        const source=snapshot.data()?.image;
        return cms.mime.test(source||'')?source:'';
      }
    };
  }
  window.ArtenautaDesk=()=>cms.local?Promise.resolve(localAdapter()):firebaseAdapter();
})();

