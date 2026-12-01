//app/admin/owner-profile/page
"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ChangePasswordCard from "../../../components/admin/dati-proprietario/ChangePasswordCard";
import styles from "./page.module.css";

type OwnerProfile = {
  id: string;
  firstName: string;
  lastName: string;
  businessName: string;
  vatNumber: string | null;
  fiscalCode: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  province: string | null;
  phone: string | null;
  email: string | null;
  pec: string | null;
  sdiCode: string | null;
  createdAt: string;
  updatedAt: string;
};

type FormState = {
  firstName: string;
  lastName: string;
  businessName: string;
  vatNumber: string;
  fiscalCode: string;
  address: string;
  city: string;
  postalCode: string;
  province: string;
  phone: string;
  email: string;
  pec: string;
  sdiCode: string;
};

const EMPTY_FORM: FormState = {
  firstName: "",
  lastName: "",
  businessName: "",
  vatNumber: "",
  fiscalCode: "",
  address: "",
  city: "",
  postalCode: "",
  province: "",
  phone: "",
  email: "",
  pec: "",
  sdiCode: "",
};

function profileToForm(profile: OwnerProfile): FormState {
  return {
    firstName: profile.firstName ?? "",
    lastName: profile.lastName ?? "",
    businessName: profile.businessName ?? "",
    vatNumber: profile.vatNumber ?? "",
    fiscalCode: profile.fiscalCode ?? "",
    address: profile.address ?? "",
    city: profile.city ?? "",
    postalCode: profile.postalCode ?? "",
    province: profile.province ?? "",
    phone: profile.phone ?? "",
    email: profile.email ?? "",
    pec: profile.pec ?? "",
    sdiCode: profile.sdiCode ?? "",
  };
}

