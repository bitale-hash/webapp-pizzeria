//src/app/layout.tsx
import type { Metadata } from "next";
import "./globals.css";
import Navbar from "../components/Navbar";
import { AuthProvider } from "../context/AuthContext";
import { PizzeriaProvider } from "../context/PizzeriaContext";
import { GeneralProvider } from "../context/GeneralContext";
import { CartProvider } from "../context/CartContext";
import { OrderProvider } from "../context/OrderContext";
import FooterSection from "../components/FooterSection";
import CookieBanner from "../components/CookieBanner";

export const metadata: Metadata = {
  title: "Pizzeria WebApp",
  description: "Gestione e ordinazioni pizzeria",
};

const BODY_STYLE: React.CSSProperties = {
  backgroundColor: "#0f172a",
  color: "#fff",
  margin: 0,
  fontFamily:
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it">
      <body style={BODY_STYLE}>
        <AuthProvider>
          <PizzeriaProvider>
            <GeneralProvider>
              <OrderProvider>
                <CartProvider>
                  <Navbar />
                  {children}
                  <FooterSection />
                  <CookieBanner />
                </CartProvider>
              </OrderProvider>
            </GeneralProvider>
          </PizzeriaProvider>
        </AuthProvider>
      </body>
    </html>
  );
}