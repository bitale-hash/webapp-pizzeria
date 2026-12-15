//src/context/LanguageContext.tsx
'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type ClientLang = 'it' | 'en';

const STORAGE_KEY = 'pizzeria_client_lang';
const LANG_CHANGE_EVENT = 'pizzeria-lang-change';

const translations = {
  it: {
    // Loading & Menu
    loadingMenu: 'Caricamento menu in corso... 🍕',
    welcomeTitle: 'Benvenuto, {name}!',
    defaultMenuTitle: 'Il Nostro Menu',
    welcomeSubtitle: 'Scegli tra le nostre specialità e componi il tuo ordine',
    guestSubtitle: 'Esplora le nostre specialità. Accedi come cliente per ordinare!',
    noCategories: 'Nessuna categoria disponibile al momento.',
    categoriesAriaLabel: 'Categorie del menu',
    emptyCategory: 'Nessun prodotto in questa categoria.',
    openCategory: 'Apri ▼',
    closeCategory: 'Chiudi ▲',

    // Header & Language Switcher
    cart: 'Carrello',
    cartItemSingular: 'articolo',
    cartItemPlural: 'articoli',
    cartEmptyAria: '{label}, vuoto',
    cartCountAria: '{label}, {count} {unit}',
    switchToEn: 'EN',
    switchToIt: 'IT',
    switchLangAria: 'Cambia lingua (attuale: {lang})',

    // ProductCard
    addButton: '🛒 Aggiungi',
    noPhoto: '🍕 Nessuna foto',
    soldOut: 'Esaurito',
    soldOutAria: '{name} - Esaurito',
    addProductAria: '{buttonText} - {name}',

    // ProductCustomizationModal
    basePrice: 'Prezzo base:',
    closeCustomizationAria: 'Chiudi modale personalizzazione',
    kitchenNotesLabel: '📝 Note speciali per la cucina:',
    kitchenNotesPlaceholder: 'Es. Ben cotta, senza origano, impasto ben lievitato...',
    extrasLabel: '➕ Aggiungi Extra / Modifiche:',
    quantityLabel: 'Quantità:',
    decreaseQtyAria: 'Riduci quantità',
    increaseQtyAria: 'Aumenta quantità',
    cancel: 'Annulla',
    adding: 'Aggiunta...',
    addWithPrice: 'Aggiungi 🛒',

    // CartModal & Sub-components
    cartTitle: 'Il Tuo Carrello',
    closeCartAria: 'Chiudi carrello',
    cartEmpty: 'Il carrello è vuoto.',
    productFallback: 'Prodotto',
    notesPrefix: 'Note:',
    extrasPrefix: 'Extra:',
    decreaseItemQtyAria: 'Diminuisci quantità di {name}',
    increaseItemQtyAria: 'Aumenta quantità di {name}',
    removeItemAria: 'Rimuovi {name} dal carrello',
    removeButton: 'Rimuovi 🗑️',
    closeErrorAria: 'Chiudi errore',

    // Coupon
    couponTitle: '🎟️ Coupon sconto',
    myCouponsLabel: 'I tuoi coupon disponibili',
    selectCouponPlaceholder: '-- Seleziona un coupon ({count}) --',
    minSpendShort: ' · min. €{amount}',
    codeLabel: 'Codice:',
    removeCoupon: 'Rimuovi',
    couponInputAria: 'Codice coupon',
    couponPlaceholder: 'Codice coupon (es. PUNTI-5CE984)',
    applyCoupon: 'Applica',
    errEnterCoupon: 'Inserisci o seleziona un codice coupon.',
    errEmptyCartCoupon: 'Aggiungi almeno un prodotto prima di applicare un coupon.',
    errInvalidCoupon: 'Coupon non valido o non applicabile.',
    errNetworkCoupon: 'Errore di rete durante la verifica del coupon.',
    errMinSpendRemoved: 'Coupon {code} rimosso: spesa minima richiesta €{amount}.',

    // CartFooter & OrderType & Pickup
    coverChargeLabel: 'Coperto ({count} {unit} × €{fee}):',
    personSingular: 'persona',
    personPlural: 'persone',
    deliveryFeeLabel: 'Spese di consegna:',
    subtotalLabel: 'Parziale:',
    couponDiscountLabel: 'Sconto Coupon{code}:',
    grandTotalLabel: 'Totale Complessivo:',
    loadingDeliveryOptions: 'Caricamento opzioni di consegna...',
    orderTypeTitle: 'Modalità di Ritiro / Consegna',
    noOrderTypesAvailable: 'Nessuna modalità di ordine è attualmente disponibile.',
    counterTitle: 'Ritiro alla Cassa / Locale',
    counterDesc: 'Ritira direttamente al banco',
    tableTitle: 'Servizio al Tavolo',
    tableDesc: 'Servito direttamente al tuo tavolo',
    deliveryTitle: 'Asporto / Consegna a Indirizzo',
    deliveryDesc: 'Ricevi comodamente a casa',
    tableNumberLabel: 'Numero Tavolo *',
    tableNumberPlaceholder: 'Es. Tavolo 12',
    deliveryAddressLabel: 'Indirizzo di Consegna *',
    deliveryAddressPlaceholder: 'Via Roma 10, Interno 3...',
    coversLabel: '👥 Numero di Coperti (Costo coperto a persona):',
    readyInFixedMinutes: "L'ordine sarà pronto tra {minutes} minut{suffix}",
    minuteSingularSuffix: 'o',
    minutePluralSuffix: 'i',
    pickupSlotLabel: '🕒 Intervallo di Ritiro Previsto:',
    timeToBeDefined: 'Orario in definizione',
    timeBetween: 'tra le {start} e le {end}',
    firstAvailableBadge: ' ⭐ (Primo disponibile)',
    noSlotsAvailable: 'Nessuno slot disponibile o locale chiuso',
    continueShopping: 'Continua gli acquisti',
    submittingOrder: 'Invio in corso...',
    sendOrderButton: '🚀 Invia al Pizzaiolo',
    loginToOrderButton: '🔒 Accedi per Ordinare',

    // OrderConfirmationModal
    orderSuccessTitle: 'Ordine Inviato con Successo!',
    orderIdLabel: 'ID Ordine: #{id}',
    estimatedPickupLabel: 'Orario di Ritiro Previsto',
    orderReadyPrefix: "L'ordine sarà pronto ",
    summaryFor: 'Riepilogo per {name}',
    coverSummaryLabel: 'Coperto ({count} {unit})',
    deliveryFeeSummaryLabel: 'Spese di consegna',
    subtotalSummaryLabel: 'Parziale',
    couponSummaryLabel: 'Sconto coupon{code}',
    totalSummaryLabel: 'Totale Complessivo',
    gotItButton: 'Perfetto, ho capito 👍',

    // My Orders & Reorder
    myOrdersTitle: '📦 I Miei Ordini',
    myOrdersSubtitle:
      'Visualizza lo storico e lo stato dei tuoi ordini in tempo reale.',
    myOrdersLoginRequired:
      "Devi effettuare l'accesso per visualizzare i tuoi ordini.",
    myOrdersEmpty: 'Non hai ancora effettuato ordini.',
    orderNumberTitle: 'Ordine #{id}',
    orderDateLabel: 'Data:',
    orderStatusPending: 'In attesa',
    orderStatusPreparing: 'In Preparazione',
    orderStatusBaking: 'Nel Forno',
    orderStatusReady: 'Pronto',
    orderStatusDelivering: 'In Consegna',
    orderStatusCompleted: 'Completato',
    orderStatusUnknown: 'Sconosciuto',
    orderCustomerLabel: 'Cliente:',
    orderCustomerNotAvailable: 'N/D',
    orderPickupLabel: 'Orario Ritiro/Consegna:',
    orderPickupNotSpecified: 'Non specificato',
    orderTableService: 'Servizio al Tavolo',
    orderTablePrefix: '(Tavolo #{table})',
    orderDeliveryAddress: 'Consegna a Indirizzo:',
    orderNotSpecifiedShort: 'Non specificato',
    orderedProductsTitle: 'Prodotti ordinati:',
    orderItemExtrasLabel: 'Ingredienti extra:',
    orderCoverLabel: '🪑 Coperto ({detail})',
    orderCoverTableService: 'Servizio al tavolo',
    orderTotalLabel: 'Totale Ordine:',
    reorderButton: '🛒 Riordina nel Carrello',
    reorderAddedButton: '✅ Aggiunto al Carrello',

    // Client Profile
    profileTitle: 'Il mio Profilo',
    profileSubtitle:
      'Gestisci i tuoi dati personali, controlla i punti fedeltà e consulta i tuoi coupon.',
    profileLoading: 'Caricamento dati profilo...',
    profileNotFound: 'Nessun profilo cliente trovato.',
    personalDataTitle: 'Dati personali',
    fullNameLabel: 'Nome e cognome',
    emailLabel: 'Email',
    phoneLabel: 'Telefono',
    phonePlaceholder: 'Es. +39 333 1234567',
    savingButton: 'Salvataggio...',
    saveChangesButton: 'Salva modifiche',
    securityPasswordTitle: 'Sicurezza & Password',
    securityPasswordDesc: 'Aggiorna la password del tuo account cliente.',
    loyaltyActivityTitle: 'Fedeltà & Attività',
    availablePointsLabel: 'Punti disponibili',
    lastOrderLabel: 'Ultimo ordine',
    accountRoleLabel: 'Ruolo account:',
    memberSinceLabel: 'Iscritto dal',
    defaultClientRole: 'Cliente',
    rewardStoreTitle: 'Negozietto Punti',
    rewardStoreEmpty: 'Al momento non ci sono coupon riscattabili con i punti.',
    pointsCostUnavailable: 'Costo punti non disponibile',
    pointsRemainingHint: 'Ti resteranno {points} pt',
    pointsMissingHint: 'Ti mancano {points} pt',
    discountLabel: 'Sconto:',
    minOrderShortLabel: ' · Min. ordine €{amount}',
    validDaysShortLabel: ' · Valido {days} gg',
    redeemingButton: 'Riscatto...',
    redeemButton: 'Riscatta',
    myCouponsTitle: 'I miei coupon ({count})',
    filterAllCoupons: 'Tutti ({count})',
    filterUnusedCoupons: 'Non usati ({count})',
    filterUsedCoupons: 'Usati ({count})',
    emptyUsedCoupons: 'Non hai ancora coupon utilizzati.',
    emptyUnusedCoupons: 'Non hai coupon non usati al momento.',
    emptyAllCoupons: 'Non hai ancora coupon assegnati o riscattati.',
    copiedButton: 'Copiato!',
    copyButton: 'Copia',
    expiresOnLabel: 'Scade il {date}',
    noExpirationLabel: 'Nessuna scadenza',
    usedInOrderLabel: "Utilizzato nell'ordine:",

    // Change Password
    loginEmailLabel: 'Email di accesso',
    currentPasswordLabel: 'Password attuale *',
    currentPasswordPlaceholder: '••••••••',
    newPasswordLabel: 'Nuova password *',
    newPasswordPlaceholder: 'Min. 6 caratteri',
    confirmPasswordLabel: 'Conferma nuova password *',
    confirmPasswordPlaceholder: 'Ripeti nuova password',
    updatingPasswordButton: 'Aggiornamento...',
    updatePasswordButton: 'Aggiorna password',
    errMissingCurrentPassword: 'Inserisci la password attuale.',
    errShortNewPassword: 'La nuova password deve avere almeno 6 caratteri.',
    errPasswordMismatch: 'La nuova password e la conferma non coincidono.',
    errSamePassword: 'La nuova password deve essere diversa da quella attuale.',
    errUpdatePasswordFailed: 'Impossibile aggiornare la password.',
    passwordUpdatedSuccess: 'Password aggiornata con successo.',
    errNetworkChangePassword: 'Errore di rete durante il cambio password.',

    // Chi Siamo
    chiSiamoImageAlt: 'Immagine di {name}',
    chiSiamoDefaultVenueAlt: 'Locale',
    chiSiamoNoImage: 'Nessuna immagine',
    chiSiamoDefaultBookingTitle: 'Prenota il tuo tavolo',
    chiSiamoDefaultBookingDesc:
      'Vivi l’esperienza della nostra pizzeria in sala o ordina comodamente.',
    chiSiamoBookNowButton: 'PRENOTA ORA',
    chiSiamoOpeningHoursTitle: 'Orari di Apertura',
    chiSiamoHoursUnavailable: 'Orari non disponibili.',
    chiSiamoOpenLabel: 'Aperto',
    chiSiamoClosedLabel: 'CHIUSO',
    chiSiamoFollowSocials: 'SEGUICI SUI SOCIAL',
    chiSiamoMapTitle: 'Mappa Posizione',

    // FooterSection
    footerLogoAlt: 'Logo {name}',
    footerVenueTitle: 'Il Locale',
    footerVenueEmpty: 'Recapiti del locale non ancora configurati.',
    footerOwnerTitle: 'Dati Titolare',
    footerOwnerLabel: 'Titolare:',
    footerHeadquartersLabel: 'Sede:',
    footerVatLabel: 'P.IVA:',
    footerFiscalCodeLabel: 'C.F.:',
    footerPecLabel: 'PEC:',
    footerSdiLabel: 'SDI:',
    footerPhoneLabel: 'Tel.:',
    footerEmailLabel: 'Email:',
    footerOwnerEmpty: 'Dati fiscali non ancora configurati.',
    footerFollowTitle: 'Seguici',
    footerFacebookUnconfigured: 'Link Facebook non ancora configurato',
    footerInstagramUnconfigured: 'Link Instagram non ancora configurato',
    footerWhatsappUnconfigured: 'Numero WhatsApp non ancora configurato',
    footerRights: 'Tutti i diritti riservati.',
    footerLegalNavAria: 'Informazioni legali e cookie',
    footerPrivacyPolicy: 'Privacy Policy',
    footerCookiePolicy: 'Cookie Policy',
    footerCookieSettings: 'Impostazioni cookie',
  },
  en: {
    // Loading & Menu
    loadingMenu: 'Loading menu... 🍕',
    welcomeTitle: 'Welcome, {name}!',
    defaultMenuTitle: 'Our Menu',
    welcomeSubtitle: 'Choose from our specialties and build your order',
    guestSubtitle: 'Explore our specialties. Sign in as a customer to order!',
    noCategories: 'No categories available at the moment.',
    categoriesAriaLabel: 'Menu categories',
    emptyCategory: 'No items in this category.',
    openCategory: 'Open ▼',
    closeCategory: 'Close ▲',

    // Header & Language Switcher
    cart: 'Cart',
    cartItemSingular: 'item',
    cartItemPlural: 'items',
    cartEmptyAria: '{label}, empty',
    cartCountAria: '{label}, {count} {unit}',
    switchToEn: 'EN',
    switchToIt: 'IT',
    switchLangAria: 'Switch language (current: {lang})',

    // ProductCard
    addButton: '🛒 Add',
    noPhoto: '🍕 No photo',
    soldOut: 'Sold out',
    soldOutAria: '{name} - Sold out',
    addProductAria: '{buttonText} - {name}',

    // ProductCustomizationModal
    basePrice: 'Base price:',
    closeCustomizationAria: 'Close customization modal',
    kitchenNotesLabel: '📝 Special notes for the kitchen:',
    kitchenNotesPlaceholder: 'E.g. Well done, no oregano, well-risen dough...',
    extrasLabel: '➕ Add Extras / Modifications:',
    quantityLabel: 'Quantity:',
    decreaseQtyAria: 'Decrease quantity',
    increaseQtyAria: 'Increase quantity',
    cancel: 'Cancel',
    adding: 'Adding...',
    addWithPrice: 'Add 🛒',

    // CartModal & Sub-components
    cartTitle: 'Your Cart',
    closeCartAria: 'Close cart',
    cartEmpty: 'Your cart is empty.',
    productFallback: 'Item',
    notesPrefix: 'Notes:',
    extrasPrefix: 'Extras:',
    decreaseItemQtyAria: 'Decrease quantity of {name}',
    increaseItemQtyAria: 'Increase quantity of {name}',
    removeItemAria: 'Remove {name} from cart',
    removeButton: 'Remove 🗑️',
    closeErrorAria: 'Close error',

    // Coupon
    couponTitle: '🎟️ Discount coupon',
    myCouponsLabel: 'Your available coupons',
    selectCouponPlaceholder: '-- Select a coupon ({count}) --',
    minSpendShort: ' · min. €{amount}',
    codeLabel: 'Code:',
    removeCoupon: 'Remove',
    couponInputAria: 'Coupon code',
    couponPlaceholder: 'Coupon code (e.g. PUNTI-5CE984)',
    applyCoupon: 'Apply',
    errEnterCoupon: 'Enter or select a coupon code.',
    errEmptyCartCoupon: 'Add at least one item before applying a coupon.',
    errInvalidCoupon: 'Invalid or inapplicable coupon.',
    errNetworkCoupon: 'Network error while verifying the coupon.',
    errMinSpendRemoved: 'Coupon {code} removed: minimum order €{amount} required.',

    // CartFooter & OrderType & Pickup
    coverChargeLabel: 'Table cover ({count} {unit} × €{fee}):',
    personSingular: 'person',
    personPlural: 'people',
    deliveryFeeLabel: 'Delivery fee:',
    subtotalLabel: 'Subtotal:',
    couponDiscountLabel: 'Coupon Discount{code}:',
    grandTotalLabel: 'Grand Total:',
    loadingDeliveryOptions: 'Loading delivery options...',
    orderTypeTitle: 'Pickup / Delivery Method',
    noOrderTypesAvailable: 'No order methods are currently available.',
    counterTitle: 'Counter Pickup / In-Store',
    counterDesc: 'Pick up directly at the counter',
    tableTitle: 'Table Service',
    tableDesc: 'Served directly at your table',
    deliveryTitle: 'Takeaway / Home Delivery',
    deliveryDesc: 'Delivered straight to your door',
    tableNumberLabel: 'Table Number *',
    tableNumberPlaceholder: 'E.g. Table 12',
    deliveryAddressLabel: 'Delivery Address *',
    deliveryAddressPlaceholder: '10 Rome St, Apt 3...',
    coversLabel: '👥 Number of Guests (Cover charge per person):',
    readyInFixedMinutes: 'Your order will be ready in {minutes} minute{suffix}',
    minuteSingularSuffix: '',
    minutePluralSuffix: 's',
    pickupSlotLabel: '🕒 Estimated Pickup Window:',
    timeToBeDefined: 'Time to be confirmed',
    timeBetween: 'between {start} and {end}',
    firstAvailableBadge: ' ⭐ (Earliest available)',
    noSlotsAvailable: 'No slots available or venue closed',
    continueShopping: 'Continue shopping',
    submittingOrder: 'Sending...',
    sendOrderButton: '🚀 Send to Kitchen',
    loginToOrderButton: '🔒 Sign in to Order',

    // OrderConfirmationModal
    orderSuccessTitle: 'Order Sent Successfully!',
    orderIdLabel: 'Order ID: #{id}',
    estimatedPickupLabel: 'Estimated Pickup Time',
    orderReadyPrefix: 'Your order will be ready ',
    summaryFor: 'Summary for {name}',
    coverSummaryLabel: 'Table cover ({count} {unit})',
    deliveryFeeSummaryLabel: 'Delivery fee',
    subtotalSummaryLabel: 'Subtotal',
    couponSummaryLabel: 'Coupon discount{code}',
    totalSummaryLabel: 'Grand Total',
    gotItButton: 'Got it 👍',

    // My Orders & Reorder
    myOrdersTitle: '📦 My Orders',
    myOrdersSubtitle:
      'View the history and real-time status of your orders.',
    myOrdersLoginRequired: 'You must sign in to view your orders.',
    myOrdersEmpty: 'You have not placed any orders yet.',
    orderNumberTitle: 'Order #{id}',
    orderDateLabel: 'Date:',
    orderStatusPending: 'Pending',
    orderStatusPreparing: 'Preparing',
    orderStatusBaking: 'In the Oven',
    orderStatusReady: 'Ready',
    orderStatusDelivering: 'Out for Delivery',
    orderStatusCompleted: 'Completed',
    orderStatusUnknown: 'Unknown',
    orderCustomerLabel: 'Customer:',
    orderCustomerNotAvailable: 'N/A',
    orderPickupLabel: 'Pickup / Delivery Time:',
    orderPickupNotSpecified: 'Not specified',
    orderTableService: 'Table Service',
    orderTablePrefix: '(Table #{table})',
    orderDeliveryAddress: 'Delivery Address:',
    orderNotSpecifiedShort: 'Not specified',
    orderedProductsTitle: 'Ordered items:',
    orderItemExtrasLabel: 'Extra ingredients:',
    orderCoverLabel: '🪑 Table cover ({detail})',
    orderCoverTableService: 'Table service',
    orderTotalLabel: 'Order Total:',
    reorderButton: '🛒 Reorder to Cart',
    reorderAddedButton: '✅ Added to Cart',

    // Client Profile
    profileTitle: 'My Profile',
    profileSubtitle:
      'Manage your personal details, check your loyalty points and view your coupons.',
    profileLoading: 'Loading profile data...',
    profileNotFound: 'No customer profile found.',
    personalDataTitle: 'Personal Details',
    fullNameLabel: 'Full name',
    emailLabel: 'Email',
    phoneLabel: 'Phone',
    phonePlaceholder: 'E.g. +39 333 1234567',
    savingButton: 'Saving...',
    saveChangesButton: 'Save changes',
    securityPasswordTitle: 'Security & Password',
    securityPasswordDesc: 'Update your customer account password.',
    loyaltyActivityTitle: 'Loyalty & Activity',
    availablePointsLabel: 'Available points',
    lastOrderLabel: 'Last order',
    accountRoleLabel: 'Account role:',
    memberSinceLabel: 'Member since',
    defaultClientRole: 'Customer',
    rewardStoreTitle: 'Points Reward Store',
    rewardStoreEmpty: 'There are currently no coupons redeemable with points.',
    pointsCostUnavailable: 'Points cost unavailable',
    pointsRemainingHint: 'You will have {points} pts left',
    pointsMissingHint: 'You need {points} more pts',
    discountLabel: 'Discount:',
    minOrderShortLabel: ' · Min. order €{amount}',
    validDaysShortLabel: ' · Valid {days} days',
    redeemingButton: 'Redeeming...',
    redeemButton: 'Redeem',
    myCouponsTitle: 'My Coupons ({count})',
    filterAllCoupons: 'All ({count})',
    filterUnusedCoupons: 'Unused ({count})',
    filterUsedCoupons: 'Used ({count})',
    emptyUsedCoupons: 'You have not used any coupons yet.',
    emptyUnusedCoupons: 'You have no unused coupons at the moment.',
    emptyAllCoupons: 'You do not have any assigned or redeemed coupons yet.',
    copiedButton: 'Copied!',
    copyButton: 'Copy',
    expiresOnLabel: 'Expires on {date}',
    noExpirationLabel: 'No expiration',
    usedInOrderLabel: 'Used in order:',

    // Change Password
    loginEmailLabel: 'Login email',
    currentPasswordLabel: 'Current password *',
    currentPasswordPlaceholder: '••••••••',
    newPasswordLabel: 'New password *',
    newPasswordPlaceholder: 'Min. 6 characters',
    confirmPasswordLabel: 'Confirm new password *',
    confirmPasswordPlaceholder: 'Repeat new password',
    updatingPasswordButton: 'Updating...',
    updatePasswordButton: 'Update password',
    errMissingCurrentPassword: 'Enter your current password.',
    errShortNewPassword: 'New password must be at least 6 characters long.',
    errPasswordMismatch: 'New password and confirmation do not match.',
    errSamePassword: 'New password must be different from your current one.',
    errUpdatePasswordFailed: 'Unable to update password.',
    passwordUpdatedSuccess: 'Password updated successfully.',
    errNetworkChangePassword: 'Network error while changing password.',

    // Chi Siamo
    chiSiamoImageAlt: 'Image of {name}',
    chiSiamoDefaultVenueAlt: 'Venue',
    chiSiamoNoImage: 'No image available',
    chiSiamoDefaultBookingTitle: 'Book your table',
    chiSiamoDefaultBookingDesc:
      'Experience our pizzeria in the dining room or order comfortably.',
    chiSiamoBookNowButton: 'BOOK NOW',
    chiSiamoOpeningHoursTitle: 'Opening Hours',
    chiSiamoHoursUnavailable: 'Opening hours unavailable.',
    chiSiamoOpenLabel: 'Open',
    chiSiamoClosedLabel: 'CLOSED',
    chiSiamoFollowSocials: 'FOLLOW US ON SOCIAL MEDIA',
    chiSiamoMapTitle: 'Location Map',

    // FooterSection
    footerLogoAlt: '{name} Logo',
    footerVenueTitle: 'The Venue',
    footerVenueEmpty: 'Venue contact details are not configured yet.',
    footerOwnerTitle: 'Owner & Billing Info',
    footerOwnerLabel: 'Owner:',
    footerHeadquartersLabel: 'Address:',
    footerVatLabel: 'VAT:',
    footerFiscalCodeLabel: 'Tax ID:',
    footerPecLabel: 'PEC:',
    footerSdiLabel: 'SDI:',
    footerPhoneLabel: 'Tel.:',
    footerEmailLabel: 'Email:',
    footerOwnerEmpty: 'Billing details are not configured yet.',
    footerFollowTitle: 'Follow Us',
    footerFacebookUnconfigured: 'Facebook link not configured yet',
    footerInstagramUnconfigured: 'Instagram link not configured yet',
    footerWhatsappUnconfigured: 'WhatsApp number not configured yet',
    footerRights: 'All rights reserved.',
    footerLegalNavAria: 'Legal information and cookies',
    footerPrivacyPolicy: 'Privacy Policy',
    footerCookiePolicy: 'Cookie Policy',
    footerCookieSettings: 'Cookie settings',
  },
} as const;

