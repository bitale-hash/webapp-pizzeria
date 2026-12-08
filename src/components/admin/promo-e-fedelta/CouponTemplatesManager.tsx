//src/components/admin/promo-e-fedelta/CouponTemplatesManager.tsx
"use client";

import React, { useCallback, useEffect, useId, useState } from "react";
import styles from "./sconti.module.css";
import {
  CouponSource,
  CouponTemplate,
  CreateCouponTemplateInput,
} from "../../../types/promo";
import {
  buildCouponTemplatePayload,
  getErrorMessage,
} from "../../../util/promoUtils";

const EURO_PRESETS = [2, 3, 5, 10, 15];

const SOURCE_OPTIONS: ReadonlyArray<{
  id: CouponSource;
  title: string;
  sub: string;
}> = [
  {
    id: "REWARD_STORE",
    title: "Mini-Market Punti",
    sub: "Scambia punti fedeltà",
  },
  {
    id: "RE_ENGAGEMENT",
    title: "Re-engagement",
    sub: "Inviato a chi non ordina",
  },
  {
    id: "PROMO",
    title: "Promo / Evento",
    sub: "Assegnato per campagne",
  },
];

const FEEDBACK_BASE_STYLE: React.CSSProperties = { marginBottom: "1rem" };
const FEEDBACK_ERROR_STYLE: React.CSSProperties = {
  ...FEEDBACK_BASE_STYLE,
  borderColor: "#ef4444",
};
const FEEDBACK_SUCCESS_STYLE: React.CSSProperties = {
  ...FEEDBACK_BASE_STYLE,
  borderColor: "#22c55e",
};
const SOURCE_BTN_STYLE: React.CSSProperties = {
  textAlign: "left",
  padding: "0.75rem",
};
const SOURCE_SUB_STYLE: React.CSSProperties = {
  fontSize: "0.75rem",
  marginTop: "0.2rem",
};
const TITLE_INPUT_STYLE: React.CSSProperties = { maxWidth: "260px" };
const DESC_INPUT_STYLE: React.CSSProperties = { maxWidth: "260px" };
const EURO_INPUT_STYLE: React.CSSProperties = { width: "90px" };
const SMALL_NUM_INPUT_STYLE: React.CSSProperties = { maxWidth: "140px" };
const POINTS_INPUT_STYLE: React.CSSProperties = { maxWidth: "160px" };
const SIDE_TITLE_STYLE: React.CSSProperties = { marginBottom: 0 };
const SIDE_SUBTITLE_STYLE: React.CSSProperties = { marginTop: "0.35rem" };
const REENGAGE_WRAP_STYLE: React.CSSProperties = { marginTop: "0.75rem" };
const ITEM_TITLE_STYLE: React.CSSProperties = {
  color: "#ffffff",
  fontSize: "0.95rem",
};
const ITEM_SOURCE_STYLE: React.CSSProperties = {
  fontSize: "0.8rem",
  marginTop: "0.15rem",
};
const ITEM_DESC_STYLE: React.CSSProperties = {
  fontSize: "0.75rem",
  marginTop: "0.25rem",
};
const TAGS_NO_MARGIN_STYLE: React.CSSProperties = { marginTop: 0 };
const FOOTER_PADDING_STYLE: React.CSSProperties = { paddingTop: "0.5rem" };

interface Props {
  initialTemplates: CouponTemplate[];
  onCreate: (data: CreateCouponTemplateInput) => Promise<CouponTemplate>;
  onToggle: (id: string, isActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function parseNumberInput(raw: string): number {
  const val = Number(raw);
  return Number.isNaN(val) ? 0 : val;
}

export function CouponTemplatesManager({
  initialTemplates,
  onCreate,
  onToggle,
  onDelete,
}: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const discountAmountId = useId();
  const minOrderAmountId = useId();
  const validityDaysId = useId();
  const pointsCostId = useId();
  const inactiveDaysId = useId();
  const cooldownDaysId = useId();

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
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  const [runningReEngagement, setRunningReEngagement] = useState(false);
  const [broadcastingId, setBroadcastingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setTemplates(initialTemplates);
  }, [initialTemplates]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (saving) return;
      const trimmedTitle = title.trim();
      if (!trimmedTitle) return;

      setSaving(true);
      setActionFeedback(null);
      try {
        const payload = buildCouponTemplatePayload({
          title: trimmedTitle,
          description: description.trim(),
          discountAmount,
          minOrderAmount,
          validityDays,
          source,
          pointsCost,
          inactiveDays,
          cooldownDays,
        });
        const created = await onCreate(payload);
        setTemplates((prev) => [created, ...prev]);
        setTitle("");
        setDescription("");
        setActionFeedback({
          type: "success",
          text: `Modello coupon "${created.title}" creato con successo.`,
        });
      } catch (err: unknown) {
        setActionFeedback({
          type: "error",
          text: getErrorMessage(
            err,
            "Errore durante la creazione del modello coupon."
          ),
        });
      } finally {
        setSaving(false);
      }
    },
    [
      saving,
      title,
      description,
      discountAmount,
      minOrderAmount,
      validityDays,
      source,
      pointsCost,
      inactiveDays,
      cooldownDays,
      onCreate,
    ]
  );

