"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import type { AuthError } from "@supabase/supabase-js";
import { z } from "zod";
import { accountClient, accountOrigin, authCookie } from "../lib/account";
import { accountReturn } from "../lib/account-path";

export type AccountState = { error?: string; message?: string };

function accountError(error: AuthError, message: string): AccountState {
  const unavailable = error.name === "AuthRetryableFetchError" || (error.status ?? 0) >= 500;
  return { error: unavailable ? "Hesap hizmetine ulaşılamadı. Biraz sonra tekrar dene." : message };
}

export async function submitAccount(_: AccountState, form: FormData): Promise<AccountState> {
  const mode = form.get("mode");
  const destination = accountReturn(form.get("don"));
  const client = await accountClient(true);
  if (!client) return { error: "Hesap hizmeti henüz yapılandırılmadı." };
  const email = z.email().max(254).safeParse(String(form.get("email") ?? "").trim());
  const name = String(form.get("name") ?? "").trim();
  const password = String(form.get("password") ?? "");

  if (["login", "register", "forgot"].includes(String(mode)) && !email.success) {
    return { error: "Geçerli bir e-posta adresi gir." };
  }
  if (["register", "reset", "password"].includes(String(mode)) && (password.length < 8 || password.length > 72)) {
    return { error: "Parola 8–72 karakter olmalı." };
  }
  if (mode === "login" && email.success) {
    if (!password || password.length > 72) return { error: "Parolanı kontrol et." };
    const { error } = await client.auth.signInWithPassword({ email: email.data, password });
    if (error) return accountError(error, error.code === "email_not_confirmed"
      ? "Önce e-posta adresini doğrula." : "Giriş yapılamadı. E-posta ve parolanı kontrol edip tekrar dene.");
    redirect(destination);
  }
  if (mode === "register" && email.success) {
    if (!name || name.length > 80) return { error: "Görünen ad 1–80 karakter olmalı." };
    const callback = new URL("/auth/dogrula", await accountOrigin());
    callback.searchParams.set("don", destination);
    const { data, error } = await client.auth.signUp({
      email: email.data, password, options: { data: { display_name: name }, emailRedirectTo: callback.toString() },
    });
    if (error) return accountError(error, "Kayıt tamamlanamadı. Bilgilerini kontrol edip daha sonra tekrar dene.");
    if (data.session) redirect(destination);
    return { message: "E-posta adresine gelen doğrulama bağlantısını aç." };
  }
  if (mode === "forgot" && email.success) {
    const callback = new URL("/auth/dogrula?tur=sifre", await accountOrigin());
    const { error } = await client.auth.resetPasswordForEmail(email.data, { redirectTo: callback.toString() });
    return error ? accountError(error, "Bağlantı gönderilemedi. Biraz sonra tekrar dene.")
      : { message: "Bu adres kayıtlıysa parola sıfırlama bağlantısı gönderildi." };
  }

  const { data } = await client.auth.getUser();
  if (!data.user) return { error: "Devam etmek için giriş yap." };
  if (mode === "profile") {
    if (!name || name.length > 80) return { error: "Görünen ad 1–80 karakter olmalı." };
    const { error } = await client.auth.updateUser({ data: { display_name: name } });
    return error ? accountError(error, "Profil güncellenemedi.") : { message: "Profil güncellendi." };
  }
  if (mode === "reset" || mode === "password") {
    const { error } = await client.auth.updateUser({ password });
    if (error) return accountError(error, "Parola güncellenemedi. Oturumunu ve parola koşullarını kontrol et.");
    if (mode === "reset") redirect("/ayarlar?sifre=guncellendi");
    return { message: "Parola güncellendi." };
  }
  return { error: "Bu işlem kullanılamıyor." };
}

export async function signOut() {
  const client = await accountClient(true);
  // Local logout clears this browser even if remote revocation is unavailable.
  try { await client?.auth.signOut({ scope: "local" }); } catch { /* Clear local cookies below. */ }
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (name === authCookie || name.startsWith(authCookie + ".") || name.startsWith(authCookie + "-")) jar.delete(name);
  }
  redirect("/");
}
