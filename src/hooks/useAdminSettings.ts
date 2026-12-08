//src/hooks/useAdminSettings.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_DAY_SCHEDULE,
  type DaySchedule,
  type OpeningSchedule,
} from "../components/admin/settings/OpeningHoursCard";
import type { OrderTypesConfig } from "../components/admin/settings/OrderTypesManager";
import type { Department } from "../components/admin/settings/ProductionDepartmentCard";

const DAYS_OF_WEEK = [
  { key: "monday", label: "Lunedì" },
  { key: "tuesday", label: "Martedì" },
  { key: "wednesday", label: "Mercoledì" },
  { key: "thursday", label: "Giovedì" },
  { key: "friday", label: "Venerdì" },
  { key: "saturday", label: "Sabato" },
  { key: "sunday", label: "Domenica" },
] as const;

const DEFAULT_ORDER_TYPES: OrderTypesConfig = {
  enableCounterPickup: true,
  enableTableService: true,
  enableDelivery: true,
  tableServiceFee: 1.5,
  deliveryFee: 2.5,
  minDeliveryOrder: 15.0,
  totalTables: 20,
  maxDeliveryDistance: 5.0,
};

function createDefaultSchedule(): OpeningSchedule {
  return {
    monday: { ...DEFAULT_DAY_SCHEDULE },
    tuesday: { ...DEFAULT_DAY_SCHEDULE, hasDinner: true },
    wednesday: { ...DEFAULT_DAY_SCHEDULE, hasDinner: true },
    thursday: { ...DEFAULT_DAY_SCHEDULE, hasDinner: true },
    friday: { ...DEFAULT_DAY_SCHEDULE, hasDinner: true, dinnerClose: "23:30" },
    saturday: {
      ...DEFAULT_DAY_SCHEDULE,
      hasDinner: true,
      dinnerClose: "23:30",
    },
    sunday: { ...DEFAULT_DAY_SCHEDULE, hasDinner: true, dinnerClose: "23:30" },
  };
}

export interface SettingsModalConfig {
  isOpen: boolean;
  title: string;
  message: string;
  variant?: "danger" | "primary";
}

const CLOSED_MODAL: SettingsModalConfig = {
  isOpen: false,
  title: "",
  message: "",
  variant: "primary",
};

function parseDaySchedule(raw: unknown, fallback: DaySchedule): DaySchedule {
  if (typeof raw !== "string") return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<DaySchedule>;
    return {
      hasLunch:
        typeof parsed.hasLunch === "boolean"
          ? parsed.hasLunch
          : fallback.hasLunch,
      lunchOpen:
        typeof parsed.lunchOpen === "string"
          ? parsed.lunchOpen
          : fallback.lunchOpen,
      lunchClose:
        typeof parsed.lunchClose === "string"
          ? parsed.lunchClose
          : fallback.lunchClose,
      hasDinner:
        typeof parsed.hasDinner === "boolean"
          ? parsed.hasDinner
          : fallback.hasDinner,
      dinnerOpen:
        typeof parsed.dinnerOpen === "string"
          ? parsed.dinnerOpen
          : fallback.dinnerOpen,
      dinnerClose:
        typeof parsed.dinnerClose === "string"
          ? parsed.dinnerClose
          : fallback.dinnerClose,
    };
  } catch {
    return fallback;
  }
}

function parseOrderTypesFromSettings(
  settings: Record<string, unknown>
): OrderTypesConfig {
  if (typeof settings.order_types_config === "string") {
    try {
      const parsed = JSON.parse(
        settings.order_types_config
      ) as Partial<OrderTypesConfig>;
      return {
        enableCounterPickup:
          parsed.enableCounterPickup ?? DEFAULT_ORDER_TYPES.enableCounterPickup,
        enableTableService:
          parsed.enableTableService ?? DEFAULT_ORDER_TYPES.enableTableService,
        enableDelivery:
          parsed.enableDelivery ?? DEFAULT_ORDER_TYPES.enableDelivery,
        tableServiceFee:
          typeof parsed.tableServiceFee === "number" &&
          Number.isFinite(parsed.tableServiceFee)
            ? parsed.tableServiceFee
            : DEFAULT_ORDER_TYPES.tableServiceFee,
        deliveryFee:
          typeof parsed.deliveryFee === "number" &&
          Number.isFinite(parsed.deliveryFee)
            ? parsed.deliveryFee
            : DEFAULT_ORDER_TYPES.deliveryFee,
        minDeliveryOrder:
          typeof parsed.minDeliveryOrder === "number" &&
          Number.isFinite(parsed.minDeliveryOrder)
            ? parsed.minDeliveryOrder
            : DEFAULT_ORDER_TYPES.minDeliveryOrder,
        totalTables:
          typeof parsed.totalTables === "number" &&
          Number.isFinite(parsed.totalTables)
            ? parsed.totalTables
            : DEFAULT_ORDER_TYPES.totalTables,
        maxDeliveryDistance:
          typeof parsed.maxDeliveryDistance === "number" &&
          Number.isFinite(parsed.maxDeliveryDistance)
            ? parsed.maxDeliveryDistance
            : DEFAULT_ORDER_TYPES.maxDeliveryDistance,
      };
    } catch {
      // Fallback ai singoli campi legacy
    }
  }

  return {
    enableCounterPickup: settings.enable_counter_pickup !== "false",
    enableTableService: settings.enable_table_service !== "false",
    enableDelivery: settings.enable_delivery !== "false",
    tableServiceFee: settings.table_service_fee
      ? Number.parseFloat(String(settings.table_service_fee)) || 1.5
      : DEFAULT_ORDER_TYPES.tableServiceFee,
    deliveryFee: settings.delivery_fee
      ? Number.parseFloat(String(settings.delivery_fee)) || 2.5
      : DEFAULT_ORDER_TYPES.deliveryFee,
    minDeliveryOrder: settings.min_delivery_order
      ? Number.parseFloat(String(settings.min_delivery_order)) || 15.0
      : DEFAULT_ORDER_TYPES.minDeliveryOrder,
    totalTables: settings.total_tables
      ? Number.parseInt(String(settings.total_tables), 10) || 20
      : DEFAULT_ORDER_TYPES.totalTables,
    maxDeliveryDistance: settings.max_delivery_distance
      ? Number.parseFloat(String(settings.max_delivery_distance)) || 5.0
      : DEFAULT_ORDER_TYPES.maxDeliveryDistance,
  };
}

