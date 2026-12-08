"use client";

import React from "react";
import styles from "./staff.module.css";
import { useAdminStaff } from "../../../hooks/useAdminStaff";
import { StaffCreateForm } from "../../../components/admin/staff/StaffCreateForm";
import { StaffListSection } from "../../../components/admin/staff/StaffListSection";

export default function AdminStaffPage() {
  const {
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
    handleCreate,
    startEdit,
    cancelEdit,
    handleSaveEdit,
    requestDelete,
    cancelDelete,
    handleDelete,
  } = useAdminStaff();

  return (
    <div className="mainContainer">
      <div className="header">
        <div>
          <h1 className="title">Gestione Staff</h1>
          <p className="subtitle">
            Crea, modifica o elimina profili per pizzaioli, corrieri, camerieri
            e gestori.
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" className={styles.errorBox}>
          {error}
        </div>
      )}

      <StaffCreateForm
        name={name}
        email={email}
        phone={phone}
        password={password}
        role={role}
        submitting={submitting}
        onNameChange={setName}
        onEmailChange={setEmail}
        onPhoneChange={setPhone}
        onPasswordChange={setPassword}
        onRoleChange={setRole}
        onSubmit={handleCreate}
      />

      <StaffListSection
        staff={staff}
        loading={loading}
        editingId={editingId}
        editName={editName}
        editRole={editRole}
        editPhone={editPhone}
        editPassword={editPassword}
        savingEditId={savingEditId}
        confirmDeleteId={confirmDeleteId}
        deletingId={deletingId}
        onEditNameChange={setEditName}
        onEditRoleChange={setEditRole}
        onEditPhoneChange={setEditPhone}
        onEditPasswordChange={setEditPassword}
        onStartEdit={startEdit}
        onCancelEdit={cancelEdit}
        onSaveEdit={handleSaveEdit}
        onRequestDelete={requestDelete}
        onCancelDelete={cancelDelete}
        onConfirmDelete={handleDelete}
      />
    </div>
  );
}