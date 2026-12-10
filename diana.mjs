import { readFileSync } from 'node:fs';

const layout=JSON.parse(readFileSync(new URL('./pianta-diana.json',import.meta.url),'utf8'));
const arrow='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
const photoSource='https://commons.wikimedia.org/wiki/File:TeatroDiana.jpg';
const archiveLink='https://www.teatropubblicocampano.com/teatri/teatro-diana-nocera-inferiore/';

const stops=[
  {id:'platea',label:'Platea',title:'Un istante prima del buio',image:'diana-2010.webp',alt:'La facciata del Teatro Comunale Diana nel 2010',credit:'Il Diana nel 2010 · Gianluca Santangelo, CC0',creditUrl:photoSource,
    body:'Quando la sala si oscura, l’ultima voce si spegne e gli occhi si spostano tutti nella stessa direzione. La serata comincia proprio lì, in platea, con un momento di silenzio condiviso.',
    extra:'<details class="tour-discovery"><summary>Una pagina della storia del Diana</summary><p>Il teatro ha riaperto nel 2010, dopo una lunga chiusura seguita al terremoto del 1980. La fotografia mostra la facciata del Diana nell’anno della riapertura.</p><a href="'+archiveLink+'">La scheda del Teatro Pubblico Campano '+arrow+'</a></details>'},
  {id:'quinte',label:'Quinte',title:'Il momento prima di entrare',image:'copione.webp',alt:'Un interprete legge il copione accanto a un sipario di velluto',credit:'Il copione prima della scena',
    body:'Di lato al palco si aspetta il proprio turno. Da qui si ascoltano le battute, si controlla l’ultimo dettaglio del costume e si prende fiato prima di entrare.',
    extra:'<details class="tour-discovery"><summary>Come si riconosce il momento giusto?</summary><p>Può bastare l’ultima parola di una battuta, un cambio di luce o l’inizio di una musica. In prova si fissano questi segnali così che ogni ingresso arrivi al momento giusto.</p></details>'},
  {id:'palcoscenico',label:'Palcoscenico',title:'Una scena, due atmosfere',image:'galleria-1-960w.webp',alt:'Interpreti in scena sotto luci teatrali',credit:'Foto di scena · © Massimiliano Marolda',
    body:'Sul palco, una luce può cambiare ciò che senti prima ancora che qualcuno parli. Prova a scaldare la scena o a raffreddarla e osserva lo stesso momento sotto una luce diversa.',
    extra:'<div class="tour-light-controls" role="group" aria-label="Illumina la scena" hidden><button type="button" data-tour-light="calda" aria-pressed="false">Luce calda</button><button type="button" data-tour-light="fredda" aria-pressed="false">Luce fredda</button></div>'}
];

