//tests/components/RoleGuard.test.tsx
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock('../../src/lib/auth', () => ({
  requireRole: mocks.requireRole,
}));

vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
}));

import RoleGuard from '../../src/components/RoleGuard';

describe('Component RoleGuard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renderizza i children quando requireRole restituisce un utente autorizzato', async () => {
    mocks.requireRole.mockResolvedValueOnce({
      id: 'u-1',
      name: 'Admin',
      role: 'admin',
    });

    const element = await RoleGuard({
      allowedRoles: ['admin'],
      children: <div>Area Protetta</div>,
    });

    render(element);
    expect(screen.getByText('Area Protetta')).toBeInTheDocument();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('reindirizza a /login se requireRole restituisce null', async () => {
    mocks.requireRole.mockResolvedValueOnce(null);

    await expect(
      RoleGuard({
        allowedRoles: ['admin', 'gestore'],
        children: <div>Area Protetta</div>,
      })
    ).rejects.toThrow('NEXT_REDIRECT:/login');

    expect(mocks.redirect).toHaveBeenCalledWith('/login');
  });

  it('blocca redirect esterni non sicuri e usa / come fallback', async () => {
    mocks.requireRole.mockResolvedValueOnce(null);

    await expect(
      RoleGuard({
        allowedRoles: ['admin'],
        redirectTo: '//evil.com',
        children: <div>Area Protetta</div>,
      })
    ).rejects.toThrow('NEXT_REDIRECT:/');

    expect(mocks.redirect).toHaveBeenCalledWith('/');
  });
});