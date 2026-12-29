import { mkdir, cp, copyFile, readFile, readdir, writeFile } from 'node:fs/promises';
import { homeHeaders, homeStyle, publicPages, renderPage, searchIndex } from './pagine.mjs';

const root = new URL('./',import.meta.url);
const dist = new URL('dist/',root);
const assets = ['cartellone.js','filtri-editoriali.js','programma-di-sala.js','programma-di-sala.css','diana.css','esperienze.css','esperienze.js','teatro.css','pannello.css','navigazione.js','immagini.js','foto.js','contenuti.js','contatti.js','cms-config.js','copertine-pagine.js','cms-shared.js','copertina.js','cms-desk.js','editoriale.js','prossimo-spettacolo.js','spazio-redazione.js','pannello.js','robots.txt','_redirects'];
const staticPages = ['redazione.html','privacy.html','grazie.html'];
await mkdir(dist,{recursive:true});

const baseStyle = await readFile(new URL('stile.css',root),'utf8');
await writeFile(new URL('stile.css',dist),baseStyle);
for(const directory of [root,dist]) await writeFile(new URL('home.css',directory),homeStyle);

for(const page of publicPages) {
  const key=page.slice(0,-5);
  await writeFile(new URL(page,root),renderPage(key));
  await writeFile(new URL(page,dist),renderPage(key,{hosted:true}));
}
// Publish the page-specific policies in the same file as the home page CSP.
const policies = [
  homeHeaders(await readFile(new URL('index.html',dist),'utf8')).trimEnd(),
  '/*\n  Permissions-Policy: camera=(), microphone=(), geolocation=()',
];
for(const suffix of ['', '.html']) {
  policies.push(`/redazione${suffix}
  Cache-Control: private, no-store
  X-Robots-Tag: noindex, nofollow
  Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'`);
  policies.push(`/contatti${suffix}
  Content-Security-Policy: frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'`);
}
await writeFile(new URL('_headers',dist),policies.join('\n\n')+'\n');
for (const name of [...staticPages,...assets]) await copyFile(new URL(name,root),new URL(name,dist));

await mkdir(new URL('media/',dist),{recursive:true});
for(const file of await readdir(new URL('media/',root),{withFileTypes:true})) {
  const isMedia=/^[\w.-]+\.(webp|png|jpe?g|avif|svg|woff2)$/i.test(file.name);
  const isFontLicense=/^OFL-[\w-]+\.txt$/.test(file.name);
  if(file.isFile()&&(isMedia||isFontLicense))await cp(new URL('media/'+file.name,root),new URL('media/'+file.name,dist));
}
for(const directory of [root,dist]) await writeFile(new URL('indice-ricerca.json',directory),JSON.stringify(searchIndex));
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+publicPages
 .filter(page=>!['pagina.html','programma-di-sala.html'].includes(page))
 .map(page=>'  <url><loc>https://artenautateatro.it/'+(page==='index.html'?'':page)+'</loc></url>').join('\n')+'\n</urlset>\n';
for(const directory of [root,dist]) await writeFile(new URL('sitemap.xml',directory),sitemap);
for(const page of [...publicPages,...staticPages]){
  const html=await readFile(new URL(page,dist),'utf8');
  const localLinks = [...html.matchAll(/(?:href|src)="((?:media\/|[\w-]+\.(?:html|css|js))[\w./-]*)/g)]
    .map(([,file])=>file);
  const responsiveImages = [...html.matchAll(/ srcset="([^"]+)"/g)]
    .flatMap(([,sources])=>sources.split(',').map(source=>source.trim().split(/\s/)[0]));
  for(const file of new Set([...localLinks,...responsiveImages])) await readFile(new URL(file,dist));
}
console.log('Pagine, risorse, redazione e sitemap pronte in dist/.');

