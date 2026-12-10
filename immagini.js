(() => {
  const config = window.artenautaFoto || {};
  document.querySelectorAll('[data-photo]').forEach(image => {
    const photo = config[image.dataset.photo];
    if (!photo) return;
    const frame = image.closest('.stage-frame');
    const original = frame?.getAttribute('href') || image.getAttribute('src');
    if (photo.file && original !== photo.file) {
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
      image.src = photo.file;
      if (frame) frame.href = photo.file;
    }
    if (typeof photo.alt === 'string') image.alt = photo.alt;
    if (photo.posizione) image.style.objectPosition = photo.posizione;
  });

  function caption(selector, value) {
    const target = document.querySelector(selector);
    if (!target) return;
    target.textContent = value || '';
    target.hidden = !value;
  }
  caption('[data-hero-caption]', config.hero?.didascalia);
  caption('#nota-foto', config.nota);

  const dialog = document.querySelector('.lightbox');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const galleryPhotos = () => Array.from(document.querySelectorAll('[data-gallery]'));
  const controls = dialog.querySelector('.controls');
  const viewport = dialog.querySelector('.lightbox-viewport');
  const zoom = dialog.querySelector('[data-poster-zoom]');
  const close = dialog.querySelector('[data-close]');
  let selected = 0;
  let previousFocus;

  function setZoom(enlarged) {
    dialog.dataset.zoom = String(enlarged);
    zoom.setAttribute('aria-pressed', String(enlarged));
    zoom.textContent = enlarged ? 'Adatta allo schermo' : 'Ingrandisci';
    viewport.tabIndex = enlarged ? 0 : -1;
    if (enlarged) viewport.setAttribute('aria-label', 'Scorri l’immagine ingrandita');
    else viewport.removeAttribute('aria-label');
    viewport.scrollTo(0,0);
  }

  function displayImage(image, original) {
    const large = dialog.querySelector('img');
    large.src = original || image.currentSrc || image.src;
    large.alt = image.alt;
    dialog.querySelector('figcaption').textContent = image.alt;
  }

  function select(index) {
    const photos = galleryPhotos();
    if (!photos.length) return;
    selected = (index + photos.length) % photos.length;
    displayImage(photos[selected].querySelector('img'), photos[selected].href);
    if(dialog.dataset.zoom==='true')setZoom(false);
    dialog.querySelector('output').textContent = (selected + 1) + ' / ' + photos.length;
  }

  const labels = {poster:'Locandina della rassegna', programme:'Locandina dello spettacolo', gallery:'Galleria fotografica', single:'Fotografia'};
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || dialog.open) return;
    const trigger = event.target.closest('[data-photo-open], [data-gallery]');
    const image = trigger?.querySelector('img');
    if (!image?.getAttribute('src')) return;
    event.preventDefault();
    const mode = trigger.hasAttribute('data-gallery') ? 'gallery' : trigger.dataset.photoOpen;
    previousFocus = trigger;
    dialog.dataset.view = mode === 'programme' ? 'poster' : mode;
    dialog.setAttribute('aria-label', labels[mode] || labels.single);
    controls.hidden = mode !== 'gallery';
    zoom.hidden = !['poster','programme'].includes(mode) && !trigger.closest('.press-scans');
    setZoom(false);
    if (mode === 'gallery') select(galleryPhotos().indexOf(trigger));
    else displayImage(image, trigger.href);
    dialog.showModal();
    close.focus();
  });

  zoom.addEventListener('click', () => setZoom(dialog.dataset.zoom !== 'true'));
  close.addEventListener('click', () => dialog.close());
  dialog.querySelector('[data-prev]').addEventListener('click', () => select(selected - 1));
  dialog.querySelector('[data-next]').addEventListener('click', () => select(selected + 1));
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    if (controls.hidden) return;
    if (event.key === 'ArrowLeft') select(selected - 1);
    if (event.key === 'ArrowRight') select(selected + 1);
  });
  dialog.addEventListener('close', () => previousFocus?.focus({preventScroll:true}));

  const motion = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let pending = 0;
  document.addEventListener('pointermove', event => {
    const frame = event.target.closest('.stage-frame');
    if (!frame || !motion.matches) return;
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      const box = frame.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
      const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
      frame.style.setProperty('--tilt-x', ((.5-y)*4).toFixed(2)+'deg');
      frame.style.setProperty('--tilt-y', ((x-.5)*5).toFixed(2)+'deg');
      frame.style.setProperty('--light-x', (x*100).toFixed(1)+'%');
      frame.style.setProperty('--light-y', (y*100).toFixed(1)+'%');
    });
  });
  document.addEventListener('pointerout', event => {
    const frame = event.target.closest('.stage-frame');
    if (!frame || frame.contains(event.relatedTarget)) return;
    cancelAnimationFrame(pending);
    for (const key of ['--tilt-x','--tilt-y','--light-x','--light-y']) frame.style.removeProperty(key);
  });
})();
