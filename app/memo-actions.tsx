"use client";

import { useState } from "react";
import type { Report } from "../lib/report";
import { canonicalReportJson, reportHash } from "../lib/report-json";
import { reportIdentity, signatureSchema } from "../lib/solana-memo";
import { rememberReport, useFavorites } from "./favorites";

export function reportAccessToken(id: string, create = false) {
  const key = "firsatpusula:report:" + id;
  const saved = localStorage.getItem(key);
  if (saved || !create) return saved;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(key, token);
  return token;
}

export function MemoActions({ report, proof, restored, storedSignature }: {
  report: Report; proof?: string; restored?: boolean; storedSignature?: string | null;
}) {
  const { userId } = useFavorites();
  const [hash, setHash] = useState("");
  const [signature, setSignature] = useState(storedSignature ?? "");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(Boolean(restored));

  async function verify(target: unknown, id: string, attach = false) {
    const identity = reportIdentity.safeParse(target);
    if (!identity.success || !signatureSchema.safeParse(id).success) {
      setStatus("Geçerli bir FırsatPusula JSON dosyası ve Devnet işlem imzası gerekli.");
      return;
    }
    const token = attach ? reportAccessToken(report.id) : null;
    const response = await fetch(token ? "/api/reports/" + report.id : "/api/verify-memo", {
      method: token ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: JSON.stringify(token ? { signature: id } : {
        signature: id, id: identity.data.id, v: identity.data.schemaVersion, sha256: await reportHash(target),
      }),
    });
    const result = await response.json() as { verdict?: string; error?: string; registry?: string | null };
    setStatus(result.verdict === "verified" ? "Devnet kaydı raporun SHA-256 özetiyle eşleşiyor." +
        (result.registry ? " FırsatPusula kayıt programındaki değiştirilemez kayıt hesabı da doğrulandı." : "")
      : result.verdict === "mismatch" ? "Bu işlem raporun kimliği veya SHA-256 özetiyle eşleşmiyor."
      : result.verdict === "pending" ? "İşlem henüz Devnet’ten okunamıyor. Biraz sonra tekrar kontrol edin."
      : result.error ?? "Devnet kaydı kontrol edilemedi.");
  }

  async function verifyFromForm(form: HTMLFormElement) {
    const data = new FormData(form);
    const file = data.get("report-file");
    setPending(true);
    try {
      const useFile = file instanceof File && file.size > 0;
      if (useFile && file.size > 500_000) {
        setStatus("En fazla 500 KB boyutunda bir JSON dosyası seçin.");
        return;
      }
      await verify(useFile ? JSON.parse(await file.text()) : report, String(data.get("signature") ?? "").trim(),
        !useFile && saved);
    } catch {
      setStatus("JSON dosyası okunamadı veya doğrulama hizmetine ulaşılamadı.");
    } finally {
      setPending(false);
    }
  }

  async function save() {
    setPending(true);
    try {
      const token = reportAccessToken(report.id, true);
      const response = await fetch("/api/reports", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ proof, report }),
      });
      if (!response.ok) throw new Error("Storage unavailable");
      if (userId) rememberReport(userId, report.listing.url, report.id, true);
      setSaved(true);
      setStatus("Özel rapor kaydedildi.");
      if (signature) await verify(report, signature, true);
    } catch {
      setStatus("Özel rapor saklama işlemi tamamlanamadı. JSON dosyasını indirebilirsiniz.");
    } finally {
      setPending(false);
    }
  }

  async function showHash() {
    try {
      setHash(await reportHash(report));
    } catch {
      setStatus("SHA-256 hesaplanamadı. Yerel bağlantıyı veya HTTPS’yi kullanın.");
    }
  }

  function download() {
    const file = new Blob([canonicalReportJson(report)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "firsatpusula-" + report.id + ".json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  async function seal() {
    setPending(true);
    setStatus("Cüzdan onayı bekleniyor…");
    try {
      await showHash();
      const { submitDevnetMemo } = await import("../lib/devnet-memo");
      let submitted = "";
      const result = await submitDevnetMemo(report, (id) => {
        submitted = id;
        setSignature(id);
        setStatus("İşlem gönderildi. Devnet onayı bekleniyor…");
      });
      setStatus(result === "confirmed" ? "Devnet işlemi onaylandı."
        : result === "failed" ? "Devnet işlemi başarısız oldu."
        : "İşlem gönderildi. Onay durumu Explorer’dan kontrol edilebilir.");
      if (result === "confirmed" && submitted) {
        try { await verify(report, submitted, saved); }
        catch { setStatus("Devnet işlemi onaylandı. Rapor özetini aşağıdan tekrar kontrol edebilirsiniz."); }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setStatus(message.startsWith("Phantom") || message.startsWith("Cüzdan işlemi") || message.startsWith("Bu rapor Devnet") ? message
        : "İşlem gönderilemedi. Cüzdan onayını, Devnet bakiyesini ve RPC erişimini kontrol edin.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="panel memo">
      <div>
        <h3>Rapor işlemleri</h3>
        <p>JSON dosyasını saklayabilir ve SHA-256 özetini Solana Devnet’e kaydedebilirsiniz. Bu kayıt raporun bütünlüğünü kontrol etmek içindir.</p>
      </div>
      <div className="actions">
        <button className="button secondary" onClick={download}>JSON indir</button>
        <button className="button secondary" onClick={showHash}>SHA-256 göster</button>
        {proof && !saved && <button className="button secondary" onClick={save} disabled={pending}>Özel raporu kaydet</button>}
        <button className="button primary" onClick={seal} disabled={pending || Boolean(signature)}>Phantom ile Devnet’e kaydet</button>
      </div>
      {saved && <p><a href={"/incele?rapor=" + report.id}>Özel raporu bu tarayıcıda yeniden aç</a></p>}
      <details className="memo-verify">
        <summary>Devnet bütünlüğünü kontrol et</summary>
        <form key={signature} onSubmit={(event) => { event.preventDefault(); void verifyFromForm(event.currentTarget); }}>
          <label htmlFor="memo-signature">Devnet işlem imzası</label>
          <input id="memo-signature" name="signature" defaultValue={signature} required maxLength={88} />
          <label htmlFor="memo-file">JSON dosyası (isteğe bağlı)</label>
          <input id="memo-file" name="report-file" type="file" accept=".json,application/json" />
          <button type="submit" className="button secondary" disabled={pending}>Özeti kontrol et</button>
        </form>
      </details>
      {hash && <code className="digest">{hash}</code>}
      {status && <p className="memo-status" role="status">{status}</p>}
      {signature && <a href={"https://explorer.solana.com/tx/" + encodeURIComponent(signature) + "?cluster=devnet"}
        target="_blank" rel="noreferrer">Devnet işlemini Explorer’da aç</a>}
    </section>
  );
}
