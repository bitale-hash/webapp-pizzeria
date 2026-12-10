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

  **NON MODIFICARE I DATI QUESTI PROFILI**

   PROFILI CLIENTE
   1) Continua con Google   -> Giulia Verdi (Google)

   (Cliente Giulia)
   1) Continua con email -> giulia3@test.com            password:Cliente1
   2) Continua con telefono ->   +393408991111

  PROFILO PIZZAIOLO (Pizzaioli Emanuele e Mario)
  1) Continua con email ->     email: emanuele@test.com   password:Pizzailo1
  2) Continua con telefono -> telefono:+393408992222   +   Codice OTP 

  1) Continua con email ->     email: mario@test.com   password:Pizzaiolo1
  2) Continua con telefono -> telefono:+393408993333   +   Codice OTP  

  PROFILO GESTORE (Gestore Luigi)
  1) Continua con email ->     email: luigi@test.com   password:Gestore1
  2) Continua con telefono -> telefono:+393408994444    +   Codice OTP  

  PROFILO CORRIERE (Corriere Antonio)
  1) Continua con email ->     email: antonio@test.com   password:Corriere1
  2) Continua con telefono -> telefono:+3934089955555   +   Codice OTP  
  
  PROFILO CAMERIERE (Cameriere Giuseppe)
  1) Continua con email ->     email: giuseppe@test.com   password:Cameriere1
  2) Continua con telefono -> telefono:+393408996666    +   Codice OTP  

 PROFILO ADMIN  (Admin Pizzeria (bitontiale@gmail.com))
  1) Continua con email ->     email: bitontiale@gmail.com   password:Alessandro1
  2) Continua con telefono -> telefono:+393330000000    +   Codice OTP


   ## 🛠️ Requisiti di Sistema
  Assicurati di avere installato sul tuo computer:
  - [Node.js](https://nodejs.org/) (versione LTS consigliata)
  - Un package manager compatibile come `npm`



## ✨ FUNZIONALITA' PRINCIPALI (Features)

La piattaforma è un ecosistema gestionale completo per ristoranti e pizzerie, strutturato in moduli specializzati per ogni ruolo operativo:

### 👥 1. Sistema Multi-Ruolo & Sviluppo
* **Profili Dedicati:** Accesso profilato per Cliente, Pizzaiolo, Corriere (Rider), Cameriere, Gestore e Admin.
* **Dev Bar Integrata:** Barra di controllo rapido per il cambio istantaneo dei ruoli e dei contesti di navigazione durante i test e lo sviluppo.
* **Controlli di Convalida Globale:** Sistemi di sicurezza e validazione integrati attivati automaticamente a ogni invio ordine da qualsiasi profilo.

### 🛒 2. Area Clienti, Carrello & Vetrina
* **Gestione Carrello Intelligente:** Calcolo automatico e dinamico degli orari di ritiro disponibili al momento dell'ordine (accessibile da profilo cliente, gestore o cameriere).
* **Pagina "I Miei Ordini":** Sezione dedicata nel profilo cliente per monitorare in tempo reale lo stato degli ordini effettuati.
* **Pagina "Chi Siamo":** Vetrina pubblica personalizzabile direttamente dal pannello di controllo dell'amministratore.

### 🍳 3. KDS Cucina & Reparti di Produzione ( Pizzaiolo/ Admin)
* **Reparti di Produzione Configurabili:** Creazione e gestione dei reparti associando parametri di tempo e capacità al ciclo di produzione (es. 10 pizze ogni quarto d'ora).
* **Flusso Ordini in Tempo Reale:** Gestione visiva delle comande con transizioni di stato (`In Attesa` ➔ `In Preparazione` ➔ `Nel Forno` ➔ `Pronto`).
* **Smistamento Automatico:** Filtraggio e assegnazione automatica degli ordini agli schermi KDS dei reparti competenti.

### 📍 4. Sala e Consegne (Camerieri & Corrieri)
* **Dashboard Sala (Camerieri):** Gestione dei tavoli e inserimento di nuove ordinazioni. Gli ordini inseriti dal cameriere vengono registrati come non pagati, a differenza di quelli online (Cliente) o da cassa (Gestore) che risultano già pagati.
* **Dashboard Rider (Corrieri):** Selezione multipla degli ordini pronti da consegnare e attivazione della navigazione automatica con calcolo del percorso ottimale per le consegne in sequenza e il rientro in pizzeria.

### 📊 5. Dashboard Amministrativa & Gestione Avanzata (Admin)
* **CRUD Categorie, Prodotti e Ingredienti:** Creazione, modifica, visualizzazione ed eliminazione completa di categorie del menu, prodotti e ingredienti.
* **Gestione Avanzata Consolidata:** Modulo unificato che raggruppa **Riepilogo Finanziario & Margini** (`FinancialSummary`), **Top Prodotti Più Venduti** (`SalesTopList`), **Calendario Orari & Chiusure Straordinarie** (`CalendarManager`) e **Gestione Ingredienti per Categoria** (`CategoryIngredientManager`).
* **Ordinamento Dinamico del Menu:** Riordino libero di categorie e prodotti per definire la struttura del menu in tempo reale.
* **Anagrafica Ingredienti & Allergeni:** Assegnazione dei prezzi al kg agli ingredienti, segnalazione di allergeni e calcolo automatico dei costi di produzione.

### ⚙️ 6. Configurazioni di Sistema & Calendario (Admin)
* **Tipi di Ritiro e Servizio:** Abilitazione o disabilitazione modulare dei canali di vendita (ritiro alla cassa, servizio al tavolo, asporto e consegna a domicilio).
* **Calendario Orari & Chiusure Straordinarie:** Gestione visiva del calendario settimanale e pianificazione di giorni di chiusura, ferie o aperture straordinarie dell'attività.

### 💰 7. Gestione Operativa, Cassa, Gestione Ingredienti & Finanze (Gestore & Admin)
* **Open Tab:** Gestione dei conti aperti al tavolo e dei pagamenti parziali.
* **Gestione Ingredienti & Consumo:** Monitoraggio dettagliato del consumo ingredienti (base + extra), con grammature differenziate per categoria (es. grammatura dedicata per pizze rispetto a panini o fritti).
* **Controllo Scorte e Blocco Automatico:** Segnalazione di un ingrediente come esaurito con blocco automatico e immediato di tutti i prodotti del menu che lo contengono.
* **Report e Analisi Finanziarie:** Calcolo in tempo reale di incassi, costi stimati degli ingredienti e utile netto.



##  AUTORE E CONTATTI

Nome e cognome:      Alessandro Bitonti
email:               bitontiale@gmail.com
numero telefono:     3408997262 
Portfolio / GitHub:  https://github.com/bitale-hash/webapp-pizzeria

##  AUTORE E CONTATTI