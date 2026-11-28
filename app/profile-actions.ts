"use server";

import { createClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { accountClient, accountConfig } from "../lib/account";
import { profileInput } from "../lib/profile";

export type FormState = { error?: string; message?: string };

async function signedIn() {
  const client = await accountClient(true);
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ? { client, user: data.user } : null;
}

export async function saveEducation(_: FormState, form: FormData): Promise<FormState> {
  const session = await signedIn();
  if (!session) return { error: "Devam etmek için giriş yap." };
  const clear = form.get("intent") === "clear";
  const input = profileInput.safeParse(clear ? { department: "", studyYear: "", interests: "", types: [] } : {
    department: String(form.get("department") ?? ""),
    studyYear: String(form.get("studyYear") ?? ""),
    interests: String(form.get("interests") ?? ""),
    types: form.getAll("types").map(String),
  });
  if (!input.success) {
    return { error: "Bilgileri kontrol et. Bölüm en fazla 120 karakter, en fazla 8 ilgi alanı ve her biri en fazla 60 karakter olabilir." };
  }
  const { error } = await session.client.from("profiles").upsert({
    user_id: session.user.id,
    department: input.data.department,
    study_year: input.data.studyYear,
    interests: input.data.interests,
    opportunity_types: input.data.types,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) return { error: "Bilgiler kaydedilemedi. Biraz sonra tekrar dene." };
  refresh();
  return { message: clear ? "Eğitim ve ilgi alanı bilgileri temizlendi." : "Eğitim ve ilgi alanı bilgileri kaydedildi." };
}

export async function savePreferences(_: FormState, form: FormData): Promise<FormState> {
  const session = await signedIn();
  if (!session) return { error: "Devam etmek için giriş yap." };
  const { error } = await session.client.from("profiles").upsert({
    user_id: session.user.id,
    suggestions_enabled: form.get("suggestions") === "on",
    hide_expired: form.get("hideExpired") === "on",
    reduce_motion: form.get("reduceMotion") === "on",
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) return { error: "Tercihler kaydedilemedi. Biraz sonra tekrar dene." };
  refresh();
  return { message: "Tercihler kaydedildi." };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const session = await signedIn();
  const config = accountConfig();
  if (!session || !config) return { error: "Devam etmek için giriş yap." };
  const current = String(form.get("current") ?? "");
  const next = String(form.get("password") ?? "");
  const repeat = String(form.get("repeat") ?? "");
  if (!current || current.length > 72) return { error: "Mevcut parolanı gir." };
  if (next.length < 8 || next.length > 72) return { error: "Yeni parola 8–72 karakter olmalı." };
  if (next !== repeat) return { error: "Yeni parola ile tekrarı aynı değil." };
  if (next === current) return { error: "Yeni parola mevcut paroladan farklı olmalı." };
  if (!session.user.email) return { error: "Bu hesapta parola ile giriş kullanılmıyor." };

  // Verify the current password with a throwaway client that never touches the browser cookies.
  const verifier = createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false } });
  const check = await verifier.auth.signInWithPassword({ email: session.user.email, password: current });
  if (check.error) {
    const unavailable = check.error.name === "AuthRetryableFetchError" || (check.error.status ?? 0) >= 500;
    return { error: unavailable ? "Hesap hizmetine ulaşılamadı. Biraz sonra tekrar dene." : "Mevcut parola doğru değil." };
  }
  // Revoke only the verification session.
  await verifier.auth.signOut({ scope: "local" }).catch(() => undefined);

  const { error } = await session.client.auth.updateUser({ password: next, current_password: current });
  if (error) return { error: error.code === "weak_password" ? "Yeni parola yeterince güçlü değil." : "Parola güncellenemedi. Biraz sonra tekrar dene." };
  return { message: "Parola güncellendi." };
}
