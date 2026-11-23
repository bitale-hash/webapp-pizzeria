//src/components/admin/promo-e-fedelta/CouponTemplatesManager.tsx
"use client";

import React, { useEffect, useState } from "react";
import styles from "./sconti.module.css";
import { CouponSource, CouponTemplate } from "../../../types/promo";

const EURO_PRESETS = [2, 3, 5, 10, 15];

interface Props {
  initialTemplates: CouponTemplate[];
  onCreate: (data: Omit<CouponTemplate, "id">) => Promise<CouponTemplate>;
  onToggle: (id: string, isActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function CouponTemplatesManager({
  initialTemplates,
  onCreate,
  onToggle,
  onDelete,
}: Props) {
  const [templates, setTemplates] = useState<CouponTemplate[]>(initialTemplates);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [discountAmount, setDiscountAmount] = useState<number>(5);
  const [minOrderAmount, setMinOrderAmount] = useState<number>(20);
  const [validityDays, setValidityDays] = useState<number>(14);
  const [source, setSource] = useState<CouponSource>("REWARD_STORE");
  const [pointsCost, setPointsCost] = useState<number>(250);
  const [inactiveDays, setInactiveDays] = useState<number>(30);
  const [cooldownDays, setCooldownDays] = useState<number>(90);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTemplates(initialTemplates);
  }, [initialTemplates]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const created = await onCreate({
        title: title.trim(),
        description: description.trim() || null,
        discountAmount: Number.isFinite(discountAmount) && discountAmount > 0 ? discountAmount : 5,
        minOrderAmount: Number.isFinite(minOrderAmount) && minOrderAmount >= 0 ? minOrderAmount : 0,
        validityDays: Number.isFinite(validityDays) && validityDays > 0 ? validityDays : 14,
        source,
        pointsCost: source === "REWARD_STORE" ? pointsCost : null,
        inactiveDays: source === "RE_ENGAGEMENT" ? inactiveDays : null,
        cooldownDays: source === "RE_ENGAGEMENT" ? cooldownDays : null,
        isActive: true,
      });
      setTemplates((prev) => [created, ...prev]);
      setTitle("");
      setDescription("");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleItem = async (c: CouponTemplate) => {
    const prevList = templates;
    const next = !c.isActive;
    setTemplates((prev) => prev.map((x) => (x.id === c.id ? { ...x, isActive: next } : x)));
    try {
      await onToggle(c.id, next);
    } catch {
      setTemplates(prevList);
    }
  };

  const handleDeleteItem = async (id: string) => {
    const prevList = templates;
    setTemplates((prev) => prev.filter((x) => x.id !== id));
    try {
      await onDelete(id);
    } catch {
      setTemplates(prevList);
    }
  };

  const getSourceLabel = (s: CouponSource) => {
    if (s === "REWARD_STORE") return "Mini-Market Punti";
    if (s === "RE_ENGAGEMENT") return "Re-engagement Automatico";
    return "Promo / Assegnazione Diretta";
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.topGrid}>
        <section className="section">
          <span className={styles.kicker}>Buoni ordine in Euro (€)</span>
          <h2 className="sectionTitle">Nuovo modello di Coupon</h2>

          <form onSubmit={handleSubmit} className="form">
            <div>
              <label className="label">Come lo ottiene il cliente?</label>
              <div className={styles.grid3}>
                {(
                  [
                    { id: "REWARD_STORE", title: "Mini-Market Punti", sub: "Scambia punti fedeltà" },
                    { id: "RE_ENGAGEMENT", title: "Re-engagement", sub: "Inviato a chi non ordina" },
                    { id: "PROMO", title: "Promo / Evento", sub: "Assegnato per campagne" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSource(opt.id)}
                    className={`${styles.pill} ${source === opt.id ? styles.pillActive : ""}`}
                    style={{ textAlign: "left", padding: "0.75rem" }}
                  >
                    <div className="font-bold">{opt.title}</div>
                    <div className="subtitle" style={{ fontSize: "0.75rem", marginTop: "0.2rem" }}>
                      {opt.sub}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.grid2}>
              <div>
                <label className="label">Titolo Coupon *</label>
                <input
                  type="text"
                  className="input"
                  style={{ maxWidth: "260px" }}
                  placeholder="Es. Buono 5€ sulla tua prossima cena"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label">Descrizione breve</label>
                <input
                  type="text"
                  className="input"
                  style={{ maxWidth: "260px" }}
                  placeholder="Es. Valido su tutto il carrello"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label">Valore del buono (€): -{discountAmount.toFixed(2)} €</label>
              <div className={styles.pillsRow}>
                {EURO_PRESETS.map((eur) => (
                  <button
                    key={eur}
                    type="button"
                    onClick={() => setDiscountAmount(eur)}
                    className={`${styles.pill} ${discountAmount === eur ? styles.pillActive : ""}`}
                  >
                    -{eur} €
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  step={0.5}
                  className="input"
                  style={{ width: "90px" }}
                  value={Number.isNaN(discountAmount) ? "" : discountAmount}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setDiscountAmount(Number.isNaN(val) ? 0 : val);
                  }}
                />
              </div>
            </div>

            <div className={styles.grid2}>
              <div>
                <label className="label">Spesa minima carrello (€)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  className="input"
                  style={{ maxWidth: "140px" }}
                  value={Number.isNaN(minOrderAmount) ? "" : minOrderAmount}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setMinOrderAmount(Number.isNaN(val) ? 0 : val);
                  }}
                />
              </div>

              <div>
                <label className="label">Validità dal riscatto (giorni)</label>
                <input
                  type="number"
                  min={1}
                  className="input"
                  style={{ maxWidth: "140px" }}
                  value={Number.isNaN(validityDays) ? "" : validityDays}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setValidityDays(Number.isNaN(val) ? 0 : val);
                  }}
                />
              </div>
            </div>

