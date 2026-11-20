//admin/chi-siamo/InfoAndHoursCard.tsx
import React from 'react';
import styles from './AdminChiSiamo.module.css';

interface Props {
  restaurantName: string; setRestaurantName: (v: string) => void;
  address: string; setAddress: (v: string) => void;
  phone: string; setPhone: (v: string) => void;
  email: string; setEmail: (v: string) => void;
}

export default function InfoAndHoursCard({
  restaurantName, setRestaurantName, address, setAddress, phone, setPhone, email, setEmail
}: Props) {
  return (
    <div className="cardBox">
      <h2 className="cardTitle">3. Informazioni del Locale</h2>
      <div className={styles.gridTwoCols}>
        <div>
          <label className="label">Nome Attività</label>
          <input 
            type="text" 
            value={restaurantName} 
            onChange={e => setRestaurantName(e.target.value)} 
            className="input" 
          />
        </div>
        <div>
          <label className="label">Indirizzo</label>
          <input 
            type="text" 
            value={address} 
            onChange={e => setAddress(e.target.value)} 
            className="input" 
          />
        </div>
        <div>
          <label className="label">Telefono</label>
          <input 
            type="text" 
            value={phone} 
            onChange={e => setPhone(e.target.value)} 
            className="input" 
          />
        </div>
        <div>
          <label className="label">Email</label>
          <input 
            type="text" 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
            className="input" 
          />
        </div>
      </div>
    </div>
  );
}