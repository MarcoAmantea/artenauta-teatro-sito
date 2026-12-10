import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const window = {};
runInNewContext(readFileSync(new URL('cms-config.js', import.meta.url), 'utf8'), {window});
const config = window.artenautaFirebase ?? {};
const url = config.projectId &&
  'https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(config.projectId)+
  '/databases/(default)/documents/editoriale/public';

export const editorialBootstrap = url ? `<script>
(() => {
  if(location.protocol==='file:')return;
  if(['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
    const mode=new URLSearchParams(location.search).get('anteprima');
    if(mode==='bozza')return;
    try{if(!mode&&sessionStorage.getItem('artenauta-redazione-v3:preview-mode')==='bozza')return;}catch{}
  }
  window.artenautaPubblicazioneIniziale=fetch(${JSON.stringify(url)},{cache:'no-store',signal:AbortSignal.timeout(8500)})
    .then(async response=> {
      if(response.status===404)return {fields:null};
      if(!response.ok)return null;
      return {fields:(await response.json()).fields||null};
    }).catch(()=>null);
})();
</script>` : '';
