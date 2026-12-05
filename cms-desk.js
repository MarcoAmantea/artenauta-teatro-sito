(() => {
  const cms=window.ArtenautaCMS;
  const version='12.12.0';
  const base='https://www.gstatic.com/firebasejs/'+version+'/firebase-';
  const bytes=new TextEncoder();
  const mediaIds=data=>[...new Set(data.items.flatMap(entry=>[entry.image,...(entry.photos || []).map(photo=>photo.image)]).filter(ref=>ref.startsWith('cms:')).map(ref=>ref.slice(4)))];
  const pack=data=>{
    const payload=JSON.stringify(data);
    if(bytes.encode(payload).length>420000) throw Error('La redazione ha raggiunto il limite. Rimuovi i contenuti che non servono.');
    return payload;
  };
  function localAdapter(){
    return {
      async load(){ return cms.readLocal('draft') || cms.readLocal('public') || {revision:0,data:cms.seed()}; },
      async save(data,expected,publish){
        const current=await this.load();
        if(current.revision!==expected) throw Error('La bozza è stata modificata in un’altra scheda. Ricarica la redazione.');
        pack(data);
        const snapshot={revision:expected+1,data};
        cms.setLocal('draft',snapshot);
        if(publish) cms.setLocal('public',{...snapshot,data:cms.sanitizePublished(data)});
        return snapshot.revision;
      },
      async upload(image){ const id=crypto.randomUUID();await cms.localImage(id,image);return 'cms:'+id; },
      async image(ref){ return cms.publicImage(ref); },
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
    function unpack(result){
      if(!result.exists()) return null;
      const snapshot=result.data();
      return {revision:snapshot.revision,data:cms.normalize(JSON.parse(snapshot.payload))};
    }
    return {
      observe:callback=>authApi.onAuthStateChanged(auth,callback),
      login:(email,password)=>authApi.signInWithEmailAndPassword(auth,email,password),
      logout:()=>authApi.signOut(auth),
      async allowed(user){const {claims}=await authApi.getIdTokenResult(user);return claims.siteEditor===true||claims.admin===true;},
      async load(){
        return unpack(await dbApi.getDoc(draft)) || unpack(await dbApi.getDoc(live)) || {revision:0,data:cms.seed()};
      },
      async save(data,expected,publish){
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
            transaction.set(live,{payload:publicPayload,revision,mediaIds:assets,updatedAt:dbApi.serverTimestamp()});
          }
          return revision;
        });
      },
      async upload(image){
        const id=crypto.randomUUID();
        await dbApi.setDoc(imageDoc(id),{image,published:false,createdAt:dbApi.serverTimestamp()});
        return 'cms:'+id;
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

