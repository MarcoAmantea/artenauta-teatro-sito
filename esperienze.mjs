
import {coverPages, pageCover, pageIntro} from './intestazione.mjs';

const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
const action = (url, label, style='ivory') => '<a href="'+url+'" class="button button-'+style+'">'+label+' '+arrow+'</a>';
const maps='https://www.google.com/maps/dir/?api=1&amp;destination=Teatro+Comunale+Diana%2C+Piazza+Luigi+Guerritore+17%2C+Nocera+Inferiore';
const booking='https://botteghino.artenautateatro.it/';
const email='infoartenautateatro@gmail.com';
const bands=(title,lead,page,actions='')=>'<section class="service-lead"><div class="shell service-lead-grid"><div class="service-lead-copy"><h1>'+title+'</h1><p>'+lead+'</p><div class="service-hero-actions">'+actions+'</div></div>'+pageCover(coverPages[page],'service-lead-photo')+'</div></section>';
const links=(items)=>'<div class="service-jump">'+items.map(([href,label])=>action(href,label,'ink')).join('')+'</div>';
const slots=(keys)=>keys.map(([key,title])=>'<section class="service-chapter" id="'+key+'" data-reveal><h2>'+title+'</h2><div data-guida="'+key+'"></div></section>').join('');
const card=(url, title, lead, kind='wine')=>'<article class="service-quick"><h3>'+title+'</h3><p>'+lead+'</p>'+action(url,'Apri',kind)+'</article>';
const gallery=(kind)=>'<div class="service-media-grid" data-service-entries="'+kind+'" aria-live="polite"></div>';
const theaterAddress='<address><strong>Teatro Comunale Diana</strong><br>Piazza Luigi Guerritore 17<br>84014 Nocera Inferiore (SA)</address>';

export const servicePages = {
  'prima-volta-al-diana': {
    title:'Prima volta al Diana | Artenauta Teatro',
    desc:'Come arrivare al Teatro Comunale Diana di Nocera Inferiore, informazioni sui biglietti, accessibilità e contatti.',
    body:bands('Prima volta <em>al Diana?</em>','Organizza la tua serata, dall’arrivo in piazza al momento in cui si apre il sipario.','prima-volta-al-diana',action(maps,'Indicazioni stradali')+action(booking,'Biglietteria','ghost'))+
      '<section class="paper-block"><div class="shell service-guide"><div class="service-address" data-reveal>'+theaterAddress+'<button type="button" class="button button-ink" data-copy-address>Copia indirizzo</button><p class="service-feedback" data-copy-status role="status"></p></div><div>'+links([['#arrivo','Arrivo'],['#biglietti','Biglietti'],['#accessibilita','Accessibilità']])+slots([['arrivo','Come arrivare'],['biglietti','Prima dello spettacolo'],['accessibilita','Accessibilità e assistenza']])+'</div></div></section>'
  },
  'scuole-famiglie-gruppi': {
    title:'Scuole, famiglie e gruppi | Artenauta Teatro',
    desc:'Civico Teatro, Famiglie a Teatro e proposte per gruppi e associazioni al Teatro Comunale Diana.',
    body:bands('A teatro <em>insieme</em>','Scuole, famiglie e gruppi trovano al Diana modi diversi di incontrare il palcoscenico.','scuole-famiglie-gruppi',action('#visita','Scopri le proposte'))+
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
  cerca: {
    title:'Cerca nel sito | Artenauta Teatro',
    desc:'Cerca spettacoli, corsi, staff, notizie, fotografie, video e documenti di Artenauta Teatro.',
    body:'<section class="service-search"><div class="shell"><h1>Cerca <em>nel sito</em></h1><form action="cerca.html" role="search" data-site-search><label for="ricerca-sito">Cosa stai cercando?</label><div class="service-search-fields"><input id="ricerca-sito" name="q" type="search" placeholder="Spettacoli, laboratori, persone…" maxlength="120"><button class="button button-ivory" type="submit">Cerca</button></div><label class="sr" for="ricerca-categoria">Categoria dei risultati</label><select id="ricerca-categoria" name="tipo"><option value="">Tutti i contenuti</option><option value="pagine">Pagine</option><option value="articoli">Notizie e stampa</option><option value="persone">Staff</option><option value="media">Foto e video</option><option value="documenti">Documenti</option></select></form></div></section>'+
      '<section class="paper-block"><div class="shell search-output"><div data-search-suggestions><h2>Inizia da qui</h2><div class="service-media-grid">'+card('rassegna.html','Rassegna','Programma e locandina.')+card('laboratori.html','Laboratori','Corsi e percorsi per età.')+card('prima-volta-al-diana.html','Prima volta al Diana?','Indicazioni e informazioni per la tua serata.')+'</div></div><p data-search-status role="status"></p><ol data-search-results></ol><button class="button button-ink" type="button" data-search-more hidden>Mostra altri risultati</button></div></section>'
  }
};
export const serviceKeys = Object.keys(servicePages);
