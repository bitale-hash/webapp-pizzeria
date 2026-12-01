import React from "react";
import { redirect } from "next/navigation";
import { isDevAuthBypassEnabled, requireRole } from "../lib/auth";
import { UserRole } from "../types";

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export default async function RoleGuard({
  allowedRoles,
  children,
}: RoleGuardProps) {
  const user = await requireRole(allowedRoles);

  if (user) {
    return <>{children}</>;
  }

  // Solo in sviluppo locale (mai in produzione) se l'utente non ha ancora una sessione reale
  if (isDevAuthBypassEnabled()) {
    return <>{children}</>;
  }

  redirect("/login");
}