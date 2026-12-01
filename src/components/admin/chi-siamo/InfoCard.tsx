'use client';

import React, { useEffect, useState } from 'react';
import styles from './AdminChiSiamo.module.css';

interface Props {
  restaurantName: string;
  setRestaurantName: (v: string) => void;
  address: string;
  setAddress: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  webAppUrl?: string;
  setWebAppUrl?: (v: string) => void;
  qrCodeUrl?: string;
  setQrCodeUrl?: (v: string) => void;
  showQrGenerator?: boolean;
}

function normalizeWebAppUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(trimmed);
  return `${isLocal ? 'http' : 'https'}://${trimmed}`;
}

export default function InfoAndHoursCard({
  restaurantName,
  setRestaurantName,
  address,
  setAddress,
  phone,
  setPhone,
  email,
  setEmail,
  webAppUrl = '',
  setWebAppUrl,
  qrCodeUrl = '',
  setQrCodeUrl,
  showQrGenerator = true,
}: Props) {
  const [localWebAppUrl, setLocalWebAppUrl] = useState(webAppUrl);
  const [localQrCodeUrl, setLocalQrCodeUrl] = useState(qrCodeUrl);
  const [generatedUrl, setGeneratedUrl] = useState(webAppUrl);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const activeWebAppUrl = setWebAppUrl ? webAppUrl : localWebAppUrl;
  const activeQrCodeUrl = setQrCodeUrl ? qrCodeUrl : localQrCodeUrl;

  const updateWebAppUrl = (value: string) => {
    if (setWebAppUrl) {
      setWebAppUrl(value);
    } else {
      setLocalWebAppUrl(value);
    }
  };

  const updateQrCodeUrl = (value: string) => {
    if (setQrCodeUrl) {
      setQrCodeUrl(value);
    } else {
      setLocalQrCodeUrl(value);
    }
  };

  useEffect(() => {
    let active = true;

    async function loadGeneralInfo() {
      try {
        const res = await fetch('/api/general', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data) return;

        if (data.webAppUrl) {
          updateWebAppUrl(data.webAppUrl);
          setGeneratedUrl(data.webAppUrl);
        }
        if (data.qrCodeUrl) {
          updateQrCodeUrl(data.qrCodeUrl);
        }
      } catch (err) {
        console.error('Errore caricamento /api/general:', err);
      }
    }

    loadGeneralInfo();
    return () => {
      active = false;
    };
  }, []);

  const handleGenerateQr = async () => {
    const normalized = normalizeWebAppUrl(activeWebAppUrl);
    if (!normalized) return;

    updateWebAppUrl(normalized);
    setGeneratedUrl(normalized);
    setStatusMessage(null);

    try {
      setIsSaving(true);
      const formData = new FormData();
      formData.append('restaurantName', restaurantName || '');
      formData.append('address', address || '');
      formData.append('phone', phone || '');
      formData.append('email', email || '');
      formData.append('webAppUrl', normalized);
      formData.append('generateQr', 'true');

      const res = await fetch('/api/general', {
        method: 'POST',
        body: formData,
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Errore salvataggio');
      }

      if (result.data?.qrCodeUrl) {
        updateQrCodeUrl(result.data.qrCodeUrl);
      }
      if (result.data?.webAppUrl) {
        setGeneratedUrl(result.data.webAppUrl);
      }

      setStatusMessage('Link e QR Code salvati sul database.');
    } catch {
      setStatusMessage('Errore durante il salvataggio sul database.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadQr = async () => {
    if (!activeQrCodeUrl) return;
    try {
      const res = await fetch(activeQrCodeUrl);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = (restaurantName || 'pizzeria')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      link.href = objectUrl;
      link.download = `qr-${slug}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(activeQrCodeUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Blocco 1: Informazioni del Locale */}
      <div className="cardBox">
        <h2 className="cardTitle">3. Informazioni del Locale</h2>
        <div className={styles.gridTwoCols}>
          <div>
            <label className="label">Nome Attività</label>
            <input
              type="text"
              value={restaurantName}
              onChange={(e) => setRestaurantName(e.target.value)}
              className={`input ${styles.compactInput}`}
            />
          </div>
          <div>
            <label className="label">Indirizzo</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={`input ${styles.compactInput}`}
            />
          </div>
          <div>
            <label className="label">Telefono</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={`input ${styles.compactInput}`}
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`input ${styles.compactInput}`}
            />
          </div>
        </div>
      </div>

      {/* Blocco 2: Link WebApp Pizzeria & QR Code */}
      {showQrGenerator && (
        <div className={`cardBox ${styles.qrSection}`}>
          <h3 className="cardTitle">QR Code WebApp</h3>

          <div className={styles.qrLinkRow}>
            <div className={styles.qrInputGroup}>
              <label className="label">Link WebApp Pizzeria</label>
              <input
                type="text"
                placeholder="ristorante.bluese.com"
                value={activeWebAppUrl}
                onChange={(e) => updateWebAppUrl(e.target.value)}
                className={`input ${styles.compactInput}`}
              />
            </div>

            <button
              type="button"
              className={`button ${styles.qrGenerateButton}`}
              onClick={handleGenerateQr}
              disabled={!activeWebAppUrl.trim() || isSaving}
            >
              {isSaving ? 'Salvataggio...' : 'Genera QR Code'}
            </button>
          </div>

          {statusMessage && (
            <span className={styles.qrTargetUrl}>{statusMessage}</span>
          )}

          {activeQrCodeUrl && (
            <div className={styles.qrPreviewBox}>
              <img
                src={activeQrCodeUrl}
                alt={`QR Code per ${generatedUrl || activeWebAppUrl}`}
                className={styles.qrImage}
              />
              <span className={styles.qrTargetUrl}>
                {generatedUrl || normalizeWebAppUrl(activeWebAppUrl)}
              </span>
              <div className={styles.qrActions}>
                <button
                  type="button"
                  className="buttonToggle"
                  onClick={handleDownloadQr}
                >
                  Scarica QR Code
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}