function seatPlan(){
  const {geometry:g,map,rowLabels,accessibleSeats}=layout;
  return '<svg class="tour-seating" aria-hidden="true" viewBox="0 0 '+g.width+' '+(g.height+12)+'">'+
    '<path class="tour-plan-stage" d="M540 18 Q1060 72 1595 18 L1555 85 Q1060 126 580 85 Z"/>'+
    '<path class="tour-plan-aisle" d="M1100 597H1830M175 597H1040"/>'+
    map.map((seats,index)=>{
      const [left,right,y,leftLabelX]=g.rowOrigins[index];
      const offsets=[0,0];
      return '<g data-tour-row="'+rowLabels[index]+'"><text x="'+Math.max(33,leftLabelX-45)+'" y="'+(y+32)+'">'+rowLabels[index]+'</text>'+seats.map((id,column)=>{
        if(!id)return '';
        const side=Number(column>=layout.sectors[0].end);
        const x=(side?right:left)+offsets[side]++*g.seatPitch+3;
        return '<rect class="'+(accessibleSeats.includes(id)?'tour-plan-accessible':'tour-plan-seat')+'" x="'+x+'" y="'+y+'" width="'+(g.seatWidth-5)+'" height="'+(g.seatHeight-7)+'" rx="9"/>';
      }).join('')+'</g>';
    }).join('')+'<path class="tour-sightline" d="M1068 95V65"/><text class="tour-plan-entry" x="1065" y="'+(g.entranceY+20)+'" text-anchor="middle">INGRESSO</text></svg>';
}
function stopLink(stop,index,variant){
  return '<a class="'+variant+' tour-pin--'+stop.id+'" href="#'+stop.id+'" data-tour-go="'+stop.id+'"><span class="tour-pin-number" aria-hidden="true">'+(index+1)+'</span><span>'+stop.label+'</span></a>';
}
function chapter(stop,index){
  const next=stops[index+1];
  const credit=stop.creditUrl?'<a href="'+stop.creditUrl+'">'+stop.credit+'</a>':stop.credit;
  return '<article class="tour-scene" id="'+stop.id+'" data-tour-stop="'+stop.id+'" aria-labelledby="titolo-'+stop.id+'">'+
    '<figure class="tour-figure"><div class="tour-picture"><img src="media/'+stop.image+'" alt="'+stop.alt+'" width="960" height="640" loading="lazy">'+
    '<div class="tour-gel" aria-hidden="true"></div><div class="tour-curtains" aria-hidden="true"><i></i><i></i></div></div><figcaption>'+credit+'</figcaption></figure>'+
    '<div class="tour-story"><p class="tour-scene-label">'+(index+1)+' / '+stops.length+' · '+stop.label+'</p>'+
    '<h2 id="titolo-'+stop.id+'" tabindex="-1">'+stop.title+'</h2><div class="tour-story-copy" data-tour-copy><p>'+stop.body+'</p></div>'+
    stop.extra+'<div class="tour-media" data-tour-media hidden></div>'+
    '<div class="tour-actions">'+(next?'<a class="button button-ivory" href="#'+next.id+'" data-tour-go="'+next.id+'">'+next.label+' '+arrow+'</a>':
      '<a class="button button-ivory" href="rassegna.html">Scopri gli spettacoli '+arrow+'</a>')+
    (index?'<a class="tour-back" href="#mappa-diana">Torna alla piantina</a>':'')+'</div></div></article>';
}
export const tourTeaser='<section class="tour-teaser" aria-labelledby="invito-sipario"><div class="shell tour-teaser-inner"><div><p class="eyebrow">Teatro Comunale Diana</p><h2 id="invito-sipario">Dietro il <em>sipario</em></h2><p>Esplora la piantina del Diana. Siediti in platea, passa tra le quinte e accendi le luci del palco.</p><a class="button button-ivory" href="dietro-il-sipario.html">Esplora il teatro '+arrow+'</a></div><img src="media/copione.webp" width="768" height="512" alt="" loading="lazy"></div></section>';

export const tourPage={
  title:'Dietro il sipario del Diana | Artenauta Teatro',
  desc:'Esplora il Teatro Comunale Diana di Nocera Inferiore dalla sua piantina. Tre tappe interattive tra platea, quinte e palcoscenico, con Artenauta Teatro.',
  body:'<div class="diana-tour" data-diana-tour><section class="tour-entry" id="mappa-diana" aria-labelledby="tour-heading"><div class="shell tour-entry-grid">'+
    '<div class="tour-intro"><p class="eyebrow">Artenauta Teatro · Nocera Inferiore</p><h1 id="tour-heading">Dietro il <em>sipario</em><span>del Diana</span></h1>'+
    '<p>Scegli una tappa sulla piantina del Teatro Comunale Diana.</p>'+
    '<nav class="tour-route" aria-label="Tappe del percorso">'+stops.map((stop,index)=>stopLink(stop,index,'tour-step')).join('')+'</nav><p class="tour-progress" data-tour-progress aria-live="polite" hidden></p></div>'+
    '<div class="tour-map-card"><div class="tour-map-header"><span>Teatro Comunale Diana</span><span>Piantina della sala</span></div>'+
    '<div class="tour-map" role="group" aria-label="Tappe sulla piantina ufficiale della sala">'+seatPlan()+stops.map((stop,index)=>stopLink(stop,index,'tour-pin')).join('')+'</div>'+
    '<label class="tour-row-control" data-tour-rows hidden>Esplora una fila <select aria-label="Fila da mettere in evidenza"><option value="">Tutta la platea</option>'+
    layout.rowLabels.map(row=>'<option value="'+row+'">Fila '+row+'</option>').join('')+'</select></label>'+
    '</div></div></section><section class="tour-chapters"><div class="shell">'+stops.map(chapter).join('')+
    '</div></section><div class="tour-footer"><div class="shell"><div><p class="eyebrow">La tua prossima serata</p><h2>Ci vediamo al Diana.</h2></div><a class="button button-ghost" href="prima-volta-al-diana.html">Organizza la visita '+arrow+'</a></div></div></div>'
};
