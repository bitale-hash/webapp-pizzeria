 
 //src/app/chi-siamo/page.tsx
'use client';

import React, { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useGeneral } from '../../context/GeneralContext';
import { useAuth } from '../../context/AuthContext';
import { LanguageProvider } from '../../context/LanguageContext';
import PresentationSection from '../../components/chi-siamo/PresentationSection';
import BookingSection from '../../components/chi-siamo/BookingSection';
import InfoAndHoursSection from '../../components/chi-siamo/InfoAndHoursSection';

function ChiSiamoContent() {
  const { generalData } = useGeneral();
  const router = useRouter();
  const { user } = useAuth();

  const handleBooking = useCallback(() => {
    if (user) {
      router.push('/client');
    } else {
      router.push('/');
    }
  }, [user, router]);

  return (
    <main className="container">
      <PresentationSection generalData={generalData} />

      <BookingSection generalData={generalData} onBooking={handleBooking} />

      <InfoAndHoursSection generalData={generalData} />
    </main>
  );
}

export default function ClientChiSiamoPage() {
  return (
    <LanguageProvider>
      <ChiSiamoContent />
    </LanguageProvider>
  );
}