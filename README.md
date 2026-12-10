# Artenauta Teatro

Il sito istituzionale e la biglietteria sono due progetti diversi. Il sito ha pagine per rassegna, laboratori, storia, staff, progetti, notizie, rassegna stampa, galleria, contatti, video, guide al Diana e area stampa. L’icona della lente apre la ricerca nelle pagine e nei contenuti pubblicati.

## Anteprima dal computer

Dal terminale di questa cartella esegui:

    node build.mjs
    node anteprima.mjs

Apri http://127.0.0.1:5482/ per vedere i contenuti già pubblicati in Firebase. Apri http://127.0.0.1:5482/redazione.html per lavorare su una copia locale. Il pulsante **Pubblica nell’anteprima** aggiorna la copia in quello stesso browser. Usa **Apri la prova locale** per vederla e **Apri il sito** per tornare ai contenuti pubblicati.

Il comando di build rigenera le pagine HTML da **pagine.mjs** e dai frammenti **edizione.html**, **corsi.html**, **team.html**, **progetti.html** e **modulo.html**. La sitemap viene rigenerata insieme al sito. Le immagini fisse usano la cartella **media** e **foto.js**.

## Redazione online

1. Nel progetto Firebase **artenauta-teatro** controlla in Firestore → Regole che le regole pubblicate corrispondano al file del progetto biglietteria. Se ci sono modifiche pubblicate soltanto dalla console, integrale prima del deploy. Il file **firestore.rules** nella cartella **artenauta-teatro-booking** contiene le regole di **editoriale**, **editorialMedia** e **editorialDocuments**.
2. Dalla cartella **artenauta-teatro-booking** pubblica le regole e la funzione della Redazione. La funzione controlla ogni cinque minuti se ci sono contenuti da pubblicare. Il deploy seleziona la sola funzione editoriale.

       firebase.cmd deploy --only "firestore:rules,functions:publishEditorialSchedule" --project artenauta-teatro

3. In Firebase Authentication controlla i domini autorizzati e aggiungi **artenautateatro.it** e il sottodominio Netlify usato per il collaudo.
4. Per il primo accesso puoi usare un account con ruolo Firebase **admin**. Per un redattore crea un account personale e assegna il custom claim **siteEditor: true** con la stessa procedura Firebase utilizzata per il ruolo admin. I redattori con questo solo ruolo possono gestire il sito istituzionale.
5. Distribuisci il repository **artenauta-teatro-sito** sul progetto istituzionale Netlify. La configurazione usa **node build.mjs**, pubblica **dist**. Apri **/redazione.html** sul dominio e verifica il login.

### Contenuti

- **Foto delle pagine**. Scegli la pagina e carica, sostituisci o rimuovi la foto in primo piano. Regola l’inquadratura nelle due anteprime, una per desktop e una per telefono. Ogni nuovo caricamento genera due misure WebP. La funzione `publishEditorialSchedule` aggiornata mantiene entrambe le versioni pubbliche quando esce un contenuto programmato.
- **Archivio spettacoli**. Crea una scheda con titolo, descrizione, data, regia, cast e crediti. Puoi caricare foto di scena e un video facoltativo. Attiva la visibilità e pubblica la scheda.
- **Prossimo al Diana**. La Home consulta le date future pubbliche nella stessa collection `spettacoli` della biglietteria. Il pulsante apre la replica tramite il suo ID.
- **Notizie e rassegna stampa**. Scrivi titolo e testo completo, inserisci la data, l’autore e una foto di copertina. Per la stampa puoi aggiungere la testata e fino a 50 foto o scansioni, da riordinare e ingrandire sulla pagina pubblica. Il link alla fonte è facoltativo. La redazione genera l’indirizzo della pagina quando pubblichi. Puoi copiarlo con **Copia indirizzo**.
- **Notizia in evidenza**. Seleziona **Mostra questa notizia dopo l’apertura del sipario** per farla apparire nel modale in home. Con **Mostra in evidenza fino al** puoi stabilire quando il modale smette di mostrarla. La notizia rimane leggibile nel suo archivio.
- **Foto singole e album**. Le foto singole finiscono direttamente in Galleria. Per un album, carica fino a 50 foto insieme o in più riprese. Puoi riordinarle, descriverle e selezionare la copertina. L’album ha una propria pagina con foto ingrandibili.
- **Staff**. Seleziona una persona e carica il ritratto per sostituire l’immagine generica. Puoi aggiornare anche nome, ruolo e biografia.
- **Sezioni e menu**. Puoi inserire una sezione nella home e aggiungere il link alla sua pagina nel menu **Altro**.
- **Video**. Carica un MP4 o WebM fino a 300 MB, aggiungi titolo, descrizione, data ed eventuale copertina. L’anteprima riproduce il file caricato. Dopo la pubblicazione la scheda è condivisibile e il video si riproduce al clic.
- **Guide al Diana**. Scegli dove inserire il contenuto, tra arrivo, biglietti, accessibilità, scuole, famiglie e gruppi. Puoi riordinare e aggiornare le informazioni.
- **Area stampa**. Pubblica risorse con descrizione e allega un PDF fino a 600 KB oppure usa un link HTTPS. I PDF appena caricati sono riservati alla Redazione fino alla pubblicazione.
- **Programmazione**. Dopo la prima pubblicazione puoi scegliere data e ora per una nuova scheda. Puoi annullare la programmazione e conservare la bozza. La funzione Firebase pubblica solo le schede in scadenza. La prova locale salva la programmazione senza eseguirla.
- **Cronologia**. Apri una delle ultime otto versioni precedenti come bozza. Il pubblico vedrà il ripristino quando premerai di nuovo **Pubblica sul sito**.
- **Anteprima bozza** apre la pagina in redazione. **Salva bozza** conserva le modifiche per gli editor. **Pubblica sul sito** aggiorna le voci contrassegnate come visibili.

