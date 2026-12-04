import { mkdir, cp, copyFile, readFile, readdir } from 'node:fs/promises';

const pages = ['index.html','laboratori.html','compagnia.html','privacy.html','grazie.html'];
const assets = ['stile.css','apertura.js','sito.js','immagini.js','foto.js','contenuti.js','notizie.js','contatti.js','robots.txt','sitemap.xml','_redirects'];
for (const page of pages) {
  const html = await readFile(new URL(page,import.meta.url), 'utf8');
  if (/<(?:a|img|script|iframe|source)\b[^>]*\b(?:href|src)="https?:\/\/(?:www\.)?artenautateatro\.it(?:\/|")/i.test(html)) {
    throw new Error('Rimando al vecchio sito in ' + page);
  }
  for (const match of html.matchAll(/(?:href|src)="((?:media\/|[\w-]+\.(?:html|css|js))[\w./-]*)/g)) {
    await readFile(new URL(match[1],import.meta.url));
  }
}
await mkdir(new URL('dist/', import.meta.url), {recursive:true});
for (const file of [...pages, ...assets]) {
  await copyFile(new URL(file,import.meta.url),new URL('dist/' + file,import.meta.url));
}
await mkdir(new URL('dist/media/',import.meta.url),{recursive:true});
for (const file of await readdir(new URL('media/',import.meta.url),{withFileTypes:true})) {
  const isMedia = /^[\w.-]+\.(webp|png|jpe?g|avif|svg|woff2)$/i.test(file.name);
  const isFontLicense = /^OFL-[\w-]+\.txt$/.test(file.name);
  if (!file.isFile() || !(isMedia || isFontLicense)) continue;
  await cp(new URL('media/'+file.name,import.meta.url),new URL('dist/media/'+file.name,import.meta.url));
}
console.log('Sito pronto in dist/. Gli strumenti di redazione restano nel progetto.');
