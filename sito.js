(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.masthead');
  const menu = document.querySelector('.menu-button');
  const navigation = document.querySelector('#navigazione');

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

})();
