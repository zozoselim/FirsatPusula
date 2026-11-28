import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { accountUser } from "../lib/account";
import { accountProfile } from "../lib/profile-server";
import AccountMenu from "./account-menu";
import { FavoritesProvider } from "./favorites";
import { PreferencesProvider } from "./preferences";
import "./globals.css";

export const metadata: Metadata = {
  title: "FırsatPusula | Burs ve staj ilanı kontrolü",
  description: "Burs ve staj ilanlarını resmî kaynaklarla alan alan karşılaştır.",
};

// Self-hosted by next/font; latin-ext covers Turkish characters such as ş, ğ and İ.
const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--font-display", display: "swap" });
const body = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-body", display: "swap" });

export default async function Layout({ children }: { children: ReactNode }) {
  const user = await accountUser();
  const { preferences, profile } = await accountProfile();
  return (
    <html lang="tr" className={display.variable + " " + body.variable + (preferences.reduceMotion ? " reduce-motion" : "")}>
      <body>
        <a className="skip-link" href="#icerik">İçeriğe geç</a>
        <header className="site-header">
          <div className="shell masthead">
            <div className="brand-group">
              <AccountMenu signedIn={Boolean(user)} />
              <Link className="brand" href="/" aria-label="FırsatPusula ana sayfa">
                <img src="/firsatpusula-logo-v2.webp" alt="" width={44} height={44} />
                FırsatPusula
              </Link>
            </div>
            <nav className="top-links" aria-label="Üst menü">
              <Link className="reading-guide" href="/incele?ornek=rehber">Sonuçlar nasıl okunur?</Link>
              <Link className="button secondary" href={user ? "/kaydedilenler" : "/giris"}>
                {user ? "Kaydedilenler" : "Giriş yap"}
              </Link>
            </nav>
          </div>
        </header>
        <PreferencesProvider value={{ signedIn: Boolean(user), preferences, profile }}>
          <FavoritesProvider key={user?.id ?? "guest"} userId={user?.id ?? null}>{children}</FavoritesProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
