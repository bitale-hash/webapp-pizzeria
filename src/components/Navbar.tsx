// components/Navbar.tsx
'use client';

import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from 'next/navigation';
import { UserRole } from '../types';
import styles from './Navbar.module.css';
import LoginRegistrationBar from './LoginRegistrationBar';

interface NavItem {
  label: string;
  href: string;
}

const DEV_ROLE_SWITCHES: { role: UserRole; label: string; path: string }[] = [
  { role: 'cliente', label: 'CLIENTE', path: '/client' },
  { role: 'pizzaiolo', label: 'PIZZAIOLO', path: '/pizzaiolo' },
  { role: 'corriere', label: 'CORRIERE', path: '/corriere' },
  { role: 'cameriere', label: 'CAMERIERE', path: '/cameriere' },
  { role: 'gestore', label: 'GESTORE', path: '/gestore' },
  { role: 'admin', label: 'ADMIN', path: '/admin' },
];

const STAFF_ROLES_WITHOUT_LOGO = new Set<UserRole>([
  'admin',
  'pizzaiolo',
  'corriere',
  'cameriere',
]);

export default function Navbar() {
  const { user, login } = useAuth();
  const router = useRouter();
  const isDevBarVisible = process.env.NODE_ENV !== 'production';

  const handleRoleSwitch = async (role: UserRole, path: string) => {
  const ok = await login(role);
  if (ok) {
    router.push(path);
    router.refresh();
  }
};

  const handleLogoClick = () => {
    if (!user) {
      router.push('/');
      return;
    }

    switch (user.role) {
      case 'cliente':
        router.push('/client');
        break;
      case 'gestore':
        router.push('/gestore');
        break;
      case 'corriere':
        router.push('/corriere');
        break;
      case 'cameriere':
        router.push('/cameriere');
        break;
      default:
        router.push('/');
        break;
    }
  };

  const getRoleNavItems = (): NavItem[] => {
    if (!user) {
      return [
        { label: 'Menu', href: '/' },
        { label: 'Chi siamo', href: '/chi-siamo' },
      ];
    }

    switch (user.role) {
      case 'cliente':
        return [
          { label: 'Menu', href: '/client' },
          { label: 'Chi siamo', href: '/chi-siamo' },
          { label: 'I Miei Ordini', href: '/client/my-orders' },
          { label: 'Il Mio Profilo', href: '/client/profilo' },
        ];
      case 'gestore':
        return [
          { label: 'Cassa e Sala', href: '/gestore' },
          { label: 'Ingredienti & Consumi', href: '/gestore/gestione-ingredienti' },
          { label: 'Open Tab', href: '/gestore/opentab' },
        ];
      case 'pizzaiolo':
        return [{ label: 'KDS Cucina', href: '/pizzaiolo' }];
      case 'corriere':
        return [{ label: 'Dashboard Consegne (Rider)', href: '/corriere' }];
      case 'cameriere':
        return [
          { label: 'Dashboard Sala (Tavoli)', href: '/cameriere' },
          { label: '➕ Nuova Ordinazione Tavolo', href: '/cameriere/ordina' },
        ];
      case 'admin':
        return [
          { label: 'Gestione "Menu & Categorie"', href: '/admin' },
          { label: 'Gestione "Chi siamo"', href: '/admin/chi-siamo' },
          { label: 'Gestione "Configurazioni"', href: '/admin/settings' },
          { label: 'Gestione Avanzata', href: '/admin/gestione-avanzata' },
          { label: 'Promo & Fedeltà', href: '/admin/PromoEFedelta' },
          { label: 'Gestione Staff', href: '/admin/staff' },
          { label: 'Dati Proprietario', href: '/admin/owner-profile' },
        ];
      default:
        return [];
    }
  };

  const showLogo = !user || !STAFF_ROLES_WITHOUT_LOGO.has(user.role);
  const navItems = getRoleNavItems();

  return (
    <header className={styles.navbarHeader}>
      {isDevBarVisible && (
        <nav className={styles.devBar} aria-label="Dev Bar Ruoli">
          <div>
            <span className={styles.devTitle}>🛠️ Dev Bar (Ruoli)</span>
          </div>

          <div className={styles.devControlsContainer}>
            <span className={styles.devRoleStatus}>
              Ruolo attuale: <strong>{user?.role || 'nessuno'}</strong>
            </span>

            {DEV_ROLE_SWITCHES.map((item) => (
              <button
                key={item.role}
                type="button"
                className={styles.devRoleBtn}
                onClick={() => handleRoleSwitch(item.role, item.path)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>
      )}

      <LoginRegistrationBar />

      <div className={styles.mainNav}>
        <div className={styles.navLeftGroup}>
          {showLogo && (
            <button type="button" className={styles.logoText}>
              🍕 Pizzeria WebApp
            </button>
          )}

          {navItems.map((item) => (
            <button
              key={`${item.href}-${item.label}`}
              type="button"
              className={styles.navLinkBtn}
              onClick={() => router.push(item.href)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}