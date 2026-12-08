import React from 'react';
import RoleGuard from '../../components/RoleGuard';

export default function PizzaioloLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allowedRoles={['pizzaiolo','admin']}>
      {children}
    </RoleGuard>
  );
}