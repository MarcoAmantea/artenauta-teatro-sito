import './copertine-pagine.js';

export const coverPages = globalThis.artenautaPagine;

function pageCover(cover) {
  const hasImage = Boolean(cover?.image);
  const fallback = hasImage
    ? '<noscript><img src="'+cover.image+'" alt="'+(cover.alt||'')+'" width="720" height="480">'+
      (cover.credit?'<figcaption>'+cover.credit+'</figcaption>':'')+'</noscript>'
    : '';
  return '<figure class="page-cover-photo" data-page-cover'+(hasImage?'':' hidden')+'>'+
    '<img alt="" width="720" height="480" fetchpriority="high" hidden>'+
    '<figcaption hidden></figcaption>'+fallback+'</figure>';
}

export function pageIntro(title, lead, {eyebrow = '', actions = '', aside = '', cover} = {}) {
  const kicker = eyebrow ? '<p class="eyebrow">'+eyebrow+'</p>' : '';
  return '<section class="page-intro'+(cover?.image?' page-intro-scena':'')+'">'+pageCover(cover)+'<div class="shell"><div class="page-intro-copy">'+kicker+
    '<h1>'+title+'</h1><p class="intro-lead">'+lead+'</p>'+actions+'</div>'+aside+'</div></section>';
}
