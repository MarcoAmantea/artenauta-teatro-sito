'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const window={};
const context=vm.createContext({window,location:new URL('https://example.org'),URL,TextEncoder,crypto:require('node:crypto').webcrypto});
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
