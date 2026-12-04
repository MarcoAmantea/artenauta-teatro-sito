# Artenauta Teatro

Il sito istituzionale e il botteghino online sono due progetti indipendenti. Apri **index.html** per vedere la home oppure esegui `node anteprima.mjs` per aprirla su `http://127.0.0.1:5482`. Non occorre installare pacchetti.

## Pubblicare una notizia o aggiungere una sezione

1. Apri **gestione-contenuti.html** nella cartella del progetto.
2. In **Notizia in evidenza** scrivi il titolo e il testo, con foto e pulsante facoltativi. Attiva **Visibile sul sito** per farla apparire dopo l’apertura del sipario. Puoi provare il modale dalla redazione e disattivarlo quando vuoi.
3. In **Sezioni e notizie** aggiungi contenuti e scegli l’ordine. Le sezioni hanno una riga dedicata, le notizie appaiono come schede. Puoi usare ancore come `#rassegna` per rimandare a una parte della home.
4. Usa **Salva nel progetto** e seleziona la cartella **artenauta-teatro-sito**. Se il browser non offre il salvataggio diretto, scarica il file e sostituisci **contenuti.js** nella cartella del progetto.
5. Ricarica l’anteprima. Esegui `node build.mjs` per preparare la nuova versione da pubblicare. Una notizia appena modificata si può verificare anche aprendo il sito in una nuova scheda privata.

## Sostituire le foto

Apri **gestione-foto.html**, scegli la sezione e carica la fotografia. Salvala nella cartella **media** oppure sostituisci il file omonimo con il WebP scaricato. **foto.js** contiene le descrizioni delle immagini, il punto di inquadratura e le didascalie. Se cambi la foto in apertura, aggiorna il credito in `hero.didascalia`. Quando cambia la rassegna, aggiorna in **index.html** anche il programma testuale accanto alla locandina. Per le nuove notizie puoi inserire un’immagine direttamente in **media** e indicarne il percorso nell’editor.

## Pubblicare su Netlify

1. Usa un progetto Netlify dedicato al sito istituzionale. Il file **netlify.toml** imposta `node build.mjs` come comando di build e **dist** come cartella pubblica. Per un caricamento manuale esegui il comando e carica la sola cartella **dist**.
2. Prima del deploy abilita **Form detection** nella sezione **Forms** del progetto Netlify. Se hai già pubblicato il sito, esegui un nuovo deploy.
3. In **Forms → Submission notifications → Add notification** aggiungi una notifica email per il modulo **contatto** all’indirizzo **infoartenautateatro@gmail.com**. Dall’anteprima ospitata controlla che un messaggio di prova compaia in **Forms** e arrivi alla casella indicata.
4. Fai approvare al referente l’informativa sui contatti, incluse le modalità di gestione delle richieste. Verifica insieme al referente i contenuti editoriali, le foto e il collegamento al botteghino.
5. Collega il dominio del sito istituzionale a questo progetto quando l’anteprima è approvata. Il sottodominio della biglietteria resta sul suo hosting.

Il file **_redirects** mantiene attivi i collegamenti storici coperti. Le pagine della redazione e della gestione foto sono strumenti locali. Il modulo mostra un esito dimostrativo quando viene aperto dal computer senza hosting.

## Google e anteprima dei link

La sitemap contiene la home, i laboratori e la compagnia. Dopo la pubblicazione, verifica che **https://artenautateatro.it/** e **https://artenautateatro.it/sitemap.xml** si aprano in HTTPS. In Google Search Console seleziona la proprietà del dominio, invia **sitemap.xml** e controlla la home da **Controllo URL**.

La copertina per la condivisione si trova in **media/social-preview.jpg**. Per provarla usa il dominio definitivo dopo il deploy. WhatsApp e i social possono mostrare per un po’ l’anteprima già salvata.
