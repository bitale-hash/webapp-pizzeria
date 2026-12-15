import React from 'react';
import RoleGuard from '../../components/RoleGuard';
import { LanguageProvider } from '../../context/LanguageContext';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allowedRoles={['cliente', 'admin']}>
      <LanguageProvider>{children}</LanguageProvider>
    </RoleGuard>
  );
}