//src/components/admin/promo-e-fedelta/ProductDiscountsManager.tsx
"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import styles from "./sconti.module.css";
import {
  CreateProductDiscountInput,
  ProductDiscount,
  ProductTargetType,
  SelectOption,
} from "../../../types/promo";
import { usePizzeria } from "../../../context/PizzeriaContext";
import { buildProductDiscountPayload } from "../../../util/promoUtils";

const DAYS = [
  { id: 1, short: "Lun" },
  { id: 2, short: "Mar" },
  { id: 3, short: "Mer" },
  { id: 4, short: "Gio" },
  { id: 5, short: "Ven" },
  { id: 6, short: "Sab" },
  { id: 7, short: "Dom" },
];

const PERCENT_PRESETS = [10, 15, 20, 25, 30];

const NAME_INPUT_STYLE: React.CSSProperties = { maxWidth: "260px" };
const BANNER_INPUT_STYLE: React.CSSProperties = { maxWidth: "260px" };
const PERCENT_INPUT_STYLE: React.CSSProperties = { width: "88px" };
const TARGET_SELECT_STYLE: React.CSSProperties = { maxWidth: "260px" };
const TARGET_HEADER_STYLE: React.CSSProperties = {
  marginBottom: "0.4rem",
  gap: "0.5rem",
  flexWrap: "wrap",
};
const TARGET_LABEL_STYLE: React.CSSProperties = { marginBottom: 0 };
const FILTER_INPUT_STYLE: React.CSSProperties = {
  maxWidth: "260px",
  marginBottom: "0.55rem",
};
const NOTE_NO_MARGIN_STYLE: React.CSSProperties = { marginTop: 0 };
const TARGET_LIST_STYLE: React.CSSProperties = {
  maxHeight: "170px",
  overflowY: "auto",
  padding: "0.6rem",
  borderRadius: "0.65rem",
  border: "1px solid #1e293b",
  backgroundColor: "#020617",
};
const VALID_TO_INPUT_STYLE: React.CSSProperties = { maxWidth: "220px" };
const SIDE_TITLE_STYLE: React.CSSProperties = { marginBottom: 0 };
const SIDE_SUBTITLE_STYLE: React.CSSProperties = {
  marginTop: "0.35rem",
};
const ITEM_NAME_STYLE: React.CSSProperties = {
  color: "#ffffff",
  fontSize: "0.95rem",
};
const ITEM_TARGET_STYLE: React.CSSProperties = {
  fontSize: "0.8rem",
  marginTop: "0.15rem",
};
const TAGS_NO_MARGIN_STYLE: React.CSSProperties = { marginTop: 0 };
const FOOTER_PADDING_STYLE: React.CSSProperties = { paddingTop: "0.5rem" };

interface Props {
  categories?: SelectOption[];
  products?: SelectOption[];
  initialDiscounts: ProductDiscount[];
  onCreate: (data: CreateProductDiscountInput) => Promise<ProductDiscount>;
  onToggle: (id: string, isActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function clampDiscountPercent(raw: number): number {
  if (Number.isNaN(raw)) return 15;
  return Math.min(90, Math.max(1, Math.round(raw)));
}

export function ProductDiscountsManager({
  categories = [],
  products = [],
  initialDiscounts,
  onCreate,
  onToggle,
  onDelete,
}: Props) {
  const nameId = useId();
  const bannerId = useId();
  const percentInputId = useId();
  const targetTypeId = useId();
  const targetFilterId = useId();
  const validToId = useId();

  const {
    categories: contextCategories,
    menu: contextMenu,
    fetchMenu,
  } = usePizzeria();

  useEffect(() => {
    if (contextCategories.length === 0 || contextMenu.length === 0) {
      void fetchMenu();
    }
  }, [contextCategories.length, contextMenu.length, fetchMenu]);

  const categoryOptions: SelectOption[] = useMemo(() => {
    if (contextCategories.length > 0) {
      return contextCategories.map((c) => ({
        id: String(c.id),
        label: c.name,
      }));
    }
    return categories;
  }, [contextCategories, categories]);

  const productOptions: SelectOption[] = useMemo(() => {
    if (contextMenu.length > 0) {
      return contextMenu.map((p) => ({
        id: String(p.id),
        label: p.name,
        price: Number(p.price),
      }));
    }
    return products;
  }, [contextMenu, products]);

  const [items, setItems] = useState<ProductDiscount[]>(initialDiscounts);
  const [name, setName] = useState("");
  const [discountPercent, setDiscountPercent] = useState<number>(15);
  const [targetType, setTargetType] = useState<ProductTargetType>("CATEGORY");
  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([]);
  const [validTo, setValidTo] = useState("");
  const [bannerText, setBannerText] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setItems(initialDiscounts);
  }, [initialDiscounts]);

