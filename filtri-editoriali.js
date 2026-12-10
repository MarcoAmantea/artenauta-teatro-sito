
(() => {
  const section = document.querySelector('[data-editorial-collection]');
  if (!section) return;

  const normalize = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('it');
  const yearOf = entry => entry.date.slice(0, 4);

  window.ArtenautaPubblici?.then(({items, unavailable}) => {
    if (unavailable) return;
    const entries = new Map(items.filter(entry => entry.kind === section.dataset.editorialCollection).map(entry => [entry.id, entry]));
    const cards = [...section.querySelectorAll('[data-entry-id]')].flatMap(card => {
      const entry = entries.get(card.dataset.entryId);
      if (!entry) return [];
      const searchable = normalize([entry.title, entry.summary, entry.body, entry.author, entry.source].join(' '));
      return [{card, searchable, year: yearOf(entry)}];
    });
    if (cards.length < 2) return;

    const form = section.querySelector('[data-editorial-filters]');
    const query = form.elements.q;
    const period = form.elements.anno;
    const feedback = section.querySelector('[data-filter-feedback]');
    const reset = section.querySelector('[data-filter-reset]');
    const years = [...new Set(cards.map(item => item.year).filter(Boolean))].sort().reverse();
    if (years.length > 1) {
      for (const year of years) {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        period.append(option);
      }
      period.closest('label').hidden = false;
    }

    function update() {
      const terms = normalize(query.value).match(/[\p{L}\d]+/gu) || [];
      const year = period.value;
      let visible = 0;
      for (const {card, searchable, year: entryYear} of cards) {
        const match = (!year || entryYear === year) && terms.every(term => searchable.includes(term));
        card.hidden = !match;
        if (match) visible++;
      }
      feedback.textContent = !terms.length && !year ? '' :
        visible === 0 ? 'Nessun risultato.' : visible === 1 ? '1 risultato' : visible + ' risultati';
      reset.hidden = visible !== 0;
    }

    form.addEventListener('submit', event => event.preventDefault());
    query.addEventListener('input', update);
    period.addEventListener('change', update);
    reset.addEventListener('click', () => {
      form.reset();
      update();
      query.focus();
    });
    form.hidden = false;
    update();
  });
})();
