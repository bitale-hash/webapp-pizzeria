//components/admin/dati-proprietario/ChangePasswordCard

"use client";

import React, { useState } from "react";
import styles from "./ChangePasswordCard.module.css";

interface ChangePasswordCardProps {
  userEmail?: string | null;
  heading?: string;
  description?: string;
}

export default function ChangePasswordCard({
  userEmail,
  heading = "Credenziali di Accesso & Sicurezza",
  description = "Aggiorna la password del tuo account per mantenere l'accesso protetto.",
}: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length < 6) {
      setError("La nuova password deve avere almeno 6 caratteri.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("La nuova password e la conferma non coincidono.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.success) {
        setError(json?.error || "Impossibile aggiornare la password.");
        return;
      }

      setSuccess(json.message || "Password aggiornata con successo.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setError("Errore di rete durante il cambio password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className={styles.card}>
      <div className={styles.header}>
        <h3 className={styles.title}>{heading}</h3>
        <p className={styles.description}>{description}</p>
      </div>

      {userEmail && (
        <div className={styles.emailBox}>
          <span className="label">Email di accesso</span>
          <div className={styles.emailValue}>{userEmail}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.fieldsGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor="currentPassword" className="label">
              Password attuale *
            </label>
            <input
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="input"
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="newPassword" className="label">
              Nuova password *
            </label>
            <input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 6 caratteri"
              className="input"
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="confirmPassword" className="label">
              Conferma nuova password *
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ripeti nuova password"
              className="input"
            />
          </div>
        </div>

        {error && <p className={styles.errorText}>{error}</p>}
        {success && <p className={styles.successText}>{success}</p>}

        <div className={styles.actionsRow}>
          <button
            type="submit"
            disabled={submitting}
            className={`button ${styles.submitBtn}`}
          >
            {submitting ? "Aggiornamento..." : "Aggiorna password"}
          </button>
        </div>
      </form>
    </section>
  );
}