  const handleToggleItem = useCallback(
    async (c: CouponTemplate) => {
      if (busyIds[c.id]) return;
      const prevList = templates;
      const next = !c.isActive;
      setActionFeedback(null);
      setBusyIds((prev) => ({ ...prev, [c.id]: true }));
      setTemplates((prev) =>
        prev.map((x) => (x.id === c.id ? { ...x, isActive: next } : x))
      );
      try {
        await onToggle(c.id, next);
      } catch (err: unknown) {
        setTemplates(prevList);
        setActionFeedback({
          type: "error",
          text: getErrorMessage(
            err,
            "Impossibile aggiornare lo stato del coupon."
          ),
        });
      } finally {
        setBusyIds((prev) => {
          const copy = { ...prev };
          delete copy[c.id];
          return copy;
        });
      }
    },
    [busyIds, templates, onToggle]
  );

  const handleDeleteItem = useCallback(
    async (id: string) => {
      if (busyIds[id]) return;
      const prevList = templates;
      setActionFeedback(null);
      setBusyIds((prev) => ({ ...prev, [id]: true }));
      setTemplates((prev) => prev.filter((x) => x.id !== id));
      try {
        await onDelete(id);
      } catch (err: unknown) {
        setTemplates(prevList);
        setActionFeedback({
          type: "error",
          text: getErrorMessage(
            err,
            "Impossibile eliminare il modello coupon."
          ),
        });
      } finally {
        setBusyIds((prev) => {
          const copy = { ...prev };
          delete copy[id];
          return copy;
        });
      }
    },
    [busyIds, templates, onDelete]
  );

