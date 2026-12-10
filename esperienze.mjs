
import {tourPage} from './diana.mjs';
import {coverPages, pageIntro} from './intestazione.mjs';

const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
const action = (url, label, style='ivory') => '<a href="'+url+'" class="button button-'+style+'">'+label+' '+arrow+'</a>';
const maps='https://www.google.com/maps/dir/?api=1&amp;destination=Teatro+Comunale+Diana%2C+Piazza+Luigi+Guerritore+17%2C+Nocera+Inferiore';
const booking='https://botteghino.artenautateatro.it/';
const email='infoartenautateatro@gmail.com';
const links=(items)=>'<div class="service-jump">'+items.map(([href,label])=>action(href,label,'ink')).join('')+'</div>';
const slots=(keys)=>keys.map(([key,title])=>'<section class="service-chapter" id="'+key+'" data-reveal><h2>'+title+'</h2><div data-guida="'+key+'"></div></section>').join('');
const card=(url, title, lead, kind='wine')=>'<article class="service-quick"><h3>'+title+'</h3><p>'+lead+'</p>'+action(url,'Apri',kind)+'</article>';
const gallery=(kind)=>'<div class="service-media-grid" data-service-entries="'+kind+'" aria-live="polite"></div>';
const parkingPlaces=[
  ['Via Canale','Via Giacomo Canale'],
  ['Barbarulo','Via Attilio Barbarulo 90'],
  ['Stazione','Piazzale XVIII Maggio'],
];
const parking='<section class="service-chapter diana-parking" id="parcheggi" data-reveal><h2>Dove parcheggiare</h2><ul>'+
  parkingPlaces.map(([name,street])=>'<li><a href="https://www.google.com/maps/dir/?api=1&amp;destination='+
    encodeURIComponent('Parcheggio '+name+', '+street+', Nocera Inferiore')+'"><strong>'+name+'</strong><span>'+street+'</span>'+arrow+'</a></li>').join('')+
  '</ul><a class="diana-source" href="https://nocerainferiore.comune.digital/parcheggi/c/0">Elenco parcheggi del Comune</a></section>';
const help='<section class="service-chapter diana-help" id="botteghino-diana" data-reveal><h2>Contatta il botteghino</h2>'+
  '<p>Per informazioni su biglietti, accesso in sala e assistenza prima dello spettacolo.</p>'+
  '<div class="service-hero-actions">'+action('tel:+393287892486','+39 328 789 2486','wine')+
  action('https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=teatrocomunalediananocera%40gmail.com&amp;su=Informazioni%20Teatro%20Diana','Scrivi al botteghino','ink')+'</div></section>';
const theaterAddress='<address><strong>Teatro Comunale Diana</strong><br>Piazza Luigi Guerritore 17<br>84014 Nocera Inferiore (SA)</address>';

