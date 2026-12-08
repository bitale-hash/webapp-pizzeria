//src/hooks/useClientProfile.ts

"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CouponTemplate } from "../types/promo";
import type { ClientProfile } from "../types/index";
import {
  getErrorMessage,
  isCouponUsed,
  normalizeCoupon,
  normalizeTemplate,
  type NormalizedUserCoupon,
} from "../util/promoUtils";

export type CouponFilter = "all" | "unused" | "used";

interface ProfileApiData extends ClientProfile {
  rewardStoreTemplates?: CouponTemplate[];
}

export function useClientProfile() {
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [rewardTemplates, setRewardTemplates] = useState<CouponTemplate[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [couponFilter, setCouponFilter] = useState<CouponFilter>("all");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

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

        if (!active || !isMountedRef.current) return;

        const raw: ProfileApiData = json.data;
        const normalizedProfile: ClientProfile = {
          ...raw,
          id: String(raw.id),
          points: Number(raw.points ?? 0),
          coupons: Array.isArray(raw.coupons)
            ? raw.coupons.map(normalizeCoupon)
            : [],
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
      } catch (err: unknown) {
        if (active && isMountedRef.current) {
          setErrorMsg(
            getErrorMessage(err, "Errore durante il caricamento del profilo")
          );
        }
      } finally {
        if (active && isMountedRef.current) {
          setLoading(false);
        }
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = useCallback(
    async (e: React.FormEvent) => {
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

        if (!isMountedRef.current) return;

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
      } catch (err: unknown) {
        if (isMountedRef.current) {
          setErrorMsg(
            getErrorMessage(err, "Errore durante l'aggiornamento del profilo")
          );
        }
      } finally {
        if (isMountedRef.current) {
          setSaving(false);
        }
      }
    },
    [profile, name, email, phone]
  );

  const handleRedeemCoupon = useCallback(
    async (templateId: string) => {
      if (!profile) return;

      const selectedTemplate = rewardTemplates.find((t) => t.id === templateId);
      const fallbackCost = Number(selectedTemplate?.pointsCost ?? 0);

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

        if (!isMountedRef.current) return;

        const createdCoupon = normalizeCoupon(json.data.coupon);
        const remainingPoints =
          json.data.remainingPoints !== undefined &&
          json.data.remainingPoints !== null
            ? Number(json.data.remainingPoints)
            : Math.max(0, profile.points - fallbackCost);

        setProfile((prev) =>
          prev
            ? {
                ...prev,
                points: remainingPoints,
                coupons: [createdCoupon, ...prev.coupons],
              }
            : prev
        );
        setSuccessMsg(
          `Coupon riscattato! Codice assegnato: ${createdCoupon.code}`
        );
      } catch (err: unknown) {
        if (isMountedRef.current) {
          setErrorMsg(
            getErrorMessage(err, "Errore durante il riscatto del coupon")
          );
        }
      } finally {
        if (isMountedRef.current) {
          setRedeemingId(null);
        }
      }
    },
    [profile, rewardTemplates]
  );

  const handleCopyCode = useCallback(async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      if (!isMountedRef.current) return;

      setCopiedCode(code);
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedCode((prev) => (prev === code ? null : prev));
        }
      }, 2000);
    } catch {
      if (isMountedRef.current) {
        setErrorMsg("Impossibile copiare il codice negli appunti");
      }
    }
  }, []);

  const allCoupons = useMemo(
    () => (profile?.coupons ?? []) as NormalizedUserCoupon[],
    [profile?.coupons]
  );
  const usedCoupons = useMemo(
    () => allCoupons.filter((c) => isCouponUsed(c)),
    [allCoupons]
  );
  const unusedCoupons = useMemo(
    () => allCoupons.filter((c) => !isCouponUsed(c)),
    [allCoupons]
  );
  const filteredCoupons = useMemo(() => {
    if (couponFilter === "used") return usedCoupons;
    if (couponFilter === "unused") return unusedCoupons;
    return allCoupons;
  }, [couponFilter, usedCoupons, unusedCoupons, allCoupons]);

  return {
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
  };
}