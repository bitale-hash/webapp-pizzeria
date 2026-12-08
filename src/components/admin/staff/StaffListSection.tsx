//src/components/admin/staff/StaffListSection.tsx

"use client";

import React from "react";
import styles from "../../../app/admin/staff/staff.module.css";
import {
  ROLE_LABELS,
  type StaffMember,
  type StaffRole,
} from "../../../hooks/useAdminStaff";

const ROLE_OPTIONS = Object.entries(ROLE_LABELS) as Array<[StaffRole, string]>;

interface StaffListSectionProps {
  staff: StaffMember[];
  loading: boolean;
  editingId: string | null;
  editName: string;
  editRole: StaffRole;
  editPhone: string;
  editPassword: string;
  savingEditId: string | null;
  confirmDeleteId: string | null;
  deletingId: string | null;
  onEditNameChange: (value: string) => void;
  onEditRoleChange: (value: StaffRole) => void;
  onEditPhoneChange: (value: string) => void;
  onEditPasswordChange: (value: string) => void;
  onStartEdit: (member: StaffMember) => void;
  onCancelEdit: () => void;
  onSaveEdit: (id: string) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (id: string) => void;
}

interface StaffMemberRowProps {
  member: StaffMember;
  isEditing: boolean;
  isSavingThis: boolean;
  isConfirmingDelete: boolean;
  isDeletingThis: boolean;
  hasAnyBusyAction: boolean;
  editName: string;
  editRole: StaffRole;
  editPhone: string;
  editPassword: string;
  onEditNameChange: (value: string) => void;
  onEditRoleChange: (value: StaffRole) => void;
  onEditPhoneChange: (value: string) => void;
  onEditPasswordChange: (value: string) => void;
  onStartEdit: (member: StaffMember) => void;
  onCancelEdit: () => void;
  onSaveEdit: (id: string) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (id: string) => void;
}

function StaffMemberRow({
  member,
  isEditing,
  isSavingThis,
  isConfirmingDelete,
  isDeletingThis,
  hasAnyBusyAction,
  editName,
  editRole,
  editPhone,
  editPassword,
  onEditNameChange,
  onEditRoleChange,
  onEditPhoneChange,
  onEditPasswordChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: StaffMemberRowProps) {
  return (
    <div className={styles.staffRow}>
      {isEditing ? (
        <div className={styles.editGrid}>
          <input
            type="text"
            aria-label={`Nome di ${member.name}`}
            className="input"
            value={editName}
            onChange={(e) => onEditNameChange(e.target.value)}
            disabled={isSavingThis}
          />
          <select
            aria-label={`Ruolo di ${member.name}`}
            className="select"
            value={editRole}
            onChange={(e) => onEditRoleChange(e.target.value as StaffRole)}
            disabled={isSavingThis}
          >
            {ROLE_OPTIONS.map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="tel"
            aria-label={`Telefono di ${member.name}`}
            className="input"
            value={editPhone}
            onChange={(e) => onEditPhoneChange(e.target.value)}
            placeholder="Telefono"
            disabled={isSavingThis}
          />
          <input
            type="password"
            autoComplete="new-password"
            aria-label={`Nuova password di ${member.name}`}
            className="input"
            value={editPassword}
            onChange={(e) => onEditPasswordChange(e.target.value)}
            placeholder="Nuova password (opz.)"
            disabled={isSavingThis}
          />
        </div>
      ) : (
        <div>
          <div className={styles.memberNameRow}>
            <span className={styles.memberName}>{member.name}</span>
            <span className={styles.roleBadge}>
              {ROLE_LABELS[member.role] || member.role}
            </span>
          </div>
          <div className={styles.memberMeta}>
            {member.email}
            {member.phone ? ` • ${member.phone}` : ""}
          </div>
        </div>
      )}

      <div className={styles.actionsGroup}>
        {isEditing ? (
          <>
            <button
              type="button"
              className={styles.saveButton}
              disabled={isSavingThis}
              aria-busy={isSavingThis}
              onClick={() => onSaveEdit(member.id)}
            >
              {isSavingThis ? "Salvataggio..." : "Salva"}
            </button>
            <button
              type="button"
              className="buttonToggle"
              disabled={isSavingThis}
              onClick={onCancelEdit}
            >
              Annulla
            </button>
          </>
        ) : isConfirmingDelete ? (
          <>
            <button
              type="button"
              className="buttonDanger"
              disabled={isDeletingThis}
              aria-busy={isDeletingThis}
              onClick={() => onConfirmDelete(member.id)}
            >
              {isDeletingThis ? "Eliminazione..." : "Conferma"}
            </button>
            <button
              type="button"
              className="buttonToggle"
              disabled={isDeletingThis}
              onClick={onCancelDelete}
            >
              Annulla
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="buttonToggle"
              disabled={hasAnyBusyAction}
              onClick={() => onStartEdit(member)}
            >
              Modifica
            </button>
            <button
              type="button"
              className="buttonDanger"
              disabled={hasAnyBusyAction}
              onClick={() => onRequestDelete(member.id)}
            >
              Elimina
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function StaffListSection({
  staff,
  loading,
  editingId,
  editName,
  editRole,
  editPhone,
  editPassword,
  savingEditId,
  confirmDeleteId,
  deletingId,
  onEditNameChange,
  onEditRoleChange,
  onEditPhoneChange,
  onEditPasswordChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: StaffListSectionProps) {
  const hasAnyBusyAction = deletingId !== null || savingEditId !== null;

  return (
    <section className="section">
      <h2 className="sectionTitle">Profili Attivi ({staff.length})</h2>

      {loading ? (
        <p role="status" className="subtitle">
          Caricamento...
        </p>
      ) : staff.length === 0 ? (
        <p className="subtitle">Nessun profilo staff presente.</p>
      ) : (
        <div className={styles.staffList}>
          {staff.map((m) => (
            <StaffMemberRow
              key={m.id}
              member={m}
              isEditing={editingId === m.id}
              isSavingThis={savingEditId === m.id}
              isConfirmingDelete={confirmDeleteId === m.id}
              isDeletingThis={deletingId === m.id}
              hasAnyBusyAction={hasAnyBusyAction}
              editName={editName}
              editRole={editRole}
              editPhone={editPhone}
              editPassword={editPassword}
              onEditNameChange={onEditNameChange}
              onEditRoleChange={onEditRoleChange}
              onEditPhoneChange={onEditPhoneChange}
              onEditPasswordChange={onEditPasswordChange}
              onStartEdit={onStartEdit}
              onCancelEdit={onCancelEdit}
              onSaveEdit={onSaveEdit}
              onRequestDelete={onRequestDelete}
              onCancelDelete={onCancelDelete}
              onConfirmDelete={onConfirmDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}