export default function AdminOwnerProfilePage() {
  const router = useRouter();

  const [authChecking, setAuthChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<OwnerProfile | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      if (meRes.ok) {
        const meData = await meRes.json().catch(() => null);
        if (!meData?.user) {
          router.replace("/login");
          return;
        }
        if (meData.user.role !== "admin") {
          router.replace("/");
          return;
        }
        setAdminEmail(meData.user.email ?? null);
      }
      setAuthChecking(false);

      const res = await fetch("/api/admin/owner-profile", { cache: "no-store" });
      const data = await res.json().catch(() => null);

      if (res.status === 401) {
        router.replace("/login");
        return;
      }

      if (res.status === 403) {
        setErrorMsg("Accesso riservato agli amministratori.");
        setLoading(false);
        return;
      }

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "Errore nel caricamento dei dati proprietario.");
        setLoading(false);
        return;
      }

      const loaded: OwnerProfile | null = data.profile ?? null;
      setProfile(loaded);
      setForm(loaded ? profileToForm(loaded) : EMPTY_FORM);
    } catch {
      setErrorMsg("Errore di rete durante il caricamento.");
    } finally {
      setAuthChecking(false);
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleResetForm() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setForm(profile ? profileToForm(profile) : EMPTY_FORM);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const isEditing = Boolean(profile?.id);
      const url = isEditing
        ? `/api/admin/owner-profile/${profile!.id}`
        : "/api/admin/owner-profile";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "Errore durante il salvataggio.");
        return;
      }

      const saved: OwnerProfile = data.profile;
      setProfile(saved);
      setForm(profileToForm(saved));
      setSuccessMsg(
        isEditing
          ? "Dati proprietario e fiscali aggiornati con successo."
          : "Profilo proprietario e dati fiscali creati con successo."
      );
    } catch {
      setErrorMsg("Errore di rete durante il salvataggio.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!profile?.id) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setDeleting(true);

    try {
      const res = await fetch(`/api/admin/owner-profile/${profile.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "Errore durante l'eliminazione.");
        return;
      }

      setProfile(null);
      setForm(EMPTY_FORM);
      setShowDeleteModal(false);
      setSuccessMsg("Profilo proprietario eliminato.");
    } catch {
      setErrorMsg("Errore di rete durante l'eliminazione.");
    } finally {
      setDeleting(false);
    }
  }

  if (authChecking || loading) {
    return (
      <main>
        <div className={`container ${styles.pageWrapper}`}>
          <div className="section">
            <p className="subtitle">Caricamento dati proprietario e fiscali...</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main>
      <div className={`container ${styles.pageWrapper}`}>
        <header className={`header ${styles.topHeader}`}>
          <div>
            <h1 className={`title ${styles.pageTitle}`}>
              Dati Proprietario &amp; Fiscali
            </h1>
            <p className="subtitle">
              Gestione anagrafica titolare, ragione sociale e riferimenti fiscali
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <span className="badge">
              Stato:{" "}
              <strong
                className={
                  profile ? styles.statusConfigured : styles.statusUnconfigured
                }
              >
                {profile ? "Configurato" : "Da configurare"}
              </strong>
            </span>
            <Link href="/admin" className={`buttonToggle ${styles.backLink}`}>
              Torna ad Admin
            </Link>
          </div>
        </header>

        {errorMsg && (
          <div className={`section ${styles.errorBox}`}>
            <p className={styles.errorText}>{errorMsg}</p>
          </div>
        )}

        {successMsg && (
          <div className={`section ${styles.successBox}`}>
            <p className={styles.successText}>{successMsg}</p>
          </div>
        )}

        {profile && (
          <section className={`section ${styles.summarySection}`}>
            <div className={`flex-between flex-wrap gap-3 ${styles.summaryHeader}`}>
              <h2 className={`sectionTitle ${styles.noMargin}`}>Riepilogo Attuale</h2>
              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  className="buttonDanger"
                  disabled={submitting || deleting}
                >
                  Elimina profilo
                </button>
              </div>
            </div>

            <div className={`statsGrid ${styles.summaryGrid}`}>
              <div className="statCard">
                <div className="statTitle">Titolare</div>
                <div className={`statValue ${styles.summaryValue}`}>
                  {profile.firstName} {profile.lastName}
                </div>
              </div>
              <div className="statCard">
                <div className="statTitle">Ragione Sociale</div>
                <div className={`statValue ${styles.summaryValue}`}>
                  {profile.businessName}
                </div>
              </div>
              <div className="statCard">
                <div className="statTitle">Partita IVA / Codice Fiscale</div>
                <div className={`statValue ${styles.summaryValue}`}>
                  {profile.vatNumber || "—"} / {profile.fiscalCode || "—"}
                </div>
              </div>
              <div className="statCard">
                <div className="statTitle">PEC / Codice SDI</div>
                <div className={`statValue ${styles.summaryValue}`}>
                  {profile.pec || "—"} / {profile.sdiCode || "—"}
                </div>
              </div>
            </div>
          </section>
        )}

        <section className={`section ${styles.formSection}`}>
          <h2 className="sectionTitle">
            {profile ? "Modifica Profilo Proprietario" : "Crea Profilo Proprietario"}
          </h2>

          <form onSubmit={handleSubmit} className={`form ${styles.formGrid}`}>
            <div className={styles.groupBox}>
              <h3 className={styles.groupTitle}>Titolare &amp; Attività</h3>
              <div className={styles.twoCol}>
                <div>
                  <label htmlFor="firstName" className="label">
                    Nome titolare *
                  </label>
                  <input
                    id="firstName"
                    name="firstName"
                    type="text"
                    required
                    value={form.firstName}
                    onChange={handleChange}
                    placeholder="Es. Mario"
                    className="input"
                  />
                </div>

                <div>
                  <label htmlFor="lastName" className="label">
                    Cognome titolare *
                  </label>
                  <input
                    id="lastName"
                    name="lastName"
                    type="text"
                    required
                    value={form.lastName}
                    onChange={handleChange}
                    placeholder="Es. Rossi"
                    className="input"
                  />
                </div>
              </div>

              <div className={styles.twoCol}>
                <div>
                  <label htmlFor="businessName" className="label">
                    Ragione sociale *
                  </label>
                  <input
                    id="businessName"
                    name="businessName"
                    type="text"
                    required
                    value={form.businessName}
                    onChange={handleChange}
                    placeholder="Es. Pizzeria Da Mario S.r.l."
                    className="input"
                  />
                </div>

                <div>
                  <label htmlFor="phone" className="label">
                    Telefono amministrativo
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="text"
                    value={form.phone}
                    onChange={handleChange}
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
                  <label htmlFor="vatNumber" className="label">
                    Partita IVA
                  </label>
                  <input
                    id="vatNumber"
                    name="vatNumber"
                    type="text"
                    value={form.vatNumber}
                    onChange={handleChange}
                    placeholder="Es. IT01234567890"
                    className="input"
                  />
                </div>

                <div>
                  <label htmlFor="fiscalCode" className="label">
                    Codice Fiscale
                  </label>
                  <input
                    id="fiscalCode"
                    name="fiscalCode"
                    type="text"
                    value={form.fiscalCode}
                    onChange={handleChange}
                    placeholder="Es. RSSMRA80A01L219K"
                    className="input"
                  />
                </div>
              </div>

              <div className={styles.threeCol}>
                <div>
                  <label htmlFor="email" className="label">
                    Email amministrativa
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="admin@esempio.it"
                    className="input"
                  />
                </div>

                <div>
                  <label htmlFor="pec" className="label">
                    PEC
                  </label>
                  <input
                    id="pec"
                    name="pec"
                    type="email"
                    value={form.pec}
                    onChange={handleChange}
                    placeholder="amministrazione@pec.it"
                    className="input"
                  />
                </div>

                <div>
                  <label htmlFor="sdiCode" className="label">
                    Codice SDI
                  </label>
                  <input
                    id="sdiCode"
                    name="sdiCode"
                    type="text"
                    value={form.sdiCode}
                    onChange={handleChange}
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
                  <label htmlFor="address" className="label">
                    Indirizzo
                  </label>
                  <input
                    id="address"
                    name="address"
                    type="text"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Es. Via Roma, 10"
                    className="input"
                  />
                </div>

                <div>
                  <label htmlFor="city" className="label">
                    Città
                  </label>
                  <input
                    id="city"
                    name="city"
                    type="text"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="Es. Taviano"
                    className="input"
                  />
                </div>

                <div className={styles.capProvincePair}>
                  <div className={styles.shortField}>
                    <label htmlFor="postalCode" className="label">
                      CAP
                    </label>
                    <input
                      id="postalCode"
                      name="postalCode"
                      type="text"
                      value={form.postalCode}
                      onChange={handleChange}
                      placeholder="Es. 73057"
                      className="input"
                    />
                  </div>

                  <div className={styles.shortField}>
                    <label htmlFor="province" className="label">
                      Provincia
                    </label>
                    <input
                      id="province"
                      name="province"
                      type="text"
                      value={form.province}
                      onChange={handleChange}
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
                disabled={submitting || deleting}
                className={`button ${styles.submitBtn}`}
              >
                {submitting
                  ? "Salvataggio in corso..."
                  : profile
                    ? "Salva modifiche (PATCH)"
                    : "Crea profilo (POST)"}
              </button>

              <button
                type="button"
                onClick={handleResetForm}
                disabled={submitting || deleting}
                className={`buttonToggle ${styles.resetBtn}`}
              >
                Ripristina campi
              </button>
            </div>
          </form>
        </section>

        <section className={`section ${styles.formSection}`}>
          <ChangePasswordCard
            userEmail={adminEmail}
            heading="Credenziali di Accesso & Sicurezza"
            description="Modifica la password dell'account amministratore utilizzato per il login."
          />
        </section>

        {showDeleteModal && profile && (
          <div className="modalOverlay" role="dialog" aria-modal="true">
            <div className="modalCard">
              <h3 className={`cardTitle ${styles.modalTitle}`}>
                Conferma eliminazione
              </h3>
              <p className={`subtitle ${styles.modalDescription}`}>
                Vuoi davvero eliminare i dati del proprietario ({profile.businessName})?
              </p>
              <div className="flex gap-3 justify-between">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  disabled={deleting}
                  className={`buttonToggle ${styles.modalBtn}`}
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className={`buttonDanger ${styles.modalBtn}`}
                >
                  {deleting ? "Eliminazione..." : "Elimina"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}