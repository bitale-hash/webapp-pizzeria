//src/components/admin/promo-e-fedelta/ProductDiscountsManager.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import styles from "./sconti.module.css";
import { ProductDiscount, ProductTargetType, SelectOption } from "../../../types/promo";
import { usePizzeria } from "../../../context/PizzeriaContext";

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

interface Props {
  categories?: SelectOption[];
  products?: SelectOption[];
  initialDiscounts: ProductDiscount[];
  onCreate: (data: Omit<ProductDiscount, "id">) => Promise<ProductDiscount>;
  onToggle: (id: string, isActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function ProductDiscountsManager({
  categories = [],
  products = [],
  initialDiscounts,
  onCreate,
  onToggle,
  onDelete,
}: Props) {
  const {
    categories: contextCategories,
    menu: contextMenu,
    fetchMenu,
  } = usePizzeria();

  useEffect(() => {
    if (contextCategories.length === 0 || contextMenu.length === 0) {
      fetchMenu();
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

  useEffect(() => {
    setItems(initialDiscounts);
  }, [initialDiscounts]);

  const toggleDay = (dayId: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId].sort()
    );
  };

  const handleTargetTypeChange = (next: ProductTargetType) => {
    setTargetType(next);
    setTargetIds([]);
    setSearchQuery("");
  };

  const toggleTargetId = (id: string) => {
    setTargetIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const activeOptions = targetType === "CATEGORY" ? categoryOptions : productOptions;

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeOptions;
    return activeOptions.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [activeOptions, searchQuery]);

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredOptions.map((o) => o.id);
    setTargetIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
  };

  const handleClearTargets = () => {
    setTargetIds([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (targetType !== "ALL" && targetIds.length === 0) return;

    setSaving(true);
    try {
      const created = await onCreate({
        name: name.trim(),
        discountPercent: Number.isFinite(discountPercent) && discountPercent > 0 ? discountPercent : 15,
        targetType,
        targetIds: targetType === "ALL" ? [] : targetIds,
        daysOfWeek,
        timeFrom: null,
        timeTo: null,
        validFrom: null,
        validTo: validTo || null,
        bannerText: bannerText.trim() || null,
        isActive: true,
      });
      setItems((prev) => [created, ...prev]);
      setName("");
      setBannerText("");
      setValidTo("");
      setTargetIds([]);
      setSearchQuery("");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleItem = async (d: ProductDiscount) => {
    const prevItems = items;
    const next = !d.isActive;
    setItems((prev) => prev.map((x) => (x.id === d.id ? { ...x, isActive: next } : x)));
    try {
      await onToggle(d.id, next);
    } catch {
      setItems(prevItems);
    }
  };

  const handleDeleteItem = async (id: string) => {
    const prevItems = items;
    setItems((prev) => prev.filter((x) => x.id !== id));
    try {
      await onDelete(id);
    } catch {
      setItems(prevItems);
    }
  };

  const getTargetBadge = (d: ProductDiscount) => {
    if (d.targetType === "ALL") return "Tutto il menu";

    const ids = Array.isArray(d.targetIds) ? d.targetIds : [];
    const sourceList = d.targetType === "CATEGORY" ? categoryOptions : productOptions;
    const prefix = d.targetType === "CATEGORY" ? "Categorie" : "Prodotti";

    if (ids.length === 0) return `${prefix}: nessuna selezione`;

    const labels = ids.map((id) => sourceList.find((item) => item.id === id)?.label ?? id);
    return `${prefix} (${labels.length}): ${labels.join(", ")}`;
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.topGrid}>
        <section className="section">
          <span className={styles.kicker}>Sconto automatico a catalogo</span>
          <h2 className="sectionTitle">Nuovo sconto su prodotti o categorie (%)</h2>

          <form onSubmit={handleSubmit} className="form">
            <div className={styles.grid2}>
              <div>
                <label className="label">Nome promozione *</label>
                <input
                  type="text"
                  className="input"
                  style={{ maxWidth: "260px" }}
                  placeholder="Es. Martedì Pizze Classiche"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label">Banner promozionale (opzionale)</label>
                <input
                  type="text"
                  className="input"
                  style={{ maxWidth: "260px" }}
                  placeholder="Es. Solo oggi -15% su tutte le pizze!"
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label">Percentuale di sconto: -{discountPercent}%</label>
              <div className={styles.pillsRow}>
                {PERCENT_PRESETS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDiscountPercent(pct)}
                    className={`${styles.pill} ${discountPercent === pct ? styles.pillActive : ""}`}
                  >
                    -{pct}%
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={90}
                  className="input"
                  style={{ width: "88px" }}
                  value={Number.isNaN(discountPercent) ? "" : discountPercent}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setDiscountPercent(Number.isNaN(val) ? 0 : val);
                  }}
                />
              </div>
            </div>

            <div>
              <label className="label">Applica a</label>
              <select
                className="select"
                style={{ maxWidth: "260px" }}
                value={targetType}
                onChange={(e) => handleTargetTypeChange(e.target.value as ProductTargetType)}
              >
                <option value="CATEGORY">Categorie (una o più)</option>
                <option value="PRODUCT">Prodotti (uno o più)</option>
                <option value="ALL">Tutto il Menu</option>
              </select>
            </div>

            {targetType !== "ALL" && (
              <div>
                <div
                  className="flex-between"
                  style={{ marginBottom: "0.4rem", gap: "0.5rem", flexWrap: "wrap" }}
                >
                  <label className="label" style={{ marginBottom: 0 }}>
                    {targetType === "CATEGORY"
                      ? `Seleziona Categorie (${targetIds.length} selezionate) *`
                      : `Seleziona Prodotti (${targetIds.length} selezionati) *`}
                  </label>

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
                  <input
                    type="text"
                    className="input"
                    style={{ maxWidth: "260px", marginBottom: "0.55rem" }}
                    placeholder="Filtra prodotti per nome..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                )}

                {filteredOptions.length === 0 ? (
                  <div className={styles.noteBox} style={{ marginTop: 0 }}>
                    {targetType === "CATEGORY"
                      ? "Nessuna categoria disponibile."
                      : "Nessun prodotto trovato."}
                  </div>
                ) : (
                  <div
                    className={styles.pillsRow}
                    style={{
                      maxHeight: "170px",
                      overflowY: "auto",
                      padding: "0.6rem",
                      borderRadius: "0.65rem",
                      border: "1px solid #1e293b",
                      backgroundColor: "#020617",
                    }}
                  >
                    {filteredOptions.map((opt) => {
                      const isSelected = targetIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleTargetId(opt.id)}
                          className={`${styles.pill} ${isSelected ? styles.pillActive : ""}`}
                        >
                          {isSelected ? "✓ " : "+ "}
                          {opt.label}
                          {typeof opt.price === "number" ? ` (${opt.price.toFixed(2)} €)` : ""}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className={styles.grid2}>
              <div>
                <label className="label">
                  Giorni attivi (nessuno selezionato = tutti i giorni)
                </label>
                <div className={styles.pillsRow}>
                  {DAYS.map((day) => {
                    const selected = daysOfWeek.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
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
                <label className="label">Valido fino a (opzionale)</label>
                <input
                  type="date"
                  className="input"
                  style={{ maxWidth: "220px" }}
                  value={validTo}
                  onChange={(e) => setValidTo(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || (targetType !== "ALL" && targetIds.length === 0)}
              className="submitButton"
            >
              {saving ? "Salvataggio..." : "Pubblica sconto prodotto"}
            </button>
          </form>
        </section>

        <aside className="card">
          <div className="flex-between">
            <h3 className="cardTitle" style={{ marginBottom: 0 }}>
              Sconti creati ({items.length})
            </h3>
            <span className="badge">
              {items.filter((d) => d.isActive).length} attivi
            </span>
          </div>
          <p className="subtitle" style={{ marginTop: "0.35rem" }}>
            Gestisci attivazione, giorni, scadenza e rimozione degli sconti configurati.
          </p>

          {items.length === 0 ? (
            <div className={styles.noteBox}>
              Nessuno sconto creato finora. Compila il form a sinistra per aggiungerne uno.
            </div>
          ) : (
            <div className={styles.sideList}>
              {items.map((d) => (
                <div key={d.id} className={styles.compactCard}>
                  <div className="flex-between">
                    <span className="badge">-{d.discountPercent}%</span>
                    <span className={d.isActive ? "badgeAvailable" : "badgeOut"}>
                      {d.isActive ? "Attivo" : "Spento"}
                    </span>
                  </div>

                  <div>
                    <div className="font-bold" style={{ color: "#ffffff", fontSize: "0.95rem" }}>
                      {d.name}
                    </div>
                    <div className="subtitle" style={{ fontSize: "0.8rem", marginTop: "0.15rem" }}>
                      {getTargetBadge(d)}
                    </div>
                  </div>

                  <div className={styles.tagsRow} style={{ marginTop: 0 }}>
                    <span className={styles.tag}>
                      {d.daysOfWeek.length > 0
                        ? d.daysOfWeek.map((day) => DAYS.find((x) => x.id === day)?.short).join(", ")
                        : "Tutti i giorni"}
                    </span>
                    {d.validTo && (
                      <span className={styles.tag}>
                        Valido fino al {d.validTo}
                      </span>
                    )}
                  </div>

                  <div className={styles.itemFooter} style={{ paddingTop: "0.5rem" }}>
                    <button
                      type="button"
                      className="buttonToggle"
                      onClick={() => handleToggleItem(d)}
                    >
                      {d.isActive ? "Disattiva" : "Attiva"}
                    </button>
                    <button
                      type="button"
                      className="buttonDanger"
                      onClick={() => handleDeleteItem(d.id)}
                    >
                      Elimina
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className={styles.noteBox}>
            In caso di più sconti sullo stesso prodotto, viene applicata la percentuale più alta.
          </div>
        </aside>
      </div>
    </div>
  );
}