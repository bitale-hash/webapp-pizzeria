//client/profilo/page
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ChangePasswordCard from "../../../components/admin/dati-proprietario/ChangePasswordCard";
import styles from "./page.module.css";
import type { CouponTemplate, UserCoupon } from "../../../types/promo";
import type { ClientProfile } from "../../../types/index";

interface ProfileApiData extends ClientProfile {
  rewardStoreTemplates?: CouponTemplate[];
}

interface NormalizedUserCoupon extends UserCoupon {
  usedOrderId?: string | null;
}

function isCouponUsed(coupon: NormalizedUserCoupon): boolean {
  return Boolean(coupon.usedAt || coupon.usedOrderId);
}

function normalizeCoupon(c: any): NormalizedUserCoupon {
  const rawUsedOrderId = c.usedOrderId ?? c.used_order_id ?? null;
  return {
    ...c,
    id: String(c.id),
    userId: String(c.userId),
    couponTemplateId: String(c.couponTemplateId),
    discountAmount: Number(c.discountAmount ?? 0),
    minOrderAmount: Number(c.minOrderAmount ?? 0),
    usedOrderId: rawUsedOrderId ? String(rawUsedOrderId) : null,
  };
}

function normalizeTemplate(t: any): CouponTemplate {
  return {
    ...t,
    id: String(t.id),
    discountAmount: Number(t.discountAmount ?? 0),
    minOrderAmount: Number(t.minOrderAmount ?? 0),
    validityDays: Number(t.validityDays ?? 14),
    pointsCost:
      t.pointsCost !== null && t.pointsCost !== undefined ? Number(t.pointsCost) : null,
  };
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "Nessun dato";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Nessun dato";
  return d.toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function getCouponStatus(coupon: NormalizedUserCoupon): {
  label: string;
  badgeClass: string;
  isAvailable: boolean;
} {
  if (isCouponUsed(coupon)) {
    return {
      label: "Usato",
      badgeClass: "badge",
      isAvailable: false,
    };
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return {
      label: "Scaduto",
      badgeClass: "badgePending",
      isAvailable: false,
    };
  }

  return {
    label: "Disponibile",
    badgeClass: "badgeAvailable",
    isAvailable: true,
  };
}

export default function ClientProfilePage() {
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [rewardTemplates, setRewardTemplates] = useState<CouponTemplate[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [couponFilter, setCouponFilter] = useState<"all" | "unused" | "used">("all");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        const json = await res.json();

        if (!res.ok || json?.success === false || !json?.data) {
          throw new Error(json?.error || "Impossibile caricare il profilo");
        }

        if (active) {
          const raw: ProfileApiData = json.data;
          const normalizedProfile: ClientProfile = {
            ...raw,
            id: String(raw.id),
            points: Number(raw.points ?? 0),
            coupons: Array.isArray(raw.coupons) ? raw.coupons.map(normalizeCoupon) : [],
          };

          setProfile(normalizedProfile);
          setRewardTemplates(
            Array.isArray(raw.rewardStoreTemplates)
              ? raw.rewardStoreTemplates.map(normalizeTemplate)
              : []
          );
          setName(normalizedProfile.name ?? "");
          setEmail(normalizedProfile.email ?? "");
          setPhone(normalizedProfile.phone ?? "");
        }
      } catch (err: any) {
        if (active) {
          setErrorMsg(err?.message || "Errore durante il caricamento del profilo");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: profile.id,
          name,
          email,
          phone,
        }),
      });

      const json = await res.json();
      if (!res.ok || json?.success === false || !json?.data) {
        throw new Error(json?.error || "Errore durante il salvataggio");
      }

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              ...json.data,
              id: String(json.data.id ?? prev.id),
              points: Number(json.data.points ?? prev.points),
            }
          : prev
      );
      setSuccessMsg("Dati del profilo aggiornati con successo.");
    } catch (err: any) {
      setErrorMsg(err?.message || "Errore durante l'aggiornamento del profilo");
    } finally {
      setSaving(false);
    }
  }

  async function handleRedeemCoupon(templateId: string) {
    if (!profile) return;

    setRedeemingId(templateId);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/coupons/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: profile.id,
          templateId,
        }),
      });

      const json = await res.json();
      if (!res.ok || json?.success === false || !json?.data) {
        throw new Error(json?.error || "Impossibile riscattare il coupon");
      }

      const createdCoupon = normalizeCoupon(json.data.coupon);
      const remainingPoints = Number(json.data.remainingPoints ?? profile.points);

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              points: remainingPoints,
              coupons: [createdCoupon, ...prev.coupons],
            }
          : prev
      );
      setSuccessMsg(`Coupon riscattato! Codice assegnato: ${createdCoupon.code}`);
    } catch (err: any) {
      setErrorMsg(err?.message || "Errore durante il riscatto del coupon");
    } finally {
      setRedeemingId(null);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
    } catch {
      setErrorMsg("Impossibile copiare il codice negli appunti");
    }
  }

  const allCoupons = (profile?.coupons ?? []) as NormalizedUserCoupon[];
  const usedCoupons = allCoupons.filter((c) => isCouponUsed(c));
  const unusedCoupons = allCoupons.filter((c) => !isCouponUsed(c));
  const filteredCoupons =
    couponFilter === "used"
      ? usedCoupons
      : couponFilter === "unused"
        ? unusedCoupons
        : allCoupons;

  return (
    <div className="mainContainer">
      <header className="header">
        <div>
          <h1 className="title">Il mio Profilo</h1>
          <p className="subtitle">
            Gestisci i tuoi dati personali, controlla i punti fedeltà e consulta i tuoi coupon.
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
        <div role="status" className={`${styles.alertBox} ${styles.alertSuccess}`}>
          {successMsg}
        </div>
      )}

      {loading ? (
        <p className="subtitle">Caricamento dati profilo...</p>
      ) : !profile ? (
        <section className="section">
          <p className="subtitle">Nessun profilo cliente trovato.</p>
        </section>
      ) : (
        <div className={styles.profileGrid}>
          <section className="section m-0">
            <h2 className="sectionTitle">Dati personali</h2>

            <form onSubmit={handleSaveProfile} className="form">
              <div>
                <label htmlFor="profile-name" className="label">
                  Nome e cognome
                </label>
                <input
                  id="profile-name"
                  type="text"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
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
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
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
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Es. +39 333 1234567"
                />
              </div>

              <button type="submit" disabled={saving} className="submitButton">
                {saving ? "Salvataggio..." : "Salva modifiche"}
              </button>
            </form>

            <div className={styles.securityCardWrapper}>
              <ChangePasswordCard
                userEmail={profile.email}
                heading="Sicurezza & Password"
                description="Aggiorna la password del tuo account cliente."
              />
            </div>
          </section>

          <div className="flex-col gap-6">
            <section className="section m-0">
              <h2 className="sectionTitle">Fedeltà &amp; Attività</h2>

              <div className="statsGrid">
                <div className={`statCard ${styles.pointsHighlight}`}>
                  <div className="statTitle">Punti disponibili</div>
                  <div className="statValue">{profile.points} pt</div>
                </div>

                <div className="statCard">
                  <div className="statTitle">Ultimo ordine</div>
                  <div className={`statValue ${styles.lastOrderValue}`}>
                    {formatDate(profile.lastOrderAt)}
                  </div>
                </div>
              </div>

              <p className="subtitle">
                Ruolo account: <strong className={styles.metaStrong}>{profile.role}</strong> ·
                Iscritto dal {formatDate(profile.createdAt)}
              </p>
            </section>

            <section className="section m-0">
              <h2 className="sectionTitle">Negozietto Punti</h2>

              {rewardTemplates.length === 0 ? (
                <p className="subtitle">Al momento non ci sono coupon riscattabili con i punti.</p>
              ) : (
                <ul className={styles.couponList}>
                  {rewardTemplates.map((tpl) => {
                    const cost = Number(tpl.pointsCost ?? 0);
                    const canAfford = profile.points >= cost && cost > 0;
                    const isRedeeming = redeemingId === tpl.id;

                    return (
                      <li key={tpl.id} className={`card ${styles.couponItem}`}>
                        <div className="flex-between gap-2">
                          <strong className={styles.couponTitle}>{tpl.title}</strong>
                          <span className="badgeAvailable">{cost} pt</span>
                        </div>

                        {tpl.description && (
                          <p className="subtitle" style={{ marginTop: "0.25rem" }}>
                            {tpl.description}
                          </p>
                        )}

                        <div className={styles.couponAmountRow}>
                          Sconto: <strong>€{Number(tpl.discountAmount).toFixed(2)}</strong>
                          {Number(tpl.minOrderAmount) > 0 && (
                            <span className="subtitle">
                              {" "}
                              · Min. ordine €{Number(tpl.minOrderAmount).toFixed(2)}
                            </span>
                          )}
                          <span className="subtitle"> · Valido {tpl.validityDays} gg</span>
                        </div>

                        <div className="flex-between gap-2" style={{ marginTop: "0.5rem" }}>
                          <span className="subtitle">
                            {canAfford
                              ? `Ti resteranno ${profile.points - cost} pt`
                              : `Ti mancano ${Math.max(0, cost - profile.points)} pt`}
                          </span>

                          <button
                            type="button"
                            className="submitButton"
                            disabled={!canAfford || isRedeeming || redeemingId !== null}
                            onClick={() => handleRedeemCoupon(tpl.id)}
                          >
                            {isRedeeming ? "Riscatto..." : "Riscatta"}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="section m-0">
              <div className="flex-between flex-wrap gap-2" style={{ marginBottom: "1rem" }}>
                <h2 className="sectionTitle m-0">I miei coupon ({allCoupons.length})</h2>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="buttonToggle"
                    onClick={() => setCouponFilter("all")}
                    style={
                      couponFilter === "all"
                        ? { borderColor: "#f97316", color: "#f97316" }
                        : undefined
                    }
                  >
                    Tutti ({allCoupons.length})
                  </button>

                  <button
                    type="button"
                    className="buttonToggle"
                    onClick={() => setCouponFilter("unused")}
                    style={
                      couponFilter === "unused"
                        ? { borderColor: "#f97316", color: "#f97316" }
                        : undefined
                    }
                  >
                    Non usati ({unusedCoupons.length})
                  </button>

                  <button
                    type="button"
                    className="buttonToggle"
                    onClick={() => setCouponFilter("used")}
                    style={
                      couponFilter === "used"
                        ? { borderColor: "#f97316", color: "#f97316" }
                        : undefined
                    }
                  >
                    Usati ({usedCoupons.length})
                  </button>
                </div>
              </div>

              {filteredCoupons.length === 0 ? (
                <p className="subtitle">
                  {couponFilter === "used"
                    ? "Non hai ancora coupon utilizzati."
                    : couponFilter === "unused"
                      ? "Non hai coupon non usati al momento."
                      : "Non hai ancora coupon assegnati o riscattati."}
                </p>
              ) : (
                <ul className={styles.couponList}>
                  {filteredCoupons.map((coupon: NormalizedUserCoupon) => {
                    const status = getCouponStatus(coupon);
                    const discountVal = Number(coupon.discountAmount);
                    const minOrderVal = Number(coupon.minOrderAmount);

                    return (
                      <li key={coupon.id} className={`card ${styles.couponItem}`}>
                        <div className="flex-between gap-2">
                          <strong className={styles.couponTitle}>
                            {coupon.couponTemplate?.title || coupon.code}
                          </strong>
                          <span className={status.badgeClass}>{status.label}</span>
                        </div>

                        <div className={styles.couponAmountRow}>
                          Sconto: <strong>€{discountVal.toFixed(2)}</strong>
                          {minOrderVal > 0 && (
                            <span className="subtitle">
                              {" "}
                              · Min. ordine €{minOrderVal.toFixed(2)}
                            </span>
                          )}
                        </div>

                        <div className={`flex-between gap-2 ${styles.couponMeta}`}>
                          <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            Codice: <code className={styles.couponCode}>{coupon.code}</code>
                            {status.isAvailable && (
                              <button
                                type="button"
                                className="buttonToggle"
                                onClick={() => handleCopyCode(coupon.code)}
                              >
                                {copiedCode === coupon.code ? "Copiato!" : "Copia"}
                              </button>
                            )}
                          </span>
                          <span>
                            {coupon.expiresAt
                              ? `Scade il ${formatDate(coupon.expiresAt)}`
                              : "Nessuna scadenza"}
                          </span>
                        </div>

                        {isCouponUsed(coupon) && coupon.usedOrderId && (
                          <div className="subtitle" style={{ marginTop: "0.35rem" }}>
                            Utilizzato nell&apos;ordine: <code>{coupon.usedOrderId}</code>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}