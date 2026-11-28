"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { signOut } from "./account-actions";

export default function AccountMenu({ signedIn }: { signedIn: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const toggle = useRef<HTMLElement>(null);
  function close() { if (menu.current) menu.current.open = false; }
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) close();
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  return <details className="account-menu" ref={menu} onKeyDown={(event) => {
    if (event.key !== "Escape" || !menu.current?.open) return;
    event.preventDefault();
    close();
    toggle.current?.focus();
  }}>
    <summary ref={toggle} aria-label="Hesap menüsü"><span aria-hidden="true">⋯</span></summary>
    <nav aria-label="Hesap" className="menu-items">
      <Link href="/" onClick={close}>Ana sayfa</Link>
      {signedIn ? <>
        <Link href="/kaydedilenler" onClick={close}>Kaydedilenler</Link>
        <Link href="/profil" onClick={close}>Profil</Link>
        <Link href="/ayarlar" onClick={close}>Ayarlar</Link>
        <form action={signOut} onSubmit={close}><button type="submit">Çıkış yap</button></form>
      </> : <>
        <Link href="/giris" onClick={close}>Giriş yap</Link>
        <Link href="/kayit" onClick={close}>Kayıt ol</Link>
      </>}
      <Link className="menu-guide" href="/incele?ornek=rehber" onClick={close}>Sonuçlar nasıl okunur?</Link>
    </nav>
  </details>;
}
