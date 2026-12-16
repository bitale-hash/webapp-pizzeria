// components/admin/AdminAssistant.tsx
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { usePizzeria } from '../../context/PizzeriaContext';
import styles from './AdminAssistant.module.css';

interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
}

export default function AdminAssistant() {
  const { departments, categories, menu } = usePizzeria();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'ai',
      text: 'Ciao! Sono il tuo assistente IA per la gestione della pizzeria. Posso aiutarti su menu, reparti, staff, sconti & coupon, dati proprietario, bilancio, top vendite, calendario e impostazioni.',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) scrollToBottom();
  }, [messages, isOpen]);

  const buildReply = (rawText: string): string => {
    const lower = rawText.toLowerCase();

    if (
      lower.includes('grammatur') ||
      (lower.includes('ingrediente') && lower.includes('categoria'))
    ) {
      return `⚖️ **Gestione Grammature Categorie (/admin/gestione-avanzata):**\n\nSeleziona una categoria con gestione ingredienti attiva, imposta le grammature/quantità per ciascun ingrediente e salva con **Salva Modifiche** per mantenere allineati i costi stimati di ricetta.`;
    }

    if (lower.includes('menu') || lower.includes('prodotto') || lower.includes('categoria')) {
      return `📦 **Gestione Menu e Categorie (${categories.length} categorie, ${menu.length} prodotti):**\n\nOgni prodotto appartiene a una categoria e **ogni categoria deve essere collegata a un reparto di produzione** (es. Pizze, Friggitoria, Bevande). Questo legame permette al KDS di smistare automaticamente le comande sugli schermi corretti.`;
    }

    if (lower.includes('reparto') || lower.includes('reparti') || lower.includes('forno')) {
      return `🏭 **Reparti di Produzione (${departments.length} registrati):**\n\n**Reparti Ciclici (es. Pizze):** Usano capienza e cicli di cottura per calcolare i flussi e smistare gli ordini.\n**Reparti a Tempo Fisso (es. Bevande/Dolci):** Applicano un tempo standard di preparazione predefinito.`;
    }

    if (
      lower.includes('staff') ||
      lower.includes('cameriere') ||
      lower.includes('pizzaiolo') ||
      lower.includes('corriere')
    ) {
      return `👥 **Gestione Staff (/admin/staff):**\n\nPuoi creare nuovi profili operativi (con ruolo, email, telefono e password di almeno 6 caratteri), modificare dati o ruolo e reimpostare la password.\nL'eliminazione richiede **Conferma** esplicita.`;
    }

    if (lower.includes('coupon') || lower.includes('fedelt') || lower.includes('re-engagement')) {
      return `🎟️ **Coupon & Fedeltà (/admin/PromoEFedelta):**\n\nPuoi creare modelli in euro (con preset 2€, 3€, 5€, 10€, 15€, spesa minima e giorni di validità) su tre canali:\n- **Mini-Market Punti:** riscattabili con i punti fedeltà accumulati.\n- **Re-engagement:** invio automatico o manuale (**Esegui Re-engagement ora**) dopo X giorni di inattività, con cooldown anti-abuso.\n- **Promo / Evento:** assegnazione massiva ai clienti tramite **Invia a tutti**.\n\nNel carrello il cliente può applicare un solo coupon in euro per ordine.`;
    }

    if (lower.includes('promo') || lower.includes('scont')) {
      return `🏷️ **Sconti Prodotti & Coupon (/admin/PromoEFedelta):**\n\n- **Sconti Prodotti (%):** sconti dall'1% al 90% (preset 10%-30%) su **Categorie**, **Prodotti** (con filtro e selezione multipla) o **Tutto il Menu**, filtrabili per giorni e data di scadenza; in caso di sovrapposizione vince la percentuale più alta.\n- **Coupon & Fedeltà (€):** buoni in euro per Mini-Market Punti, Re-engagement o Promo/Evento (massimo uno per ordine nel carrello).`;
    }

    if (
      lower.includes('proprietar') ||
      lower.includes('partita iva') ||
      lower.includes('pec') ||
      lower.includes('password') ||
      lower.includes('fiscal') ||
      lower.includes('sdi')
    ) {
      return `🧾 **Dati Proprietario & Sicurezza (/admin/owner-profile):**\n\nPermette di creare (**POST**) o aggiornare (**PATCH**) il profilo in tre blocchi:\n- **Titolare & Attività:** nome, cognome, ragione sociale e telefono amministrativo.\n- **Dati Fiscali & Fatturazione:** Partita IVA, Codice Fiscale, email amministrativa, PEC e Codice SDI.\n- **Sede Fiscale:** indirizzo, città, CAP e provincia, con ripristino campi o eliminazione tramite modale.\nInclude anche **Credenziali di Accesso & Sicurezza** per cambiare la password admin.`;
    }

    if (
      lower.includes('bilancio') ||
      lower.includes('incasso') ||
      lower.includes('margine') ||
      lower.includes('utile') ||
      lower.includes('vendut') ||
      lower.includes('classifica') ||
      lower.includes('calendario') ||
      lower.includes('avanzat')
    ) {
      return `📊 **Gestione Avanzata (/admin/gestione-avanzata):**\n\n- **Riepilogo Finanziario & Margini:** mostra incasso totale, costi stimati degli ingredienti e utile netto stimato per il periodo selezionato.\n- **Top Prodotti Più Venduti:** classifica dei prodotti con pezzi venduti e ricavo generato per periodo.\n- **Gestione Grammature Categorie:** configurazione ingredienti per categoria.\n- **Calendario Aperture & Chiusure:** navigazione mensile con stato Aperto/Chiuso, turni Pranzo/Cena, motivazioni e modale di modifica giorno.`;
    }

    if (lower.includes('orari') || lower.includes('cancellati') || lower.includes('database')) {
      return `⏰ **Impostazioni di Sistema e Database (/admin/settings):**\n\nPermette di configurare i turni settimanali, i tipi di ritiro/servizio e i giorni di conservazione per la pulizia automatica degli ordini completati.`;
    }

    if (lower.includes('chi siamo') || lower.includes('pagina') || lower.includes('vetrina')) {
      return `🎨 **Personalizzazione "Chi Siamo" (/admin/chi-siamo):**\n\nPermette di aggiornare testi di presentazione, box prenotazioni, recapiti del locale, link social e immagini/logo del footer visibili ai clienti.`;
    }

    return 'Posso aiutarti con **Menu & Reparti**, **Gestione Staff**, **Sconti (%) & Coupon (€)**, **Dati Proprietario & Sicurezza**, **Gestione Avanzata (Bilancio, Top Vendite, Grammature, Calendario)**, **Impostazioni** o **Chi Siamo**. Seleziona un chip o scrivimi cosa vuoi configurare.';
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text) return;

    const userMsg: Message = { id: Date.now().toString(), sender: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setLoading(true);

    setTimeout(() => {
      const aiMsg: Message = {
        id: `${Date.now() + 1}`,
        sender: 'ai',
        text: buildReply(text),
      };
      setMessages((prev) => [...prev, aiMsg]);
      setLoading(false);
    }, 350);
  };

  return (
    <div className={styles.assistantContainer}>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className={`flex items-center gap-2 font-bold ${styles.floatingBtn}`}
        >
          🤖 Assistente Admin
        </button>
      )}

      {isOpen && (
        <div className={`flex-col ${styles.chatWindow}`}>
          <div className={`flex-between ${styles.chatHeader}`}>
            <h3 className={`m-0 ${styles.chatTitle}`}>🤖 Smart Configurator</h3>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className={styles.closeBtn}
            >
              ✕
            </button>
          </div>

          <div className={`flex-col flex-grow gap-3 ${styles.messagesContainer}`}>
            {messages.map((m) => (
              <div
                key={m.id}
                className={`${styles.message} ${
                  m.sender === 'user' ? styles.userMessage : styles.aiMessage
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && (
              <div className={styles.loadingText}>L&apos;assistente sta scrivendo...</div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className={`flex gap-2 ${styles.suggestionsContainer}`}>
            <button
              type="button"
              onClick={() => handleSendMessage('Come gestisco il menu e le categorie?')}
              className={styles.suggestionChip}
            >
              🍕 Menu &amp; Prodotti
            </button>
            <button
              type="button"
              onClick={() => handleSendMessage('Come funzionano coupon, re-engagement e sconti?')}
              className={styles.suggestionChip}
            >
              🎟️ Coupon &amp; Promo
            </button>
            <button
              type="button"
              onClick={() => handleSendMessage('Come funzionano bilancio, top vendite e calendario?')}
              className={styles.suggestionChip}
            >
              📊 Gestione Avanzata
            </button>
          </div>

          <div className={`flex gap-2 ${styles.inputContainer}`}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleSendMessage()}
              placeholder="Chiedi supporto sulla gestione..."
              className={`input flex-grow ${styles.inputCompact}`}
            />
            <button
              type="button"
              onClick={() => void handleSendMessage()}
              className={`font-bold ${styles.sendBtn}`}
            >
              ➤
            </button>
          </div>
        </div>
      )}
    </div>
  );
}