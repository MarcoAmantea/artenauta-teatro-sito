(() => {
  const cms=window.ArtenautaCMS;
  const version='12.12.0';
  const base='https://www.gstatic.com/firebasejs/'+version+'/firebase-';
  const bytes=new TextEncoder();
  const mediaIds=data=>[...new Set([...data.items,...Object.values(data.pageCovers||{})]
    .flatMap(entry=>[entry.image,entry.mobileImage,...(entry.photos||[]).map(photo=>photo.image)])
    .filter(ref=>ref?.startsWith('cms:')).map(ref=>ref.slice(4)))];
  const documentIds=data=>[...new Set(data.items.map(entry=>cms.documentRef(entry.document)).filter(Boolean).map(ref=>ref.slice(4)))];
  const videoPaths=data=>[...new Set(data.items.map(entry=>cms.videoRef(entry.video?.file)).filter(Boolean).map(ref=>ref.slice(6)))];
  const videoRecord=(file,extension)=>({file:'video:'+crypto.randomUUID()+'/video.'+extension,name:file.name,size:file.size});
  function localPlayback(blob){
    if(!(blob instanceof Blob))throw Error('Il file video non è disponibile.');
    const src=URL.createObjectURL(blob);
    return {src,dispose:()=>URL.revokeObjectURL(src)};
  }
  const pack=data=>{
    const payload=JSON.stringify(data);
    if(bytes.encode(payload).length>420000) throw Error('La redazione ha raggiunto il limite. Rimuovi i contenuti che non servono.');
    return payload;
  };
  function localAdapter(){
    return {
      async load(){
        const local=cms.readLocal('draft')||cms.readLocal('public');
        if(local)return local;
        const baseline=await cms.publishedSnapshot();
        return {revision:0,data:baseline?.data||cms.seed(),updatedAt:baseline?.updatedAt};
      },
      async live(){return cms.readLocal('public')||cms.publishedSnapshot();},
      async history(){return cms.readLocal('history')||[];},
      async save(data,expected,publish){
        const current=await this.load();
        if(current.revision!==expected) throw Error('La bozza è stata modificata in un’altra scheda. Ricarica la redazione.');
        pack(data);
        const snapshot={revision:expected+1,data};
        cms.setLocal('draft',snapshot);
        if(publish){
          const old=await this.live();
          if(old)cms.setLocal('history',[{...old,updatedAt:old.updatedAt||Date.now()},...(await this.history())].slice(0,8));
          cms.setLocal('public',{...snapshot,data:cms.sanitizePublished(data),updatedAt:Date.now()});
        }
        return snapshot.revision;
      },
      async upload(image){ const id=crypto.randomUUID();await cms.localImage(id,image);return 'cms:'+id; },
      async image(ref){ return cms.publicImage(ref); },
      async uploadDocument(pdf){const id=crypto.randomUUID();await cms.localImage('document:'+id,pdf);return 'doc:'+id;},
      async document(ref){return cms.localImage('document:'+ref.slice(4));},
      async uploadVideo(file,extension,type,onProgress,signal){
        signal.throwIfAborted();
        const video=videoRecord(file,extension);
        await cms.localImage(video.file,file.slice(0,file.size,type));
        signal.throwIfAborted();onProgress(100);return video;
      },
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
    let lastUpload;
    function unpack(result){
      if(!result.exists()) return null;
      const snapshot=result.data();
      return {revision:snapshot.revision,payload:snapshot.payload,data:cms.normalize(JSON.parse(snapshot.payload)),updatedAt:snapshot.updatedAt?.toMillis()};
    }
    async function allowed(user) {
      if(!user)return false;
      const {claims}=await authApi.getIdTokenResult(user,true);
      return auth.currentUser===user && (claims.siteEditor===true||claims.admin===true);
    }
    return {
      observe:callback=>authApi.onAuthStateChanged(auth,callback),
      login:(email,password)=>authApi.signInWithEmailAndPassword(auth,email,password),
      logout:()=>authApi.signOut(auth),
      allowed,
      async load(){
        return unpack(await dbApi.getDoc(draft)) || unpack(await dbApi.getDoc(live)) || {revision:0,data:cms.seed()};
      },
      async live(){return unpack(await dbApi.getDoc(live));},
      async history(){
        const docs=await Promise.all(Array.from({length:8},(_,slot)=>dbApi.getDoc(historyDoc(slot))));
        return docs.map(unpack).filter(Boolean).sort((a,b)=>b.revision-a.revision);
      },
      async save(data,expected,publish){
        if(publish && !await allowed(auth.currentUser))throw Error('Accesso scaduto. Accedi con un account autorizzato.');
        const payload=pack(data);
        const published=publish?cms.sanitizePublished(data):null;
        const publicPayload=publish?pack(published):'';
        return dbApi.runTransaction(db,async transaction=>{
          const oldDraft=unpack(await transaction.get(draft));
          const oldPublic=publish || !oldDraft ? unpack(await transaction.get(live)) : null;
          if((oldDraft?.revision ?? oldPublic?.revision ?? 0)!==expected) throw Error('La bozza è stata modificata da un altro redattore. Ricarica la pagina prima di salvare.');
          const revision=expected+1;
          transaction.set(draft,{payload,revision,updatedAt:dbApi.serverTimestamp()});
          if(publish){
            const assets=mediaIds(published);
            if(assets.length>1200)throw Error('La pubblicazione contiene più di 1.200 immagini. Riduci il numero di foto.');
            if(oldPublic)transaction.set(historyDoc(oldPublic.revision%8),{
              payload:oldPublic.payload,revision:oldPublic.revision,updatedAt:dbApi.serverTimestamp()
            });
            transaction.set(live,{payload:publicPayload,revision,mediaIds:assets,documentIds:documentIds(published),videoPaths:videoPaths(published),updatedAt:dbApi.serverTimestamp()});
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
      async uploadVideo(file,extension,type,onProgress,signal){
        const {getStorage,ref,uploadBytesResumable}=await storage();
        signal.throwIfAborted();
        const video=videoRecord(file,extension);
        const object=ref(getStorage(app),'editorialVideos/'+video.file.slice(6));
        const task=uploadBytesResumable(object,file,{contentType:type,contentDisposition:'inline',cacheControl:'private, max-age=120'});
        const cancel=()=>{task.cancel();};
        signal.addEventListener('abort',cancel,{once:true});
        const detach=task.on('state_changed',snapshot=>onProgress(Math.floor(100*snapshot.bytesTransferred/snapshot.totalBytes)));
        try{await task;lastUpload={ref:video.file,file:file.slice(0,file.size,type)};return video;}
        finally{detach();signal.removeEventListener('abort',cancel);}
      },
      async previewVideo(file){
        const value=cms.videoRef(file);
        if(!value)throw Error('Il file video non è disponibile.');
        if(lastUpload?.ref===value)return localPlayback(lastUpload.file);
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

