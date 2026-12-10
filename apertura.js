(() => {
  const root = document.documentElement;
  try { if (sessionStorage.getItem('artenauta:home-cover') === 'personalizzata') root.dataset.coverPending = ''; } catch {}
  const styles = document.querySelector('[data-home-css]');
  if (styles) {
    const apply = () => { styles.media = 'all'; };
    if (styles.sheet) apply();
    else styles.addEventListener('load', apply, {once:true});
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const home = () => !location.hash || location.hash === '#inizio';

  function alreadyEntered() {
    try {
      const seen = sessionStorage.getItem('artenauta:ingresso') === '1';
      sessionStorage.setItem('artenauta:ingresso', '1');
      if (seen) return true;
    } catch {}
    const navigation = performance.getEntriesByType('navigation')[0];
    if (navigation?.type === 'reload' || navigation?.type === 'back_forward') return true;
    return document.referrer && new URL(document.referrer).origin === location.origin;
  }

  if (reduced.matches || !home() || alreadyEntered()) {
    window.artenautaApertura = Promise.resolve(false);
    return;
  }

  root.dataset.intro = 'attesa';
  window.artenautaApertura = new Promise(resolve => {
    const listeners = new AbortController();
    const options = {signal: listeners.signal};
    let blocked = [];
    let skip;
    let closed = false;
    let safety = setTimeout(close, 3600);

    function close(skipped = false) {
      if (closed) return;
      closed = true;
      const restoreFocus = document.activeElement === skip;
      clearTimeout(safety);
      listeners.abort();
      delete root.dataset.intro;
      delete window.artenautaAvviaSipario;
      blocked.forEach(element => { element.inert = false; });
      if (restoreFocus) document.querySelector('.hero-action')?.focus({preventScroll:true});
      resolve(skipped);
    }

    window.addEventListener('pagehide', () => close(true), options);
    window.addEventListener('hashchange', () => { if (!home()) close(true); }, options);
    reduced.addEventListener('change', event => { if (event.matches) close(); }, options);
    window.artenautaAvviaSipario = async () => {
      if (closed) return;
      const curtain = document.querySelector('.curtain');
      if (!curtain) { close(); return; }
      skip = curtain.querySelector('[data-skip-intro]');
      blocked = [...document.querySelectorAll('.skip,.masthead,#contenuto,.site-footer')].filter(element => !element.inert);
      blocked.forEach(element => { element.inert = true; });
      skip.addEventListener('click', () => close(true), options);
      document.addEventListener('keydown', event => { if (event.key === 'Escape') close(true); }, options);
      curtain.querySelector('.curtain-right').addEventListener('animationend', event => {
        if (event.animationName === 'apri-sipario') close();
      }, options);
      const mark = curtain.querySelector('.curtain-mark');
      if (typeof mark?.decode === 'function') {
        let imageTimeout;
        const limit = new Promise(resolve => { imageTimeout = setTimeout(resolve, 420); });
        await Promise.race([mark.decode().catch(() => {}), limit]);
        clearTimeout(imageTimeout);
      }
      if (closed) return;
      clearTimeout(safety);
      safety = setTimeout(close, 1950);
      root.dataset.intro = 'apertura';
    };
  });
})();
