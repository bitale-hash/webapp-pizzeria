import React from 'react';
import RoleGuard from '../../components/RoleGuard';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard
      allowedRoles={['cliente','admin']}
    >
      {children}
    </RoleGuard>
  );
}