La configurazione del browser in **cms-config.js** contiene gli identificativi della Web App Firebase. Il sito usa un documento per la pubblicazione e conserva le foto ottimizzate separatamente. La pubblicazione rende accessibili le foto incluse nei contenuti visibili. Pubblica le regole aggiornate prima di distribuire questa versione del sito, anche se la redazione precedente è già attiva.

## Netlify, Google e condivisione

La cartella **dist** contiene le pagine e le risorse statiche. Verifica che il modulo **contatto** sia visibile in **Forms** e invia una prova dal sito ospitato. Le notifiche del modulo si configurano in **Forms → Submission notifications**.

## Attiva il caricamento video online

I video sono salvati in **Cloud Storage for Firebase**. L’elenco dei video pubblicati resta in Firestore. Ogni video si carica nel lettore quando uno spettatore preme **Riproduci**. L’anteprima locale conserva i video di prova nel browser.

1. Nel progetto Firebase **artenauta-teatro**, apri **Storage → Inizia** e configura il bucket predefinito. Il sito usa `artenauta-teatro.firebasestorage.app` come indicato in **cms-config.js**. Scegli la località del bucket in base a dove vuoi conservare i file. Il piano Blaze è richiesto per Cloud Storage.
2. Dalla cartella **artenauta-teatro-booking**, applica CORS agli indirizzi del sito. Serve per riprodurre le bozze nel pannello autenticato.

       gcloud.cmd storage buckets update gs://artenauta-teatro.firebasestorage.app --cors-file=storage-cors.json --project artenauta-teatro

3. Pubblica le regole e la funzione editoriale. Alla prima configurazione Firebase può chiedere di autorizzare il collegamento tra Storage e Firestore usato dalle regole.

       firebase.cmd deploy --only "firestore:rules,storage,functions:publishEditorialSchedule" --project artenauta-teatro

4. Distribuisci il sito istituzionale su Netlify. In **Redazione → Video**, carica un video di prova, completa titolo e descrizione e usa **Riproduci anteprima**. Dopo la pubblicazione, apri **Video** dal sito e avvia il lettore.

I video restano associati alle revisioni per consentire il ripristino dalla cronologia. Per gestire lo spazio, conserva fuori dal sito gli originali e verifica prima di cancellare un file dal bucket che nessuna versione debba più utilizzarlo.

- [Configurazione Cloud Storage per Firebase](https://firebase.google.com/docs/storage/web/start)
- [Anteprima autenticata e CORS](https://firebase.google.com/docs/storage/web/download-files)
- [Regole Storage con verifica Firestore](https://firebase.google.com/docs/storage/security/rules-conditions#enhance_with_firestore)

Sul dominio definitivo controlla **https://artenautateatro.it/sitemap.xml** e invia la sitemap in Google Search Console. La copertina per la condivisione è **media/social-preview.jpg**.

