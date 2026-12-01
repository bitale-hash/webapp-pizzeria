import React from 'react';
import AdminAssistant from '../../components/admin/AdminAssistant';
import RoleGuard from '../../components/RoleGuard';
import styles from './page.module.css';

export default function AdminAreaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGuard allowedRoles={['admin']}>
      <div className={styles.div}>
        {children}
        <AdminAssistant />
      </div>
    </RoleGuard>
  );
}