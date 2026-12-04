(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const home = () => !location.hash || location.hash === '#inizio';

  if (reduced.matches || !home()) {
    window.artenautaApertura = Promise.resolve(false);
    return;
  }

  window.artenautaApertura = new Promise(resolve => {
    root.dataset.intro = 'attesa';
    let blocked = [];
    const listeners = new AbortController();
    const options = {signal:listeners.signal};
    let button;
    let closed = false;

    function close(skipped = false) {
      if (closed) return;
      closed = true;
      const restoreFocus = document.activeElement === button;
      clearTimeout(safety);
      listeners.abort();
      delete root.dataset.intro;
      blocked.forEach(element => { element.inert = false; });
      if (restoreFocus) document.querySelector('.hero-action')?.focus({preventScroll:true});
      resolve(skipped);
    }

    const safety = setTimeout(close, 3000);
    window.addEventListener('pagehide', () => close(true), options);
    window.addEventListener('hashchange', () => { if (!home()) close(true); }, options);
    reduced.addEventListener('change', event => { if (event.matches) close(); }, options);

    document.addEventListener('DOMContentLoaded', () => {
      if (closed) return;
      const curtain = document.querySelector('.curtain');
      if (!curtain) { close(); return; }
      button = curtain.querySelector('[data-skip-intro]');
      blocked = Array.from(document.querySelectorAll('.skip, .masthead, #contenuto')).filter(element => !element.inert);
      blocked.forEach(element => { element.inert = true; });
      button.addEventListener('click', () => close(true), options);
      document.addEventListener('keydown', event => { if (event.key === 'Escape') close(true); }, options);
      curtain.querySelector('.curtain-right').addEventListener('animationend', event => { if (event.animationName === 'apri-sipario') close(); }, options);
      requestAnimationFrame(() => { if (!closed) root.dataset.intro = 'apertura'; });
    }, {...options, once:true});
  });
})();
