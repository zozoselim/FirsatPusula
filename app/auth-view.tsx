import Link from "next/link";
import { redirect } from "next/navigation";
import { accountConfig, accountUser } from "../lib/account";
import { accountReturn, loginPath } from "../lib/account-path";
import AccountForm from "./account-form";

export type AuthParams = Promise<{ don?: string; hata?: string }>;
const titles = { login: "Giriş yap", register: "Hesap oluştur", forgot: "Parolanı sıfırla", reset: "Yeni parola belirle" };

export default async function AuthView({ mode, searchParams }: { mode: keyof typeof titles; searchParams?: AuthParams }) {
  const params = await searchParams;
  const destination = accountReturn(params?.don);
  const user = await accountUser();
  if (user && mode !== "reset") redirect(destination);
  if (mode === "reset" && !user) redirect("/sifremi-unuttum?hata=baglanti");
  const ready = accountConfig();
  const suffix = "?" + new URLSearchParams({ don: destination });
  return <main id="icerik" className="auth-page">
    <div className="light-fabric" aria-hidden="true" />
    <section className="auth-panel panel" aria-labelledby="auth-title">
      <img className="auth-logo" src="/firsatpusula-logo-v2.webp" alt="" width={64} height={64} />
      <h1 id="auth-title">{titles[mode]}</h1>
      {params?.hata === "baglanti" && <p className="form-error" role="alert">Bağlantı geçersiz veya süresi dolmuş. Aynı tarayıcıdan tekrar dene.</p>}
      {!ready && <p className="form-note" role="status">Hesap hizmeti henüz yapılandırılmadı. Arama ve ilan inceleme açık.</p>}
      <AccountForm mode={mode} destination={destination} disabled={!ready} />
      <footer className="auth-links">
        {mode === "login" ? <>
          <Link href={"/sifremi-unuttum" + suffix}>Şifremi unuttum</Link>
          <p>Hesabın yoksa <Link href={"/kayit" + suffix}>kayıt ol</Link>.</p>
        </> : <Link href={loginPath(destination)}>Giriş ekranına dön</Link>}
        <Link href={destination}>{destination.startsWith("/incele") ? "İlana dön" : "Aramaya dön"}</Link>
      </footer>
    </section>
  </main>;
}
