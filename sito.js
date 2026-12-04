(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.masthead');
  const menu = document.querySelector('.menu-button');
  const navigation = document.querySelector('#navigazione');
  const dialog = document.querySelector('.lightbox');
  const photos = Array.from(document.querySelectorAll('[data-gallery]'));
  const config = window.artenautaFoto || {};

  document.querySelectorAll('[data-photo]').forEach(image => {
    const photo = config[image.dataset.photo];
    if (!photo) return;
    if (image.getAttribute('src') !== photo.file) image.src = photo.file;
    image.alt = photo.alt;
    if (photo.posizione) image.style.objectPosition = photo.posizione;
  });
  const heroCaption = document.querySelector('[data-hero-caption]');
  heroCaption.textContent = config.hero?.didascalia || '';
  heroCaption.hidden = !heroCaption.textContent;

  const note = document.querySelector('#nota-foto');
  note.textContent = config.nota || '';
  note.hidden = !config.nota;

  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    header.dataset.open = String(open);
  }
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
  navigation.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.dataset.open === 'true') {
      setMenu(false);
      menu.focus();
    }
  });

  // Scroll progress is sampled once per frame. Motion is optional.
  let queued = false;
  function paint() {
    const offset = window.scrollY;
    const length = root.scrollHeight - window.innerHeight;
    root.style.setProperty('--progress', length > 0 ? Math.min(1, offset / length) : 0);
    header.dataset.scrolled = String(offset > 22);
    queued = false;
  }
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  }, {passive: true});
  window.addEventListener('resize', paint);
  paint();

  if (!reduced.matches && 'IntersectionObserver' in window) {
    root.classList.add('motion');
    const observer = new IntersectionObserver(items => {
      for (const item of items) {
        if (!item.isIntersecting) continue;
        item.target.classList.add('revealed');
        observer.unobserve(item.target);
      }
    }, {threshold: .10});
    document.querySelectorAll('.reveal').forEach(element => {
      if (element.getBoundingClientRect().top < window.innerHeight) element.classList.add('revealed');
      else observer.observe(element);
    });
  }

  const links = Array.from(navigation.querySelectorAll('a'));
  if ('IntersectionObserver' in window) {
    const sections = new IntersectionObserver(items => {
      const current = items.find(item => item.isIntersecting);
      if (!current) return;
      links.forEach(link => {
        if (link.hash === '#' + current.target.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }, {rootMargin: '-24% 0px -51% 0px'});
    links.forEach(link => sections.observe(document.querySelector(link.hash)));
  }

  let selected = 0;
  let previousFocus;
  const controls = dialog.querySelector('.controls');
  const viewport = dialog.querySelector('.lightbox-viewport');
  const zoom = dialog.querySelector('[data-poster-zoom]');

  function setZoom(enlarged) {
    dialog.dataset.zoom = String(enlarged);
    zoom.setAttribute('aria-pressed', String(enlarged));
    zoom.textContent = enlarged ? 'Adatta allo schermo' : 'Ingrandisci';
    viewport.tabIndex = enlarged ? 0 : -1;
    if (enlarged) viewport.setAttribute('aria-label', 'Scorri la locandina ingrandita');
    else viewport.removeAttribute('aria-label');
    viewport.scrollTo(0,0);
  }

  function displayImage(image) {
    const large = dialog.querySelector('img');
    large.src = image.currentSrc || image.src;
    large.alt = image.alt;
    dialog.querySelector('figcaption').textContent = image.alt;
  }

  function select(index) {
    selected = (index + photos.length) % photos.length;
    displayImage(photos[selected].querySelector('img'));
    dialog.querySelector('output').textContent = (selected + 1) + ' / ' + photos.length;
  }

  function showImage(trigger, poster) {
    previousFocus = trigger;
    dialog.dataset.view = poster ? 'poster' : 'gallery';
    dialog.setAttribute('aria-label', poster ? 'Locandina della rassegna' : 'Galleria fotografica');
    controls.hidden = poster;
    zoom.hidden = !poster;
    setZoom(false);
    dialog.showModal();
    dialog.querySelector('[data-close]').focus();
  }

  photos.forEach((button, index) => button.addEventListener('click', () => {
    select(index);
    showImage(button, false);
  }));

  const poster = document.querySelector('[data-poster]');
  const posterImage = poster.querySelector('img');
  poster.href = posterImage.src;
  poster.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    displayImage(posterImage);
    showImage(poster, true);
  });

  zoom.addEventListener('click', () => setZoom(dialog.dataset.zoom !== 'true'));
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.querySelector('[data-prev]').addEventListener('click', () => select(selected - 1));
  dialog.querySelector('[data-next]').addEventListener('click', () => select(selected + 1));
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    if (controls.hidden) return;
    if (event.key === 'ArrowLeft') select(selected - 1);
    if (event.key === 'ArrowRight') select(selected + 1);
  });
  dialog.addEventListener('close', () => previousFocus?.focus());
})();
