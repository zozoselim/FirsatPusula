"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Report } from "../../lib/report";
import type { HistoricalRisk } from "../../lib/historical-risk";
import { reportAccessToken } from "../memo-actions";
import { readInspection } from "../inspection-flow";
import ReportView, { type ReportAccess } from "../report-view";
import OpportunityForm from "../opportunity-form";

type Outcome = { report: Report; access: ReportAccess } | { historicalRisk: HistoricalRisk } | { error: string; failedUrl?: string };

export default function Inspection({ id, privateReport = false }: { id: string; privateReport?: boolean }) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      if (!privateReport) {
        const inspection = readInspection(id);
        const result = await inspection ?? { error: "Bu inceleme tarayıcı oturumunda bulunamadı. Bağlantıyı tekrar gir." };
        if (!signal.aborted) setOutcome("report" in result
          ? { report: result.report, access: { proof: result.proof } } : result);
        return;
      }
      try {
        const token = reportAccessToken(id);
        if (!token) throw new Error("Missing access");
        const response = await fetch("/api/reports/" + id, {
          headers: { Authorization: "Bearer " + token }, signal, cache: "no-store",
        });
        if (!response.ok) throw new Error("Restore failed");
        const body = await response.json() as { report: Report; signature: string | null };
        if (!signal.aborted) setOutcome({ report: body.report, access: { restored: true, storedSignature: body.signature } });
      } catch {
        if (!signal.aborted) setOutcome({ error: "Özel rapor bu tarayıcıda açılamadı." });
      }
    }
    void load();
    return () => controller.abort();
  }, [id, privateReport]);

  useEffect(() => {
    if (outcome && "report" in outcome && document.activeElement === document.body) {
      document.getElementById("report-title")?.focus();
    }
  }, [outcome]);

  if (!outcome) {
    return <section className="page-heading">
      <h1>{privateReport ? "Özel rapor" : "İlan incelemesi"}</h1>
      <div className="panel loading-panel" role="status">
        <span className="progress-dot" aria-hidden="true" />
        {privateReport ? "Kayıtlı rapor açılıyor…" : "Bağlantı ve ilgili kaynaklar inceleniyor…"}
      </div>
    </section>;
  }
  if ("report" in outcome) return <ReportView report={outcome.report} access={outcome.access} />;
  if ("historicalRisk" in outcome) {
    const { displayHost, description, sourceUrl } = outcome.historicalRisk;
    return <section className="page-heading">
      <h1>Belgelenmiş kimlik avı vakası</h1>
      <div className="panel verdict verdict-caution loading-panel">
        <div>
          <h2>Dikkat gerekiyor</h2>
          <p><code>{displayHost}</code></p>
          <p>{description} Bu kontrol yayımlanmış olay raporuna dayanıyor.</p>
          <a href={sourceUrl} target="_blank" rel="noreferrer">Olay raporunu aç</a>
        </div>
      </div>
      <OpportunityForm compact />
    </section>;
  }

  return <section className="page-heading">
    <h1>{privateReport ? "Rapor açılamadı" : "Doğrulama tamamlanamadı"}</h1>
    <p className="form-error" role="alert">{outcome.error}</p>
    {outcome.failedUrl && <p><a href={outcome.failedUrl} target="_blank" rel="noreferrer">Girdiğin sayfayı tarayıcıda aç</a></p>}
    {!privateReport && <p className="form-note">Dış kaynaklara şu anda ulaşılamıyorsa{" "}
      <Link href="/incele?ornek=tev">önceden kaydedilmiş TEV demo raporunu</Link> açabilirsin.</p>}
    {privateReport ? <Link href="/">Ana sayfaya dön</Link> : <OpportunityForm compact />}
  </section>;
}
