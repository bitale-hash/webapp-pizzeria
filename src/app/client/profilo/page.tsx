//src/app/client/profilo/page.tsx
"use client";

import React from "react";
import Link from "next/link";
import { useClientProfile } from "../../../hooks/useClientProfile";
import ProfilePersonalForm from "../../../components/client/profilo/ProfilePersonalForm";
import LoyaltyStatsCard from "../../../components/client/profilo/LoyaltyStatsCard";
import RewardStoreSection from "../../../components/client/profilo/RewardStoreSection";
import MyCouponsSection from "../../../components/client/profilo/MyCouponsSection";
import styles from "./page.module.css";

export default function ClientProfilePage() {
  const {
    profile,
    rewardTemplates,
    name,
    setName,
    email,
    setEmail,
    phone,
    setPhone,
    loading,
    saving,
    redeemingId,
    copiedCode,
    couponFilter,
    setCouponFilter,
    errorMsg,
    successMsg,
    allCoupons,
    usedCoupons,
    unusedCoupons,
    filteredCoupons,
    handleSaveProfile,
    handleRedeemCoupon,
    handleCopyCode,
  } = useClientProfile();

  return (
    <main className="mainContainer">
      <header className="header">
        <div>
          <h1 className="title">Il mio Profilo</h1>
          <p className="subtitle">
            Gestisci i tuoi dati personali, controlla i punti fedeltà e consulta i
            tuoi coupon.
          </p>
        </div>

        <Link href="/client" className={`buttonToggle ${styles.backLink}`}>
          ← Torna al menu
        </Link>
      </header>

      {errorMsg && (
        <div role="alert" className={`${styles.alertBox} ${styles.alertError}`}>
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className={`${styles.alertBox} ${styles.alertSuccess}`}
        >
          {successMsg}
        </div>
      )}

      {loading ? (
        <p role="status" aria-live="polite" className="subtitle">
          Caricamento dati profilo...
        </p>
      ) : !profile ? (
        <section className="section">
          <p className="subtitle">Nessun profilo cliente trovato.</p>
        </section>
      ) : (
        <div className={styles.profileGrid}>
          <ProfilePersonalForm
            name={name}
            email={email}
            phone={phone}
            saving={saving}
            onNameChange={setName}
            onEmailChange={setEmail}
            onPhoneChange={setPhone}
            onSubmit={handleSaveProfile}
          />

          <div className="flex-col gap-6">
            <LoyaltyStatsCard profile={profile} />

            <RewardStoreSection
              points={profile.points}
              rewardTemplates={rewardTemplates}
              redeemingId={redeemingId}
              onRedeem={handleRedeemCoupon}
            />

            <MyCouponsSection
              allCoupons={allCoupons}
              unusedCoupons={unusedCoupons}
              usedCoupons={usedCoupons}
              filteredCoupons={filteredCoupons}
              couponFilter={couponFilter}
              copiedCode={copiedCode}
              onFilterChange={setCouponFilter}
              onCopyCode={handleCopyCode}
            />
          </div>
        </div>
      )}
    </main>
  );
}