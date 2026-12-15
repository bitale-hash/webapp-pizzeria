// src/lib/mailer.ts
export interface PasswordResetEmailPayload {
  to: string;
  name: string;
  resetUrl: string;
}

export async function sendPasswordResetEmail({
  to,
  name,
  resetUrl,
}: PasswordResetEmailPayload): Promise<void> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const mailFrom =
    process.env.MAIL_FROM?.trim() || "Pizzeria <onboarding@resend.dev>";

  if (resendApiKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: mailFrom,
        to: [to],
        subject: "Reimposta la tua password",
        html: `
          <p>Ciao ${name || "utente"},</p>
          <p>Abbiamo ricevuto una richiesta per reimpostare la password del tuo account.</p>
          <p><a href="${resetUrl}">Clicca qui per scegliere una nuova password</a></p>
          <p>Il link scade tra 30 minuti. Se non hai richiesto tu il reset, ignora questa email.</p>
        `,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Errore invio email reset (${res.status}): ${body}`);
    }
    return;
  }

  // Fallback sviluppo / ambienti senza provider configurato
  if (process.env.NODE_ENV !== "test") {
    console.info(`[MAILER DEV] Reset password per ${to}: ${resetUrl}`);
  }
}