  const handleRunReEngagement = useCallback(async () => {
    if (runningReEngagement) return;
    setRunningReEngagement(true);
    setActionFeedback(null);
    try {
      const res = await fetch("/api/coupons/re-engagement/run", {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(
          json?.error || "Errore durante l'esecuzione del re-engagement"
        );
      }

      const data = json?.data || {};
      setActionFeedback({
        type: "success",
        text: `Re-engagement completato: ${data.issuedCount ?? 0} coupon assegnati (saltati per cooldown/già presenti: ${data.skippedCooldownOrExisting ?? 0}).`,
      });
    } catch (err: unknown) {
      setActionFeedback({
        type: "error",
        text: getErrorMessage(
          err,
          "Errore durante l'esecuzione del re-engagement."
        ),
      });
    } finally {
      setRunningReEngagement(false);
    }
  }, [runningReEngagement]);

  const handleBroadcastPromo = useCallback(
    async (tpl: CouponTemplate) => {
      if (!tpl.isActive || broadcastingId !== null) return;
      setBroadcastingId(tpl.id);
      setActionFeedback(null);
      try {
        const res = await fetch("/api/coupons/promo/broadcast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ templateId: tpl.id }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) {
          throw new Error(
            json?.error || "Errore durante l'invio del coupon promo"
          );
        }

        const data = json?.data || {};
        setActionFeedback({
          type: "success",
          text: `Campagna "${tpl.title}" inviata: ${data.issuedCount ?? 0} nuovi coupon assegnati su ${data.totalClients ?? 0} clienti (già assegnati: ${data.skippedAlreadyAssigned ?? 0}).`,
        });
      } catch (err: unknown) {
        setActionFeedback({
          type: "error",
          text: getErrorMessage(
            err,
            "Errore durante l'invio del coupon promo."
          ),
        });
      } finally {
        setBroadcastingId(null);
      }
    },
    [broadcastingId]
  );

  const getSourceLabel = (s: CouponSource) => {
    if (s === "REWARD_STORE") return "Mini-Market Punti";
    if (s === "RE_ENGAGEMENT") return "Re-engagement Automatico";
    return "Promo / Assegnazione Diretta";
  };

  const hasActiveReEngagement = templates.some(
    (t) => t.source === "RE_ENGAGEMENT" && t.isActive
  );

  return (
    <div className={styles.wrapper}>
      {actionFeedback && (
        <div
          role={actionFeedback.type === "error" ? "alert" : "status"}
          className={styles.noteBox}
          style={
            actionFeedback.type === "error"
              ? FEEDBACK_ERROR_STYLE
              : FEEDBACK_SUCCESS_STYLE
          }
        >
          {actionFeedback.text}
        </div>
      )}

      <div className={styles.topGrid}>
        <section className="section">
          <span className={styles.kicker}>Buoni ordine in Euro (€)</span>
          <h2 className="sectionTitle">Nuovo modello di Coupon</h2>

          <form onSubmit={(e) => void handleSubmit(e)} className="form">
            <div>
              <span className="label">Come lo ottiene il cliente?</span>
              <div className={styles.grid3}>
                {SOURCE_OPTIONS.map((opt) => {
                  const selected = source === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSource(opt.id)}
                      className={`${styles.pill} ${selected ? styles.pillActive : ""}`}
                      style={SOURCE_BTN_STYLE}
                    >
                      <div className="font-bold">{opt.title}</div>
                      <div className="subtitle" style={SOURCE_SUB_STYLE}>
                        {opt.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.grid2}>
              <div>
                <label htmlFor={titleId} className="label">
                  Titolo Coupon *
                </label>
                <input
                  id={titleId}
                  type="text"
                  className="input"
                  style={TITLE_INPUT_STYLE}
                  placeholder="Es. Buono 5€ sulla tua prossima cena"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div>
                <label htmlFor={descriptionId} className="label">
                  Descrizione breve
                </label>
                <input
                  id={descriptionId}
                  type="text"
                  className="input"
                  style={DESC_INPUT_STYLE}
                  placeholder="Es. Valido su tutto il carrello"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor={discountAmountId} className="label">
                Valore del buono (€): -{discountAmount.toFixed(2)} €
              </label>
              <div className={styles.pillsRow}>
                {EURO_PRESETS.map((eur) => {
                  const active = discountAmount === eur;
                  return (
                    <button
                      key={eur}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDiscountAmount(eur)}
                      className={`${styles.pill} ${active ? styles.pillActive : ""}`}
                    >
                      -{eur} €
                    </button>
                  );
                })}
                <input
                  id={discountAmountId}
                  type="number"
                  min={1}
                  step={0.5}
                  className="input"
                  style={EURO_INPUT_STYLE}
                  value={Number.isNaN(discountAmount) ? "" : discountAmount}
                  onChange={(e) =>
                    setDiscountAmount(parseNumberInput(e.target.value))
                  }
                />
              </div>
            </div>

            <div className={styles.grid2}>
              <div>
                <label htmlFor={minOrderAmountId} className="label">
                  Spesa minima carrello (€)
                </label>
                <input
                  id={minOrderAmountId}
                  type="number"
                  min={0}
                  step={1}
                  className="input"
                  style={SMALL_NUM_INPUT_STYLE}
                  value={Number.isNaN(minOrderAmount) ? "" : minOrderAmount}
                  onChange={(e) =>
                    setMinOrderAmount(parseNumberInput(e.target.value))
                  }
                />
              </div>

              <div>
                <label htmlFor={validityDaysId} className="label">
                  Validità dal riscatto (giorni)
                </label>
                <input
                  id={validityDaysId}
                  type="number"
                  min={1}
                  className="input"
                  style={SMALL_NUM_INPUT_STYLE}
                  value={Number.isNaN(validityDays) ? "" : validityDays}
                  onChange={(e) =>
                    setValidityDays(parseNumberInput(e.target.value))
                  }
                />
              </div>
            </div>

            {source === "REWARD_STORE" && (
              <div>
                <label htmlFor={pointsCostId} className="label">
                  Costo nel Mini-Market (Punti Fedeltà)
                </label>
                <input
                  id={pointsCostId}
                  type="number"
                  min={10}
                  step={10}
                  className="input"
                  style={POINTS_INPUT_STYLE}
                  value={Number.isNaN(pointsCost) ? "" : pointsCost}
                  onChange={(e) =>
                    setPointsCost(parseNumberInput(e.target.value))
                  }
                />
              </div>
            )}

            {source === "RE_ENGAGEMENT" && (
              <div className={styles.grid2}>
                <div>
                  <label htmlFor={inactiveDaysId} className="label">
                    Invia dopo X giorni senza ordini
                  </label>
                  <input
                    id={inactiveDaysId}
                    type="number"
                    min={7}
                    className="input"
                    style={SMALL_NUM_INPUT_STYLE}
                    value={Number.isNaN(inactiveDays) ? "" : inactiveDays}
                    onChange={(e) =>
                      setInactiveDays(parseNumberInput(e.target.value))
                    }
                  />
                </div>
                <div>
                  <label htmlFor={cooldownDaysId} className="label">
                    Cooldown anti-abuso (giorni)
                  </label>
                  <input
                    id={cooldownDaysId}
                    type="number"
                    min={30}
                    className="input"
                    style={SMALL_NUM_INPUT_STYLE}
                    value={Number.isNaN(cooldownDays) ? "" : cooldownDays}
                    onChange={(e) =>
                      setCooldownDays(parseNumberInput(e.target.value))
                    }
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={saving || !title.trim()}
              aria-busy={saving}
              className="submitButton"
            >
              {saving ? "Salvataggio..." : "Crea modello coupon"}
            </button>
          </form>
        </section>

        <aside className="card">
          <div className="flex-between flex-wrap gap-2">
            <h3 className="cardTitle" style={SIDE_TITLE_STYLE}>
              Coupon creati ({templates.length})
            </h3>
            <span className="badge">
              {templates.filter((c) => c.isActive).length} attivi
            </span>
          </div>

          <p className="subtitle" style={SIDE_SUBTITLE_STYLE}>
            Visualizza e gestisci i modelli di coupon disponibili per punti,
            recupero o promo.
          </p>

          <div style={REENGAGE_WRAP_STYLE}>
            <button
              type="button"
              className="buttonToggle"
              disabled={!hasActiveReEngagement || runningReEngagement}
              onClick={() => void handleRunReEngagement()}
            >
              {runningReEngagement
                ? "Controllo inattività in corso..."
                : "Esegui Re-engagement ora"}
            </button>
          </div>

          {templates.length === 0 ? (
            <div className={styles.noteBox}>
              Nessun modello coupon creato finora. Compila il form a sinistra per
              aggiungerne uno.
            </div>
          ) : (
            <div className={styles.sideList}>
              {templates.map((c) => {
                const isBroadcasting = broadcastingId === c.id;
                const isItemBusy = Boolean(busyIds[c.id]) || isBroadcasting;
                return (
                  <div key={c.id} className={styles.compactCard}>
                    <div className="flex-between">
                      <span className="badge">
                        -{c.discountAmount.toFixed(2)} €
                      </span>
                      <span
                        className={c.isActive ? "badgeAvailable" : "badgeOut"}
                      >
                        {c.isActive ? "Attivo" : "Spento"}
                      </span>
                    </div>

                    <div>
                      <div className="font-bold" style={ITEM_TITLE_STYLE}>
                        {c.title}
                      </div>
                      <div className="subtitle" style={ITEM_SOURCE_STYLE}>
                        {getSourceLabel(c.source)}
                      </div>
                      {c.description && (
                        <div className="subtitle" style={ITEM_DESC_STYLE}>
                          {c.description}
                        </div>
                      )}
                    </div>

                    <div className={styles.tagsRow} style={TAGS_NO_MARGIN_STYLE}>
                      <span className={styles.tag}>
                        Min. {c.minOrderAmount} €
                      </span>
                      <span className={styles.tag}>
                        Dura {c.validityDays} gg
                      </span>
                      {c.source === "REWARD_STORE" && c.pointsCost && (
                        <span className={styles.tag}>{c.pointsCost} pt</span>
                      )}
                      {c.source === "RE_ENGAGEMENT" && c.inactiveDays && (
                        <span className={styles.tag}>
                          Dopo {c.inactiveDays} gg
                        </span>
                      )}
                      {c.source === "RE_ENGAGEMENT" && c.cooldownDays && (
                        <span className={styles.tag}>
                          Cooldown {c.cooldownDays} gg
                        </span>
                      )}
                    </div>

                    <div
                      className={styles.itemFooter}
                      style={FOOTER_PADDING_STYLE}
                    >
                      {c.source === "PROMO" && (
                        <button
                          type="button"
                          className="buttonToggle"
                          disabled={
                            !c.isActive ||
                            isBroadcasting ||
                            broadcastingId !== null
                          }
                          onClick={() => void handleBroadcastPromo(c)}
                        >
                          {isBroadcasting ? "Invio..." : "Invia a tutti"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="buttonToggle"
                        disabled={isItemBusy}
                        onClick={() => void handleToggleItem(c)}
                      >
                        {c.isActive ? "Disattiva" : "Attiva"}
                      </button>
                      <button
                        type="button"
                        className="buttonDanger"
                        disabled={isItemBusy}
                        onClick={() => void handleDeleteItem(c.id)}
                      >
                        Elimina
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className={styles.noteBox}>
            Nel carrello il cliente potrà selezionare un solo coupon in euro per
            ordine.
          </div>
        </aside>
      </div>
    </div>
  );
}