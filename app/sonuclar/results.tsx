"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DiscoveryEvent, OpportunityCard } from "../../lib/report";
import { cardExpired } from "../../lib/report-summary";
import OpportunityCards from "../opportunity-cards";
import { usePreferences } from "../preferences";

type Completion = Extract<DiscoveryEvent, { type: "complete" }>;
const recentResults = new Map<string, { cards: OpportunityCard[]; status: Completion; at: number }>();

export default function DiscoveryResults({ query }: { query: string }) {
  const [cards, setCards] = useState<OpportunityCard[]>([]);
  const [status, setStatus] = useState<Completion | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const pending = !status && !error;
  const suggestInternship = query.toLocaleLowerCase("tr-TR") === "sta" && cards.length === 0;
  const unavailable = status?.scope === "unavailable";
  // Only cards whose deadline was read on their own official page can be hidden; unknown dates stay visible.
  const { preferences } = usePreferences();
  const shown = preferences.hideExpired ? cards.filter((card) => !cardExpired(card)) : cards;
  const hidden = cards.length - shown.length;

  function retry() {
    recentResults.delete(query);
    setCards([]);
    setStatus(null);
    setError("");
    setAttempt((current) => current + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function search() {
      try {
        const cached = recentResults.get(query);
        if (cached && Date.now() - cached.at < 60_000) {
          setCards(cached.cards);
          setStatus(cached.status);
          return;
        }
        const response = await fetch("/api/discover?" + new URLSearchParams({ q: query }), {
          cache: "no-store", signal,
        });
        if (!response.ok || !response.body) {
          const body = await response.json().catch(() => null) as { error?: string } | null;
          throw new Error(body?.error ?? "Arama hizmetine ulaşılamadı. Yeniden dene.");
        }
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let tail = "";
        let completed = false;
        const found: OpportunityCard[] = [];
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done || signal.aborted) break;
            const records = (tail + value).split("\n");
            tail = records.pop() ?? "";
            for (const record of records) {
              const event = JSON.parse(record) as DiscoveryEvent;
              if (event.type === "result") {
                found.push(event.card);
                found.sort((a, b) => b.rank - a.rank || a.title.localeCompare(b.title, "tr"));
                setCards([...found]);
              } else {
                completed = true;
                setStatus(event);
                if (event.scope !== "unavailable") {
                  if (recentResults.size >= 8) {
                    const oldest = recentResults.keys().next().value;
                    if (oldest) recentResults.delete(oldest);
                  }
                  recentResults.set(query, { cards: [...found], status: event, at: Date.now() });
                }
              }
            }
          }
        } finally {
          await reader.cancel().catch(() => undefined);
          reader.releaseLock();
        }
        if (!completed && !signal.aborted) throw new Error("Arama tamamlanmadan bağlantı kesildi. Yeniden dene.");
      } catch (failure) {
        if (!signal.aborted) setError(failure instanceof Error && failure.name === "Error"
          ? failure.message : "Arama sırasında bağlantı kesildi. Yeniden dene.");
      }
    }
    void search();
    return () => controller.abort();
  }, [query, attempt]);

  return (
    <section aria-label="Arama sonuçları">
      <div className={"search-state" + (unavailable && !cards.length ? " search-outage" : "")} role="status">
        {pending && <p><span className="progress-dot" aria-hidden="true" /> Aday kaynaklar bulunup okunuyor…</p>}
        {status?.count ? <p><strong>{status.count} fırsat</strong> bulundu.</p> : null}
        {status?.scope === "registered" && <p>Yalnızca kayıtlı kaynaklar tarandı. Geniş web araması yapılandırılmamış.</p>}
        {unavailable && <p>{cards.length
          ? "Web arama hizmetine ulaşılamadı. Kayıtlı kaynaklardan okunabilen sonuçlar gösteriliyor."
          : "Web arama hizmetine ulaşılamadı ve kayıtlı kaynaklarda gösterilebilecek bir sonuç bulunamadı."}</p>}
        {status?.count === 0 && status.scope === "web" &&
          <p><strong>{status.unreadable ? "Okunabilen kaynaklarda ilgili fırsat ilanı bulunamadı." : "Bu aramada ilgili fırsat ilanı bulunamadı."}</strong></p>}
        {status?.count === 0 && status.scope === "registered" && <p>Kayıtlı kaynaklarda bu sorguyla eşleşen fırsat ilanı bulunamadı.</p>}
        {status?.count === 0 && status.scope !== "unavailable" && <p>İlan adını, kurumla birlikte “burs” veya “staj” gibi bir türü ya da doğrudan ilan bağlantısını gir.</p>}
        {status && status.unreadable > 0 && <p>{status.unreadable} aday sayfa okunamadı. Bu sayfaların içeriği doğrulanamadı.</p>}
        {hidden > 0 && <p>Son başvuru tarihi resmî kaynakta geçmiş görünen {hidden} ilan gizlendi.{" "}
          <Link href="/ayarlar#tercihler">Ayarlardan değiştir</Link></p>}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {(suggestInternship || error || unavailable) && <div className="search-actions">
        {suggestInternship && <Link className="button secondary" href="/?q=staj">Staj mı aradın?</Link>}
        {(error || unavailable) && <button className="button secondary" type="button" onClick={retry}>Tekrar dene</button>}
        {(error || unavailable) && <Link className="button secondary" href="/incele?ornek=tev">TEV demo raporunu aç</Link>}
      </div>}
      <OpportunityCards cards={shown} />
    </section>
  );
}
