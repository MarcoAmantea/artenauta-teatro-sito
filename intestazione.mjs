import './copertine-pagine.js';

export const coverPages = globalThis.artenautaPagine;

export function pageCover(cover, className = 'page-cover-photo') {
  const hasImage = Boolean(cover?.image);
  const image = hasImage ? ' src="'+cover.image+'" fetchpriority="high"' : '';
  return '<figure class="'+className+'" data-page-cover'+(hasImage?'':' hidden')+'>'+
    '<img alt="'+(cover?.alt||'')+'" width="720" height="480" decoding="async"'+image+'>'+
    '<figcaption'+(cover?.credit?'':' hidden')+'>'+(cover?.credit||'')+'</figcaption></figure>';
}

export function pageIntro(title, lead, {eyebrow = '', actions = ''} = {}) {
  const kicker = eyebrow ? '<p class="eyebrow">'+eyebrow+'</p>' : '';
  return '<section class="page-intro"><div class="shell"><div class="page-intro-copy">'+kicker+
    '<h1>'+title+'</h1><p class="intro-lead">'+lead+'</p>'+actions+'</div>'+pageCover()+'</div></section>';
}
