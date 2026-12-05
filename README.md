# Artenauta Teatro

Il sito istituzionale e la biglietteria sono due progetti diversi. Il sito ha pagine per rassegna, laboratori, storia, staff, progetti, notizie, rassegna stampa, galleria e contatti.

## Anteprima dal computer

Dal terminale di questa cartella esegui:

    node build.mjs
    node anteprima.mjs

Apri http://127.0.0.1:5482/ per il sito e http://127.0.0.1:5482/redazione.html per provare la redazione. Il pulsante **Pubblica nell’anteprima** aggiorna il sito in quello stesso browser. Per vedere le modifiche apri il sito da **Apri il sito** o ricarica la pagina.

Il comando di build rigenera le pagine HTML da **pagine.mjs** e dai frammenti **edizione.html**, **corsi.html**, **team.html**, **progetti.html** e **modulo.html**. La sitemap viene rigenerata insieme al sito. Le immagini fisse usano la cartella **media** e **foto.js**.

## Redazione online

1. Nel progetto Firebase **artenauta-teatro** controlla in Firestore → Regole che le regole pubblicate corrispondano al file del progetto biglietteria. Se ci sono modifiche pubblicate soltanto dalla console, integrale prima del deploy. Il file **firestore.rules** nella cartella **artenauta-teatro-booking** contiene le regole delle collezioni **editoriale** e **editorialMedia**.
2. Dalla cartella **artenauta-teatro-booking** pubblica soltanto le regole con:

       firebase.cmd deploy --only firestore:rules --project artenauta-teatro

3. In Firebase Authentication controlla i domini autorizzati e aggiungi **artenautateatro.it** e il sottodominio Netlify usato per il collaudo.
4. Per il primo accesso puoi usare un account con ruolo Firebase **admin**. Per un redattore crea un account personale e assegna il custom claim **siteEditor: true** con la stessa procedura Firebase utilizzata per il ruolo admin. I redattori con questo solo ruolo possono gestire il sito istituzionale.
5. Carica la cartella **dist** di **artenauta-teatro-sito** nel progetto istituzionale Netlify. Apri **/redazione.html** sul dominio e verifica il login di un account autorizzato.

### Contenuti

- **Notizie e rassegna stampa**. Scrivi titolo e testo completo, inserisci la data, l’autore e una foto di copertina. Per la stampa puoi aggiungere la testata. Il link alla fonte è facoltativo. La redazione genera l’indirizzo della pagina quando pubblichi. Puoi copiarlo con **Copia indirizzo**.
- **Notizia in evidenza**. Seleziona **Mostra questa notizia dopo l’apertura del sipario** per farla apparire nel modale in home.
- **Foto singole e album**. Le foto singole finiscono direttamente in Galleria. Per un album, carica fino a 50 foto insieme o in più riprese. Puoi riordinarle, descriverle e selezionare la copertina. L’album ha una propria pagina con foto ingrandibili.
- **Staff**. Seleziona una persona e carica il ritratto per sostituire l’immagine generica. Puoi aggiornare anche nome, ruolo e biografia.
- **Sezioni e menu**. Puoi inserire una sezione nella home e aggiungere il link alla sua pagina nel menu **Altro**.
- **Anteprima bozza** apre la pagina in redazione. **Salva bozza** conserva le modifiche per gli editor. **Pubblica sul sito** aggiorna le voci contrassegnate come visibili.

La configurazione del browser in **cms-config.js** contiene gli identificativi della Web App Firebase. Il sito usa un documento per la pubblicazione e conserva le foto ottimizzate separatamente. La pubblicazione rende accessibili le foto incluse nei contenuti visibili. Pubblica le regole aggiornate prima di distribuire questa versione del sito, anche se la redazione precedente è già attiva.

## Netlify, Google e condivisione

Il progetto istituzionale si pubblica caricando **dist**. Verifica che il modulo **contatto** sia visibile in **Forms** e invia una prova dal sito ospitato. Le notifiche del modulo si configurano in **Forms → Submission notifications**.

Sul dominio definitivo controlla **https://artenautateatro.it/sitemap.xml** e invia la sitemap in Google Search Console. La copertina per la condivisione è **media/social-preview.jpg**.