export function useAdminSettings() {
  const [completedOrdersRetentionDays, setCompletedOrdersRetentionDays] =
    useState<number>(7);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [orderTypes, setOrderTypes] =
    useState<OrderTypesConfig>(DEFAULT_ORDER_TYPES);
  const [schedule, setSchedule] = useState<OpeningSchedule>(() =>
    createDefaultSchedule()
  );
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalConfig, setModalConfig] =
    useState<SettingsModalConfig>(CLOSED_MODAL);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchDepartments = useCallback(async () => {
    try {
      const res = await fetch("/api/departments", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (isMountedRef.current && res.ok && data?.success) {
        setDepartments(Array.isArray(data.data) ? data.data : []);
      }
    } catch {
      // Gestione silenziosa in linea con il caricamento reparti
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      if (isMountedRef.current) setLoading(true);
      try {
        const [deptRes, settingsRes] = await Promise.all([
          fetch("/api/departments", { cache: "no-store" }),
          fetch("/api/settings", { cache: "no-store" }),
        ]);

        const deptJson = await deptRes.json().catch(() => null);
        const settingsJson = await settingsRes.json().catch(() => null);

        if (!active || !isMountedRef.current) return;

        if (deptRes.ok && deptJson?.success && Array.isArray(deptJson.data)) {
          setDepartments(deptJson.data);
        }

        if (settingsRes.ok && settingsJson?.success && settingsJson.settings) {
          const settings = settingsJson.settings as Record<string, unknown>;

          setSchedule((prev) => {
            const next: OpeningSchedule = { ...prev };
            for (const { key } of DAYS_OF_WEEK) {
              const dayKey = `schedule_${key}`;
              if (settings[dayKey] !== undefined) {
                next[key] = parseDaySchedule(
                  settings[dayKey],
                  prev[key] ?? DEFAULT_DAY_SCHEDULE
                );
              }
            }
            return next;
          });

          if (settings.completed_orders_retention_days !== undefined) {
            const parsedDays = Number(settings.completed_orders_retention_days);
            if (Number.isFinite(parsedDays) && parsedDays >= 1) {
              setCompletedOrdersRetentionDays(
                Math.min(1825, Math.floor(parsedDays))
              );
            }
          }

          setOrderTypes(parseOrderTypesFromSettings(settings));
        }
      } catch {
        // Mantiene valori predefiniti in caso di errore di rete
      } finally {
        if (active && isMountedRef.current) {
          setLoading(false);
        }
      }
    }

    void loadSettings();
    return () => {
      active = false;
    };
  }, []);

  const handleDayChange = useCallback(
    (
      dayKey: string,
      field: keyof DaySchedule,
      value: DaySchedule[keyof DaySchedule]
    ) => {
      setSchedule((prev) => ({
        ...prev,
        [dayKey]: {
          ...(prev[dayKey] ?? DEFAULT_DAY_SCHEDULE),
          [field]: value,
        },
      }));
    },
    []
  );

  const handleOrderTypeChange = useCallback(
    (field: string, value: boolean | number) => {
      setOrderTypes((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  const closeModal = useCallback(() => {
    setModalConfig((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleSave = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (saving) return;

      const hasAtLeastOneOrderType =
        orderTypes.enableCounterPickup ||
        orderTypes.enableTableService ||
        orderTypes.enableDelivery;

      if (!hasAtLeastOneOrderType) {
        setModalConfig({
          isOpen: true,
          title: "Attenzione",
          message:
            "Devi mantenere attivo almeno un tipo di ritiro o consegna prima di salvare.",
          variant: "danger",
        });
        return;
      }

      setSaving(true);
      try {
        const payload: Record<string, string> = {};
        for (const { key } of DAYS_OF_WEEK) {
          payload[`schedule_${key}`] = JSON.stringify(
            schedule[key] ?? DEFAULT_DAY_SCHEDULE
          );
        }
        payload.completed_orders_retention_days = String(
          completedOrdersRetentionDays
        );
        payload.order_types_config = JSON.stringify(orderTypes);

        const res = await fetch("/api/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => null);
        if (isMountedRef.current) {
          if (res.ok && data?.success) {
            setModalConfig({
              isOpen: true,
              title: "Salvataggio completato",
              message: "Tutte le impostazioni sono state salvate con successo!",
              variant: "primary",
            });
          } else {
            setModalConfig({
              isOpen: true,
              title: "Errore",
              message: "Errore durante il salvataggio delle impostazioni.",
              variant: "danger",
            });
          }
        }
      } catch {
        if (isMountedRef.current) {
          setModalConfig({
            isOpen: true,
            title: "Errore di connessione",
            message:
              "Impossibile comunicare con il server durante il salvataggio.",
            variant: "danger",
          });
        }
      } finally {
        if (isMountedRef.current) {
          setSaving(false);
        }
      }
    },
    [saving, orderTypes, schedule, completedOrdersRetentionDays]
  );

  return {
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
  };
}