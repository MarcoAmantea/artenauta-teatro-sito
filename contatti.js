(() => {
  const form = document.querySelector('#contatto');
  const notice = document.querySelector('#contatto-esito');
  const confirmation = document.querySelector('#contatto-conferma');
  const confirmationTitle = document.querySelector('#conferma-titolo');
  const confirmationText = document.querySelector('#conferma-testo');

  function confirmSubmission(preview=false) {
    confirmationTitle.textContent = preview ? 'Anteprima della conferma' : 'Messaggio inviato';
    confirmationText.textContent = preview
      ? 'In anteprima l’invio è simulato. Qui vedrai la conferma quando il sito riceverà la richiesta.'
      : 'Ti risponderemo all’indirizzo email che hai indicato.';
    if (typeof confirmation.showModal === 'function') confirmation.showModal();
    else {
      notice.dataset.result = 'success';
      notice.textContent = confirmationTitle.textContent+'. '+confirmationText.textContent;
    }
  }

  confirmation.addEventListener('close', () => button.focus({preventScroll:true}));
  const button = form.querySelector('button[type=submit]');
  const subject = form.querySelector('#argomento');
  const local = location.protocol === 'file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname);

  const args = new URLSearchParams(location.search);
  const courseField = form.querySelector('#laboratorio');
  const courseGroup = form.querySelector('#scelta-laboratorio');
  const workshopTopic = 'Laboratori teatrali';

  function updateWorkshop() {
    const active = subject.value === workshopTopic;
    courseGroup.hidden = !active;
    courseField.disabled = !active;
    const group=form.querySelector('#organizza-gruppo');
    group.hidden=!['Civico Teatro e scuole','Gruppi e associazioni'].includes(subject.value);
    group.querySelectorAll('input').forEach(field=>{field.disabled=group.hidden;});
  }

  document.querySelectorAll('[data-contact-topic]').forEach(link => link.addEventListener('click', () => {
    subject.value = link.dataset.contactTopic;
    updateWorkshop();
  }));
  const topic={scuole:'Civico Teatro e scuole',famiglie:'Famiglie a Teatro',gruppi:'Gruppi e associazioni',stampa:'Stampa e media',accessibilita:'Accessibilità al Diana'}[args.get('argomento')];
  if(topic)subject.value=topic;
  if (args.get('argomento') === 'laboratori') {
    subject.value = workshopTopic;
    const course = args.get('corso');
    if ([...courseField.options].some(option => option.value === course)) courseField.value = course;
  }
  subject.addEventListener('change', updateWorkshop);
  updateWorkshop();

  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (button.disabled) return;
    if (local) {
      confirmSubmission(true);
      return;
    }
    button.disabled = true;
    button.textContent = 'Invio in corso…';
    notice.removeAttribute('data-result');
    notice.textContent = '';
    let sent = false;
    try {
      const data = new FormData(form);
      // Do not send optional fields left over from a previous subject.
      for (const field of ['laboratorio','istituto-gruppo','partecipanti']) {
        const input = form.elements.namedItem(field);
        if (input.disabled || !input.value.trim()) data.delete(field);
      }
      const response = await fetch('/', {
        method: 'POST',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        headers: {'Content-Type':'application/x-www-form-urlencoded'},
        body: new URLSearchParams(data).toString(),
      });
      if (!response.ok) throw new Error('Invio non riuscito');
      form.reset();
      updateWorkshop();
      sent = true;
    } catch {
      notice.dataset.result = 'error';
      notice.textContent = 'Invio non riuscito. Riprova oppure scrivi all’indirizzo email qui accanto.';
    } finally {
      button.disabled = false;
      button.textContent = 'Invia messaggio';
    }
    if (sent) confirmSubmission();
  });
})();
