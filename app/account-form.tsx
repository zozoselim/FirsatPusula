"use client";

import { useActionState, useState } from "react";
import { submitAccount, type AccountState } from "./account-actions";

export type AccountMode = "login" | "register" | "forgot" | "reset" | "profile" | "password";
const buttons = {
  login: "Giriş yap", register: "Hesap oluştur", forgot: "Sıfırlama bağlantısı gönder",
  reset: "Yeni parolayı kaydet", profile: "Profili güncelle", password: "Parolayı güncelle",
};

export default function AccountForm({ mode, destination = "/", name, disabled = false }: {
  mode: AccountMode; destination?: string; name?: string; disabled?: boolean;
}) {
  const [state, action, pending] = useActionState<AccountState, FormData>(submitAccount, {});
  const [visible, setVisible] = useState(false);
  const isNewPassword = mode === "register" || mode === "reset" || mode === "password";
  return <form className="account-form" action={action}>
    <input type="hidden" name="mode" value={mode} />
    <input type="hidden" name="don" value={destination} />
    <fieldset className="account-fields" disabled={disabled || pending}>
    {(mode === "register" || mode === "profile") && <label>Görünen ad
      <input name="name" autoComplete="name" defaultValue={name} required maxLength={80} />
    </label>}
    {(mode === "login" || mode === "register" || mode === "forgot") && <label>E-posta
      <input name="email" type="email" autoComplete="email" required maxLength={254} />
    </label>}
    {(mode === "login" || isNewPassword) && <div className="password-field">
      <label>{mode === "reset" || mode === "password" ? "Yeni parola" : "Parola"}
        <input name="password" type={visible ? "text" : "password"} autoComplete={isNewPassword ? "new-password" : "current-password"}
          required minLength={isNewPassword ? 8 : undefined} maxLength={72} />
      </label>
      <button type="button" className="button secondary" aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? "Gizle" : "Göster"}
      </button>
    </div>}
    <button className="button primary" disabled={disabled || pending}>{pending ? "İşleniyor…" : buttons[mode]}</button>
    </fieldset>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {state.message && <p className="success-note" role="status">{state.message}</p>}
  </form>;
}
