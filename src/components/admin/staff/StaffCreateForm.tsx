//src/components/admin/staff/StaffCreateForm.tsx

"use client";

import React, { useId } from "react";
import styles from "../../../app/admin/staff/staff.module.css";
import { ROLE_LABELS, type StaffRole } from "../../../hooks/useAdminStaff";

const ROLE_OPTIONS = Object.entries(ROLE_LABELS) as Array<[StaffRole, string]>;
const MIN_PASSWORD_LENGTH = 6;

interface StaffCreateFormProps {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: StaffRole;
  submitting: boolean;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onRoleChange: (value: StaffRole) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function StaffCreateForm({
  name,
  email,
  phone,
  password,
  role,
  submitting,
  onNameChange,
  onEmailChange,
  onPhoneChange,
  onPasswordChange,
  onRoleChange,
  onSubmit,
}: StaffCreateFormProps) {
  const nameId = useId();
  const roleId = useId();
  const emailId = useId();
  const phoneId = useId();
  const passwordId = useId();

  const isFormValid =
    name.trim().length > 0 &&
    email.trim().length > 0 &&
    password.length >= MIN_PASSWORD_LENGTH;

  return (
    <section className="section">
      <h2 className="sectionTitle">Nuovo Membro Staff</h2>
      <form onSubmit={onSubmit} className={styles.formGrid}>
        <div>
          <label htmlFor={nameId} className="label">
            Nome e Cognome *
          </label>
          <input
            id={nameId}
            type="text"
            className="input"
            placeholder="Es. Mario Rossi"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div>
          <label htmlFor={roleId} className="label">
            Ruolo *
          </label>
          <select
            id={roleId}
            className="select"
            value={role}
            onChange={(e) => onRoleChange(e.target.value as StaffRole)}
            disabled={submitting}
          >
            {ROLE_OPTIONS.map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={emailId} className="label">
            Email *
          </label>
          <input
            id={emailId}
            type="email"
            autoComplete="email"
            className="input"
            placeholder="staff@pizzeria.it"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div>
          <label htmlFor={phoneId} className="label">
            Telefono
          </label>
          <input
            id={phoneId}
            type="tel"
            autoComplete="tel"
            className="input"
            placeholder="+39 333 0000000"
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div>
          <label htmlFor={passwordId} className="label">
            Password (min. 6 caratteri) *
          </label>
          <input
            id={passwordId}
            type="password"
            autoComplete="new-password"
            className="input"
            placeholder="••••••••"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            minLength={MIN_PASSWORD_LENGTH}
            disabled={submitting}
            required
          />
        </div>

        <div>
          <button
            type="submit"
            className="submitButton"
            disabled={submitting || !isFormValid}
            aria-busy={submitting}
          >
            {submitting ? "Creazione..." : "Crea Profilo"}
          </button>
        </div>
      </form>
    </section>
  );
}