//src/components/admin/dati-proprietario/OwnerProfileFormCard.tsx

"use client";

import React, { useId } from "react";
import type {
  OwnerProfile,
  OwnerProfileFormState,
} from "../../../hooks/useOwnerProfile";
import styles from "../../../app/admin/owner-profile/page.module.css";

interface OwnerProfileFormCardProps {
  profile: OwnerProfile | null;
  form: OwnerProfileFormState;
  submitting: boolean;
  deleting: boolean;
  onFieldChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onReset: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function OwnerProfileFormCard({
  profile,
  form,
  submitting,
  deleting,
  onFieldChange,
  onReset,
  onSubmit,
}: OwnerProfileFormCardProps) {
  const firstNameId = useId();
  const lastNameId = useId();
  const businessNameId = useId();
  const phoneId = useId();
  const vatNumberId = useId();
  const fiscalCodeId = useId();
  const emailId = useId();
  const pecId = useId();
  const sdiCodeId = useId();
  const addressId = useId();
  const cityId = useId();
  const postalCodeId = useId();
  const provinceId = useId();

  const isBusy = submitting || deleting;
  const submitLabel = submitting
    ? "Salvataggio in corso..."
    : profile
      ? "Salva modifiche (PATCH)"
      : "Crea profilo (POST)";

  return (
    <section className={`section ${styles.formSection}`}>
      <h2 className="sectionTitle">
        {profile ? "Modifica Profilo Proprietario" : "Crea Profilo Proprietario"}
      </h2>

      <form onSubmit={onSubmit} className={`form ${styles.formGrid}`}>
        <div className={styles.groupBox}>
          <h3 className={styles.groupTitle}>Titolare &amp; Attività</h3>
          <div className={styles.twoCol}>
            <div>
              <label htmlFor={firstNameId} className="label">
                Nome titolare *
              </label>
              <input
                id={firstNameId}
                name="firstName"
                type="text"
                required
                disabled={isBusy}
                value={form.firstName}
                onChange={onFieldChange}
                placeholder="Es. Mario"
                className="input"
              />
            </div>

            <div>
              <label htmlFor={lastNameId} className="label">
                Cognome titolare *
              </label>
              <input
                id={lastNameId}
                name="lastName"
                type="text"
                required
                disabled={isBusy}
                value={form.lastName}
                onChange={onFieldChange}
                placeholder="Es. Rossi"
                className="input"
              />
            </div>
          </div>

          <div className={styles.twoCol}>
            <div>
              <label htmlFor={businessNameId} className="label">
                Ragione sociale *
              </label>
              <input
                id={businessNameId}
                name="businessName"
                type="text"
                required
                disabled={isBusy}
                value={form.businessName}
                onChange={onFieldChange}
                placeholder="Es. Pizzeria Da Mario S.r.l."
                className="input"
              />
            </div>

            <div>
              <label htmlFor={phoneId} className="label">
                Telefono amministrativo
              </label>
              <input
                id={phoneId}
                name="phone"
                type="tel"
                disabled={isBusy}
                value={form.phone}
                onChange={onFieldChange}
                placeholder="Es. +39 0833 000000"
                className="input"
              />
            </div>
          </div>
        </div>

        <div className={styles.groupBox}>
          <h3 className={styles.groupTitle}>Dati Fiscali &amp; Fatturazione</h3>
          <div className={styles.twoCol}>
            <div>
              <label htmlFor={vatNumberId} className="label">
                Partita IVA
              </label>
              <input
                id={vatNumberId}
                name="vatNumber"
                type="text"
                maxLength={16}
                disabled={isBusy}
                value={form.vatNumber}
                onChange={onFieldChange}
                placeholder="Es. IT01234567890"
                className="input"
              />
            </div>

            <div>
              <label htmlFor={fiscalCodeId} className="label">
                Codice Fiscale
              </label>
              <input
                id={fiscalCodeId}
                name="fiscalCode"
                type="text"
                maxLength={16}
                disabled={isBusy}
                value={form.fiscalCode}
                onChange={onFieldChange}
                placeholder="Es. RSSMRA80A01L219K"
                className="input"
              />
            </div>
          </div>

          <div className={styles.threeCol}>
            <div>
              <label htmlFor={emailId} className="label">
                Email amministrativa
              </label>
              <input
                id={emailId}
                name="email"
                type="email"
                disabled={isBusy}
                value={form.email}
                onChange={onFieldChange}
                placeholder="admin@esempio.it"
                className="input"
              />
            </div>

            <div>
              <label htmlFor={pecId} className="label">
                PEC
              </label>
              <input
                id={pecId}
                name="pec"
                type="email"
                disabled={isBusy}
                value={form.pec}
                onChange={onFieldChange}
                placeholder="amministrazione@pec.it"
                className="input"
              />
            </div>

            <div>
              <label htmlFor={sdiCodeId} className="label">
                Codice SDI
              </label>
              <input
                id={sdiCodeId}
                name="sdiCode"
                type="text"
                maxLength={7}
                disabled={isBusy}
                value={form.sdiCode}
                onChange={onFieldChange}
                placeholder="Es. 0000000"
                className="input"
              />
            </div>
          </div>
        </div>

        <div className={styles.groupBox}>
          <h3 className={styles.groupTitle}>Sede Fiscale</h3>
          <div className={styles.addressAndCityRow}>
            <div>
              <label htmlFor={addressId} className="label">
                Indirizzo
              </label>
              <input
                id={addressId}
                name="address"
                type="text"
                disabled={isBusy}
                value={form.address}
                onChange={onFieldChange}
                placeholder="Es. Via Roma, 10"
                className="input"
              />
            </div>

            <div>
              <label htmlFor={cityId} className="label">
                Città
              </label>
              <input
                id={cityId}
                name="city"
                type="text"
                disabled={isBusy}
                value={form.city}
                onChange={onFieldChange}
                placeholder="Es. Taviano"
                className="input"
              />
            </div>

            <div className={styles.capProvincePair}>
              <div className={styles.shortField}>
                <label htmlFor={postalCodeId} className="label">
                  CAP
                </label>
                <input
                  id={postalCodeId}
                  name="postalCode"
                  type="text"
                  maxLength={5}
                  disabled={isBusy}
                  value={form.postalCode}
                  onChange={onFieldChange}
                  placeholder="Es. 73057"
                  className="input"
                />
              </div>

              <div className={styles.shortField}>
                <label htmlFor={provinceId} className="label">
                  Provincia
                </label>
                <input
                  id={provinceId}
                  name="province"
                  type="text"
                  maxLength={2}
                  disabled={isBusy}
                  value={form.province}
                  onChange={onFieldChange}
                  placeholder="Es. LE"
                  className="input"
                />
              </div>
            </div>
          </div>
        </div>

        <div className={`flex gap-3 flex-wrap ${styles.actionsRow}`}>
          <button
            type="submit"
            disabled={isBusy}
            aria-busy={submitting}
            className={`button ${styles.submitBtn}`}
          >
            {submitLabel}
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={isBusy}
            className={`buttonToggle ${styles.resetBtn}`}
          >
            Ripristina campi
          </button>
        </div>
      </form>
    </section>
  );
}