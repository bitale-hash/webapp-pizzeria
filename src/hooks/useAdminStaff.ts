//src/hooks/useAdminStaff.ts

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type StaffRole = "pizzaiolo" | "corriere" | "cameriere" | "gestore";

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  phone: string | null;
  createdAt: string;
}

export const ROLE_LABELS: Record<StaffRole, string> = {
  gestore: "Gestore / Cassiere",
  pizzaiolo: "Pizzaiolo (Cucina)",
  cameriere: "Cameriere",
  corriere: "Corriere",
};

export function useAdminStaff() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form nuovo profilo
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("pizzaiolo");
  const [submitting, setSubmitting] = useState(false);

  // Stato modifica inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<StaffRole>("pizzaiolo");
  const [editPhone, setEditPhone] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [savingEditId, setSavingEditId] = useState<string | null>(null);

  // Conferma e stato eliminazione inline
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadStaff = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }

    try {
      const res = await fetch("/api/admin/staff", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!isMountedRef.current) return;

      if (res.ok && json?.success && Array.isArray(json.staff)) {
        setStaff(json.staff);
      } else {
        setError(json?.error || "Errore caricamento staff");
      }
    } catch {
      if (isMountedRef.current) {
        setError("Errore di rete");
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const handleCreate = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (submitting) return;

      const trimmedName = name.trim();
      const trimmedEmail = email.trim();
      if (!trimmedName || !trimmedEmail || !password) return;

      if (isMountedRef.current) setError(null);
      setSubmitting(true);
      try {
        const res = await fetch("/api/admin/staff", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            email: trimmedEmail,
            phone: phone.trim(),
            password,
            role,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!isMountedRef.current) return;

        if (!res.ok || json?.success === false || !json?.member) {
          setError(json?.error || "Errore creazione profilo");
        } else {
          setStaff((prev) => [json.member as StaffMember, ...prev]);
          setName("");
          setEmail("");
          setPhone("");
          setPassword("");
          setRole("pizzaiolo");
        }
      } catch {
        if (isMountedRef.current) {
          setError("Errore di rete durante la creazione del profilo");
        }
      } finally {
        if (isMountedRef.current) {
          setSubmitting(false);
        }
      }
    },
    [submitting, name, email, phone, password, role]
  );

  const startEdit = useCallback((member: StaffMember) => {
    setError(null);
    setConfirmDeleteId(null);
    setEditingId(member.id);
    setEditName(member.name);
    setEditRole(member.role);
    setEditPhone(member.phone || "");
    setEditPassword("");
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditPassword("");
  }, []);

  const handleSaveEdit = useCallback(
    async (id: string) => {
      if (savingEditId !== null) return;
      const trimmedName = editName.trim();
      if (!trimmedName) {
        setError("Il nome del membro dello staff è obbligatorio.");
        return;
      }

      if (isMountedRef.current) setError(null);
      setSavingEditId(id);
      try {
        const res = await fetch(`/api/admin/staff/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            role: editRole,
            phone: editPhone.trim(),
            ...(editPassword ? { password: editPassword } : {}),
          }),
        });
        const json = await res.json().catch(() => null);
        if (!isMountedRef.current) return;

        if (res.ok && json?.success !== false && json?.member) {
          setStaff((prev) =>
            prev.map((m) => (m.id === id ? (json.member as StaffMember) : m))
          );
          setEditingId(null);
          setEditPassword("");
        } else {
          setError(json?.error || "Errore aggiornamento profilo");
        }
      } catch {
        if (isMountedRef.current) {
          setError("Errore di rete durante l'aggiornamento del profilo");
        }
      } finally {
        if (isMountedRef.current) {
          setSavingEditId(null);
        }
      }
    },
    [savingEditId, editName, editRole, editPhone, editPassword]
  );

  const requestDelete = useCallback((id: string) => {
    setError(null);
    setConfirmDeleteId(id);
  }, []);

  const cancelDelete = useCallback(() => {
    setConfirmDeleteId(null);
  }, []);

  const handleDelete = useCallback(
    async (id: string) => {
      if (deletingId !== null) return;
      if (isMountedRef.current) setError(null);
      setDeletingId(id);
      try {
        const res = await fetch(`/api/admin/staff/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        const json = await res.json().catch(() => null);
        if (!isMountedRef.current) return;

        if (res.ok && json?.success !== false) {
          setStaff((prev) => prev.filter((m) => m.id !== id));
          setConfirmDeleteId(null);
        } else {
          setError(json?.error || "Errore durante l'eliminazione del profilo");
        }
      } catch {
        if (isMountedRef.current) {
          setError("Errore di rete durante l'eliminazione del profilo");
        }
      } finally {
        if (isMountedRef.current) {
          setDeletingId(null);
        }
      }
    },
    [deletingId]
  );

  return {
    staff,
    loading,
    error,
    name,
    setName,
    email,
    setEmail,
    phone,
    setPhone,
    password,
    setPassword,
    role,
    setRole,
    submitting,
    editingId,
    editName,
    setEditName,
    editRole,
    setEditRole,
    editPhone,
    setEditPhone,
    editPassword,
    setEditPassword,
    savingEditId,
    confirmDeleteId,
    deletingId,
    loadStaff,
    handleCreate,
    startEdit,
    cancelEdit,
    handleSaveEdit,
    requestDelete,
    cancelDelete,
    handleDelete,
  };
}