import { mkdir, cp, copyFile, readFile, readdir, writeFile } from 'node:fs/promises';
import { publicPages, renderPage } from './pagine.mjs';

const root = new URL('./',import.meta.url);
const dist = new URL('dist/',root);
const assets = ['teatro.css','pannello.css','apertura.js','navigazione.js','immagini.js','foto.js','contenuti.js','contatti.js','cms-config.js','cms-shared.js','cms-desk.js','editoriale.js','pannello.js','robots.txt','_redirects'];
const staticPages = ['redazione.html','privacy.html','grazie.html'];
await mkdir(dist,{recursive:true});

const baseStyle = await readFile(new URL('stile.css',root),'utf8');
// Include the existing WOFF2 payloads in the shared stylesheet so the browser
// already has the fonts when it applies the first layout on every page.
const localFontUrl = /url\("(media\/[\w.-]+\.woff2)"\)/g;
const fontFiles = [...new Set(Array.from(baseStyle.matchAll(localFontUrl), ([, file]) => file))];
const fontSources = new Map(await Promise.all(
  fontFiles.map(async file => [file, (await readFile(new URL(file, root))).toString('base64')])
));
const bundledStyle = baseStyle.replace(localFontUrl,
  (_, file) => 'url("data:font/woff2;base64,' + fontSources.get(file) + '")');
await writeFile(new URL('stile.css',dist),bundledStyle);

for(const page of publicPages) {
  const key=page.slice(0,-5);
  await writeFile(new URL(page,root),renderPage(key));
  await writeFile(new URL(page,dist),renderPage(key,{hosted:true}));
}
for (const name of [...staticPages,...assets]) await copyFile(new URL(name,root),new URL(name,dist));

await mkdir(new URL('media/',dist),{recursive:true});
for(const file of await readdir(new URL('media/',root),{withFileTypes:true})) {
  const isMedia=/^[\w.-]+\.(webp|png|jpe?g|avif|svg|woff2)$/i.test(file.name);
  const isFontLicense=/^OFL-[\w-]+\.txt$/.test(file.name);
  if(file.isFile()&&(isMedia||isFontLicense))await cp(new URL('media/'+file.name,root),new URL('media/'+file.name,dist));
}
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+publicPages
 .filter(page=>page!=='pagina.html')
 .map(page=>'  <url><loc>https://artenautateatro.it/'+(page==='index.html'?'':page)+'</loc></url>').join('\n')+'\n</urlset>\n';
for(const directory of [root,dist]) await writeFile(new URL('sitemap.xml',directory),sitemap);
for(const page of [...publicPages,...staticPages]){
  const html=await readFile(new URL(page,dist),'utf8');
  for(const match of html.matchAll(/(?:href|src)="((?:media\/|[\w-]+\.(?:html|css|js))[\w./-]*)/g)) {
    await readFile(new URL(match[1],dist));
  }
}
console.log('Pagine, risorse, redazione e sitemap pronte in dist/.');

