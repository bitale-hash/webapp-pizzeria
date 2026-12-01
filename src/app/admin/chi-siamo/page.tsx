'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useGeneral } from '../../../context/GeneralContext';

import PresentationCard from '../../../components/admin/chi-siamo/PresentationCard';
import BookingCard from '../../../components/admin/chi-siamo/BookingCard';
import InfoCard from '../../../components/admin/chi-siamo/InfoCard';
import SocialAndFooterCard from '../../../components/admin/chi-siamo/SocialAndFooterCard';
import ConfirmModal from '../../../components/ConfirmModal';

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export default function AdminChiSiamoPage() {
  const { user } = useAuth();
  const { generalData, updateGeneralData } = useGeneral();

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [presentationImage, setPresentationImage] = useState('');
  const [presentationImageFile, setPresentationImageFile] = useState<File | null>(null);

  const [bookingTitle, setBookingTitle] = useState('');
  const [bookingDescription, setBookingDescription] = useState('');
  const [bookingBgImage, setBookingBgImage] = useState('');
  const [bookingBgImageFile, setBookingBgImageFile] = useState<File | null>(null);

  const [restaurantName, setRestaurantName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [facebook, setFacebook] = useState('');
  const [instagram, setInstagram] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [footerLogo, setFooterLogo] = useState('');
  const [footerLogoFile, setFooterLogoFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    variant?: 'danger' | 'primary';
  }>({
    isOpen: false,
    title: '',
    message: '',
    variant: 'primary',
  });

  useEffect(() => {
    if (generalData) {
      setTitle(generalData.title || '');
      setSubtitle(generalData.subtitle || '');
      setDescription(generalData.description || '');
      setPresentationImage(generalData.presentationImage || '');
      setBookingTitle(generalData.bookingTitle || '');
      setBookingDescription(generalData.bookingDescription || '');
      setBookingBgImage(generalData.bookingBgImage || '');
      setRestaurantName(generalData.restaurantName || '');
      setAddress(generalData.address || '');
      setPhone(generalData.phone || '');
      setEmail(generalData.email || '');
      setFacebook(generalData.facebook || '');
      setInstagram(generalData.instagram || '');
      setWhatsapp(generalData.whatsapp || '');
      setFooterLogo(generalData.footerLogo || '');
    }
  }, [generalData]);

  if (user?.role !== 'admin') {
    return (
      <main className="flex-center" style={{ minHeight: '100vh' }}>
        <h1 className="title">Accesso Negato</h1>
      </main>
    );
  }

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setImageState: (val: string) => void,
    setFileState: (file: File | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setModalConfig({
          isOpen: true,
          title: 'File troppo grande',
          message: "L'immagine selezionata supera i 5MB. Scegline una più leggera.",
          variant: 'danger',
        });
        return;
      }

      setFileState(file);

      const reader = new FileReader();
      reader.onloadend = () => {
        setImageState(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = (
    setImageState: (val: string) => void,
    setFileState: (file: File | null) => void,
    inputId?: string
  ) => {
    setImageState('');
    setFileState(null);
    if (inputId) {
      const inputEl = document.getElementById(inputId) as HTMLInputElement | null;
      if (inputEl) {
        inputEl.value = '';
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateGeneralData({
        title, subtitle, description, presentationImage,
        bookingTitle, bookingDescription, bookingBgImage,
        restaurantName, address, phone, email,
        facebook, instagram, whatsapp, footerLogo,
        presentationImageFile,
        bookingBgImageFile,
        footerLogoFile,
      });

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
      setModalConfig({
        isOpen: true,
        title: 'Errore di salvataggio',
        message: 'Impossibile salvare sul database. Controlla la console per i dettagli.',
        variant: 'danger',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mainContainer">
      <h1 className="title" style={{ marginBottom: '2rem' }}>
        ⚙️ Personalizza Pagina "Chi Siamo"
      </h1>

      <form onSubmit={handleSave} className="form" style={{ gap: '2rem' }}>
        <PresentationCard
          title={title} setTitle={setTitle}
          subtitle={subtitle} setSubtitle={setSubtitle}
          description={description} setDescription={setDescription}
          presentationImage={presentationImage}
          onImageUpload={(e) => handleImageUpload(e, setPresentationImage, setPresentationImageFile)}
          onRemoveImage={() =>
            handleRemoveImage(setPresentationImage, setPresentationImageFile, 'presentation-image-input')
          }
        />

        <BookingCard
          bookingTitle={bookingTitle} setBookingTitle={setBookingTitle}
          bookingDescription={bookingDescription} setBookingDescription={setBookingDescription}
          bookingBgImage={bookingBgImage}
          onImageUpload={(e) => handleImageUpload(e, setBookingBgImage, setBookingBgImageFile)}
          onRemoveImage={() =>
            handleRemoveImage(setBookingBgImage, setBookingBgImageFile, 'booking-bg-image-input')
          }
        />

        <InfoCard
          restaurantName={restaurantName} setRestaurantName={setRestaurantName}
          address={address} setAddress={setAddress}
          phone={phone} setPhone={setPhone}
          email={email} setEmail={setEmail}
        />

        <SocialAndFooterCard
          facebook={facebook} setFacebook={setFacebook}
          instagram={instagram} setInstagram={setInstagram}
          whatsapp={whatsapp} setWhatsapp={setWhatsapp}
          footerLogo={footerLogo}
          onFooterLogoUpload={(e) => handleImageUpload(e, setFooterLogo, setFooterLogoFile)}
          onRemoveFooterLogo={() =>
            handleRemoveImage(setFooterLogo, setFooterLogoFile, 'footer-logo-input')
          }
        />

        <button
          type="submit"
          disabled={saving}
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
              onConfirm={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
              onClose={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
              variant={modalConfig.variant}
            />
          </div>
        </div>
      )}
    </main>
  );
}