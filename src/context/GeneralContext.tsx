// src/context/GeneralContext.tsx
'use client';
import React, { createContext, useContext, useState, useEffect } from 'react';

export interface OpeningHour {
  day: string;
  isOpen: boolean;
  hours: string;
}

export interface GeneralData {
  title: string;
  subtitle: string;
  description: string;
  presentationImage: string;
  bookingTitle: string;
  bookingDescription: string;
  bookingBgImage: string;
  restaurantName: string;
  address: string;
  phone: string;
  email: string;
  openingHours: OpeningHour[];
  facebook: string;
  instagram: string;
  whatsapp: string;
  footerLogo: string;
  webAppUrl?: string;
  qrCodeUrl?: string;
}

export interface UpdateGeneralPayload extends Partial<GeneralData> {
  presentationImageFile?: File | null;
  bookingBgImageFile?: File | null;
  footerLogoFile?: File | null;
}

interface GeneralContextType {
  generalData: GeneralData;
  isLoading: boolean;
  error: string | null;
  updateGeneralData: (newData: UpdateGeneralPayload) => Promise<void>;
  updateOpeningHour: (
    index: number,
    isOpen: boolean,
    hours: string
  ) => Promise<void>;
}

const GeneralContext = createContext<GeneralContextType | undefined>(undefined);

const defaultOpeningHours: OpeningHour[] = [
  { day: 'Lunedì', isOpen: false, hours: 'Chiuso' },
  { day: 'Martedì', isOpen: true, hours: '10:00 → 14:00 / 18:00 → 23:00' },
  { day: 'Mercoledì', isOpen: true, hours: '10:00 → 14:00 / 18:00 → 23:00' },
  { day: 'Giovedì', isOpen: true, hours: '10:00 → 14:00 / 18:00 → 23:00' },
  { day: 'Venerdì', isOpen: true, hours: '10:00 → 14:00 / 18:00 → 23:00' },
  { day: 'Sabato', isOpen: true, hours: '10:00 → 23:00' },
  { day: 'Domenica', isOpen: true, hours: '19:00 → 23:00' },
];

const defaultGeneralData: GeneralData = {
  title: '',
  subtitle: '',
  description: '',
  presentationImage: '',
  bookingTitle: '',
  bookingDescription: '',
  bookingBgImage: '',
  restaurantName: '',
  address: '',
  phone: '',
  email: '',
  openingHours: defaultOpeningHours,
  facebook: '',
  instagram: '',
  whatsapp: '',
  footerLogo: '',
  webAppUrl: '',
  qrCodeUrl: '',
};

export const GeneralProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [generalData, setGeneralData] =
    useState<GeneralData>(defaultGeneralData);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetch('/api/general', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: unknown) => {
        if (!active) return;
        if (
          typeof data === 'object' &&
          data !== null &&
          !Array.isArray(data) &&
          Object.keys(data).length > 0
        ) {
          const rec = data as Partial<GeneralData> & {
            data?: Partial<GeneralData>;
          };
          const source =
            rec.data && typeof rec.data === 'object' ? rec.data : rec;

          setGeneralData((prev) => ({
            ...prev,
            ...source,
            openingHours:
              Array.isArray(source.openingHours) &&
              source.openingHours.length > 0
                ? source.openingHours
                : prev.openingHours,
            webAppUrl: source.webAppUrl ?? prev.webAppUrl ?? '',
            qrCodeUrl: source.qrCodeUrl ?? prev.qrCodeUrl ?? '',
          }));
        }
        setError(null);
      })
      .catch((err: unknown) => {
        console.error('Errore caricamento dati generali dal DB:', err);
        if (active) {
          setError('Errore nel caricamento dei dati generali');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateGeneralData = async (newData: UpdateGeneralPayload) => {
    try {
      const formData = new FormData();

      if (newData.title !== undefined) formData.append('title', newData.title);
      if (newData.subtitle !== undefined)
        formData.append('subtitle', newData.subtitle);
      if (newData.description !== undefined)
        formData.append('description', newData.description);
      if (newData.bookingTitle !== undefined)
        formData.append('bookingTitle', newData.bookingTitle);
      if (newData.bookingDescription !== undefined)
        formData.append('bookingDescription', newData.bookingDescription);
      if (newData.restaurantName !== undefined)
        formData.append('restaurantName', newData.restaurantName);
      if (newData.address !== undefined)
        formData.append('address', newData.address);
      if (newData.phone !== undefined) formData.append('phone', newData.phone);
      if (newData.email !== undefined) formData.append('email', newData.email);
      if (newData.facebook !== undefined)
        formData.append('facebook', newData.facebook);
      if (newData.instagram !== undefined)
        formData.append('instagram', newData.instagram);
      if (newData.whatsapp !== undefined)
        formData.append('whatsapp', newData.whatsapp);

      if (newData.openingHours !== undefined) {
        formData.append('openingHours', JSON.stringify(newData.openingHours));
      }

      if (newData.presentationImageFile) {
        formData.append('presentationImage', newData.presentationImageFile);
      } else if (newData.presentationImage === '') {
        formData.append('removePresentationImage', 'true');
      }

      if (newData.bookingBgImageFile) {
        formData.append('bookingBgImage', newData.bookingBgImageFile);
      } else if (newData.bookingBgImage === '') {
        formData.append('removeBookingBgImage', 'true');
      }

      if (newData.footerLogoFile) {
        formData.append('footerLogo', newData.footerLogoFile);
      } else if (newData.footerLogo === '') {
        formData.append('removeFooterLogo', 'true');
      }

      const response = await fetch('/api/general', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        const errMsg = result?.error || 'Errore durante il salvataggio';
        setError(errMsg);
        throw new Error(errMsg);
      }

      const cleanData = { ...newData } as UpdateGeneralPayload;
      delete cleanData.presentationImageFile;
      delete cleanData.bookingBgImageFile;
      delete cleanData.footerLogoFile;
      delete cleanData.webAppUrl;
      delete cleanData.qrCodeUrl;

      const serverData = (result.data || {}) as Partial<GeneralData>;

      setGeneralData((prev) => ({
        ...prev,
        ...cleanData,
        ...serverData,
        webAppUrl: serverData.webAppUrl || prev.webAppUrl || '',
        qrCodeUrl: serverData.qrCodeUrl || prev.qrCodeUrl || '',
      }));
      setError(null);
    } catch (error: unknown) {
      console.error('Errore nel salvataggio sul database:', error);
      throw error;
    }
  };

  const updateOpeningHour = async (
    index: number,
    isOpen: boolean,
    hours: string
  ) => {
    if (index < 0 || index >= generalData.openingHours.length) return;
    const newHours = [...generalData.openingHours];
    newHours[index] = { ...newHours[index], isOpen, hours };
    await updateGeneralData({ openingHours: newHours });
  };

  return (
    <GeneralContext.Provider
      value={{
        generalData,
        isLoading,
        error,
        updateGeneralData,
        updateOpeningHour,
      }}
    >
      {children}
    </GeneralContext.Provider>
  );
};

export const useGeneral = () => {
  const context = useContext(GeneralContext);
  if (!context) {
    throw new Error(
      "useGeneral deve essere usato all'interno di un GeneralProvider"
    );
  }
  return context;
};
