// src/app/admin/chi-siamo/page.tsx
'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useGeneral, type GeneralData } from '../../../context/GeneralContext';

import PresentationCard from '../../../components/admin/chi-siamo/PresentationCard';
import BookingCard from '../../../components/admin/chi-siamo/BookingCard';
import InfoCard from '../../../components/admin/chi-siamo/InfoCard';
import SocialAndFooterCard from '../../../components/admin/chi-siamo/SocialAndFooterCard';
import ConfirmModal from '../../../components/ConfirmModal';

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ACCESS_DENIED_STYLE: React.CSSProperties = {
  minHeight: '100vh',
};

const PAGE_TITLE_STYLE: React.CSSProperties = {
  marginBottom: '2rem',
};

const FORM_STYLE: React.CSSProperties = {
  gap: '2rem',
};

interface ModalState {
  isOpen: boolean;
  title: string;
  message: string;
  variant: 'danger' | 'primary';
}

const INITIAL_MODAL_STATE: ModalState = {
  isOpen: false,
  title: '',
  message: '',
  variant: 'primary',
};

interface FormProps {
  generalData: GeneralData;
  updateGeneralData: ReturnType<typeof useGeneral>['updateGeneralData'];
}

function AdminChiSiamoForm({ generalData, updateGeneralData }: FormProps) {
  const [title, setTitle] = useState(generalData.title || '');
  const [subtitle, setSubtitle] = useState(generalData.subtitle || '');
  const [description, setDescription] = useState(generalData.description || '');
  const [presentationImage, setPresentationImage] = useState(
    generalData.presentationImage || ''
  );
  const [presentationImageFile, setPresentationImageFile] =
    useState<File | null>(null);

  const [bookingTitle, setBookingTitle] = useState(
    generalData.bookingTitle || ''
  );
  const [bookingDescription, setBookingDescription] = useState(
    generalData.bookingDescription || ''
  );
  const [bookingBgImage, setBookingBgImage] = useState(
    generalData.bookingBgImage || ''
  );
  const [bookingBgImageFile, setBookingBgImageFile] = useState<File | null>(
    null
  );

  const [restaurantName, setRestaurantName] = useState(
    generalData.restaurantName || ''
  );
  const [address, setAddress] = useState(generalData.address || '');
  const [phone, setPhone] = useState(generalData.phone || '');
  const [email, setEmail] = useState(generalData.email || '');

  const [facebook, setFacebook] = useState(generalData.facebook || '');
  const [instagram, setInstagram] = useState(generalData.instagram || '');
  const [whatsapp, setWhatsapp] = useState(generalData.whatsapp || '');
  const [footerLogo, setFooterLogo] = useState(generalData.footerLogo || '');
  const [footerLogoFile, setFooterLogoFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [modalConfig, setModalConfig] =
    useState<ModalState>(INITIAL_MODAL_STATE);

  const activeReadersRef = useRef<Set<FileReader>>(new Set());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const readers = activeReadersRef.current;

    return () => {
      isMountedRef.current = false;
      readers.forEach((reader) => {
        if (reader.readyState === FileReader.LOADING) {
          reader.abort();
        }
      });
      readers.clear();
    };
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalConfig((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleImageUpload = useCallback(
    (
      e: React.ChangeEvent<HTMLInputElement>,
      setImageState: (val: string) => void,
      setFileState: (file: File | null) => void
    ) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        e.target.value = '';
        setFileState(null);
        setModalConfig({
          isOpen: true,
          title: 'File troppo grande',
          message:
            "L'immagine selezionata supera i 5MB. Scegline una più leggera.",
          variant: 'danger',
        });
        return;
      }

      setFileState(file);

      const reader = new FileReader();
      activeReadersRef.current.add(reader);

      reader.onloadend = () => {
        activeReadersRef.current.delete(reader);
        if (isMountedRef.current && typeof reader.result === 'string') {
          setImageState(reader.result);
        }
      };

      reader.onerror = () => {
        activeReadersRef.current.delete(reader);
      };

      reader.readAsDataURL(file);
    },
    []
  );

  const handleRemoveImage = useCallback(
    (
      setImageState: (val: string) => void,
      setFileState: (file: File | null) => void,
      inputId?: string
    ) => {
      setImageState('');
      setFileState(null);
      if (inputId) {
        const inputEl = document.getElementById(
          inputId
        ) as HTMLInputElement | null;
        if (inputEl) {
          inputEl.value = '';
        }
      }
    },
    []
  );

  const handleSave = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (saving) return;

      setSaving(true);
      try {
        await updateGeneralData({
          title,
          subtitle,
          description,
          presentationImage,
          bookingTitle,
          bookingDescription,
          bookingBgImage,
          restaurantName,
          address,
          phone,
          email,
          facebook,
          instagram,
          whatsapp,
          footerLogo,
          presentationImageFile,
          bookingBgImageFile,
          footerLogoFile,
        });

        if (!isMountedRef.current) return;

        setPresentationImageFile(null);
        setBookingBgImageFile(null);
        setFooterLogoFile(null);

        setModalConfig({
          isOpen: true,
          title: 'Salvato con successo',
          message: 'Modifiche e immagini salvate correttamente sul database!',
          variant: 'primary',
        });
      } catch (err) {
        console.error(err);
        if (!isMountedRef.current) return;

        setModalConfig({
          isOpen: true,
          title: 'Errore di salvataggio',
          message:
            'Impossibile salvare sul database. Controlla la console per i dettagli.',
          variant: 'danger',
        });
      } finally {
        if (isMountedRef.current) {
          setSaving(false);
        }
      }
    },
    [
      saving,
      updateGeneralData,
      title,
      subtitle,
      description,
      presentationImage,
      bookingTitle,
      bookingDescription,
      bookingBgImage,
      restaurantName,
      address,
      phone,
      email,
      facebook,
      instagram,
      whatsapp,
      footerLogo,
      presentationImageFile,
      bookingBgImageFile,
      footerLogoFile,
    ]
  );

  return (
    <>
      <form onSubmit={handleSave} className="form" style={FORM_STYLE}>
        <PresentationCard
          title={title}
          setTitle={setTitle}
          subtitle={subtitle}
          setSubtitle={setSubtitle}
          description={description}
          setDescription={setDescription}
          presentationImage={presentationImage}
          onImageUpload={(e) =>
            handleImageUpload(e, setPresentationImage, setPresentationImageFile)
          }
          onRemoveImage={() =>
            handleRemoveImage(
              setPresentationImage,
              setPresentationImageFile,
              'presentation-image-input'
            )
          }
        />

        <BookingCard
          bookingTitle={bookingTitle}
          setBookingTitle={setBookingTitle}
          bookingDescription={bookingDescription}
          setBookingDescription={setBookingDescription}
          bookingBgImage={bookingBgImage}
          onImageUpload={(e) =>
            handleImageUpload(e, setBookingBgImage, setBookingBgImageFile)
          }
          onRemoveImage={() =>
            handleRemoveImage(
              setBookingBgImage,
              setBookingBgImageFile,
              'booking-bg-image-input'
            )
          }
        />

        <InfoCard
          restaurantName={restaurantName}
          setRestaurantName={setRestaurantName}
          address={address}
          setAddress={setAddress}
          phone={phone}
          setPhone={setPhone}
          email={email}
          setEmail={setEmail}
        />

        <SocialAndFooterCard
          facebook={facebook}
          setFacebook={setFacebook}
          instagram={instagram}
          setInstagram={setInstagram}
          whatsapp={whatsapp}
          setWhatsapp={setWhatsapp}
          footerLogo={footerLogo}
          onFooterLogoUpload={(e) =>
            handleImageUpload(e, setFooterLogo, setFooterLogoFile)
          }
          onRemoveFooterLogo={() =>
            handleRemoveImage(
              setFooterLogo,
              setFooterLogoFile,
              'footer-logo-input'
            )
          }
        />

        <button
          type="submit"
          disabled={saving}
          aria-busy={saving}
          className="submitButton"
        >
          {saving ? 'Salvataggio in corso...' : 'Salva Modifiche 💾'}
        </button>
      </form>

      {modalConfig.isOpen && (
        <div className="modalOverlay">
          <div className="modalCard">
            <ConfirmModal
              isOpen={modalConfig.isOpen}
              title={modalConfig.title}
              message={modalConfig.message}
              confirmText="Capito"
              onConfirm={handleCloseModal}
              onClose={handleCloseModal}
              variant={modalConfig.variant}
            />
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminChiSiamoPage() {
  const { user } = useAuth();
  const { generalData, isLoading, updateGeneralData } = useGeneral();

  if (user?.role !== 'admin') {
    return (
      <main className="flex-center" style={ACCESS_DENIED_STYLE}>
        <h1 className="title">Accesso Negato</h1>
      </main>
    );
  }

  const formKey = [
    generalData.restaurantName,
    generalData.title,
    generalData.presentationImage,
    generalData.bookingBgImage,
    generalData.footerLogo,
  ].join('|');

  return (
    <main className="mainContainer">
      <h1 className="title" style={PAGE_TITLE_STYLE}>
        ⚙️ Personalizza Pagina &quot;Chi Siamo&quot;
      </h1>

      {isLoading ? (
        <p>Caricamento dati...</p>
      ) : (
        <AdminChiSiamoForm
          key={formKey}
          generalData={generalData}
          updateGeneralData={updateGeneralData}
        />
      )}
    </main>
  );
}
