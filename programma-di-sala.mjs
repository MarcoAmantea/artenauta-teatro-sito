
export const salaPage={
  title:'Programma di sala | Artenauta Teatro',
  desc:'Trama, regia, cast, locandina e prossime repliche degli spettacoli al Teatro Comunale Diana di Nocera Inferiore.',
  dynamic:true,
  body:'<div data-room-programme>'+
    '<section class="sala-loading" data-sala-loading><div class="shell"><a href="rassegna.html">← Rassegna</a><h1>Programma di sala</h1><p role="status">Caricamento dello spettacolo…</p></div></section>'+
    '<noscript><style>[data-sala-loading]{display:none}</style><div class="shell sala-notice"><p>Consulta il <a href="https://botteghino.artenautateatro.it/">cartellone della biglietteria</a>.</p></div></noscript>'+
    '<section class="sala-hero" data-sala-content hidden aria-labelledby="titolo-sala"><div class="shell sala-hero-shell">'+
      '<div class="sala-heading"><a class="sala-back" href="rassegna.html">← Rassegna</a><p class="sala-label">Programma di sala</p>'+
      '<h1 id="titolo-sala" data-sala-title></h1><p class="sala-subtitle" data-sala-subtitle hidden></p>'+
      '<div class="sala-hero-date"><span class="sala-badge" data-sala-status role="status"></span><time data-sala-next hidden></time></div>'+
      '<div class="sala-actions"><a class="button button-ivory" href="#date-sala" data-sala-dates>Vedi le date <span aria-hidden="true">↓</span></a>'+
      '<button class="button button-ghost" type="button" data-sala-share>Condividi</button></div><p class="sala-feedback" data-sala-feedback role="status"></p></div>'+
      '<div class="sala-visual"><figure class="sala-figure" data-sala-poster hidden><a data-photo-open="programme"><img alt="" decoding="async" fetchpriority="high"><span>Ingrandisci locandina <b aria-hidden="true">↗</b></span></a></figure>'+
      '<div class="sala-no-poster" data-sala-fallback aria-hidden="true"><img src="media/logo-224w.webp" width="224" height="135" alt=""><span>Teatro Comunale Diana</span></div></div></div></section>'+
    '<div class="sala-paper" data-sala-content hidden><nav class="sala-index shell" aria-label="Indice del programma"><a href="#date-sala">Date e biglietti</a><a href="#trama-sala" data-sala-link-plot>Trama</a><a href="#crediti-sala" data-sala-link-credits>Regia e cast</a></nav>'+
    '<div class="shell sala-grid"><section class="sala-dates" data-reveal id="date-sala" aria-labelledby="titolo-date"><h2 id="titolo-date">Date e biglietti</h2><div data-sala-performances></div></section><div class="sala-editorial">'+
      '<section id="trama-sala" class="sala-chapter" data-reveal data-sala-plot hidden><h2>Trama</h2><div class="sala-text" data-sala-plot-copy></div></section>'+
      '<section id="crediti-sala" class="sala-chapter" data-reveal data-sala-credits hidden><h2>Regia e cast</h2><dl>'+
      '<div data-sala-regia hidden><dt>Regia</dt><dd></dd></div><div data-sala-cast hidden><dt>In scena</dt><dd></dd></div></dl></section>'+
      '<div class="sala-venue"><p class="sala-label">Dove</p><p data-sala-venue>Teatro Comunale Diana</p><a href="prima-volta-al-diana.html">Organizza la visita <span aria-hidden="true">↗</span></a></div>'+
      '</div></div></div></div>'
};

export const saleList='<div class="sala-list" data-room-list><p class="sala-list-feedback" role="status" data-sala-list-status>Caricamento del cartellone…</p><ol data-sala-list-items></ol>'+
  '<button class="button button-ink" type="button" data-sala-list-retry hidden>Riprova</button>'+
  '<noscript><style>[data-sala-list-status]{display:none}</style><p>Apri la biglietteria per consultare le date aggiornate.</p></noscript></div>';
