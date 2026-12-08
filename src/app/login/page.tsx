//app/login/page

'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './login.module.css';
import { useAuth } from '../../context/AuthContext';
import {
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from '../../lib/validation';

type Step = 'providers' | 'email' | 'phone';

export default function LoginPage() {
  const router = useRouter();
  const {
    loginWithCredentials,
    registerAccount,
    loginWithGoogle,
    verifyPhoneOtp,
  } = useAuth();

  const [step, setStep] = useState<Step>('providers');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Stato flusso Email
  const [emailChecked, setEmailChecked] = useState(false);
  const [emailExists, setEmailExists] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phoneOptional, setPhoneOptional] = useState('');
  const [password, setPassword] = useState('');

  // Stato flusso Telefono OTP
  const [phone, setPhone] = useState('');
  const [phoneName, setPhoneName] = useState('');
  const [needsPhoneName, setNeedsPhoneName] = useState(false);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const redirectByRole = (role?: string) => {
    if (role === 'admin') router.push('/admin');
    else if (role === 'gestore') router.push('/gestore');
    else if (role === 'pizzaiolo') router.push('/pizzaiolo');
    else if (role === 'corriere') router.push('/corriere');
    else if (role === 'cameriere') router.push('/cameriere');
    else router.push('/client');
  };

  const resetMessages = () => {
    setError(null);
  };

  const handleGoogleContinue = async () => {
    resetMessages();
    setLoading(true);
    try {
      const res = await loginWithGoogle();
      if (!res.ok) {
        setError(res.error || 'Accesso con Google non riuscito.');
        return;
      }
      redirectByRole(res.user?.role);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const emailRes = validateEmail(email);
    if (!emailRes.valid) {
      setError(emailRes.error || 'Email non valida.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/check-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Impossibile verificare l’email.');
        return;
      }
      setEmailExists(Boolean(json.exists));
      setEmailChecked(true);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setError(emailCheck.error || 'Email non valida.');
      return;
    }

    if (emailExists) {
      if (!password) {
        setError('Inserisci la tua password.');
        return;
      }
      setLoading(true);
      try {
        const res = await loginWithCredentials(email, password);
        if (!res.ok) {
          setError(res.error || 'Credenziali non valide.');
          return;
        }
        redirectByRole(res.user?.role);
      } finally {
        setLoading(false);
      }
      return;
    }

    const nameCheck = validateName(name);
    if (!nameCheck.valid) {
      setError(nameCheck.error || 'Nome non valido.');
      return;
    }

    const phoneCheck = validatePhone(phoneOptional, false);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Telefono non valido.');
      return;
    }

    const passCheck = validatePassword(password);
    if (!passCheck.valid) {
      setError(passCheck.error || 'Password non valida.');
      return;
    }

    setLoading(true);
    try {
      const res = await registerAccount({
        name,
        email,
        phone: phoneOptional,
        password,
      });
      if (!res.ok) {
        setError(res.error || 'Registrazione non riuscita.');
        return;
      }
      redirectByRole(res.user?.role);
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const phoneCheck = validatePhone(phone, true);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Numero di telefono non valido.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/phone/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Impossibile inviare il codice.');
        return;
      }
      setPhone(json.phone);
      setChallengeToken(json.challengeToken);
      setNeedsPhoneName(Boolean(json.isNewUser));
      setDevOtpHint(json.devCode ? String(json.devCode) : null);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!challengeToken) {
      setError('Richiedi prima un codice di verifica.');
      return;
    }

    if (needsPhoneName) {
      const nameCheck = validateName(phoneName);
      if (!nameCheck.valid) {
        setError(nameCheck.error || 'Inserisci il tuo nome.');
        return;
      }
    }

    setLoading(true);
    try {
      const res = await verifyPhoneOtp({
        phone,
        code: otpCode,
        challengeToken,
        name: needsPhoneName ? phoneName : undefined,
      });
      if (!res.ok) {
        if (res.needsName) setNeedsPhoneName(true);
        setError(res.error || 'Codice non valido.');
        return;
      }
      redirectByRole(res.user?.role);
    } finally {
      setLoading(false);
    }
  };

  const emailValidationMsg = email ? validateEmail(email).error : undefined;
  const phoneValidationMsg = phone ? validatePhone(phone, true).error : undefined;
  const nameValidationMsg = name ? validateName(name).error : undefined;
  const phoneOptionalValidationMsg = phoneOptional
    ? validatePhone(phoneOptional, false).error
    : undefined;
  const passwordValidationMsg =
    !emailExists && password ? validatePassword(password).error : undefined;
  const phoneNameValidationMsg =
    needsPhoneName && phoneName ? validateName(phoneName).error : undefined;

  return (
    <div className={styles.wrapper}>
      <section className={styles.panel}>
        {step === 'providers' && (
          <>
            <h1 className={styles.heading}>Accedi o registrati</h1>
            <p className={styles.description}>
              Scegli come continuare per accumulare punti fedeltà e gestire i tuoi ordini.
            </p>

            {error && (
              <div role="alert" className={styles.errorBox}>
                {error}
              </div>
            )}

            <div className={styles.providerList}>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleContinue}
                className={`${styles.providerBtn} ${styles.googleBtn}`}
              >
                <span>G</span>
                <span>{loading ? 'Connessione...' : 'Continua con Google'}</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  resetMessages();
                  setEmailChecked(false);
                  setStep('email');
                }}
                className={`${styles.providerBtn} ${styles.emailBtn}`}
              >
                <span>✉</span>
                <span>Continua con Email</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  resetMessages();
                  setChallengeToken(null);
                  setDevOtpHint(null);
                  setStep('phone');
                }}
                className={`${styles.providerBtn} ${styles.phoneBtn}`}
              >
                <span>📱</span>
                <span>Continua con il telefono</span>
              </button>
            </div>
          </>
        )}

        {step === 'email' && (
          <>
            <button
              type="button"
              className={styles.backLink}
              onClick={() => {
                resetMessages();
                setEmailChecked(false);
                setStep('providers');
              }}
            >
              ← Altre opzioni di accesso
            </button>

            <h1 className={styles.heading} style={{ textAlign: 'left' }}>
              {!emailChecked
                ? 'Continua con Email'
                : emailExists
                ? 'Bentornato'
                : 'Completa il profilo'}
            </h1>
            <p className={styles.description} style={{ textAlign: 'left' }}>
              {!emailChecked
                ? 'Inserisci la tua email: controlleremo se hai già un account.'
                : emailExists
                ? `Account trovato per ${email}. Inserisci la password.`
                : `Nuova email (${email}). Inserisci i tuoi dati per creare l’account.`}
            </p>

            {error && (
              <div role="alert" className={styles.errorBox}>
                {error}
              </div>
            )}

            {!emailChecked ? (
              <form onSubmit={handleCheckEmail} className="form" noValidate>
                <div className={styles.fieldGroup}>
                  <label htmlFor="email-step" className="label">
                    Indirizzo email *
                  </label>
                  <input
                    id="email-step"
                    type="email"
                    className="input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@dominio.it"
                    required
                  />
                  {emailValidationMsg && (
                    <span className={styles.fieldError}>{emailValidationMsg}</span>
                  )}
                </div>

                <button type="submit" disabled={loading} className="submitButton">
                  {loading ? 'Controllo...' : 'Continua'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleEmailAuthSubmit} className="form" noValidate>
                {!emailExists && (
                  <>
                    <div className={styles.fieldGroup}>
                      <label htmlFor="reg-name" className="label">
                        Nome e cognome *
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        className="input"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Es. Mario Rossi"
                        required
                      />
                      {nameValidationMsg && (
                        <span className={styles.fieldError}>{nameValidationMsg}</span>
                      )}
                    </div>

                    <div className={styles.fieldGroup}>
                      <label htmlFor="reg-phone" className="label">
                        Telefono (opzionale)
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        className="input"
                        value={phoneOptional}
                        onChange={(e) => setPhoneOptional(e.target.value)}
                        placeholder="+39 333 1234567"
                      />
                      {phoneOptionalValidationMsg && (
                        <span className={styles.fieldError}>
                          {phoneOptionalValidationMsg}
                        </span>
                      )}
                    </div>
                  </>
                )}

                <div className={styles.fieldGroup}>
                  <label htmlFor="auth-pass" className="label">
                    Password *
                  </label>
                  <input
                    id="auth-pass"
                    type="password"
                    className="input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      emailExists
                        ? 'La tua password'
                        : 'Min. 8 caratteri, almeno 1 lettera e 1 numero'
                    }
                    required
                  />
                  {passwordValidationMsg && (
                    <span className={styles.fieldError}>{passwordValidationMsg}</span>
                  )}
                </div>

                <button type="submit" disabled={loading} className="submitButton">
                  {loading
                    ? 'Attendere...'
                    : emailExists
                    ? 'Accedi'
                    : 'Crea account'}
                </button>

                <div className={styles.switchModeRow}>
                  <button
                    type="button"
                    className={styles.inlineActionBtn}
                    onClick={() => {
                      resetMessages();
                      setEmailExists((prev) => !prev);
                    }}
                  >
                    {emailExists
                      ? 'Non hai un account? Registrati'
                      : 'Hai già un account? Accedi'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {step === 'phone' && (
          <>
            <button
              type="button"
              className={styles.backLink}
              onClick={() => {
                resetMessages();
                setChallengeToken(null);
                setDevOtpHint(null);
                setStep('providers');
              }}
            >
              ← Altre opzioni di accesso
            </button>

            <h1 className={styles.heading} style={{ textAlign: 'left' }}>
              Continua con il telefono
            </h1>
            <p className={styles.description} style={{ textAlign: 'left' }}>
              Ti invieremo un codice di verifica a 6 cifre per accedere o registrarti.
            </p>

            {error && (
              <div role="alert" className={styles.errorBox}>
                {error}
              </div>
            )}

            {devOtpHint && (
              <div className={styles.otpBanner}>
                <strong>[SVILUPPO]</strong> Codice OTP di test:{' '}
                <strong>{devOtpHint}</strong>
              </div>
            )}

            {!challengeToken ? (
              <form onSubmit={handleSendPhoneOtp} className="form" noValidate>
                <div className={styles.fieldGroup}>
                  <label htmlFor="phone-input" className="label">
                    Numero di telefono *
                  </label>
                  <input
                    id="phone-input"
                    type="tel"
                    className="input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Es. +39 333 1234567 o 3331234567"
                    required
                  />
                  {phoneValidationMsg && (
                    <span className={styles.fieldError}>{phoneValidationMsg}</span>
                  )}
                </div>

                <button type="submit" disabled={loading} className="submitButton">
                  {loading ? 'Invio codice...' : 'Invia codice'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyPhoneOtp} className="form" noValidate>
                {needsPhoneName && (
                  <div className={styles.fieldGroup}>
                    <label htmlFor="phone-name" className="label">
                      Il tuo nome *
                    </label>
                    <input
                      id="phone-name"
                      type="text"
                      className="input"
                      value={phoneName}
                      onChange={(e) => setPhoneName(e.target.value)}
                      placeholder="Es. Mario Rossi"
                      required
                    />
                    {phoneNameValidationMsg && (
                      <span className={styles.fieldError}>
                        {phoneNameValidationMsg}
                      </span>
                    )}
                  </div>
                )}

                <div className={styles.fieldGroup}>
                  <label htmlFor="otp-code" className="label">
                    Codice a 6 cifre *
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="input"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    required
                  />
                </div>

                <button type="submit" disabled={loading} className="submitButton">
                  {loading ? 'Verifica...' : 'Conferma e accedi'}
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
/*⚠️ Cosa è solo per la fase di sviluppo
Il banner giallo/arancio con il codice OTP di test (devOtpHint) è attivo solo in sviluppo quando 
/api/auth/phone/send-otp restituisce devCode.Il pulsante Continua con Google usa l'accesso rapido 
di sviluppo (devQuickLogin) finché non colleghi un idToken reale da Google OAuth.    */