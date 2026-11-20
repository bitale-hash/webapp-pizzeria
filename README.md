# 🍕 PIZZERIA WEBAPP APPLICATION
  Piattaforma full-stack SaaS per la gestione completa e in tempo reale di pizzerie e ristoranti, strutturata con flussi operativi multi-ruolo avanzati (Cliente, Pizzaiolo, Cameriere, Corriere, Gestore, Admin), KDS per la cucina, controllo scorte con logica di magazzino automatica e ottimizzazione intelligente delle consegne a domicilio.

  ## ⚙️ TECNOLOGIE UTILIZZATE:
  Next.js · TypeScript · Prisma · SQLite · CSS Modules


  

  ## ⚙️ GUIDA ALL'ISTALLAZIONE E AVVIO
  Segui questi semplici passaggi per avviare il progetto in locale:

1. **Apri il tuo editor di codice** (es. *Visual Studio Code*).
2. **Apri il terminale integrato** assicurandoti di trovarti nella cartella principale del progetto (`webapp-pizzeria`).
3. **Esegui i comandi di installazione e avvio:**
   - cd webapp-pizzeria
   - npm install
   - npm run dev
   - (ctrl + left click) on the link :"http://localhost:3000"

   ## 🛠️ Requisiti di Sistema
  Assicurati di avere installato sul tuo computer:
  - [Node.js](https://nodejs.org/) (versione LTS consigliata)
  - Un package manager compatibile come `npm`



## 🚀 FUNZIONALITA' PRINCIPALI (FEATURES)

La piattaforma è un ecosistema gestionale completo e avanzato per ristoranti e pizzerie, strutturato in moduli specializzati per ogni ruolo operativo:

### 👥 1. Sistema Multi-Ruolo & Sviluppo
- **Profili Dedicati:** Accesso profilato e sicuro per *Cliente*, *Pizzaiolo*, *Corriere (Rider)*, *Cameriere*, *Gestore* e *Admin*.
- **Dev Bar Integrata:** Barra di controllo rapido per il cambio istantaneo dei ruoli e dei contesti di navigazione durante i test di sviluppo.
- **Controlli di Convalida Globale:** Sistemi di sicurezza e validazione integrati attivati automaticamente a ogni invio ordine (da qualsiasi profilo).

### 🛒 2. Area Clienti, Carrello & Vetrina
- **Gestione Carrello Intelligente:** Calcolo automatico e dinamico degli orari di ritiro disponibili al momento dell'ordine (accessibile da profilo cliente, gestore o cameriere).
- **Pagina "I Miei Ordini":** Sezione dedicata nel profilo cliente per monitorare in tempo reale lo stato degli ordini effettuati.
- **Pagina "Chi Siamo":** Vetrina pubblica personalizzabile direttamente dal pannello di controllo dell'amministratore.

### 🍳 3. KDS Cucina & Reparti di Produzione (Admin / Pizzaiolo)
- **Reparti di Produzione Configurabili (Admin):** Creazione e gestione dei reparti associando parametri di tempo e capacità al ciclo di produzione (es. *10 pizze ogni quarto d'ora*).
- **Flusso Ordini in Tempo Real:** Gestione visiva delle comande con transizioni di stato (*In Attesa* ➔ *In Preparazione* ➔ *Nel Forno* ➔ *Pronto*).
- **Smistamento Automatico:** Filtraggio e assegnazione automatica degli ordini agli schermi KDS dei reparti competenti.

### 📍 4. Sala e Consegne (Camerieri & Corrieri)
- **Dashboard Sala (Camerieri):** Gestione dei tavoli e inserimento di nuove ordinazioni. Gli ordini inseriti dal cameriere vengono registrati come **non pagati**, a differenza di quelli online (Client) o da cassa (Gestore) che risultano **già pagati**.
- **Dashboard Rider (Corrieri):** Selezione multipla di ordini pronti da consegnare e attivazione della **navigazione automatica**: un sistema intelligente calcola il percorso ottimale per consegnare tutti gli ordini in sequenza e gestire il rientro alla pizzeria.

### 📊 5. Dashboard Amministrativa & Gestione Menu (Admin)
- **Ordinamento Dinamico del Menu:** Possibilità di riordinare liberamente categorie e prodotti (spostandoli in alto o in basso) per definire l'alberatura del menu attuale.
- **Anagrafica Ingredienti & Allergeni:** Assegnazione di prezzi agli ingredienti, segnalazione di allergeni e calcolo della spesa sostenuta, i cui dati economici vengono trasmessi e visualizzati nel profilo del gestore.

### ⚙️ 6. Configurazioni di Sistema & Logistica (Admin & Gestore)
- **Tipi di Ritiro e Servizio:** Abilitazione o disabilitazione modulare dei canali di vendita (ritiro alla cassa, servizio al tavolo, asporto e consegna a domicilio).
- **Calendario Chiusure Straordinarie (Gestore):** Gestione visiva del calendario per pianificare giorni di chiusura, ferie o variazioni straordinarie dell'attività.

### 💰 7. Gestione Operativa, Cassa, Magazzino & Finanze (Gestore)
- **Open Tab:** Pagina dedicata alla gestione dei conti aperti e dei **pagamenti parziali**.
- **Controllo Scorte e Blocco Automatico:** Segnalazione di un ingrediente come esaurito con blocco automatico e in tempo reale di tutti i prodotti del menu che lo contengono.
- **Consumi Differenziati per Categoria:** Assegnazione di grammature e consumi specifici in base alla categoria (es. una porzione di patatine da 100g per le pizze e da 70g per i panini).
- **Report e Analisi Finanziarie:** Calcolo avanzato del consumo degli ingredienti, della spesa totale, dell'incasso totale e dell'utile netto di esercizio.



##  AUTORE E CONTATTI

Nome e cognome:      Alessandro Bitonti
email:               bitontiale@gmail.com
numero telefono:     3408997262 
Portfolio / GitHub:  https://github.com/bitale-hash/webapp-pizzeria