const MENU_PHRASE_MAP_EN: Record<string, string> = {
  // Categorie comuni
  'pizze classiche': 'Classic Pizzas',
  'pizze speciali': 'Specialty Pizzas',
  'pizze bianche': 'White Pizzas',
  'calzoni': 'Calzones',
  'antipasti': 'Starters',
  'fritti': 'Fried Specialties',
  'bevande': 'Drinks',
  'bibite': 'Soft Drinks',
  'dolci': 'Desserts',
  'birre': 'Beers',
  'panini': 'Sandwiches',
  'focacce': 'Focaccias',
  'insalate': 'Salads',

  // Ingredienti ed extra comuni
  'pomodoro': 'Tomato sauce',
  'salsa di pomodoro': 'Tomato sauce',
  'mozzarella': 'Mozzarella',
  'fior di latte': 'Fior di latte mozzarella',
  'mozzarella di bufala': 'Buffalo mozzarella',
  'bufala': 'Buffalo mozzarella',
  'basilico': 'Basil',
  'basilico fresco': 'Fresh basil',
  'olio extravergine': 'Extra virgin olive oil',
  'olio evo': 'Extra virgin olive oil',
  'origano': 'Oregano',
  'prosciutto cotto': 'Cooked ham',
  'prosciutto crudo': 'Parma ham',
  'funghi': 'Mushrooms',
  'funghi champignon': 'Button mushrooms',
  'funghi porcini': 'Porcini mushrooms',
  'carciofi': 'Artichokes',
  'olive': 'Olives',
  'olive nere': 'Black olives',
  'olive verdi': 'Green olives',
  'capperi': 'Capers',
  'acciughe': 'Anchovies',
  'alici': 'Anchovies',
  'salame piccante': 'Spicy salami',
  'diavola': 'Spicy salami',
  'tonno': 'Tuna',
  'cipolla': 'Onion',
  'cipolla rossa': 'Red onion',
  'mais': 'Sweetcorn',
  'wurstel': 'Frankfurter sausage',
  'patatine': 'French fries',
  'patatine fritte': 'French fries',
  'gorgonzola': 'Gorgonzola',
  'parmigiano': 'Parmesan',
  'grana': 'Grana cheese',
  'pecorino': 'Pecorino cheese',
  'ricotta': 'Ricotta',
  'rucola': 'Rocket',
  'pomodorini': 'Cherry tomatoes',
  'pomodorini freschi': 'Fresh cherry tomatoes',
  'scamorza': 'Smoked scamorza',
  'speck': 'Speck',
  'pancetta': 'Pancetta',
  'salsiccia': 'Italian sausage',
  'friarielli': 'Neapolitan broccoli rabe',
  'melanzane': 'Eggplant',
  'zucchine': 'Zucchini',
  'peperoni': 'Bell peppers',
  'aglio': 'Garlic',
  'senza glutine': 'Gluten-free',
  'senza lattosio': 'Lactose-free',
  'impasto integrale': 'Whole wheat dough',
  'acqua naturale': 'Still water',
  'acqua frizzante': 'Sparkling water',
  'birra artigianale': 'Craft beer',
  'birra alla spina': 'Draft beer',
};

