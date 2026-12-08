import React from 'react';
import RoleGuard from '../../components/RoleGuard';

export default function GestoreLayout({ children }: { children: React.ReactNode }) {
  return <RoleGuard allowedRoles={[ 'gestore','admin']}>{children}</RoleGuard>;
}