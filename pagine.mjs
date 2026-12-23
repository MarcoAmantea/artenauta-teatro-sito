import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {salaPage,saleList} from './programma-di-sala.mjs';
import {editorialCollection, servicePages, serviceKeys} from './esperienze.mjs';
import {coverPages, pageIntro} from './intestazione.mjs';
import {editorialBootstrap} from './caricamento-editoriale.mjs';

const read = file => readFileSync(new URL(file,import.meta.url), 'utf8').replace(/\r\n/g,'\n');
const site = 'https://artenautateatro.it';
const tickets = 'https://botteghino.artenautateatro.it/';
const image = site + '/media/social-preview.jpg';
const courses = read('corsi.html');
const contact = read('modulo.html');
const history = read('storia-contenuto.html');
const projects = read('progetti.html');
const schema = read('schema.json');
const homeCover = coverPages.index;
const entranceScript = read('apertura.js');
const fonts = ['dm-sans','instrument-serif','instrument-serif-italic'];
// Le regole critiche rimangono nei due fogli sorgente e seguono la stessa cascata della Home.
const homeSource = ['stile.css','teatro.css'].map(read).join('\n');
const homeCritical = [...homeSource.matchAll(/\/\* home:critical \*\/([\s\S]*?)\/\* \/home:critical \*\//g)]
  .map(([,rules]) => rules.trim()).join('\n');
const homeLink = '<link rel="stylesheet" href="home.css"';
const homeStyles = [
  '<style>'+homeCritical+'</style>',
  homeLink+' media="print" data-home-css>',
  '<noscript>'+homeLink+'></noscript>',
];
// Il CSS caricato in un secondo momento non registra nuovamente i font.
export const homeStyle = homeSource.replace(/^@font-face[^\n]*\n/gm,'');
const icon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';

const nav = [
  ['index','Home'],['rassegna','Rassegna'],['laboratori','Laboratori'],
  ['compagnia','Compagnia',[['storia','Storia'],['staff','Staff'],['compagnia','Progetti'],['archivio','Archivio spettacoli'],['galleria','Galleria']]],
  ['notizie','Artenauta racconta',[['notizie','Notizie'],['video','Video'],['rassegna-stampa','Rassegna stampa']]],
  ['prima-volta-al-diana','Visita il Diana',[['prima-volta-al-diana','Prima volta al Diana?'],['dietro-il-sipario','Dietro il sipario'],['scuole-famiglie-gruppi','Scuole, famiglie e gruppi']]],
  ['contatti','Contatti'],
];

function link(key,label,current) {
  return '<a href="'+key+'.html"'+(key===current?' aria-current="page"':'')+'>'+label+'</a>';
}

const imageWidths = {
  'marchio.webp':[128,160,192,224,288,320],
  'platea.webp':[150,340,352,576,934],
  'galleria-1.webp':[384,640,960],
  'galleria-3.webp':[256,448,768],
  'dietro-le-quinte.webp':[256,336,384,768],
  'galleria-2.webp':[1000,1360,1600],
};
const imageDimensions = {
  'hero.webp':[1065,673], 'platea.webp':[934,1320], 'laboratorio.webp':[928,1152],
  'dietro-le-quinte.webp':[1103,1161], 'galleria-1.webp':[1600,1064],
  'galleria-2.webp':[1600,1064], 'galleria-3.webp':[2048,1363],
};
const variant = (file,width) => file.replace(/\.\w+$/,'-'+width+'w.webp');
function responsive(file,sizes) {
  const widths = imageWidths[file];
  if (!widths) return '';
  const srcset = widths.map(width =>
    'media/'+(width===imageDimensions[file]?.[0]?file:variant(file,width))+' '+width+'w');
  return ' srcset="'+srcset.join(', ')+'" sizes="'+sizes+'"';
}
const logo = (sizes,attrs) => '<img src="media/marchio-160w.webp"'+responsive('marchio.webp',sizes)+
  ' width="160" height="100"'+attrs+'>';

function header(current) {
  const links=nav.map(([key,label,children])=>children
    ? '<details class="nav-group"'+(children.some(([id])=>id===current)?' data-current':'')+'><summary>'+label+'</summary><div>'+children.map(([id,name])=>link(id,name,current)).join('')+'</div></details>'
    : link(key,label,current)).join('');
  return '<header class="site-header masthead"><a class="brand" href="index.html" aria-label="Artenauta Teatro, home">'+logo('(max-width:760px) 78px, 96px',' alt="Artenauta Teatro"')+'</a><nav id="navigazione" aria-label="Navigazione principale">'+links+'<a class="nav-search" href="cerca.html" aria-label="Cerca nel sito" title="Cerca nel sito"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="5.5"/><path d="m14 14 5 5"/></svg><span>Cerca</span></a><details class="nav-group" data-extra-menu hidden><summary>Altro</summary><div data-cms-menu></div></details></nav><a class="button button-ticket" href="'+tickets+'">Biglietteria '+icon+'</a><button type="button" class="menu-button" aria-expanded="false" aria-controls="navigazione"><span></span><span></span><span class="sr">Menu</span></button></header>';
}

const socials = [
  ['instagram','https://www.instagram.com/artenauta_teatro/','Instagram'],
  ['facebook','https://www.facebook.com/artenauta.teatro','Facebook'],
  ['youtube','https://www.youtube.com/@artenauta_teatro6580','YouTube'],
];
const socialLinks = socials.map(([key,url,label])=>'<a href="'+url+'"><img src="media/'+key+'.svg" alt="" width="20" height="20">'+label+'</a>').join('');

function footer() {
 return '<footer class="site-footer"><div class="shell footer-main"><div class="footer-office"><a href="index.html" aria-label="Artenauta Teatro">'+logo('115px',' class="footer-logo" alt="Artenauta Teatro" loading="lazy" decoding="async"')+'</a>'+theatreDetails+'</div>'+
 '<nav class="footer-links" aria-label="Esplora il sito"><h2>Esplora</h2>'+[['rassegna','Rassegna'],['laboratori','Laboratori'],['storia','Storia'],['staff','Staff'],['galleria','Galleria'],['archivio','Archivio spettacoli'],['contatti','Contatti']].map(([key,name])=>link(key,name)).join('')+'</nav>'+
 '<nav class="footer-links" aria-label="Artenauta racconta"><h2>Artenauta racconta</h2>'+[['notizie','Notizie'],['video','Video'],['rassegna-stampa','Rassegna stampa']].map(([key,name])=>link(key,name)).join('')+'</nav>'+
 '<div class="footer-follow"><h2>Seguici</h2><div class="footer-social">'+socialLinks+'</div></div></div>'+
 '<div class="shell footer-base"><div class="footer-legal"><a href="privacy.html">Privacy</a><a href="redazione.html">Area redazione</a></div>'+
 '<a class="credit" href="https://marcoamantea.it/"><span>Sito interamente realizzato da<strong>Marco Amantea <small>Web Developer</small></strong></span>'+icon+'</a></div></footer>';
}

function frame(file,alt,{photo,mode='single',caption,wide=false}={}) {
  const data = mode==='gallery' ? ' data-gallery' : ' data-photo-open="'+mode+'"';
  const size = imageDimensions[file] || [900,600];
  const sizes = mode==='poster' ? '(max-width:700px) min(84vw, 325px), 345px' : '(max-width:700px) 85vw, 550px';
  const fallback = imageWidths[file] ? variant(file,imageWidths[file][1]) : file;
  return '<figure class="frame-figure'+(wide?' frame-wide':'')+'"><a href="media/'+file+'" class="stage-frame'+(mode==='poster'?' poster-link':'')+'"'+data+' aria-label="Ingrandisci '+alt+'"><img src="media/'+fallback+'"'+responsive(file,sizes)+' alt="'+alt+'" width="'+size[0]+'" height="'+size[1]+'"'+(photo?' data-photo="'+photo+'"':'')+' loading="lazy" decoding="async"><span class="frame-zoom" aria-hidden="true"></span></a>'+(caption?'<figcaption>'+caption+'</figcaption>':'')+'</figure>';
}

const lightbox = '<dialog class="lightbox" aria-label="Ingrandimento immagine"><div class="lightbox-bar"><button type="button" data-poster-zoom aria-pressed="false" hidden>Ingrandisci</button><button type="button" data-close aria-label="Chiudi immagine">×</button></div><div class="lightbox-viewport"><figure><img alt=""><figcaption></figcaption></figure></div><div class="lightbox-bar controls"><button type="button" data-prev aria-label="Foto precedente">‹</button><output aria-live="polite"></output><button type="button" data-next aria-label="Foto successiva">›</button></div></dialog>';
const curtain = '<div class="curtain"><div class="curtain-leaf curtain-left" aria-hidden="true"></div>'+
  '<div class="curtain-leaf curtain-right" aria-hidden="true"></div><canvas class="curtain-cloth" aria-hidden="true"></canvas>'+
  '<div class="curtain-emblem"><img src="media/marchio-320w.webp" srcset="media/marchio-320w.webp 320w, media/logo-360w.webp 360w" sizes="clamp(225px,28vw,390px)" width="320" height="200" class="curtain-mark" alt="Artenauta Teatro" decoding="async" fetchpriority="high"></div>'+
  '<button class="curtain-skip" type="button" data-skip-intro>Salta l’apertura</button></div>';
const newsModal = '<dialog class="news-dialog" data-feature aria-labelledby="titolo-notizia"><article><button type="button" class="news-close" data-feature-close aria-label="Chiudi notizia">×</button><div class="feature-layout"><img class="feature-cover" alt="" width="934" height="1320" loading="lazy" decoding="async" hidden><div class="news-content"><p class="eyebrow">In evidenza</p><h2 id="titolo-notizia"></h2><p class="news-text"></p><a class="button button-paper" data-feature-link hidden></a></div></div></article></dialog>';

const button = (href,label,kind='paper') => '<a class="button button-'+kind+'" href="'+href+'">'+label+' '+icon+'</a>';
function pathPhoto(file,sizes) {
  const [width,height] = imageDimensions[file];
  return '<img src="media/'+variant(file,imageWidths[file][0])+'"'+responsive(file,sizes)+
    ' width="'+width+'" height="'+height+'" alt="" loading="lazy" decoding="async">';
}
const poster=()=>frame('platea.webp','la locandina ufficiale della rassegna',{photo:'rassegna',mode:'poster'});
const companyPhoto=()=>frame('dietro-le-quinte.webp','Simona Tortora e Giuseppe Citarella accanto alla locandina',{photo:'compagnia',caption:'Simona Tortora e Giuseppe Citarella'});
const workshopPhoto=()=>frame(coverPages.laboratori.image.slice(6),coverPages.laboratori.alt,{photo:'laboratori',caption:coverPages.laboratori.credit});
const newsList=(kind)=>'<div class="entry-grid" data-cms-list="'+kind+'"'+(kind==='home'?' aria-live="polite"':'')+'></div>';
const theatreDetails='<address><strong>Teatro Comunale Diana</strong><br>Piazza Luigi Guerritore 17<br>84014 Nocera Inferiore (SA)</address>';


function contactMail(address,subject,greeting) {
  const query=new URLSearchParams({view:'cm',fs:'1',to:address,su:subject,body:greeting+'\n\nVi scrivo per \n\nGrazie'});
  return '<a class="contact-email" href="https://mail.google.com/mail/?'+esc(query.toString())+'" target="_blank" rel="noopener" aria-label="Scrivi a '+address+' su Gmail">'+address+' '+icon+'</a>';
}
function contactPhone(number,label) {
  return '<div class="contact-phone"><a class="contact-call" href="tel:'+number+'">'+label+'</a><span class="contact-number">'+label+'</span></div>';
}
const profileDialog = '<dialog class="profile-dialog" data-profile aria-labelledby="profilo-nome" aria-describedby="profilo-ruolo"><button class="profile-close" data-profile-close type="button" aria-label="Chiudi scheda" autofocus>Chiudi '+icon+'</button><img data-profile-photo alt=""><div class="profile-copy"><h2 id="profilo-nome"></h2><p id="profilo-ruolo"></p><p data-profile-bio hidden></p></div></dialog>';

const pages = {
...servicePages,
'programma-di-sala':salaPage,
index: {
 title:'Artenauta Teatro | Teatro Comunale Diana, Nocera Inferiore',
 desc:'Spettacoli, rassegne e laboratori di Artenauta Teatro al Teatro Comunale Diana di Nocera Inferiore. Scopri il programma e prenota i tuoi posti.',
 body: '<section class="stage-hero" id="inizio"><div data-page-cover><picture data-cover-default><source media="(max-width:700px)" srcset="'+homeCover.mobileImage+'"><img class="stage-photo" src="'+homeCover.image+'"'+responsive(homeCover.image.slice(6),'100vw')+' alt="" width="1600" height="1064" fetchpriority="high"></picture><img class="stage-photo" data-cover-live alt="" hidden></div><div class="stage-light" aria-hidden="true"></div><div class="shell stage-hero-layout"><div class="stage-copy"><p class="eyebrow">Teatro Comunale Diana · Nocera Inferiore</p><h1>Artenauta <em>Teatro</em></h1><p class="stage-lead">Spettacoli, formazione e ricerca scenica.<br>Direzione artistica di Simona Tortora.</p><div class="stage-actions">'+button('rassegna.html','Scopri la rassegna','ivory hero-action')+button(tickets,'Prenota un posto','ghost')+'</div></div></div><span class="stage-credit" data-cover-credit>'+homeCover.credit+'</span><button type="button" class="feature-shortcut" data-feature-open hidden>In evidenza</button></section>'+
 '<section class="next-performance" data-next-performance data-reveal hidden aria-labelledby="titolo-prossimo"><div class="shell next-ticket"><div class="next-ticket-date" aria-hidden="true"><span data-show-day></span><span data-show-month></span></div><div class="next-ticket-copy"><p class="eyebrow">Prossimo al Diana</p><h2 id="titolo-prossimo" data-show-title></h2><p class="next-ticket-meta"><time data-show-date></time><span data-show-status></span></p></div><div class="next-ticket-links"><a class="button button-ivory" data-show-programme>Programma di sala '+icon+'</a><a class="button button-ghost" data-show-link><span>Scegli i posti</span> '+icon+'</a></div></div></section>'+
 '<section class="feature-programme" id="rassegna"><div class="shell programme-editorial"><div class="programme-teaser" data-reveal><p class="eyebrow">XI edizione · Gennaio–Giugno 2027</p><h2>L’essere <i>&amp;</i><br><em>l’umano</em></h2><p>Otto appuntamenti al Diana, dalla prosa al musical. Scopri i titoli, le date e la locandina ufficiale.</p><div class="stage-actions">'+button('rassegna.html','Programma completo','wine')+button(tickets,'Biglietteria','ink')+'</div></div><div class="programme-poster" data-reveal>'+poster()+'</div></div></section>'+
 '<section class="home-paths"><div class="shell"><div class="heading-line" data-reveal><h2>Vivere <em>il teatro</em></h2></div><div class="path-grid"><a class="path-card" href="laboratori.html" data-reveal>'+pathPhoto('galleria-1.webp','(max-width:700px) 88vw, 380px')+'<span><strong>Laboratori</strong><small>Recitazione, movimento e dizione</small>'+icon+'</span></a><a class="path-card" href="storia.html" data-reveal>'+pathPhoto('dietro-le-quinte.webp','(max-width:700px) 43vw, 380px')+'<span><strong>La compagnia</strong><small>La storia e le persone</small>'+icon+'</span></a><a class="path-card" href="galleria.html" data-reveal>'+pathPhoto('galleria-3.webp','(max-width:700px) 43vw, 380px')+'<span><strong>Galleria</strong><small>Fotografie di scena</small>'+icon+'</span></a></div></div></section>'+
 '<section class="news-on-home" id="notizie"><div class="shell"><div class="heading-line" data-reveal><h2>Notizie <em>di Artenauta</em></h2>'+button('notizie.html','Tutte le notizie','ink')+'</div>'+newsList('home')+'</div></section><div data-home-sections></div>'+
 '<section class="visit-strip"><div class="shell visit-grid"><div><h2>Vieni al <em>Diana</em></h2>'+theatreDetails+'</div>'+button('contatti.html','Contatti e indicazioni','ivory')+'</div></section>'
},
rassegna: {title:'L’essere e l’umano · Rassegna teatrale | Artenauta Teatro',
 desc:'Programma, date e locandina dell’undicesima edizione di L’essere e l’umano, rassegna di Artenauta al Teatro Comunale Diana di Nocera Inferiore.',
 body:pageIntro('L’essere &amp; <em>l’umano</em>','Otto appuntamenti al Teatro Comunale Diana da gennaio a giugno 2027.',{eyebrow:'Rassegna teatrale · XI edizione'})+
 '<section class="paper-block"><div class="shell schedule-layout"><div><h2>Spettacoli in programma</h2>'+saleList+button(tickets,'Apri la biglietteria','wine')+'</div><div class="programme-poster">'+poster()+'<p class="sala-poster-caption">Locandina ufficiale della stagione · XI edizione</p></div></div></section>'},
laboratori: {title:'Laboratori teatrali a Nocera Inferiore | Artenauta Teatro',
 desc:'Laboratori di teatro per bambini, ragazzi e adulti al Teatro Comunale Diana di Nocera Inferiore. Scopri i percorsi di recitazione e dizione.',
 body:pageIntro('Laboratori <em>teatrali</em>','Recitazione, movimento e dizione per bambini, ragazzi e adulti al Teatro Comunale Diana.',{
   cover:coverPages.laboratori,
   actions:button('#percorsi','Esplora i percorsi','ivory'),
 })+'<section class="paper-block" id="percorsi"><div class="shell split-page"><div><h2>I percorsi</h2>'+courses+'<div class="visit-labs"><h3>Civico Teatro</h3><p>Spettacoli e proposte per le scuole di ogni ordine e grado.</p>'+button('contatti.html?argomento=scuole#contatto','Informazioni per le scuole','ink')+'</div></div>'+workshopPhoto()+'</div></section>'},
compagnia: {title:'Progetti di Artenauta Teatro | Nocera Inferiore',desc:'L’essere e l’umano, Famiglie a Teatro e Civico Teatro, i progetti di Artenauta Teatro APS.',
 body:pageIntro('La <em>compagnia</em>','Artenauta Teatro lavora tra produzione, ricerca e formazione al Teatro Comunale Diana.')+
 '<section class="paper-block"><div class="shell split-page"><div><h2>I progetti</h2>'+projects+'<div class="stage-actions">'+button('storia.html','Leggi la storia','ink')+button('staff.html','Conosci lo staff','ink')+'</div></div>'+companyPhoto()+'</div></section>'},
storia: {title:'La storia di Artenauta Teatro | Nocera Inferiore',desc:'La storia di Artenauta Teatro APS e il suo lavoro di ricerca, formazione e produzione scenica a Nocera Inferiore.',
 body:pageIntro('La <em>storia</em>','La ricerca scenica, la formazione e il lavoro della compagnia a Nocera Inferiore.')+
 history},
staff: {title:'Staff e direzione artistica | Artenauta Teatro',desc:'Simona Tortora e lo staff di Artenauta Teatro. Direzione artistica, laboratori, organizzazione, luci e comunicazione.',
 body:pageIntro('Lo <em>staff</em>','Le persone che lavorano alla scena, alla formazione e all’organizzazione.')+
 '<section class="paper-block staff-section"><div class="shell"><div class="people-grid" data-cms-staff aria-live="polite"></div></div></section>'+profileDialog},
notizie: {title:'Notizie e aggiornamenti | Artenauta Teatro',desc:'Le notizie di Artenauta Teatro su spettacoli, rassegna, laboratori e iniziative al Teatro Comunale Diana.',
 body:pageIntro('Notizie <em>di Artenauta</em>','Notizie sugli spettacoli, i laboratori e le iniziative di Artenauta Teatro.')+
 '<section class="paper-block"><div class="shell">'+editorialCollection('news',newsList('news'))+'</div></section>'},
'rassegna-stampa': {title:'Rassegna stampa | Artenauta Teatro',desc:'Articoli, interviste e recensioni dedicati ad Artenauta Teatro e alle attività del Teatro Diana.',
 body:pageIntro('Rassegna <em>stampa</em>','Articoli, interviste e recensioni dedicati alla compagnia e ai suoi progetti.')+
 '<section class="paper-block"><div class="shell">'+editorialCollection('press',newsList('press'))+'</div></section>'},
galleria: {title:'Galleria fotografica | Artenauta Teatro',desc:'Foto di scena di Artenauta Teatro. Spettacoli e immagini d’archivio della compagnia a Nocera Inferiore.',
 body:pageIntro('Galleria <em>fotografica</em>','Spettacoli, prove e immagini d’archivio di Artenauta Teatro.')+
 '<section class="paper-block"><div class="shell"><div class="album-list" data-cms-albums hidden><h2>Album fotografici</h2><div class="album-grid" data-album-list></div></div><div class="standalone-photos"><h2>Foto di scena</h2><div class="archive-grid" data-cms-gallery>'+frame('galleria-1.webp','Scena tratta da La Piccola Antigone',{photo:'galleria1',mode:'gallery'})+frame('galleria-2.webp','Anna Sole Tortora interpreta La Piccola Antigone',{photo:'galleria2',mode:'gallery'})+frame('galleria-3.webp','Movimento teatrale di Artenauta',{photo:'galleria3',mode:'gallery'})+'</div></div></div></section>'},
contatti: {title:'Contatti e come arrivare | Artenauta Teatro',desc:'Recapiti di Artenauta Teatro e del botteghino del Teatro Comunale Diana. Indicazioni per Piazza Luigi Guerritore 17, Nocera Inferiore.',
 body:pageIntro('Ci vediamo <em>a teatro</em>','Scrivi alla compagnia o contatta il botteghino del Teatro Comunale Diana.')+
 '<section class="paper-block"><div class="shell contacts-layout"><div class="contact-details"><h2>Come arrivare</h2>'+theatreDetails+button('https://www.google.com/maps/dir/?api=1&amp;destination=Teatro+Comunale+Diana%2C+Piazza+Luigi+Guerritore+17%2C+Nocera+Inferiore','Indicazioni','ink')+
 '<div class="contact-group"><h3>Artenauta Teatro</h3>'+contactMail('infoartenautateatro@gmail.com','Informazioni · Artenauta Teatro','Buongiorno Artenauta Teatro,')+
 contactPhone('+393394212114','+39 339 421 2114')+contactPhone('+393205591797','+39 320 559 1797')+'</div>'+
 '<div class="contact-group"><h3>Botteghino Diana</h3>'+contactMail('teatrocomunalediananocera@gmail.com','Informazioni · Botteghino Teatro Diana','Buongiorno,')+
 contactPhone('+393287892486','+39 328 789 2486')+'</div></div>'+contact+'</div></section>'},
pagina: {title:'Artenauta racconta | Artenauta Teatro',desc:'Notizie, approfondimenti e contenuti di Artenauta Teatro.',dynamic:true,
 body:'<section class="page-intro article-intro"><div class="shell"><a class="page-back" href="notizie.html">Notizie</a><p class="eyebrow article-category" data-article-category hidden></p><h1 data-article-title>Artenauta racconta</h1><p class="intro-lead" data-article-summary hidden></p><p class="article-byline" data-article-meta hidden></p></div></section><section class="paper-block"><div class="shell article-page" data-article aria-live="polite"><p>Caricamento del contenuto…</p></div></section>'}
};

const videoDialog='<dialog class="video-dialog" data-video-dialog aria-labelledby="video-dialog-title"><div class="video-dialog-bar"><h2 id="video-dialog-title">Video</h2><button class="button button-ghost" type="button" data-video-close>Chiudi</button></div><div data-video-screen></div><p data-video-status role="status" class="service-feedback"></p></dialog>';

const scriptDigest = bytes => 'sha256-'+createHash('sha256').update(bytes).digest('base64');

function authenticateHomeScripts(html) {
  return html.replace(/<script src="([\w.-]+\.js)" defer>/g, (tag,file) =>
    tag.replace(' defer>', ' integrity="'+scriptDigest(readFileSync(new URL(file,import.meta.url)))+'" defer>'));
}

export function homeHeaders(html) {
  const sources = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].flatMap(([,attributes,body]) => {
    const integrity=attributes.match(/integrity="(sha256-[^"]+)"/);
    if(integrity)return ["'"+integrity[1]+"'"];
    if(!attributes.includes('src=')&&body.trim())return ["'"+scriptDigest(body)+"'"];
    return [];
  });
  const policy=[
    "default-src 'self'",
    "script-src "+[...new Set(sources)].join(' ')+" 'strict-dynamic'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://firestore.googleapis.com",
    "font-src 'self'",
    "media-src 'self' blob: https://firebasestorage.googleapis.com",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "form-action 'self'",
    "require-trusted-types-for 'script'",
    "trusted-types 'none'",
  ].join('; ');
  return ['/','/index.html'].map(route=>route+'\n  Content-Security-Policy: '+policy+'\n  Cross-Origin-Opener-Policy: same-origin\n').join('\n');
}