const MENU_WORD_MAP_EN: Record<string, string> = {
  con: 'with',
  e: 'and',
  ed: 'and',
  al: 'with',
  alla: 'with',
  alle: 'with',
  ai: 'with',
  agli: 'with',
  di: 'of',
  del: 'of',
  della: 'of',
  delle: 'of',
  dei: 'of',
  degli: 'of',
  senza: 'without',
  fresco: 'fresh',
  fresca: 'fresh',
  freschi: 'fresh',
  fresche: 'fresh',
  affumicato: 'smoked',
  affumicata: 'smoked',
  grigliato: 'grilled',
  grigliata: 'grilled',
  grigliati: 'grilled',
  grigliate: 'grilled',
  fritto: 'fried',
  fritta: 'fried',
  fritti: 'fried',
  fritte: 'fried',
  piccante: 'spicy',
  dolce: 'sweet',
  bianca: 'white',
  rossa: 'red',
  classica: 'classic',
  classiche: 'classic',
  speciale: 'special',
  speciali: 'special',
  artigianale: 'artisan',
  artigianali: 'artisan',
  fatto: 'homemade',
  fatta: 'homemade',
  fatti: 'homemade',
  fatte: 'homemade',
  casa: 'house',
  forno: 'oven',
  legna: 'wood-fired',
  pomodoro: 'tomato',
  mozzarella: 'mozzarella',
  basilico: 'basil',
  origano: 'oregano',
  funghi: 'mushrooms',
  olive: 'olives',
  cipolla: 'onion',
  tonno: 'tuna',
  rucola: 'rocket',
  salsiccia: 'sausage',
  prosciutto: 'ham',
  cotto: 'cooked',
  crudo: 'cured',
  lunedì: 'Monday',
  lunedi: 'Monday',
  martedì: 'Tuesday',
  martedi: 'Tuesday',
  mercoledì: 'Wednesday',
  mercoledi: 'Wednesday',
  giovedì: 'Thursday',
  giovedi: 'Thursday',
  venerdì: 'Friday',
  venerdi: 'Friday',
  sabato: 'Saturday',
  domenica: 'Sunday',
};

