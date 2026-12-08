import React from 'react';
import RoleGuard from '../../components/RoleGuard';

export default function CorriereLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allowedRoles={['corriere','admin']}>
      {children}
    </RoleGuard>
  );
}