function esc(str='') { return str.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }
export const publicPages = Object.keys(pages).map(page=>page+'.html');
export const searchIndex = Object.entries(pages).filter(([key])=>!['pagina','cerca','programma-di-sala'].includes(key)).map(([key,page])=>({
  href:key==='index'?'index.html':key+'.html', title:page.title.split(' | ')[0], description:page.desc,
  body:page.body.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim(),
}));

export function renderPage(key,{hosted=false}={}) {
 const page=pages[key];
 const url=site+(key==='index'?'/':'/'+key+'.html');
 const meta=[
   '<meta charset="utf-8">',
   ...(hosted&&key==='pagina'?['<base href="/">']:[]),
   '<meta name="viewport" content="width=device-width, initial-scale=1">',
   '<meta name="theme-color" content="#181015">',
   ...(key==='programma-di-sala'?['<meta name="robots" content="noindex,follow">']:[]),
   '<title>'+esc(page.title)+'</title>',
   '<meta name="description" content="'+esc(page.desc)+'">',
   ...(page.dynamic?[]:['<link rel="canonical" href="'+url+'">','<meta property="og:url" content="'+url+'">']),
   '<meta property="og:type" content="website">',
   '<meta property="og:locale" content="it_IT">',
   '<meta property="og:site_name" content="Artenauta Teatro">',
   '<meta property="og:title" content="'+esc(page.title)+'">',
   '<meta property="og:description" content="'+esc(page.desc)+'">',
   '<meta property="og:image" content="'+image+'">',
   '<meta property="og:image:width" content="1200">',
   '<meta property="og:image:height" content="630">',
   '<meta property="og:image:alt" content="Foto di scena di Artenauta Teatro">',
   '<meta name="twitter:card" content="summary_large_image">',
   '<link rel="icon" type="image/png" sizes="96x96" href="media/favicon.png">',
   '<link rel="apple-touch-icon" sizes="180x180" href="media/apple-touch-icon.png">',
   ...(key==='index'?[]:[editorialBootstrap]),
   ...fonts.map(font=>'<link rel="preload" href="media/'+font+'.woff2" as="font" type="font/woff2" crossorigin>'),
   ...(key==='dietro-il-sipario'?['<link rel="stylesheet" href="diana.css">']:[]),
   ...(key==='index'?homeStyles:['<link rel="stylesheet" href="stile.css">','<link rel="stylesheet" href="teatro.css">']),
   ...(['rassegna','programma-di-sala'].includes(key)?['<link rel="stylesheet" href="programma-di-sala.css">']:[]),
   ...((serviceKeys.includes(key)||key==='pagina')?['<link rel="stylesheet" href="esperienze.css">']:[]),
   ...(key==='index'?['<script>'+entranceScript+'</script>','<script type="application/ld+json">'+schema+'</script>']:[]),
   '<script src="foto.js" defer></script>',
   '<script src="cms-config.js" defer></script>',
   '<script src="contenuti.js" defer></script>',
   '<script src="copertine-pagine.js" defer></script>',
   '<script src="cms-shared.js" defer></script>',
   ...(Object.hasOwn(coverPages,key)?['<script src="copertina.js" defer></script>']:[]),
   '<script src="navigazione.js" defer></script>',
   '<script src="immagini.js" defer></script>',
   '<script src="editoriale.js" defer></script>',
   ...(['index','rassegna','programma-di-sala'].includes(key)?['<script src="cartellone.js" defer></script>']:[]),
   ...(key==='index'?['<script src="prossimo-spettacolo.js" defer></script>']:[]),
   ...((serviceKeys.includes(key)||key==='pagina')?['<script src="esperienze.js" defer></script>']:[]),
   ...(['rassegna','programma-di-sala'].includes(key)?['<script src="programma-di-sala.js" defer></script>']:[]),
   ...(['notizie','video','rassegna-stampa'].includes(key)?['<script src="filtri-editoriali.js" defer></script>']:[]),
   ...(key==='contatti'?['<script src="contatti.js" defer></script>']:[]),
 ];
 const html = '<!doctype html>\n<html lang="it">\n<head>\n  '+meta.join('\n  ')+'\n</head>\n<body class="teatro-site" data-page="'+key+'">\n'+(key==='index'?curtain+'\n':'')+'<a href="#contenuto" class="skip">Vai al contenuto</a>\n'+header(key)+'\n<main id="contenuto">\n'+page.body+'\n</main>\n'+footer()+'\n'+(key==='index'?newsModal+'\n':'')+lightbox+'\n'+((key==='video'||key==='pagina'||key==='dietro-il-sipario')?videoDialog+'\n':'')+(key==='index'?'<script>window.artenautaAvviaSipario?.()</script>\n':'')+'</body>\n</html>\n';
 return key==='index'?authenticateHomeScripts(html):html;
}

