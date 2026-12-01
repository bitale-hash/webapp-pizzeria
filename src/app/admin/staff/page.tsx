//src/app/admin/staff/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import styles from "./staff.module.css";

type StaffRole = 'pizzaiolo' | 'corriere' | 'cameriere' | 'gestore';

interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  phone: string | null;
  createdAt: string;
}

const ROLE_LABELS: Record<StaffRole, string> = {
  gestore: 'Gestore / Cassiere',
  pizzaiolo: 'Pizzaiolo (Cucina)',
  cameriere: 'Cameriere',
  corriere: 'Corriere',
};

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form nuovo profilo
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffRole>('pizzaiolo');
  const [submitting, setSubmitting] = useState(false);

  // Stato modifica inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<StaffRole>('pizzaiolo');
  const [editPhone, setEditPhone] = useState('');
  const [editPassword, setEditPassword] = useState('');

  const loadStaff = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/staff');
      const json = await res.json();
      if (json.success) {
        setStaff(json.staff);
      } else {
        setError(json.error || 'Errore caricamento staff');
      }
    } catch {
      setError('Errore di rete');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, password, role }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Errore creazione profilo');
      } else {
        setStaff((prev) => [json.member, ...prev]);
        setName('');
        setEmail('');
        setPhone('');
        setPassword('');
        setRole('pizzaiolo');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (m: StaffMember) => {
    setEditingId(m.id);
    setEditName(m.name);
    setEditRole(m.role);
    setEditPhone(m.phone || '');
    setEditPassword('');
  };

  const handleSaveEdit = async (id: string) => {
    setError(null);
    const res = await fetch(`/api/admin/staff/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: editName,
        role: editRole,
        phone: editPhone,
        ...(editPassword ? { password: editPassword } : {}),
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setStaff((prev) => prev.map((m) => (m.id === id ? json.member : m)));
      setEditingId(null);
    } else {
      setError(json.error || 'Errore aggiornamento profilo');
    }
  };

  const handleDelete = async (id: string, memberName: string) => {
    if (!confirm(`Eliminare definitivamente il profilo di ${memberName}?`)) return;
    const res = await fetch(`/api/admin/staff/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setStaff((prev) => prev.filter((m) => m.id !== id));
    }
  };

  return (
    <div className="mainContainer">
      <div className="header">
        <div>
          <h1 className="title">Gestione Staff</h1>
          <p className="subtitle">
            Crea, modifica o elimina profili per pizzaioli, corrieri, camerieri e gestori.
          </p>
        </div>
      </div>

      {error && <div className={styles.errorBox}>{error}</div>}

      <section className="section">
        <h2 className="sectionTitle">Nuovo Membro Staff</h2>
        <form onSubmit={handleCreate} className={styles.formGrid}>
          <div>
            <label className="label">Nome e Cognome *</label>
            <input
              type="text"
              className="input"
              placeholder="Es. Mario Rossi"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label">Ruolo *</label>
            <select
              className="select"
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
            >
              {Object.entries(ROLE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Email *</label>
            <input
              type="email"
              className="input"
              placeholder="staff@pizzeria.it"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label">Telefono</label>
            <input
              type="tel"
              className="input"
              placeholder="+39 333 0000000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div>
            <label className="label">Password (min. 6 caratteri) *</label>
            <input
              type="password"
              className="input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <div>
            <button type="submit" className="submitButton" disabled={submitting}>
              {submitting ? 'Creazione...' : 'Crea Profilo'}
            </button>
          </div>
        </form>
      </section>

      <section className="section">
        <h2 className="sectionTitle">Profili Attivi ({staff.length})</h2>

        {loading ? (
          <p className="subtitle">Caricamento...</p>
        ) : staff.length === 0 ? (
          <p className="subtitle">Nessun profilo staff presente.</p>
        ) : (
          <div className={styles.staffList}>
            {staff.map((m) => (
              <div key={m.id} className={styles.staffRow}>
                {editingId === m.id ? (
                  <div className={styles.editGrid}>
                    <input
                      className="input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                    <select
                      className="select"
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as StaffRole)}
                    >
                      {Object.entries(ROLE_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <input
                      className="input"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="Telefono"
                    />
                    <input
                      type="password"
                      className="input"
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                      placeholder="Nuova password (opz.)"
                    />
                  </div>
                ) : (
                  <div>
                    <div className={styles.memberNameRow}>
                      <span className={styles.memberName}>{m.name}</span>
                      <span className={styles.roleBadge}>
                        {ROLE_LABELS[m.role] || m.role}
                      </span>
                    </div>
                    <div className={styles.memberMeta}>
                      {m.email}
                      {m.phone ? ` • ${m.phone}` : ''}
                    </div>
                  </div>
                )}

                <div className={styles.actionsGroup}>
                  {editingId === m.id ? (
                    <>
                      <button
                        type="button"
                        className={styles.saveButton}
                        onClick={() => handleSaveEdit(m.id)}
                      >
                        Salva
                      </button>
                      <button
                        type="button"
                        className="buttonToggle"
                        onClick={() => setEditingId(null)}
                      >
                        Annulla
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="buttonToggle"
                        onClick={() => startEdit(m)}
                      >
                        Modifica
                      </button>
                      <button
                        type="button"
                        className="buttonDanger"
                        onClick={() => handleDelete(m.id, m.name)}
                      >
                        Elimina
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}