            {source === "REWARD_STORE" && (
              <div>
                <label className="label">Costo nel Mini-Market (Punti Fedeltà)</label>
                <input
                  type="number"
                  min={10}
                  step={10}
                  className="input"
                  style={{ maxWidth: "160px" }}
                  value={Number.isNaN(pointsCost) ? "" : pointsCost}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setPointsCost(Number.isNaN(val) ? 0 : val);
                  }}
                />
              </div>
            )}

            {source === "RE_ENGAGEMENT" && (
              <div className={styles.grid2}>
                <div>
                  <label className="label">Invia dopo X giorni senza ordini</label>
                  <input
                    type="number"
                    min={7}
                    className="input"
                    style={{ maxWidth: "140px" }}
                    value={Number.isNaN(inactiveDays) ? "" : inactiveDays}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setInactiveDays(Number.isNaN(val) ? 0 : val);
                    }}
                  />
                </div>
                <div>
                  <label className="label">Cooldown anti-abuso (giorni)</label>
                  <input
                    type="number"
                    min={30}
                    className="input"
                    style={{ maxWidth: "140px" }}
                    value={Number.isNaN(cooldownDays) ? "" : cooldownDays}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCooldownDays(Number.isNaN(val) ? 0 : val);
                    }}
                  />
                </div>
              </div>
            )}

            <button type="submit" disabled={saving} className="submitButton">
              {saving ? "Salvataggio..." : "Crea modello coupon"}
            </button>
          </form>
        </section>

        <aside className="card">
          <div className="flex-between">
            <h3 className="cardTitle" style={{ marginBottom: 0 }}>
              Coupon creati ({templates.length})
            </h3>
            <span className="badge">
              {templates.filter((c) => c.isActive).length} attivi
            </span>
          </div>
          <p className="subtitle" style={{ marginTop: "0.35rem" }}>
            Visualizza e gestisci i modelli di coupon disponibili per punti, recupero o promo.
          </p>

          {templates.length === 0 ? (
            <div className={styles.noteBox}>
              Nessun modello coupon creato finora. Compila il form a sinistra per aggiungerne uno.
            </div>
          ) : (
            <div className={styles.sideList}>
              {templates.map((c) => (
                <div key={c.id} className={styles.compactCard}>
                  <div className="flex-between">
                    <span className="badge">-{c.discountAmount.toFixed(2)} €</span>
                    <span className={c.isActive ? "badgeAvailable" : "badgeOut"}>
                      {c.isActive ? "Attivo" : "Spento"}
                    </span>
                  </div>

                  <div>
                    <div className="font-bold" style={{ color: "#ffffff", fontSize: "0.95rem" }}>
                      {c.title}
                    </div>
                    <div className="subtitle" style={{ fontSize: "0.8rem", marginTop: "0.15rem" }}>
                      {getSourceLabel(c.source)}
                    </div>
                    {c.description && (
                      <div className="subtitle" style={{ fontSize: "0.75rem", marginTop: "0.25rem" }}>
                        {c.description}
                      </div>
                    )}
                  </div>

                  <div className={styles.tagsRow} style={{ marginTop: 0 }}>
                    <span className={styles.tag}>Min. {c.minOrderAmount} €</span>
                    <span className={styles.tag}>Dura {c.validityDays} gg</span>
                    {c.source === "REWARD_STORE" && c.pointsCost && (
                      <span className={styles.tag}>{c.pointsCost} pt</span>
                    )}
                    {c.source === "RE_ENGAGEMENT" && c.inactiveDays && (
                      <span className={styles.tag}>Dopo {c.inactiveDays} gg</span>
                    )}
                  </div>

                  <div className={styles.itemFooter} style={{ paddingTop: "0.5rem" }}>
                    <button
                      type="button"
                      className="buttonToggle"
                      onClick={() => handleToggleItem(c)}
                    >
                      {c.isActive ? "Disattiva" : "Attiva"}
                    </button>
                    <button
                      type="button"
                      className="buttonDanger"
                      onClick={() => handleDeleteItem(c.id)}
                    >
                      Elimina
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className={styles.noteBox}>
            Nel carrello il cliente potrà selezionare un solo coupon in euro per ordine.
          </div>
        </aside>
      </div>
    </div>
  );
}