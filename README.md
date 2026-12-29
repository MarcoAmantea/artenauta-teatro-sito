# Artenauta Teatro

Il sito istituzionale e la biglietteria sono due progetti diversi. Il sito ha pagine per rassegna, laboratori, storia, staff, progetti, notizie, rassegna stampa, galleria, contatti, video e guide al Diana. L’icona della lente apre la ricerca nelle pagine e nei contenuti pubblicati.

## Anteprima dal computer

Dal terminale di questa cartella esegui:

    node build.mjs
    node anteprima.mjs

Apri http://127.0.0.1:5482/ per vedere i contenuti già pubblicati in Firebase. Apri http://127.0.0.1:5482/redazione.html per lavorare su una copia locale. Il pulsante **Pubblica nell’anteprima** aggiorna la copia in quello stesso browser. Usa **Apri la prova locale** per vederla e **Apri il sito** per tornare ai contenuti pubblicati.

Il comando di build rigenera le pagine HTML da **pagine.mjs** e dai frammenti **edizione.html**, **corsi.html**, **team.html**, **progetti.html** e **modulo.html**. La sitemap viene rigenerata insieme al sito. Le immagini fisse usano la cartella **media** e **foto.js**.

## Redazione online

1. Nel progetto Firebase **artenauta-teatro** controlla in Firestore → Regole che le regole pubblicate corrispondano al file del progetto biglietteria. Se ci sono modifiche pubblicate soltanto dalla console, integrale prima del deploy. Il file **firestore.rules** nella cartella **artenauta-teatro-booking** contiene le regole di **editoriale**, **editorialPages**, **editorialMedia** e **editorialDocuments**.
2. Dalla cartella **artenauta-teatro-booking** aggiorna prima le regole e le due funzioni che leggono l’archivio. Attendi che il deploy termini prima di aggiornare Netlify. La funzione di pubblicazione programmata gestisce anche attività della biglietteria.

       firebase.cmd deploy --only "firestore:rules,functions:scheduledMaintenance,functions:cleanupEditorialFiles" --project artenauta-teatro

3. In Firebase Authentication controlla i domini autorizzati e aggiungi **artenautateatro.it** e il sottodominio Netlify usato per il collaudo.
4. Per il primo accesso puoi usare un account con ruolo Firebase **admin**. Per un redattore crea un account personale e assegna il custom claim **siteEditor: true** con la stessa procedura Firebase utilizzata per il ruolo admin. I redattori con questo solo ruolo possono gestire il sito istituzionale. Per abilitare anche **Libera spazio** servono entrambi i permessi `siteEditor: true` ed `editorialAdmin: true`. Il ruolo `admin` comprende anche la biglietteria. Dopo una modifica dei permessi, esci e accedi di nuovo alla redazione.
5. Distribuisci il repository **artenauta-teatro-sito** sul progetto istituzionale Netlify. La configurazione usa **node build.mjs**, pubblica **dist**. Apri **/redazione.html** sul dominio e verifica il login.

### Archivio a pagine

Le versioni precedenti restano leggibili. Al primo salvataggio il sito suddivide automaticamente le raccolte grandi in pagine da massimo 36 schede. Le pagine sono verificate prima di ricomporre i dati. Un controllo della revisione impedisce a una sessione obsoleta di sostituire le modifiche di altri redattori. Il sito pubblico cambia alla pubblicazione. Non cancellare i documenti originali o le pagine a mano.

L’archivio supporta fino a 5.000 schede complessive e 8.000 immagini distinte pubblicate. Restano limiti per le dimensioni dell’indice e per le schede programmate contemporaneamente. Il pannello blocca i salvataggi fuori limite. Le notizie, le rassegne stampa, i video, gli album, le foto singole e le produzioni vengono caricati progressivamente sul sito. La redazione ricompone le schede all’accesso per consentire le modifiche e mostra 30 voci per volta.

La home usa i riepiloghi e i link diretti caricano solo le pagine corrispondenti. La ricerca nelle pagine successive richiede un clic. Le pagine identiche vengono riutilizzate. Le pagine superate restano private e possono occupare spazio. Il comando **Libera spazio** riguarda gli allegati e verifica anche i riferimenti delle pagine archiviate. L’uso di Firestore dipende dalle letture, dalle scritture e dai dati conservati.

### Contenuti

