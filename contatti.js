(() => {
  const form = document.querySelector('#contatto');
  const notice = document.querySelector('#contatto-esito');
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
  }

  document.querySelectorAll('[data-contact-topic]').forEach(link => link.addEventListener('click', () => {
    subject.value = link.dataset.contactTopic;
    updateWorkshop();
  }));
  if (args.get('argomento') === 'scuole') subject.value = 'Civico Teatro e scuole';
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
      notice.dataset.result = 'preview';
      notice.textContent = 'Anteprima locale. Il modulo non invia messaggi da questa pagina.';
      return;
    }
    button.disabled = true;
    button.textContent = 'Invio in corso…';
    notice.removeAttribute('data-result');
    notice.textContent = '';
    try {
      const response = await fetch('/', {
        method: 'POST',
        headers: {'Content-Type':'application/x-www-form-urlencoded'},
        body: new URLSearchParams(new FormData(form)).toString(),
      });
      if (!response.ok) throw new Error('Invio non riuscito');
      form.reset();
      updateWorkshop();
      notice.dataset.result = 'success';
      notice.textContent = 'Messaggio inviato. Ti risponderemo all’indirizzo indicato.';
    } catch {
      notice.dataset.result = 'error';
      notice.textContent = 'Invio non riuscito. Riprova oppure scrivi all’indirizzo email qui accanto.';
    } finally {
      button.disabled = false;
      button.textContent = 'Invia messaggio';
    }
  });
})();