  const toggleDay = useCallback((dayId: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayId)
        ? prev.filter((d) => d !== dayId)
        : [...prev, dayId].sort((a, b) => a - b)
    );
  }, []);

  const handleTargetTypeChange = useCallback((next: ProductTargetType) => {
    setTargetType(next);
    setTargetIds([]);
    setSearchQuery("");
  }, []);

  const toggleTargetId = useCallback((id: string) => {
    setTargetIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const activeOptions =
    targetType === "CATEGORY" ? categoryOptions : productOptions;

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeOptions;
    return activeOptions.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [activeOptions, searchQuery]);

  const handleSelectAllFiltered = useCallback(() => {
    const filteredIds = filteredOptions.map((o) => o.id);
    setTargetIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
  }, [filteredOptions]);

  const handleClearTargets = useCallback(() => {
    setTargetIds([]);
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (saving) return;
      const trimmedName = name.trim();
      if (!trimmedName) return;
      if (targetType !== "ALL" && targetIds.length === 0) return;

      const safePercent = clampDiscountPercent(discountPercent);

      setSaving(true);
      try {
        const payload = buildProductDiscountPayload({
          name: trimmedName,
          discountPercent: safePercent,
          targetType,
          targetIds,
          daysOfWeek,
          validTo,
          bannerText: bannerText.trim(),
        });
        const created = await onCreate(payload);
        setItems((prev) => [created, ...prev]);
        setName("");
        setBannerText("");
        setValidTo("");
        setTargetIds([]);
        setSearchQuery("");
      } finally {
        setSaving(false);
      }
    },
    [
      saving,
      name,
      targetType,
      targetIds,
      discountPercent,
      daysOfWeek,
      validTo,
      bannerText,
      onCreate,
    ]
  );

  const handleToggleItem = useCallback(
    async (d: ProductDiscount) => {
      if (busyIds[d.id]) return;
      const prevItems = items;
      const next = !d.isActive;
      setBusyIds((prev) => ({ ...prev, [d.id]: true }));
      setItems((prev) =>
        prev.map((x) => (x.id === d.id ? { ...x, isActive: next } : x))
      );
      try {
        await onToggle(d.id, next);
      } catch {
        setItems(prevItems);
      } finally {
        setBusyIds((prev) => {
          const copy = { ...prev };
          delete copy[d.id];
          return copy;
        });
      }
    },
    [busyIds, items, onToggle]
  );

  const handleDeleteItem = useCallback(
    async (id: string) => {
      if (busyIds[id]) return;
      const prevItems = items;
      setBusyIds((prev) => ({ ...prev, [id]: true }));
      setItems((prev) => prev.filter((x) => x.id !== id));
      try {
        await onDelete(id);
      } catch {
        setItems(prevItems);
      } finally {
        setBusyIds((prev) => {
          const copy = { ...prev };
          delete copy[id];
          return copy;
        });
      }
    },
    [busyIds, items, onDelete]
  );

  const getTargetBadge = useCallback(
    (d: ProductDiscount) => {
      if (d.targetType === "ALL") return "Tutto il menu";

      const ids = Array.isArray(d.targetIds) ? d.targetIds : [];
      const sourceList =
        d.targetType === "CATEGORY" ? categoryOptions : productOptions;
      const prefix = d.targetType === "CATEGORY" ? "Categorie" : "Prodotti";

      if (ids.length === 0) return `${prefix}: nessuna selezione`;

      const labels = ids.map(
        (id) => sourceList.find((item) => item.id === id)?.label ?? id
      );
      return `${prefix} (${labels.length}): ${labels.join(", ")}`;
    },
    [categoryOptions, productOptions]
  );

  const isSubmitDisabled =
    saving || !name.trim() || (targetType !== "ALL" && targetIds.length === 0);

  return (
    <div className={styles.wrapper}>
      <div className={styles.topGrid}>
        <section className="section">
          <span className={styles.kicker}>Sconto automatico a catalogo</span>
          <h2 className="sectionTitle">
            Nuovo sconto su prodotti o categorie (%)
          </h2>

          <form onSubmit={(e) => void handleSubmit(e)} className="form">
            <div className={styles.grid2}>
              <div>
                <label htmlFor={nameId} className="label">
                  Nome promozione *
                </label>
                <input
                  id={nameId}
                  type="text"
                  className="input"
                  style={NAME_INPUT_STYLE}
                  placeholder="Es. Martedì Pizze Classiche"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label htmlFor={bannerId} className="label">
                  Banner promozionale (opzionale)
                </label>
                <input
                  id={bannerId}
                  type="text"
                  className="input"
                  style={BANNER_INPUT_STYLE}
                  placeholder="Es. Solo oggi -15% su tutte le pizze!"
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor={percentInputId} className="label">
                Percentuale di sconto: -{discountPercent}%
              </label>
              <div className={styles.pillsRow}>
                {PERCENT_PRESETS.map((pct) => {
                  const active = discountPercent === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDiscountPercent(pct)}
                      className={`${styles.pill} ${active ? styles.pillActive : ""}`}
                    >
                      -{pct}%
                    </button>
                  );
                })}
                <input
                  id={percentInputId}
                  type="number"
                  min={1}
                  max={90}
                  className="input"
                  style={PERCENT_INPUT_STYLE}
                  value={Number.isNaN(discountPercent) ? "" : discountPercent}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setDiscountPercent(Number.isNaN(val) ? 0 : val);
                  }}
                />
              </div>
            </div>

            <div>
              <label htmlFor={targetTypeId} className="label">
                Applica a
              </label>
              <select
                id={targetTypeId}
                className="select"
                style={TARGET_SELECT_STYLE}
                value={targetType}
                onChange={(e) =>
                  handleTargetTypeChange(e.target.value as ProductTargetType)
                }
              >
                <option value="CATEGORY">Categorie (una o più)</option>
                <option value="PRODUCT">Prodotti (uno o più)</option>
                <option value="ALL">Tutto il Menu</option>
              </select>
            </div>

            {targetType !== "ALL" && (
              <div>
                <div className="flex-between" style={TARGET_HEADER_STYLE}>
                  <span className="label" style={TARGET_LABEL_STYLE}>
                    {targetType === "CATEGORY"
                      ? `Seleziona Categorie (${targetIds.length} selezionate) *`
                      : `Seleziona Prodotti (${targetIds.length} selezionati) *`}
                  </span>

                  <div className={styles.pillsRow}>
                    <button
                      type="button"
                      className={styles.pill}
                      onClick={handleSelectAllFiltered}
                    >
                      Seleziona tutti
                    </button>
                    {targetIds.length > 0 && (
                      <button
                        type="button"
                        className={styles.pill}
                        onClick={handleClearTargets}
                      >
                        Svuota ({targetIds.length})
                      </button>
                    )}
                  </div>
                </div>

                {targetType === "PRODUCT" && productOptions.length > 6 && (
                  <div style={FILTER_INPUT_STYLE}>
                    <label htmlFor={targetFilterId} className="label">
                      Filtra prodotti
                    </label>
                    <input
                      id={targetFilterId}
                      type="text"
                      className="input"
                      style={NAME_INPUT_STYLE}
                      placeholder="Filtra prodotti per nome..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                )}

                {filteredOptions.length === 0 ? (
                  <div className={styles.noteBox} style={NOTE_NO_MARGIN_STYLE}>
                    {targetType === "CATEGORY"
                      ? "Nessuna categoria disponibile."
                      : "Nessun prodotto trovato."}
                  </div>
                ) : (
                  <div className={styles.pillsRow} style={TARGET_LIST_STYLE}>
                    {filteredOptions.map((opt) => {
                      const isSelected = targetIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleTargetId(opt.id)}
                          className={`${styles.pill} ${isSelected ? styles.pillActive : ""}`}
                        >
                          {isSelected ? "✓ " : "+ "}
                          {opt.label}
                          {typeof opt.price === "number"
                            ? ` (${opt.price.toFixed(2)} €)`
                            : ""}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className={styles.grid2}>
              <div>
                <span className="label">
                  Giorni attivi (nessuno selezionato = tutti i giorni)
                </span>
                <div className={styles.pillsRow}>
                  {DAYS.map((day) => {
                    const selected = daysOfWeek.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleDay(day.id)}
                        className={`${styles.pill} ${selected ? styles.pillActive : ""}`}
                      >
                        {day.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor={validToId} className="label">
                  Valido fino a (opzionale)
                </label>
                <input
                  id={validToId}
                  type="date"
                  className="input"
                  style={VALID_TO_INPUT_STYLE}
                  value={validTo}
                  onChange={(e) => setValidTo(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitDisabled}
              aria-busy={saving}
              className="submitButton"
            >
              {saving ? "Salvataggio..." : "Pubblica sconto prodotto"}
            </button>
          </form>
        </section>

        <aside className="card">
          <div className="flex-between">
            <h3 className="cardTitle" style={SIDE_TITLE_STYLE}>
              Sconti creati ({items.length})
            </h3>
            <span className="badge">
              {items.filter((d) => d.isActive).length} attivi
            </span>
          </div>
          <p className="subtitle" style={SIDE_SUBTITLE_STYLE}>
            Gestisci attivazione, giorni, scadenza e rimozione degli sconti
            configurati.
          </p>

          {items.length === 0 ? (
            <div className={styles.noteBox}>
              Nessuno sconto creato finora. Compila il form a sinistra per
              aggiungerne uno.
            </div>
          ) : (
            <div className={styles.sideList}>
              {items.map((d) => {
                const isItemBusy = Boolean(busyIds[d.id]);
                return (
                  <div key={d.id} className={styles.compactCard}>
                    <div className="flex-between">
                      <span className="badge">-{d.discountPercent}%</span>
                      <span
                        className={d.isActive ? "badgeAvailable" : "badgeOut"}
                      >
                        {d.isActive ? "Attivo" : "Spento"}
                      </span>
                    </div>

                    <div>
                      <div className="font-bold" style={ITEM_NAME_STYLE}>
                        {d.name}
                      </div>
                      <div className="subtitle" style={ITEM_TARGET_STYLE}>
                        {getTargetBadge(d)}
                      </div>
                    </div>

                    <div className={styles.tagsRow} style={TAGS_NO_MARGIN_STYLE}>
                      <span className={styles.tag}>
                        {d.daysOfWeek.length > 0
                          ? d.daysOfWeek
                              .map(
                                (day) => DAYS.find((x) => x.id === day)?.short
                              )
                              .filter(Boolean)
                              .join(", ")
                          : "Tutti i giorni"}
                      </span>
                      {d.validTo && (
                        <span className={styles.tag}>
                          Valido fino al {d.validTo}
                        </span>
                      )}
                    </div>

                    <div
                      className={styles.itemFooter}
                      style={FOOTER_PADDING_STYLE}
                    >
                      <button
                        type="button"
                        className="buttonToggle"
                        disabled={isItemBusy}
                        onClick={() => void handleToggleItem(d)}
                      >
                        {d.isActive ? "Disattiva" : "Attiva"}
                      </button>
                      <button
                        type="button"
                        className="buttonDanger"
                        disabled={isItemBusy}
                        onClick={() => void handleDeleteItem(d.id)}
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
            In caso di più sconti sullo stesso prodotto, viene applicata la
            percentuale più alta.
          </div>
        </aside>
      </div>
    </div>
  );
}