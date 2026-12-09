//src/hooks/useOwnerProfile.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../context/AuthContext";

export type OwnerProfile = {
  id: string;
  firstName: string;
  lastName: string;
  businessName: string;
  vatNumber: string | null;
  fiscalCode: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  province: string | null;
  phone: string | null;
  email: string | null;
  pec: string | null;
  sdiCode: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OwnerProfileFormState = {
  firstName: string;
  lastName: string;
  businessName: string;
  vatNumber: string;
  fiscalCode: string;
  address: string;
  city: string;
  postalCode: string;
  province: string;
  phone: string;
  email: string;
  pec: string;
  sdiCode: string;
};

export const EMPTY_OWNER_PROFILE_FORM: OwnerProfileFormState = {
  firstName: "",
  lastName: "",
  businessName: "",
  vatNumber: "",
  fiscalCode: "",
  address: "",
  city: "",
  postalCode: "",
  province: "",
  phone: "",
  email: "",
  pec: "",
  sdiCode: "",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function profileToForm(profile: OwnerProfile): OwnerProfileFormState {
  return {
    firstName: profile.firstName ?? "",
    lastName: profile.lastName ?? "",
    businessName: profile.businessName ?? "",
    vatNumber: profile.vatNumber ?? "",
    fiscalCode: profile.fiscalCode ?? "",
    address: profile.address ?? "",
    city: profile.city ?? "",
    postalCode: profile.postalCode ?? "",
    province: profile.province ?? "",
    phone: profile.phone ?? "",
    email: profile.email ?? "",
    pec: profile.pec ?? "",
    sdiCode: profile.sdiCode ?? "",
  };
}

function normalizeFormPayload(form: OwnerProfileFormState): OwnerProfileFormState {
  return {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    businessName: form.businessName.trim(),
    vatNumber: form.vatNumber.trim().toUpperCase(),
    fiscalCode: form.fiscalCode.trim().toUpperCase(),
    address: form.address.trim(),
    city: form.city.trim(),
    postalCode: form.postalCode.trim(),
    province: form.province.trim().toUpperCase(),
    phone: form.phone.trim(),
    email: form.email.trim().toLowerCase(),
    pec: form.pec.trim().toLowerCase(),
    sdiCode: form.sdiCode.trim().toUpperCase(),
  };
}

function validateFormPayload(payload: OwnerProfileFormState): string | null {
  if (!payload.firstName || !payload.lastName || !payload.businessName) {
    return "Compila nome titolare, cognome titolare e ragione sociale.";
  }

  if (payload.email && !EMAIL_REGEX.test(payload.email)) {
    return "Inserisci un indirizzo email amministrativo valido.";
  }

  if (payload.pec && !EMAIL_REGEX.test(payload.pec)) {
    return "Inserisci un indirizzo PEC valido.";
  }

  return null;
}

export function useOwnerProfile() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [authChecking, setAuthChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<OwnerProfile | null>(null);
  const [form, setForm] = useState<OwnerProfileFormState>(
    EMPTY_OWNER_PROFILE_FORM
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadProfile = useCallback(async () => {
    if (!isMountedRef.current) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const meRes = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "include",
      });
      if (!isMountedRef.current) return;

      if (meRes.status === 401) {
        await refreshUser();
        if (!isMountedRef.current) return;
        router.replace("/login");
        return;
      }

      if (meRes.ok) {
        const meData = await meRes.json().catch(() => null);
        if (!isMountedRef.current) return;

        if (!meData?.user) {
          await refreshUser();
          if (!isMountedRef.current) return;
          router.replace("/login");
          return;
        }
        if (meData.user.role !== "admin") {
          router.replace("/");
          return;
        }
        setAdminEmail(
          typeof meData.user.email === "string" ? meData.user.email : null
        );
      }

      if (!isMountedRef.current) return;
      setAuthChecking(false);

      const res = await fetch("/api/admin/owner-profile", {
        cache: "no-store",
        credentials: "include",
      });
      if (!isMountedRef.current) return;

      const data = await res.json().catch(() => null);
      if (!isMountedRef.current) return;

      if (res.status === 401) {
        await refreshUser();
        if (!isMountedRef.current) return;
        router.replace("/login");
        return;
      }

      if (res.status === 403) {
        setErrorMsg("Accesso riservato agli amministratori.");
        setLoading(false);
        return;
      }

      if (!res.ok || !data?.success) {
        setErrorMsg(
          data?.error || "Errore nel caricamento dei dati proprietario."
        );
        setLoading(false);
        return;
      }

      const loaded: OwnerProfile | null = data.profile ?? null;
      setProfile(loaded);
      setForm(loaded ? profileToForm(loaded) : EMPTY_OWNER_PROFILE_FORM);
    } catch {
      if (!isMountedRef.current) return;
      setErrorMsg("Errore di rete durante il caricamento.");
    } finally {
      if (isMountedRef.current) {
        setAuthChecking(false);
        setLoading(false);
      }
    }
  }, [router, refreshUser]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleFieldChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const { name, value } = e.target;
      setForm((prev) => ({ ...prev, [name]: value }));
    },
    []
  );

  const handleResetForm = useCallback(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setForm(profile ? profileToForm(profile) : EMPTY_OWNER_PROFILE_FORM);
  }, [profile]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (submitting || deleting) return;

      setErrorMsg(null);
      setSuccessMsg(null);

      const normalized = normalizeFormPayload(form);
      const validationError = validateFormPayload(normalized);
      if (validationError) {
        setErrorMsg(validationError);
        return;
      }

      setSubmitting(true);
      try {
        const isEditing = Boolean(profile?.id);
        const url = isEditing
          ? `/api/admin/owner-profile/${encodeURIComponent(profile!.id)}`
          : "/api/admin/owner-profile";
        const method = isEditing ? "PATCH" : "POST";

        const res = await fetch(url, {
          method,
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(normalized),
        });

        const data = await res.json().catch(() => null);
        if (!isMountedRef.current) return;

        if (!res.ok || !data?.success || !data?.profile) {
          setErrorMsg(data?.error || "Errore durante il salvataggio.");
          return;
        }

        const saved: OwnerProfile = data.profile;
        setProfile(saved);
        setForm(profileToForm(saved));
        setSuccessMsg(
          isEditing
            ? "Dati proprietario e fiscali aggiornati con successo."
            : "Profilo proprietario e dati fiscali creati con successo."
        );
      } catch {
        if (!isMountedRef.current) return;
        setErrorMsg("Errore di rete durante il salvataggio.");
      } finally {
        if (isMountedRef.current) {
          setSubmitting(false);
        }
      }
    },
    [submitting, deleting, form, profile]
  );

  const handleDelete = useCallback(async () => {
    if (!profile?.id || deleting || submitting) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setDeleting(true);

    try {
      const res = await fetch(
        `/api/admin/owner-profile/${encodeURIComponent(profile.id)}`,
        { method: "DELETE", credentials: "include" }
      );
      const data = await res.json().catch(() => null);
      if (!isMountedRef.current) return;

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "Errore durante l'eliminazione.");
        return;
      }

      setProfile(null);
      setForm(EMPTY_OWNER_PROFILE_FORM);
      setShowDeleteModal(false);
      setSuccessMsg("Profilo proprietario eliminato.");
    } catch {
      if (!isMountedRef.current) return;
      setErrorMsg("Errore di rete durante l'eliminazione.");
    } finally {
      if (isMountedRef.current) {
        setDeleting(false);
      }
    }
  }, [profile, deleting, submitting]);

  const openDeleteModal = useCallback(() => {
    if (submitting || deleting) return;
    setShowDeleteModal(true);
  }, [submitting, deleting]);

  const closeDeleteModal = useCallback(() => {
    if (deleting) return;
    setShowDeleteModal(false);
  }, [deleting]);

  return {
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
    loadProfile,
    handleFieldChange,
    handleResetForm,
    handleSubmit,
    handleDelete,
    openDeleteModal,
    closeDeleteModal,
  };
}