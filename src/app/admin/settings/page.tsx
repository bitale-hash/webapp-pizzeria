// src/app/admin/settings/page.tsx
"use client";

import React from "react";
import OpeningHoursCard from "../../../components/admin/settings/OpeningHoursCard";
import CompletedOrdersCleanupCard from "../../../components/admin/settings/CompletedOrdersCleanupCard";
import ConfirmModal from "../../../components/ConfirmModal";
import ProductionDepartmentCard from "../../../components/admin/settings/ProductionDepartmentCard";
import OrderTypesManager from "../../../components/admin/settings/OrderTypesManager";
import { useAdminSettings } from "../../../hooks/useAdminSettings";

const LOADING_BOX_STYLE: React.CSSProperties = {
  minHeight: "50vh",
  color: "#fff",
  gap: "1rem",
  flexDirection: "column",
};
const TITLE_STYLE: React.CSSProperties = { marginBottom: "0.5rem" };
const SUBTITLE_STYLE: React.CSSProperties = { marginBottom: "2rem" };
const SAVE_WRAP_STYLE: React.CSSProperties = { marginTop: "1rem" };

export default function AdminSettingsPage() {
  const {
    completedOrdersRetentionDays,
    setCompletedOrdersRetentionDays,
    departments,
    orderTypes,
    schedule,
    saving,
    loading,
    modalConfig,
    fetchDepartments,
    handleDayChange,
    handleOrderTypeChange,
    closeModal,
    handleSave,
  } = useAdminSettings();

  if (loading) {
    return (
      <div className="flex flex-center" style={LOADING_BOX_STYLE}>
        <h2 role="status">Caricamento impostazioni in corso...</h2>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 className="title" style={TITLE_STYLE}>
        Impostazioni Aperture/chiusure settimanali, tipi di ritiro e pulizia DB
      </h1>
      <p className="subtitle" style={SUBTITLE_STYLE}>
        Configura i turni di apertura, i reparti, le regole di pulizia e le
        opzioni di ritiro degli ordini.
      </p>

      <form onSubmit={(e) => void handleSave(e)} className="form">
        <OpeningHoursCard schedule={schedule} handleDayChange={handleDayChange} />

        <ProductionDepartmentCard
          departments={departments}
          onRefresh={() => void fetchDepartments()}
        />

        <CompletedOrdersCleanupCard
          retentionDays={completedOrdersRetentionDays}
          setRetentionDays={setCompletedOrdersRetentionDays}
        />

        <OrderTypesManager
          orderTypes={orderTypes}
          onChange={handleOrderTypeChange}
        />

        <div style={SAVE_WRAP_STYLE}>
          <button type="submit" disabled={saving} className="submitButton">
            {saving ? "Salvataggio in corso..." : "Salva Tutte le Modifiche"}
          </button>
        </div>
      </form>

      <ConfirmModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        confirmText="Capito"
        onConfirm={closeModal}
        onClose={closeModal}
        variant={modalConfig.variant}
      />
    </div>
  );
}