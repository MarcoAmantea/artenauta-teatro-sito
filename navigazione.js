(() => {
  try { sessionStorage.setItem('artenauta:ingresso','1'); } catch {}
  const header = document.querySelector('.site-header');
  const menu = header?.querySelector('.menu-button');
  const nav = header?.querySelector('nav');
  if (!menu || !nav) return;
  const groups = [...nav.querySelectorAll('details')];
  function toggle(open) {
    menu.setAttribute('aria-expanded',String(open));
    header.dataset.open = String(open);
    if (!open) groups.forEach(group => { group.open=false; });
  }
  menu.addEventListener('click',() => toggle(menu.getAttribute('aria-expanded') !== 'true'));
  groups.forEach(group => group.addEventListener('toggle',() => {
    if (group.open) groups.filter(other => other!==group).forEach(other => { other.open=false; });
  }));
  document.addEventListener('click',event => {
    if (!header.contains(event.target)) toggle(false);
  });
  document.addEventListener('keydown',event => {
    if (event.key !== 'Escape') return;
    if (menu.getAttribute('aria-expanded') === 'true') { toggle(false); menu.focus(); return; }
    const group = groups.find(item => item.open);
    if (group) { group.open=false; group.querySelector('summary').focus(); }
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(records => records.forEach(record => {
      if (!record.isIntersecting) return;
      record.target.classList.add('enter');
      observer.unobserve(record.target);
    }), {threshold:.08});
    window.artenautaRivela = element=>observer.observe(element);
    document.querySelectorAll('[data-reveal]').forEach(window.artenautaRivela);
  }
  if (document.body.dataset.page==='index') {
    const routes={contatto:'contatti.html'+location.search+'#contatto',contatti:'contatti.html',laboratori:'laboratori.html',compagnia:'compagnia.html',galleria:'galleria.html'};
    const page=routes[location.hash.slice(1)];
    if (page) location.replace(page);
  }
})();

(() => {
  const chapters=[...document.querySelectorAll('.story-index a')];
  if(!chapters.length)return;
  const sections=chapters.map(link=>document.querySelector(link.hash));
  function markChapter(){
    const current=sections.findLast(section=>section.getBoundingClientRect().top<=innerHeight*.38);
    chapters.forEach((link,index)=>{
      if(sections[index]===current)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  document.addEventListener('scroll',markChapter,{passive:true});
  window.addEventListener('resize',markChapter);
  markChapter();
})();