- **Foto delle pagine**. Scegli la pagina e carica, sostituisci o rimuovi la foto in primo piano. Regola l’inquadratura nelle due anteprime, una per desktop e una per telefono. Ogni nuovo caricamento genera due misure WebP. La funzione `publishEditorialSchedule` aggiornata mantiene entrambe le versioni pubbliche quando esce un contenuto programmato.
- **Archivio spettacoli**. Crea una scheda con titolo, descrizione, data, regia, cast e crediti. Puoi caricare foto di scena e collegare un video YouTube o Vimeo. Attiva la visibilità e pubblica la scheda.
- **Prossimo al Diana**. La Home consulta le date future pubbliche nella stessa collection `spettacoli` della biglietteria. Il pulsante apre la replica tramite il suo ID.
- **Notizie e rassegna stampa**. Scrivi titolo e testo completo, inserisci la data, l’autore e una foto di copertina. Per la stampa puoi aggiungere la testata e fino a 50 foto o scansioni, da riordinare e ingrandire sulla pagina pubblica. Il link alla fonte è facoltativo. La redazione genera l’indirizzo della pagina quando pubblichi. Puoi copiarlo con **Copia indirizzo**.
- **Notizia in evidenza**. Seleziona **Metti in evidenza fra le notizie in home** per mostrare la notizia al primo posto. Alla scadenza facoltativa torna in ordine cronologico.
- **Foto singole e album**. Le foto singole finiscono direttamente in Galleria. Per un album, carica fino a 50 foto insieme o in più riprese. Puoi riordinarle, descriverle e selezionare la copertina. L’album ha una propria pagina con foto ingrandibili.
- **Staff**. Seleziona una persona e carica il ritratto per sostituire l’immagine generica. Puoi aggiornare anche nome, ruolo e biografia.
- **Sezioni e menu**. Puoi inserire una sezione nella home e aggiungere il link alla sua pagina nel menu **Altro**.
- **Video**. Scegli **Aggiungi un video**, incolla il link YouTube o Vimeo, inserisci il titolo e prova **Anteprima**. Puoi aggiungere una copertina e una descrizione. Seleziona **Mostra sul sito alla prossima pubblicazione** e poi **Pubblica sul sito**.
- **Guide al Diana**. Scegli dove inserire il contenuto, tra arrivo, biglietti, accessibilità, scuole, famiglie e gruppi. Puoi riordinare e aggiornare le informazioni.
- **Programmazione**. Dopo la prima pubblicazione puoi scegliere data e ora per una nuova scheda. Puoi annullare la programmazione e conservare la bozza. La funzione Firebase pubblica solo le schede in scadenza. La prova locale salva la programmazione senza eseguirla.
- **Cronologia**. Apri una delle ultime otto versioni precedenti come bozza. Il pubblico vedrà il ripristino quando premerai di nuovo **Pubblica sul sito**.
- **Anteprima bozza** apre la pagina in redazione. **Salva bozza** conserva le modifiche per gli editor. **Pubblica sul sito** aggiorna le voci contrassegnate come visibili.

La configurazione del browser in **cms-config.js** contiene gli identificativi della Web App Firebase. Il sito usa un documento per la pubblicazione e conserva le foto ottimizzate separatamente. La pubblicazione rende accessibili le foto incluse nei contenuti visibili. Dopo il passaggio alle pagine, riaprire eventuali schede della redazione rimaste aperte con il formato precedente.

## Netlify, Google e condivisione

La cartella **dist** contiene le pagine e le risorse statiche. Verifica che il modulo **contatto** sia visibile in **Forms** e invia una prova dal sito ospitato. Le notifiche del modulo si configurano in **Forms → Submission notifications**.

## Video e spazio in redazione

Su YouTube apri il singolo video e scegli **Condividi → Copia link**. Usa video pubblici o non in elenco con incorporamento consentito. Chiunque visiti la pagina pubblicata potrà vedere il link. Sono accettati anche Shorts, dirette e link Vimeo. Il lettore si carica al clic. Non serve una chiave API. I vecchi filmati restano disponibili e si possono sostituire incollando un link.

Per le programmazioni viene riutilizzata la funzione esistente `scheduledMaintenance`. Non occorre creare nuovi processi pianificati.

**Spazio in redazione** mostra i limiti dell’applicazione e avvisa dall’80%. Il totale dei file indicizzati è parziale e non misura traffico, fatturazione, copie storiche dei dati o quote Firebase. Le immagini vengono convertite in WebP. La redazione riconosce le copie identiche delle nuove foto tramite un indice privato, finché c’è spazio nella bozza.

**Gestisci file** controlla bozza, sito pubblicato e fino a otto versioni precedenti. Permette di riusare le immagini e di esportare l’elenco dei riferimenti da verificare. I file mai registrati in una bozza o in una versione accessibile potrebbero mancare.

### Libera spazio

1. Salva la bozza. Chiedi agli altri redattori di salvare prima di procedere.
2. In **Panoramica → Libera spazio**, controlla le anteprime e seleziona i file che vuoi rimuovere.
3. Verifica la quantità indicata e scegli **Elimina definitivamente**. Puoi annullare fino alla conferma.

Online la pulizia è riservata agli amministratori della redazione e agli amministratori generali. La funzione verifica solo i file indicizzati nella bozza salvata, in gruppi di sei, e ignora quelli creati da meno di 24 ore. Scarta i riferimenti presenti nella bozza, nelle programmazioni, nelle pagine pubblicate e nelle otto versioni precedenti. Il controllo si ripete alla conferma. Se cambia la revisione, ricarica la redazione. Il server non può vedere il lavoro non ancora salvato su altri dispositivi.

Le dimensioni riguardano il contenuto dei file. Il recupero effettivo nella fatturazione può variare in base alla conservazione dei dati. I link YouTube e Vimeo non sono file eliminabili. La prova locale opera solo sui file del browser e permette di fare pratica anche con file appena creati.

Per i successivi aggiornamenti della sola funzione di pulizia usa il progetto **artenauta-teatro-booking**. Al primo passaggio all’archivio a pagine segui la procedura completa in **Redazione online**.

    firebase.cmd deploy --only functions:cleanupEditorialFiles --project artenauta-teatro

La funzione è manuale e non richiede modifiche alle regole. Il controllo e la cancellazione utilizzano le risorse del progetto Firebase. Verifica le quote disponibili prima del deploy e dell’uso.
