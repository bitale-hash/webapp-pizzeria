import React from 'react';
import RoleGuard from '../../components/RoleGuard';

export default function CameriereLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allowedRoles={['cameriere','admin']}>
      {children}
    </RoleGuard>
  );
}