export const servicePages = {
  'dietro-il-sipario':tourPage,
  'prima-volta-al-diana': {
    title:'Prima volta al Diana | Artenauta Teatro',
    desc:'Come arrivare al Teatro Comunale Diana di Nocera Inferiore, informazioni sui biglietti, accessibilità e contatti.',
    body:pageIntro('Prima volta <em>al Diana?</em>','Organizza la tua serata, dall’arrivo in piazza al momento in cui si apre il sipario.',{
      cover:coverPages['prima-volta-al-diana'],
      actions:'<div class="service-hero-actions">'+action(maps,'Indicazioni stradali')+action(booking,'Biglietteria','ghost')+action('dietro-il-sipario.html','Dietro il sipario','ghost')+'</div>',
    })+
      '<section class="paper-block"><div class="shell service-guide diana-guide"><aside class="diana-guide-side"><nav aria-label="Indice della guida">'+links([['#arrivo','Arrivo'],['#parcheggi','Parcheggi'],['#biglietti','Biglietti'],['#accessibilita','Accessibilità'],['#botteghino-diana','Botteghino']])+'</nav><div class="service-address">'+theaterAddress+'<button type="button" class="button button-ink" data-copy-address>Copia indirizzo</button><p class="service-feedback" data-copy-status role="status"></p></div></aside><div class="diana-chapters">'+slots([['arrivo','Come arrivare']])+parking+slots([['biglietti','Prima dello spettacolo'],['accessibilita','Accessibilità e assistenza']])+help+'</div></div></section>'
  },
  'scuole-famiglie-gruppi': {
    title:'Scuole, famiglie e gruppi | Artenauta Teatro',
    desc:'Civico Teatro, Famiglie a Teatro e proposte per gruppi e associazioni al Teatro Comunale Diana.',
    body:pageIntro('A teatro <em>insieme</em>','Scuole, famiglie e gruppi trovano al Diana modi diversi di incontrare il palcoscenico.',{
      cover:coverPages['scuole-famiglie-gruppi'],
      actions:action('#visita','Scopri le proposte'),
    })+
      '<section class="paper-block"><div class="shell service-guide service-guide-audiences" id="visita"><aside data-reveal><h2>Organizza la visita</h2>'+links([['#scuole','Scuole'],['#famiglie','Famiglie'],['#gruppi','Gruppi']])+action('prima-volta-al-diana.html','Prima volta al Diana?','wine')+'</aside><div>'+slots([['scuole','Civico Teatro e scuole'],['famiglie','Famiglie a Teatro'],['gruppi','Gruppi e associazioni']])+'</div></div></section>'
  },
  'area-stampa': {
    title:'Area stampa | Artenauta Teatro',
    desc:'Contatti, materiali ufficiali e risorse per giornalisti, redazioni e organizzatori.',
    body:pageIntro('Area <em>stampa</em>','Materiali della compagnia e contatti per interviste, articoli e richieste editoriali.',{actions:action('contatti.html?argomento=stampa#contatto','Contatta la compagnia')})+
      '<section class="paper-block"><div class="shell"><div class="heading-line" data-reveal><h2>Materiali <em>ufficiali</em></h2>'+action('rassegna-stampa.html','Rassegna stampa','ink')+'</div><div class="service-media-grid"><article class="service-media-card service-brand-card"><img src="media/logo.png" alt="Logo Artenauta Teatro" loading="lazy"><div class="service-card-copy"><h3>Logo ufficiale</h3><a class="button button-ink" href="media/logo.png" download>Scarica il logo PNG</a></div></article><article class="service-media-card"><div class="service-card-copy"><h3>Profilo della compagnia</h3><p>La storia di Artenauta e i progetti al Teatro Comunale Diana.</p>'+action('storia.html','Storia di Artenauta','ink')+'</div></article></div>'+gallery('presskit')+'</div></section>'
  },
  video: {
    title:'Video | Artenauta Teatro',
    desc:'Estratti di spettacoli e momenti dietro le quinte, scelti dalla redazione di Artenauta Teatro.',
    body:pageIntro('Artenauta <em>in video</em>','Estratti di spettacoli, interviste e momenti dietro le quinte.',{actions:action('#archivio-video','Guarda i video')})+
      '<section class="paper-block" id="archivio-video"><div class="shell"><div class="heading-line" data-reveal><h2>Da <em>guardare</em></h2></div>'+gallery('video')+'</div></section>'
  },
  archivio: {
    title:'Archivio degli spettacoli | Artenauta Teatro',
    desc:'Le produzioni di Artenauta Teatro. Scopri le schede degli spettacoli con cast, crediti, foto di scena e video.',
    body:pageIntro('Archivio <em>spettacoli</em>','Le produzioni della compagnia, raccontate attraverso cast, fotografie di scena e riprese.')+
      '<section class="paper-block"><div class="shell production-archive"><div class="archive-tools" data-archive-tools hidden><label>Cerca nell’archivio<input type="search" data-archive-query maxlength="100" placeholder="Titolo, regia o interprete"></label><label>Anno<select data-archive-year><option value="">Tutti gli anni</option></select></label></div><p class="archive-status" role="status" data-archive-status></p><div class="production-grid" data-archive-entries></div></div></section>'
  },
  cerca: {
    title:'Cerca nel sito | Artenauta Teatro',
    desc:'Cerca spettacoli, corsi, staff, notizie, fotografie, video e documenti di Artenauta Teatro.',
    body:'<section class="service-search"><div class="shell"><h1>Cerca <em>nel sito</em></h1><form action="cerca.html" role="search" data-site-search><label for="ricerca-sito">Cosa stai cercando?</label><div class="service-search-fields"><input id="ricerca-sito" name="q" type="search" placeholder="Spettacoli, laboratori, persone…" maxlength="120"><button class="button button-ivory" type="submit">Cerca</button></div><label class="sr" for="ricerca-categoria">Categoria dei risultati</label><select id="ricerca-categoria" name="tipo"><option value="">Tutti i contenuti</option><option value="pagine">Pagine</option><option value="articoli">Notizie e stampa</option><option value="persone">Staff</option><option value="media">Foto e video</option><option value="documenti">Documenti</option></select></form></div></section>'+
      '<section class="paper-block"><div class="shell search-output"><div data-search-suggestions><h2>Inizia da qui</h2><div class="service-media-grid">'+card('rassegna.html','Rassegna','Programma e locandina.')+card('laboratori.html','Laboratori','Corsi e percorsi per età.')+card('prima-volta-al-diana.html','Prima volta al Diana?','Indicazioni e informazioni per la tua serata.')+'</div></div><p data-search-status role="status"></p><ol data-search-results></ol><button class="button button-ink" type="button" data-search-more hidden>Mostra altri risultati</button></div></section>'
  }
};
export const serviceKeys = Object.keys(servicePages);
