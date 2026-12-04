(() => {
  const { evidenza, sezioni } = window.artenautaContenuti || {};
  const news = document.querySelector('#notizie');
  const grid = document.querySelector('#sezioni-editoriali');
  const dialog = document.querySelector('#notizia-modal');
  const trigger = document.querySelector('[data-news-open]');
  const texts = document.querySelector('#titolo-notizia');
  let previousFocus;

  function safeLink(input) {
    const value = typeof input === 'string' ? input.trim() : '';
    if (!value || /[\\\s]/.test(value)) return '';
    if (value.startsWith('#')) return value;
    if (/^(?!\/\/)[a-zA-Z0-9/][\w./-]*(?:[?#].*)?$/.test(value) && !value.startsWith('//')) return value;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !['www.artenautateatro.it','artenautateatro.it'].includes(url.hostname) ? url.href : '';
    } catch { return ''; }
  }

  function safePhoto(value) {
    return typeof value === 'string' && /^media\/[\w.-]+\.(?:webp|jpe?g|png|avif)$/i.test(value) ? value : '';
  }

  function create(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value) element.textContent = value;
    return element;
  }

  function show() {
    if (dialog.open) return;
    previousFocus = document.activeElement;
    dialog.showModal();
    dialog.querySelector('[data-news-close]').focus();
  }

  function addCard(entry, featured = false) {
    if (!entry?.titolo || !entry?.testo) return;
    const isSection = entry.tipo === 'sezione' && !featured;
    const card = create(isSection ? 'section' : 'article', isSection ? 'journal-card is-section' : 'journal-card');
    if (isSection && /^[a-z0-9-]+$/.test(entry.id || '')) card.id = 'sezione-' + entry.id;
    const cardBody = create('div','journal-body');
    const photo = safePhoto(entry.immagine);
    if (photo) {
      const frame = create('a','stage-frame journal-visual');
      frame.href = photo;
      frame.dataset.photoOpen = 'single';
      frame.setAttribute('aria-label', 'Ingrandisci la foto di ' + entry.titolo);
      const image = create('img','journal-photo');
      image.src = photo;
      image.alt = entry.alt || '';
      image.loading = 'lazy';
      const zoom = create('span','frame-zoom');
      zoom.setAttribute('aria-hidden','true');
      frame.append(image,zoom);
      card.append(frame);
    }
    cardBody.append(create('p','eyebrow',featured ? 'In evidenza' : entry.tipo === 'notizia' ? 'Notizia' : 'Attività'));
    cardBody.append(create('h3','',entry.titolo), create('p','journal-text',entry.testo));
    if (featured) {
      const button = create('button','text-link','Apri notizia');
      button.type = 'button';
      button.addEventListener('click',show);
      cardBody.append(button);
    } else {
      const href = safeLink(entry.link);
      if (href && entry.etichetta) {
        const link = create('a','text-link',entry.etichetta);
        link.href = href;
        cardBody.append(link);
      }
    }
    card.append(cardBody);
    grid.append(card);
  }

  const featured = evidenza?.attiva && evidenza.titolo && evidenza.testo;
  if (featured) addCard(evidenza, true);
  if (Array.isArray(sezioni)) sezioni.slice(0,30).forEach(entry => {
    if (entry?.attiva !== false) addCard(entry);
  });
  if (grid.childElementCount) {
    news.hidden = false;
    document.querySelector('[data-news-nav]').hidden = false;
  }
  if (!featured) return;

  texts.textContent = evidenza.titolo;
  dialog.querySelector('.news-text').textContent = evidenza.testo;
  const cover = dialog.querySelector('.news-cover');
  const photo = safePhoto(evidenza.immagine);
  if (photo) { cover.src = photo; cover.alt = evidenza.alt || ''; cover.hidden = false; }
  const action = dialog.querySelector('.news-action');
  const href = safeLink(evidenza.link);
  if (href && evidenza.etichetta) {
    action.href = href;
    action.textContent = evidenza.etichetta;
    action.hidden = false;
    action.addEventListener('click', () => dialog.close());
  }
  trigger.hidden = false;
  trigger.addEventListener('click', show);
  dialog.querySelector('[data-news-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click',event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    if (previousFocus && previousFocus !== document.body) previousFocus.focus({preventScroll:true});
  });

  // Let viewers reach deep links directly. Remember the current story for this tab.
  if (location.hash && location.hash !== '#inizio') return;
  const seenKey = 'artenauta-notizia-' + (evidenza.id || evidenza.titolo);
  let seen = false;
  try { seen = sessionStorage.getItem(seenKey) === '1'; } catch { /* blocked storage */ }
  if (seen) return;
  function showOnce() {
    if (window.scrollY > 80 || document.querySelector('dialog[open]') ||
        document.querySelector('.menu-button[aria-expanded=true]') || (location.hash && location.hash !== '#inizio')) return;
    try { sessionStorage.setItem(seenKey, '1'); } catch { /* blocked storage */ }
    show();
  }
  Promise.resolve(window.artenautaApertura).then(skipped => {
    if (!skipped) window.setTimeout(showOnce, 140);
  });
})();