function notifyLangChange(nextLang: ClientLang) {
  try {
    window.localStorage.setItem(STORAGE_KEY, nextLang);
  } catch {
    // Ignora errori di storage
  }
  try {
    window.dispatchEvent(
      new CustomEvent<ClientLang>(LANG_CHANGE_EVENT, { detail: nextLang })
    );
  } catch {
    // Ignora in ambienti non-DOM
  }
}

export function translateMenuTextToEn(rawText: string): string {
  const text = String(rawText ?? '');
  const trimmed = text.trim();
  if (!trimmed) return text;

  const lowerTrimmed = trimmed.toLowerCase();
  if (MENU_PHRASE_MAP_EN[lowerTrimmed]) {
    return MENU_PHRASE_MAP_EN[lowerTrimmed];
  }

  let result = trimmed;
  const sortedPhrases = Object.keys(MENU_PHRASE_MAP_EN).sort(
    (a, b) => b.length - a.length
  );

  for (const phrase of sortedPhrases) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^\\p{L}])(${escaped})(?=$|[^\\p{L}])`, 'giu');
    result = result.replace(regex, (match, prefix, matchedPart) => {
      const mapped = MENU_PHRASE_MAP_EN[matchedPart.toLowerCase()];
      if (!mapped) return match;
      const startsUpper =
        matchedPart.length > 0 &&
        matchedPart[0] === matchedPart[0].toUpperCase() &&
        matchedPart[0] !== matchedPart[0].toLowerCase();
      const formatted = startsUpper
        ? mapped.charAt(0).toUpperCase() + mapped.slice(1)
        : mapped;
      return `${prefix}${formatted}`;
    });
  }

  result = result.replace(/\p{L}+/gu, (word) => {
    const mapped = MENU_WORD_MAP_EN[word.toLowerCase()];
    if (!mapped) return word;
    if (word === word.toUpperCase() && word.length > 1) {
      return mapped.toUpperCase();
    }
    if (word[0] === word[0].toUpperCase()) {
      return mapped.charAt(0).toUpperCase() + mapped.slice(1);
    }
    return mapped;
  });

  return result;
}

export type TranslationKey = keyof typeof translations.it;

interface LanguageContextValue {
  lang: ClientLang;
  setLang: (nextLang: ClientLang) => void;
  toggleLang: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  translateDynamic: (text?: string | null) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<ClientLang>('it');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'it' || saved === 'en') {
        setLangState(saved);
      }
    } catch {
      // Ignora errori di storage in ambienti ristretti
    }

    const handleExternalLangChange = (event: Event) => {
      const customEvent = event as CustomEvent<ClientLang>;
      if (customEvent?.detail === 'it' || customEvent?.detail === 'en') {
        setLangState(customEvent.detail);
      }
    };

    window.addEventListener(LANG_CHANGE_EVENT, handleExternalLangChange);
    return () => {
      window.removeEventListener(LANG_CHANGE_EVENT, handleExternalLangChange);
    };
  }, []);

  const setLang = useCallback((nextLang: ClientLang) => {
    setLangState(nextLang);
    queueMicrotask(() => {
      notifyLangChange(nextLang);
    });
  }, []);

  const toggleLang = useCallback(() => {
    const next: ClientLang = lang === 'it' ? 'en' : 'it';
    setLangState(next);
    queueMicrotask(() => {
      notifyLangChange(next);
    });
  }, [lang]);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>): string => {
      let text: string = translations[lang][key] ?? translations.it[key] ?? key;
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        });
      }
      return text;
    },
    [lang]
  );

  const translateDynamic = useCallback(
    (text?: string | null): string => {
      if (!text) return '';
      if (lang === 'en') {
        return translateMenuTextToEn(text);
      }
      return text;
    },
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t, translateDynamic }),
    [lang, setLang, toggleLang, t, translateDynamic]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    const fallbackT = (
      key: TranslationKey,
      params?: Record<string, string | number>
    ) => {
      let text: string = translations.it[key] ?? key;
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        });
      }
      return text;
    };
    return {
      lang: 'it',
      setLang: () => {},
      toggleLang: () => {},
      t: fallbackT,
      translateDynamic: (text?: string | null) => text ?? '',
    };
  }
  return ctx;
}