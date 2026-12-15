// src/app/login/page.tsx
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './login.module.css';
import { useAuth } from '../../context/AuthContext';
import {
  normalizeEmail,
  normalizePhone,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from '../../lib/validation';

type Step = 'providers' | 'email' | 'phone' | 'forgot';
type AuthMode = 'login' | 'register';

export default function LoginPage() {
  const router = useRouter();
  const {
    loginWithCredentials,
    registerAccount,
    loginWithGoogle,
    verifyPhoneOtp,
  } = useAuth();

  const [step, setStep] = useState<Step>('providers');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);

  // Stato flusso Email / Registrazione
  const [emailChecked, setEmailChecked] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [password, setPassword] = useState('');

  // Stato flusso Telefono OTP (accesso rapido)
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
    setForgotSuccess(null);
  };

  const switchMode = (nextMode: AuthMode) => {
    resetMessages();
    setAuthMode(nextMode);
    if (nextMode === 'register') {
      setEmailChecked(true);
    } else {
      setEmailChecked(false);
    }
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

    const normalized = normalizeEmail(email);
    setEmail(normalized);

    const emailRes = validateEmail(normalized);
    if (!emailRes.valid) {
      setError(emailRes.error || 'Email non valida.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/check-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Impossibile verificare l’email.');
        return;
      }
      setAuthMode(Boolean(json.exists) ? 'login' : 'register');
      setEmailChecked(true);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const normalizedEmail = normalizeEmail(email);
    setEmail(normalizedEmail);

    const emailCheck = validateEmail(normalizedEmail);
    if (!emailCheck.valid) {
      setError(emailCheck.error || 'Email non valida.');
      return;
    }

    if (authMode === 'login') {
      if (!password) {
        setError('Inserisci la tua password.');
        return;
      }
      setLoading(true);
      try {
        const res = await loginWithCredentials(normalizedEmail, password);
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

    // Modalità REGISTRAZIONE: nome, email, telefono e password obbligatori (nessun OTP)
    const nameCheck = validateName(name);
    if (!nameCheck.valid) {
      setError(nameCheck.error || 'Nome non valido.');
      return;
    }

    const normalizedPhone = normalizePhone(regPhone);
    setRegPhone(normalizedPhone);
    const phoneCheck = validatePhone(normalizedPhone, true);
    if (!phoneCheck.valid || !normalizedPhone) {
      setError(phoneCheck.error || 'Il numero di telefono è obbligatorio.');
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
        name: name.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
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

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const normalized = normalizeEmail(email);
    setEmail(normalized);

    const emailCheck = validateEmail(normalized);
    if (!emailCheck.valid) {
      setError(emailCheck.error || 'Email non valida.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Impossibile inviare l’email di recupero.');
        return;
      }
      setForgotSuccess(
        json.message ||
          "Se l'indirizzo email è registrato, riceverai a breve un link per reimpostare la password."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const normalizedPhone = normalizePhone(phone);
    setPhone(normalizedPhone);

    const phoneCheck = validatePhone(normalizedPhone, true);
    if (!phoneCheck.valid || !normalizedPhone) {
      setError(phoneCheck.error || 'Numero di telefono non valido.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/phone/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalizedPhone }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Impossibile inviare il codice.');
        return;
      }
      setPhone(normalizePhone(json.phone || normalizedPhone) || normalizedPhone);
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

    const normalizedPhone = normalizePhone(phone) || phone;

    setLoading(true);
    try {
      const res = await verifyPhoneOtp({
        phone: normalizedPhone,
        code: otpCode,
        challengeToken,
        name: needsPhoneName ? phoneName.trim() : undefined,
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
  const regPhoneValidationMsg = regPhone
    ? validatePhone(regPhone, true).error
    : undefined;
  const passwordValidationMsg =
    authMode === 'register' && password
      ? validatePassword(password).error
      : undefined;
  const phoneNameValidationMsg =
    needsPhoneName && phoneName ? validateName(phoneName).error : undefined;

  const isRegisterView = step === 'email' && emailChecked && authMode === 'register';

  return (
    <div className={styles.wrapper}>
      <section className={styles.panel}>
        {step === 'providers' && (
          <>
            <h1 className={styles.heading}>Accedi o Registrati</h1>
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
                  setAuthMode('login');
                  setEmailChecked(false);
                  setStep('email');
                }}
                className={`${styles.providerBtn} ${styles.emailBtn}`}
              >
                <span>✉</span>
                <span>Accedi con Email</span>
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
                <span>Accedi con codice SMS</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  resetMessages();
                  switchMode('register');
                  setStep('email');
                }}
                className={`${styles.providerBtn} ${styles.emailBtn}`}
              >
                <span>📝</span>
                <span>Crea nuovo account (Registrazione)</span>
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

            <div style={{ marginBottom: '0.5rem' }}>
              <strong>
                {!emailChecked
                  ? 'VERIFICA ACCOUNT'
                  : isRegisterView
                  ? 'STAI CREANDO UN NUOVO ACCOUNT (REGISTRAZIONE)'
                  : 'STAI EFFETTUANDO L’ACCESSO (LOGIN)'}
              </strong>
            </div>

            <h1 className={styles.heading} style={{ textAlign: 'left' }}>
              {!emailChecked
                ? 'Accedi o Registrati'
                : isRegisterView
                ? 'Registrati come cliente'
                : 'Accedi al tuo account'}
            </h1>
            <p className={styles.description} style={{ textAlign: 'left' }}>
              {!emailChecked
                ? 'Inserisci la tua email per accedere o creare un nuovo account.'
                : isRegisterView
                ? `Compila nome, email (${email}), telefono e password per registrarti.`
                : `Inserisci la password per accedere con ${email}.`}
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

                <div className={styles.switchModeRow}>
                  <button
                    type="button"
                    className={styles.inlineActionBtn}
                    onClick={() => switchMode('register')}
                  >
                    Nuovo qui? Vai direttamente alla Registrazione
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleEmailAuthSubmit} className="form" noValidate>
                {isRegisterView ? (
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
                      <label htmlFor="reg-email" className="label">
                        Indirizzo email *
                      </label>
                      <input
                        id="reg-email"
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

                    <div className={styles.fieldGroup}>
                      <label htmlFor="reg-phone" className="label">
                        Numero di telefono *
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        className="input"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="Es. +39 340 8996666 o 3408996666"
                        required
                      />
                      {regPhoneValidationMsg && (
                        <span className={styles.fieldError}>
                          {regPhoneValidationMsg}
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className={styles.fieldGroup}>
                    <label htmlFor="login-email" className="label">
                      Indirizzo email *
                    </label>
                    <input
                      id="login-email"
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
                      isRegisterView
                        ? 'Min. 8 caratteri, almeno 1 lettera e 1 numero'
                        : 'La tua password'
                    }
                    required
                  />
                  {passwordValidationMsg && (
                    <span className={styles.fieldError}>{passwordValidationMsg}</span>
                  )}
                </div>

                {!isRegisterView && (
                  <div className={styles.switchModeRow}>
                    <button
                      type="button"
                      className={styles.inlineActionBtn}
                      onClick={() => {
                        resetMessages();
                        setStep('forgot');
                      }}
                    >
                      Password dimenticata?
                    </button>
                  </div>
                )}

                <button type="submit" disabled={loading} className="submitButton">
                  {loading
                    ? 'Attendere...'
                    : isRegisterView
                    ? 'Completa registrazione'
                    : 'Accedi'}
                </button>

                <div className={styles.switchModeRow}>
                  <button
                    type="button"
                    className={styles.inlineActionBtn}
                    onClick={() =>
                      switchMode(isRegisterView ? 'login' : 'register')
                    }
                  >
                    {isRegisterView
                      ? 'Hai già un account? Passa ad Accedi'
                      : 'Non hai un account? Passa a Registrati'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {step === 'forgot' && (
          <>
            <button
              type="button"
              className={styles.backLink}
              onClick={() => {
                resetMessages();
                setStep('email');
              }}
            >
              ← Torna al login
            </button>

            <h1 className={styles.heading} style={{ textAlign: 'left' }}>
              Recupera password
            </h1>
            <p className={styles.description} style={{ textAlign: 'left' }}>
              Inserisci l&apos;email del tuo account: ti invieremo un link valido 30 minuti per impostare una nuova password.
            </p>

            {error && (
              <div role="alert" className={styles.errorBox}>
                {error}
              </div>
            )}

            {forgotSuccess && (
              <div className={styles.otpBanner} role="status">
                {forgotSuccess}
              </div>
            )}

            <form onSubmit={handleForgotPasswordSubmit} className="form" noValidate>
              <div className={styles.fieldGroup}>
                <label htmlFor="forgot-email" className="label">
                  Indirizzo email *
                </label>
                <input
                  id="forgot-email"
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
                {loading ? 'Invio in corso...' : 'Invia link di recupero'}
              </button>
            </form>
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

            <div style={{ marginBottom: '0.5rem' }}>
              <strong>ACCESSO RAPIDO VIA TELEFONO</strong>
            </div>

            <h1 className={styles.heading} style={{ textAlign: 'left' }}>
              Accedi con il telefono
            </h1>
            <p className={styles.description} style={{ textAlign: 'left' }}>
              Ti invieremo un codice di verifica a 6 cifre (+39, 39, 0039 o solo numero).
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
                    placeholder="Es. +39 340 8996666 o 3408996666"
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