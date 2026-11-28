"use client";

import type { Report } from "../lib/report";
import type { HistoricalRisk } from "../lib/historical-risk";

export type InspectionResult =
  | { report: Report; proof?: string }
  | { historicalRisk: HistoricalRisk }
  | { error: string; failedUrl?: string };

const inspections = new Map<string, Promise<InspectionResult>>();
const sessionKey = "firsatpusula:inspections";
type SavedInspection = { id: string; outcome: Exclude<InspectionResult, { error: string }> };

function savedInspections(): SavedInspection[] {
  const raw = sessionStorage.getItem(sessionKey);
  return raw ? JSON.parse(raw) as SavedInspection[] : [];
}

async function inspect(url: string): Promise<InspectionResult> {
  try {
    const response = await fetch("/api/check", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }),
    });
    if (response.ok) {
      return { report: await response.json() as Report, proof: response.headers.get("X-Report-Proof") ?? undefined };
    }
    if (response.status === 409) return await response.json() as { historicalRisk: HistoricalRisk };
    const body = await response.json().catch(() => null) as { error?: string } | null;
    return { error: body?.error ?? "Kontrol tamamlanamadı. Yeniden deneyin.",
      failedUrl: response.status === 422 && isWebAddress(url) ? url : undefined };
  } catch {
    return { error: "Sunucuya ulaşılamadı. Yeniden deneyin." };
  }
}

export function isWebAddress(value: string) {
  return /^https?:\/\//i.test(value) && value.length <= 2048 && !/\s/.test(value) && URL.canParse(value);
}

export function beginInspection(url: string) {
  if (url === new URL("/ornek/ilan", window.location.origin).href) {
    return "/incele?ornek=rehber";
  }
  const id = crypto.randomUUID();
  if (inspections.size >= 6) {
    const oldest = inspections.keys().next().value;
    if (oldest) inspections.delete(oldest);
  }
  inspections.set(id, inspect(url).then((outcome) => {
    if (!("error" in outcome)) {
      try {
        const entries = savedInspections().filter((entry) => entry.id !== id).slice(-4);
        sessionStorage.setItem(sessionKey, JSON.stringify([...entries, { id, outcome }]));
      } catch {
        // The in-memory result is still available when browser storage is blocked.
      }
    }
    return outcome;
  }));
  return "/incele?" + new URLSearchParams({ islem: id });
}

export function readInspection(id: string) {
  const active = inspections.get(id);
  if (active) return active;
  try {
    const cached = savedInspections().find((entry) => entry.id === id)?.outcome;
    return cached ? Promise.resolve(cached) : undefined;
  } catch {
    return undefined;
  }
}
