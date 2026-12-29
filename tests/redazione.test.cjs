'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const window={};
const context=vm.createContext({window,location:new URL('https://example.org'),URL,URLSearchParams,TextEncoder,crypto:require('node:crypto').webcrypto});
for(const file of ['cms-shared.js','spazio-redazione.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
}
const cms=window.ArtenautaCMS,space=window.ArtenautaSpazio;
const canonical='https://www.youtube.com/watch?v=AbC123XYZ_0';
test('condivisione, Shorts e live puntano allo stesso lettore senza parametri di tracciamento',()=>{
  for(const url of [canonical,'youtu.be/AbC123XYZ_0?si=test','https://m.youtube.com/watch?v=AbC123XYZ_0&list=test',
    'https://youtube.com/shorts/AbC123XYZ_0','https://youtube.com/live/AbC123XYZ_0','https://www.youtube-nocookie.com/embed/AbC123XYZ_0']){
    const video=cms.externalVideo(url);
    assert.equal(video.url,canonical);
    assert.equal(new URL(video.embed).hostname,'www.youtube-nocookie.com');
  }
  assert.equal(cms.externalVideo('https://player.vimeo.com/video/12345?h=abcd123456').url,'https://vimeo.com/12345/abcd123456');
});
test('rifiuta URL arbitrari, playlist senza video e ID incompleti',()=>{
  for(const url of ['https://youtube.com.example.org/watch?v=AbC123XYZ_0','https://user@youtu.be/AbC123XYZ_0',
    'javascript:alert(1)','https://youtube.com/playlist?list=test','youtu.be/test','vimeo.com/foo','https://example.org/a.mp4']){
    assert.equal(cms.externalVideo(url),null);
  }
});
test('pubblica video validi e conserva i vecchi file senza esporre indice, nomi o bozze',()=>{
  const entry={kind:'video',title:'Titolo',visible:true};
  const file='video:12345678-1234-1234-1234-123456789abc/video.mp4';
  const live=cms.sanitizePublished({version:3,fileIndex:{secret:[1]},items:[
    {...entry,id:'clip',video:{url:canonical}},
    {...entry,id:'legacy',video:{file,name:'privato.mp4'}},
    {...entry,id:'bad',video:{url:'https://example.org'}},
    {...entry,id:'draft',video:{url:canonical},visible:false},
    {...entry,id:'production',kind:'production',video:{url:canonical}},
    {...entry,id:'tour',kind:'tour',video:{url:canonical}},
  ]});
  assert.equal(live.items.length,4);
  assert.equal(live.items[1].video.file,file);
  assert.ok(live.items.filter(x=>x.id!=='legacy').every(x=>x.video.url===canonical));
  assert.equal(live.fileIndex,undefined);
  assert.ok(!JSON.stringify(live).includes('privato.mp4'));
});
test('una foto identica viene riutilizzata anche riaprendo una bozza',async()=>{
  let uploads=0;
  const content='data:image/webp;base64,AAAA';
  const adapter={upload:async()=>'cms:file-'+(++uploads),image:async()=>content};
  const data={version:3,items:[]};
  space.init(adapter,{data});
  assert.equal(await space.upload(content),'cms:file-1');
  space.init(adapter,{data,payload:JSON.stringify(space.draft(data))});
  assert.equal(await space.upload(content),'cms:file-1');
  assert.equal(uploads,1);
  assert.equal(space.draft({...data,body:'x'.repeat(419960)}).fileIndex,undefined);
});

test('5.000 schede e versioni precedenti, accesso mirato e controllo integrità',async()=>{
  const items=Array.from({length:5000},(_,i)=>({
    id:'nota-'+i,kind:'news',date:i<40?'2026-03-01':'2024-01-01',title:'Articolo '+i,
    body:'Storia e teatro. '.repeat(60),visible:i!==55,
    ...(i===54?{scheduledAt:'2030-01-01T10:00:00.000Z'}:{}),
  }));
  const data=cms.normalize({version:3,items,featured:'nota-4333'});
  const store=new Map();
  const write=(id,payload)=>store.set(id,payload);
  const draft=await cms.splitArchive(data,write);
  assert.ok(Buffer.byteLength(JSON.stringify(draft))<420000);
  assert.equal(draft.items[0].id,'nota-54');
  const hydrated=await cms.expandArchive(draft,id=>store.get(id));
  assert.equal(hydrated.items.length,5000);
  assert.equal(hydrated.items.find(e=>e.id==='nota-4999').title,'Articolo 4999');
  assert.equal(hydrated.featured,data.featured);
  const published=await cms.splitArchive(cms.sanitizePublished(data),write);
  let reads=0;
  const read=id=>{reads++;return store.get(id);};
  const home=await cms.publicArchive(published,read,'index');
  assert.equal(reads,0);
  assert.ok(home.items.some(e=>e.id==='nota-4333'));
  const detail=await cms.publicArchive(published,read,'pagina',new URL('https://example.org/notizie/nota-4999'));
  assert.ok(detail.items.some(e=>e.id==='nota-4999'));
  assert.equal(reads,1);
  const list=await cms.publicArchive(published,read,'notizie');
  assert.ok(list.items.length<72);
  await list.more('news','2024');
  assert.ok(list.items.some(e=>e.date.startsWith('2024')));
  const all=await cms.expandArchive(published,read);
  assert.equal(all.items.length,4998);
  assert.ok(!all.items.some(e=>!e.visible||e.scheduledAt));
  assert.equal((await cms.expandArchive(data,read)),data);
  await assert.rejects(cms.expandArchive(published,()=> '[]'),/incompleta/);
  await assert.rejects(cms.splitArchive({...data,items:[...data.items,items[0]]},write),/5.000/);
});
test('aggiungere un articolo riusa le pagine stabili e conserva link e versioni',async()=>{
  const entries=Array.from({length:145},(_,i)=>({id:'storia-'+i,slug:'slug-'+i,kind:'press',title:'Notizia '+i,visible:true}));
  const store=new Map();
  const write=(key,value)=>store.set(key,value);
  const before=await cms.splitArchive(cms.normalize({version:3,items:entries}),write);
  const count=store.size;
  const added={...entries[0],slug:'nuova',id:'nuova'};
  await cms.splitArchive(cms.normalize({version:3,items:[added,...entries]}),write);
  assert.equal(store.size,count+1);
  const old=await cms.expandArchive(before,key=>store.get(key));
  assert.equal(old.items.length,145);
  const deep=await cms.publicArchive(before,key=>store.get(key),'pagina',new URL('https://example.org/stampa/slug-143'));
  assert.ok(deep.items.some(e=>e.id==='storia-143'));
});
test('Libera spazio online richiede i due ruoli editoriali o quello generale',async()=>{
  const user={};
  const auth={currentUser:user};
  const modules={
    app:{initializeApp:()=>({})},
    auth:{getAuth:()=>auth,setPersistence:async()=>{},getIdTokenResult:async u=>({claims:u.claims})},
    firestore:{getFirestore:()=>({}),doc:()=>({})},
  };
  const page={ArtenautaCMS:{local:false,config:{projectId:'demo-artenauta-booking',apiKey:'demo'}}};
  const source=fs.readFileSync(path.join(__dirname,'..','cms-desk.js'),'utf8');
  const fakeImport=async url=>modules[url.split('firebase-').pop().split('.')[0]];
  vm.runInNewContext(source.replaceAll('import(','fakeImport('),{window:page,TextEncoder,fakeImport});
  const adapter=await page.ArtenautaDesk();
  for(const [claims,access,cleanup] of [
    [{siteEditor:true,editorialAdmin:true},true,true],
    [{siteEditor:true},true,false],
    [{editorialAdmin:true},false,false],
    [{siteEditor:true,editorialAdmin:'true'},true,false],
    [{admin:true},true,true],
    [{},false,false],
  ]){
    user.claims=claims;
    assert.equal(await adapter.allowed(user),access);
    assert.equal(adapter.canClean,cleanup);
    if(!cleanup)await assert.rejects(adapter.cleanup({action:'preview'}),/Accedi come amministratore/);
  }
  user.claims={siteEditor:true,editorialAdmin:true};
  auth.currentUser=null;
  assert.equal(await adapter.allowed(user),false);
  assert.equal(adapter.canClean,false);
});
