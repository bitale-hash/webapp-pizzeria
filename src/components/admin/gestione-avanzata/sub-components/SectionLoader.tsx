// components/gestore/Panoramica/sub-components/SectionLoader.tsx
"use client";

import React from "react";
import styles from "../panoramica.module.css";

const DEFAULT_LOADING_MESSAGE = "Caricamento in corso...";

export interface SectionLoaderProps {
  message?: string;
}

export default function SectionLoader({
  message = DEFAULT_LOADING_MESSAGE,
}: SectionLoaderProps) {
  const displayMessage = message.trim() ? message : DEFAULT_LOADING_MESSAGE;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${styles.loadingContainer} ${styles.loadingContainerCustom}`}
    >
      <div aria-hidden="true" className={styles.spinner} />
      <p>{displayMessage}</p>
    </div>
  );
}