//app/admin/owner-profile/page
"use client";

import React from "react";
import Link from "next/link";
import { useOwnerProfile } from "../../../hooks/useOwnerProfile";
import OwnerProfileSummaryCard from "../../../components/admin/dati-proprietario/OwnerProfileSummaryCard";
import OwnerProfileFormCard from "../../../components/admin/dati-proprietario/OwnerProfileFormCard";
import ChangePasswordCard from "../../../components/admin/dati-proprietario/ChangePasswordCard";
import DeleteOwnerProfileModal from "../../../components/admin/dati-proprietario/DeleteOwnerProfileModal";
import styles from "./page.module.css";

export default function AdminOwnerProfilePage() {
  const {
    authChecking,
    loading,
    submitting,
    deleting,
    adminEmail,
    profile,
    form,
    errorMsg,
    successMsg,
    showDeleteModal,
    handleFieldChange,
    handleResetForm,
    handleSubmit,
    handleDelete,
    openDeleteModal,
    closeDeleteModal,
  } = useOwnerProfile();

  if (authChecking || loading) {
    return (
      <main>
        <div className={`container ${styles.pageWrapper}`}>
          <div className="section">
            <p role="status" className="subtitle">
              Caricamento dati proprietario e fiscali...
            </p>
          </div>
        </div>
      </main>
    );
  }

  const isBusy = submitting || deleting;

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
          <div role="alert" className={`section ${styles.errorBox}`}>
            <p className={styles.errorText}>{errorMsg}</p>
          </div>
        )}

        {successMsg && (
          <div role="status" className={`section ${styles.successBox}`}>
            <p className={styles.successText}>{successMsg}</p>
          </div>
        )}

        {profile && (
          <OwnerProfileSummaryCard
            profile={profile}
            disabled={isBusy}
            onRequestDelete={openDeleteModal}
          />
        )}

        <OwnerProfileFormCard
          profile={profile}
          form={form}
          submitting={submitting}
          deleting={deleting}
          onFieldChange={handleFieldChange}
          onReset={handleResetForm}
          onSubmit={handleSubmit}
        />

        <section className={`section ${styles.formSection}`}>
          <ChangePasswordCard
            userEmail={adminEmail}
            heading="Credenziali di Accesso & Sicurezza"
            description="Modifica la password dell'account amministratore utilizzato per il login."
          />
        </section>

        {profile && (
          <DeleteOwnerProfileModal
            isOpen={showDeleteModal}
            businessName={profile.businessName}
            deleting={deleting}
            onCancel={closeDeleteModal}
            onConfirm={handleDelete}
          />
        )}
      </div>
    </main>
  );
}