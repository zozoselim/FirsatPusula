"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { categoryLabels, type OpportunityCategory } from "../lib/report";
import { isPastCalendarDay } from "../lib/deadline";
import { beginInspection, readInspection } from "./inspection-flow";
import { bookmarkReport, SaveButton, useFavorites } from "./favorites";

export default function SavedList() {
  const { userId, items, loading, loadError, refresh } = useFavorites();
  const [filter, setFilter] = useState<OpportunityCategory | "all">("all");
  const router = useRouter();
  const visible = items.filter((item) => filter === "all" || item.category === filter);

  function inspect(url: string) {
    if (userId) {
      const { privateId, inspectionId } = bookmarkReport(userId, url);
      if (privateId) {
        router.push("/incele?rapor=" + encodeURIComponent(privateId));
        return;
      }
      if (inspectionId && readInspection(inspectionId)) {
        router.push("/incele?islem=" + encodeURIComponent(inspectionId));
        return;
      }
    }
    router.push(beginInspection(url));
  }

  return <>
    <label className="saved-filter">Fırsat türü
      <select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
        <option value="all">Tümü</option>
        {Object.entries(categoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {loading && <p role="status">Kaydedilenler yükleniyor…</p>}
    {loadError && <p role="alert">{loadError} <button className="button secondary" onClick={() => void refresh()}>Tekrar dene</button></p>}
    {!loading && !loadError && !visible.length && <p>{items.length ? "Bu türde kaydedilmiş ilan yok." : "Henüz ilan kaydetmedin."}</p>}
    <div className="opportunity-grid">
      {visible.map((item) => <article key={item.url} className="panel opportunity-card">
        <p className="card-type">{categoryLabels[item.category]}</p>
        <h2><button type="button" className="card-open" onClick={() => inspect(item.url)}>
          {item.title}<span className="card-arrow" aria-hidden="true">→</span>
        </button></h2>
        {item.publisher && <p className="card-meta">{item.publisher}</p>}
        {item.deadline && isPastCalendarDay(item.deadline) && <p className="card-meta">Başvuru süresi geçti.</p>}
        <div className="card-links">
          <a href={item.url} target="_blank" rel="noreferrer">Kaynağı aç ↗</a>
          <SaveButton item={item} />
        </div>
      </article>)}
    </div>
  </>;
}
