"use client";

import { useActionState, useState } from "react";
import { followedTypes, studyYearOrder, studyYears, type Preferences, type StudentProfile } from "../lib/profile";
import { changePassword, saveEducation, savePreferences, type FormState } from "./profile-actions";

function Status({ state }: { state: FormState }) {
  return <>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {state.message && <p className="success-note" role="status">{state.message}</p>}
  </>;
}

export function EducationForm({ profile }: { profile: StudentProfile }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveEducation, {});
  return <form className="account-form" action={action}>
    <fieldset className="account-fields" disabled={pending}>
      <label>Bölüm
        <input name="department" maxLength={120} defaultValue={profile.department ?? ""}
          placeholder="Bilgisayar Mühendisliği" autoComplete="off" />
      </label>
      <label>Sınıf veya mezuniyet durumu
        <select name="studyYear" defaultValue={profile.studyYear ?? ""}>
          <option value="">Belirtmek istemiyorum</option>
          {studyYearOrder.map((value) => <option key={value} value={value}>{studyYears[value]}</option>)}
        </select>
      </label>
      <label>İlgi alanları
        <input name="interests" maxLength={600} defaultValue={profile.interests.join(", ")}
          placeholder="Oyun geliştirme, Yapay zekâ" autoComplete="off" />
        <span className="form-note">Virgülle ayır. En fazla 8 ilgi alanı.</span>
      </label>
      <fieldset className="choice-group">
        <legend>İlgilendiğin fırsat türleri</legend>
        {Object.entries(followedTypes).map(([value, { label }]) => <label key={value} className="choice">
          <input type="checkbox" name="types" value={value} defaultChecked={profile.types.includes(value as keyof typeof followedTypes)} />
          {label}
        </label>)}
      </fieldset>
      <p className="form-note">Bu bilgilerin hepsi isteğe bağlı. Yalnızca ilgi alanların ve fırsat türlerin arama kısayolu olarak kullanılır.</p>
      <div className="actions">
        <button className="button primary" name="intent" value="save">{pending ? "Kaydediliyor…" : "Kaydet"}</button>
        <button className="button secondary" name="intent" value="clear">Bilgileri temizle</button>
      </div>
    </fieldset>
    <Status state={state} />
  </form>;
}

export function PasswordChangeForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  const [visible, setVisible] = useState(false);
  const type = visible ? "text" : "password";
  return <form className="account-form" action={action}>
    <fieldset className="account-fields" disabled={pending}>
      <label>Mevcut parola
        <input name="current" type={type} autoComplete="current-password" required maxLength={72} />
      </label>
      <label>Yeni parola
        <input name="password" type={type} autoComplete="new-password" required minLength={8} maxLength={72} />
      </label>
      <label>Yeni parola tekrarı
        <input name="repeat" type={type} autoComplete="new-password" required minLength={8} maxLength={72} />
      </label>
      <label className="choice">
        <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />
        Parolaları göster
      </label>
      <button className="button primary">{pending ? "İşleniyor…" : "Parolayı güncelle"}</button>
    </fieldset>
    <Status state={state} />
  </form>;
}

export function PreferencesForm({ preferences }: { preferences: Preferences }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePreferences, {});
  return <form className="account-form" action={action}>
    <fieldset className="account-fields" disabled={pending}>
      <fieldset className="choice-group">
        <legend>Arama tercihleri</legend>
        <label className="choice">
          <input type="checkbox" name="suggestions" defaultChecked={preferences.suggestions} />
          <span>Profilime göre öneriler göster
            <span className="form-note">Ana sayfada ilgi alanlarından ve fırsat türlerinden bir veya iki arama kısayolu çıkar.</span></span>
        </label>
        <label className="choice">
          <input type="checkbox" name="hideExpired" defaultChecked={preferences.hideExpired} />
          <span>Süresi geçmiş ilanları arama sonuçlarında gizle
            <span className="form-note">Yalnızca son tarihi resmî kaynakta görülen ve geçmiş ilanlar gizlenir. Kaydedilenler etkilenmez.</span></span>
        </label>
      </fieldset>
      <fieldset className="choice-group">
        <legend>Görünüm</legend>
        <label className="choice">
          <input type="checkbox" name="reduceMotion" defaultChecked={preferences.reduceMotion} />
          <span>Arka plan hareketini azalt
            <span className="form-note">Mor arka plan ışıkları durur. İşletim sistemindeki hareket azaltma ayarı her zaman uygulanır.</span></span>
        </label>
      </fieldset>
      <button className="button primary">{pending ? "Kaydediliyor…" : "Tercihleri kaydet"}</button>
    </fieldset>
    <Status state={state} />
  </form>;
}
