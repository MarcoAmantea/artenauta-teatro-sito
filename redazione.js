(() => {
  const initial = window.artenautaContenuti || {};
  const elements = {
    form: document.querySelector('#redazione'),
    feature: document.querySelector('#evidenza'),
    list: document.querySelector('#sezioni'),
    add: document.querySelector('#aggiungi'),
    save: document.querySelector('#salva'),
    status: document.querySelector('#stato'),
    modal: document.querySelector('#simula'),
  };
  const names = ['titolo','testo','immagine','alt','link','etichetta'];
  const hasDirectory = typeof window.showDirectoryPicker === 'function';
  const empty = {attiva:true, titolo:'', testo:'', immagine:'', alt:'', link:'', etichetta:''};
  let savedFeature = initial.evidenza || {};
  let directory;
  elements.save.hidden = !hasDirectory;

  function setStatus(message) { elements.status.textContent = message; }

  function button(label, onClick) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'quiet';
    element.textContent = label;
    element.addEventListener('click',onClick);
    return element;
  }

  function fields(entry) {
    const fragment = document.querySelector('#campi').content.cloneNode(true);
    const row = fragment.querySelector('.entry');
    row.dataset.id = /^[a-z0-9-]+$/.test(entry.id || '') ? entry.id : '';
    row.querySelector('[name=attiva]').checked = !!entry.attiva;
    for (const name of names) row.querySelector('[name='+name+']').value = entry[name] || '';
    return row;
  }

  function read(row) {
    const result = {attiva:row.querySelector('[name=attiva]').checked};
    for (const name of names) result[name] = row.querySelector('[name='+name+']').value.trim();
    return result;
  }

  function formatPhoto(value) {
    return /^media\/[\w.-]+\.(?:webp|jpe?g|png|avif)$/i.test(value);
  }

  function checkRow(row) {
    const result = read(row);
    const checks = {
      titolo: result.attiva && !result.titolo ? 'Inserisci un titolo o disattiva la voce.' : '',
      testo: result.attiva && !result.testo ? 'Inserisci il testo o disattiva la voce.' : '',
      immagine: result.immagine && !formatPhoto(result.immagine) ? 'Usa il nome di una foto nella cartella media.' : '',
      link: result.link && (!/^(?:#[\w-]+|https:\/\/[^\s]+|[\w][\w./-]*(?:[?#][^\s]*)?)$/i.test(result.link) ||
        /^https:\/\/(?:www\.)?artenautateatro\.it(?:[/:?#]|$)/i.test(result.link)) ?
        'Usa un collegamento HTTPS esterno, una pagina locale o un’ancora come #rassegna.' : '',
      etichetta: result.link && !result.etichetta ? 'Scrivi il testo da mostrare sul pulsante.' : '',
    };
    for (const [name,message] of Object.entries(checks)) row.querySelector('[name='+name+']').setCustomValidity(message);
    return result;
  }

  function add(entry = empty, focus = false) {
    if (elements.list.childElementCount >= 30) return;
    const row = fields(entry);
    row.classList.add('editor-item');
    const bar = document.createElement('div');
    bar.className = 'editor-row item-bar';
    const kind = document.createElement('label');
    kind.textContent = 'Tipo di contenuto';
    const choice = document.createElement('select');
    choice.name = 'tipo';
    choice.add(new Option('Sezione','sezione'));
    choice.add(new Option('Notizia','notizia'));
    choice.value = entry.tipo === 'notizia' ? 'notizia' : 'sezione';
    kind.append(choice);
    const controls = document.createElement('div');
    controls.className = 'editor-row';
    const up = button('Sposta su', () => {
      if (row.previousElementSibling) row.before(row.previousElementSibling);
    });
    const down = button('Sposta giù', () => {
      if (row.nextElementSibling) row.after(row.nextElementSibling);
    });
    const remove = button('Rimuovi', () => {
      row.remove();
      elements.add.focus();
      setStatus('Voce rimossa. Salva il file per applicare la modifica.');
    });
    controls.append(up,down,remove);
    bar.append(kind,controls);
    row.prepend(bar);
    elements.list.append(row);
    if (focus) row.querySelector('[name=titolo]').focus();
  }

  function prepare() {
    const featureRow = elements.feature.querySelector('.entry');
    const feature = checkRow(featureRow);
    const sections = [...elements.list.children].map(row => {
      const result = checkRow(row);
      return {...result, tipo:row.querySelector('[name=tipo]').value, id:row.dataset.id};
    });
    if (!elements.form.reportValidity()) return;
    const changed = feature.titolo !== savedFeature.titolo || feature.testo !== savedFeature.testo;
    feature.id = !changed && savedFeature.id ? savedFeature.id : 'evidenza-' + Date.now();
    sections.forEach((section,index) => { if (!section.id) section.id = 'voce-' + Date.now() + '-' + index; });
    const content = 'window.artenautaContenuti = ' + JSON.stringify({evidenza:feature,sezioni:sections},null,2) + ';\n';
    return {feature, sections, content};
  }

  function remember(output) {
    savedFeature = output.feature;
    [...elements.list.children].forEach((row,index) => { row.dataset.id = output.sections[index].id; });
  }

  elements.feature.append(fields({...empty,...savedFeature,attiva:savedFeature.attiva === true}));
  (Array.isArray(initial.sezioni) ? initial.sezioni : []).slice(0,30).forEach(entry => add({...empty,...entry}));
  elements.add.addEventListener('click', () => {
    if (elements.list.childElementCount >= 30) {
      setStatus('Puoi pubblicare fino a 30 voci.');
      return;
    }
    add(empty,true);
  });
  elements.form.addEventListener('input',event => {
    if (typeof event.target.setCustomValidity === 'function') event.target.setCustomValidity('');
  });

  elements.form.addEventListener('submit',event => {
    event.preventDefault();
    const output = prepare();
    if (!output) return;
    const url = URL.createObjectURL(new Blob([output.content],{type:'text/javascript;charset=utf-8'}));
    const a = document.createElement('a');
    a.download = 'contenuti.js';
    a.href = url;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url),2000);
    setStatus('Scaricato. Sostituisci contenuti.js nella cartella artenauta-teatro-sito e ricarica il sito.');
    remember(output);
  });

  elements.save.addEventListener('click',async () => {
    const output = prepare();
    if (!output) return;
    try {
      directory ||= await showDirectoryPicker({mode:'readwrite'});
      const source = await directory.getFileHandle('contenuti.js');
      await directory.getFileHandle('index.html');
      await directory.getFileHandle('gestione-contenuti.html');
      const writer = await source.createWritable();
      await writer.write(output.content);
      await writer.close();
      remember(output);
      setStatus('Contenuti salvati. Ricarica il sito per rivederli.');
    } catch (error) {
      directory = undefined;
      if (error.name !== 'AbortError') setStatus('Seleziona la cartella artenauta-teatro-sito oppure scarica il file.');
    }
  });

  document.querySelector('#preview').addEventListener('click', () => {
    const current = read(elements.feature.querySelector('.entry'));
    const photo = elements.modal.querySelector('img');
    elements.modal.querySelector('h2').textContent = current.titolo || 'Titolo della notizia';
    elements.modal.querySelector('p').textContent = current.testo || 'Qui comparirà il testo della notizia.';
    photo.hidden = !formatPhoto(current.immagine);
    if (!photo.hidden) { photo.src = current.immagine; photo.alt = current.alt; }
    const label = elements.modal.querySelector('.badge');
    label.textContent = current.etichetta;
    label.hidden = !current.etichetta;
    elements.modal.showModal();
  });
  document.querySelector('#chiudi').addEventListener('click',() => elements.modal.close());
})();
