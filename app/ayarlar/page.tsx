import { requireAccount } from "../../lib/account";
import { accountProfile } from "../../lib/profile-server";
import { signOut } from "../account-actions";
import { PasswordChangeForm, PreferencesForm } from "../profile-forms";
export const metadata = { title: "Ayarlar | FırsatPusula" };

export default async function Page({ searchParams }: { searchParams: Promise<{ sifre?: string }> }) {
  await requireAccount("/ayarlar");
  const { sifre } = await searchParams;
  const { preferences, available } = await accountProfile();
  return <main id="icerik" className="shell inner-page">
    <header className="page-heading"><h1>Ayarlar</h1></header>
    <div className="settings-stack">
      <section id="guvenlik" className="panel account-settings" aria-labelledby="settings-password">
        <h2 id="settings-password" className="card-heading">Hesap güvenliği</h2>
        {sifre === "guncellendi" && <p className="success-note" role="status">Parola güncellendi.</p>}
        <PasswordChangeForm />
        <p className="form-note">Mevcut parolanı hatırlamıyorsan çıkış yapıp giriş ekranındaki “Şifremi unuttum” bağlantısını kullan.</p>
        <div className="signout-row">
          <form action={signOut}><button className="button secondary">Çıkış yap</button></form>
        </div>
      </section>
      <section id="tercihler" className="panel account-settings" aria-labelledby="settings-preferences">
        <h2 id="settings-preferences" className="card-heading">Arama ve görünüm</h2>
        {available ? <PreferencesForm preferences={preferences} />
          : <p className="form-error" role="alert">Tercihlere şu anda ulaşılamıyor. Biraz sonra tekrar dene.</p>}
      </section>
    </div>
  </main>;
}
