//src/components/RoleGuard.tsx
import React from 'react';
import { redirect } from 'next/navigation';
import { requireRole } from '../lib/auth';
import { UserRole } from '../types';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  redirectTo?: string;
  children: React.ReactNode;
}

function getSafeRedirectPath(target?: string): string {
  if (!target || !target.startsWith('/') || target.startsWith('//')) {
    return '/';
  }
  return target;
}

export default async function RoleGuard({
  allowedRoles,
  redirectTo = '/login',
  children,
}: RoleGuardProps) {
  const safeRedirect = getSafeRedirectPath(redirectTo);

  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) {
    redirect(safeRedirect);
  }

  const user = await requireRole(allowedRoles);

  if (!user) {
    redirect(safeRedirect);
  }

  return <>{children}</>;
}