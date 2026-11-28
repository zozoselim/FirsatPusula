import Link from "next/link";
import { requireAccount } from "../../lib/account";
import { initials } from "../../lib/profile";
import { accountProfile } from "../../lib/profile-server";
import AccountForm from "../account-form";
import { EducationForm } from "../profile-forms";
import ProfilePhoto from "../profile-photo";
export const metadata = { title: "Profil | FırsatPusula" };

export default async function Page() {
  const user = await requireAccount("/profil");
  const { profile, avatarVersion, available } = await accountProfile();
  const stored = user.user_metadata.display_name;
  const name = typeof stored === "string" ? stored : undefined;
  return <main id="icerik" className="shell inner-page">
    <header className="page-heading"><h1>Profil</h1></header>
    {!available && <p className="form-error" role="alert">Profil bilgilerine şu anda ulaşılamıyor. Görünen adını yine de güncelleyebilirsin.</p>}
    <div className="profile-grid">
      <section className="panel" aria-labelledby="account-info">
        <h2 id="account-info" className="card-heading">Hesap bilgilerim</h2>
        {available && <ProfilePhoto initials={initials(name, user.email)} version={avatarVersion} />}
        <AccountForm mode="profile" name={name} />
        <div className="readonly-field">
          <span>E-posta</span>
          <p>{user.email}</p>
        </div>
        <Link className="profile-link" href="/ayarlar#guvenlik">Parolamı değiştir</Link>
      </section>
      <section className="panel" aria-labelledby="education-info">
        <h2 id="education-info" className="card-heading">Eğitim ve ilgi alanlarım</h2>
        {available ? <EducationForm profile={profile} />
          : <p className="form-note">Bu bölüm hesap hizmeti hazır olduğunda kullanılabilir.</p>}
      </section>
    </div>
  </main>;
}
