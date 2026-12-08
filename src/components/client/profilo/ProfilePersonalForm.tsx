//src/components/client/profilo/ProfilePersonalForm.tsx
"use client";

import React from "react";
import ChangePasswordCard from "../../../components/admin/dati-proprietario/ChangePasswordCard";
import styles from "../../../app/client/profilo/page.module.css";

interface ProfilePersonalFormProps {
  name: string;
  email: string;
  phone: string;
  saving: boolean;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function ProfilePersonalForm({
  name,
  email,
  phone,
  saving,
  onNameChange,
  onEmailChange,
  onPhoneChange,
  onSubmit,
}: ProfilePersonalFormProps) {
  return (
    <section className="section m-0">
      <h2 className="sectionTitle">Dati personali</h2>

      <form onSubmit={onSubmit} className="form">
        <div>
          <label htmlFor="profile-name" className="label">
            Nome e cognome
          </label>
          <input
            id="profile-name"
            type="text"
            autoComplete="name"
            className="input"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            required
          />
        </div>

        <div>
          <label htmlFor="profile-email" className="label">
            Email
          </label>
          <input
            id="profile-email"
            type="email"
            autoComplete="email"
            className="input"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            required
          />
        </div>

        <div>
          <label htmlFor="profile-phone" className="label">
            Telefono
          </label>
          <input
            id="profile-phone"
            type="tel"
            autoComplete="tel"
            className="input"
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            placeholder="Es. +39 333 1234567"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          aria-busy={saving}
          className="submitButton"
        >
          {saving ? "Salvataggio..." : "Salva modifiche"}
        </button>
      </form>

      <div className={styles.securityCardWrapper}>
        <ChangePasswordCard
          userEmail={email}
          heading="Sicurezza & Password"
          description="Aggiorna la password del tuo account cliente."
        />
      </div>
    </section>
  );
}