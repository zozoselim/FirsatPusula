"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { accountReturn, loginPath } from "../lib/account-path";
import { bookmarkInput, bookmarkKey, type Bookmark, type BookmarkInput } from "../lib/saved-opportunity";

type FavoriteState = {
  userId: string | null; items: Bookmark[]; loading: boolean; loadError: string;
  refresh: () => Promise<void>;
  change: (item: BookmarkInput, remove?: boolean) => Promise<void>;
};
const Favorites = createContext<FavoriteState | null>(null);
const pendingKey = "firsatpusula:pending-bookmark";

export function useFavorites() {
  const context = useContext(Favorites);
  if (!context) throw new Error("FavoritesProvider is required");
  return context;
}

export function FavoritesProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const [items, setItems] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const revision = useRef(0);
  const refresh = useCallback(async () => {
    if (!userId) return;
    const version = ++revision.current;
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/saved", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json() as { items: Bookmark[] };
      if (version === revision.current) setItems(data.items);
    } catch {
      if (version === revision.current) setLoadError("Kaydedilenler yüklenemedi.");
    } finally {
      if (version === revision.current) setLoading(false);
    }
  }, [userId]);

  const change = useCallback(async (item: BookmarkInput, remove = false) => {
    const response = await fetch("/api/saved", {
      method: remove ? "DELETE" : "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(remove ? { url: item.url } : item),
    });
    const data = await response.json().catch(() => null) as { item?: Bookmark; error?: string } | null;
    if (!response.ok) throw new Error(data?.error ?? "İşlem tamamlanamadı. Tekrar dene.");
    const key = bookmarkKey(item.url);
    setItems((previous) => {
      const other = previous.filter(({ url }) => bookmarkKey(url) !== key);
      return data?.item ? [data.item, ...other] : other;
    });
  }, []);

  useEffect(() => {
    if (!userId) return;
    const owner = userId;
    let active = true;
    async function restore() {
      await refresh();
      if (!active) return;
      try {
        const raw = sessionStorage.getItem(pendingKey);
        if (!raw) return;
        const draft = JSON.parse(raw) as { item: unknown; destination: string; at: number; reportId?: string };
        const item = bookmarkInput.safeParse(draft.item);
        if (!item.success || Date.now() - draft.at > 86_400_000) {
          sessionStorage.removeItem(pendingKey);
          return;
        }
        if (accountReturn(location.pathname + location.search) !== draft.destination) return;
        await change(item.data);
        if (draft.reportId) rememberReport(owner, item.data.url, draft.reportId);
        sessionStorage.removeItem(pendingKey);
        if (active) setNotice("İlan kaydedildi.");
      } catch {
        if (active) setNotice("Bekleyen ilan kaydedilemedi. Kaydet düğmesiyle tekrar dene.");
      }
    }
    void restore();
    return () => { active = false; };
  }, [userId, refresh, change]);

  return <Favorites.Provider value={{ userId, items, loading, loadError, refresh, change }}>
    {notice && <p className="bookmark-notice" role="status">{notice}</p>}
    {children}
  </Favorites.Provider>;
}

export function SaveButton({ item, reportId }: { item: BookmarkInput; reportId?: string }) {
  const { userId, items, loading, change } = useFavorites();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const saved = items.some(({ url }) => bookmarkKey(url) === bookmarkKey(item.url));

  useEffect(() => {
    if (userId && reportId && saved) rememberReport(userId, item.url, reportId);
  }, [userId, reportId, saved, item.url]);

  async function toggle() {
    setError("");
    if (!userId) {
      const destination = accountReturn(location.pathname + location.search);
      try { sessionStorage.setItem(pendingKey, JSON.stringify({ item, destination, reportId, at: Date.now() })); }
      catch { /* The user can save manually after returning. */ }
      router.push(loginPath(destination));
      return;
    }
    setPending(true);
    try {
      await change(item, saved);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "İşlem tamamlanamadı.");
    } finally {
      setPending(false);
    }
  }
  return <span className="bookmark-control">
    <button className="button secondary save-button" type="button" aria-pressed={saved}
      title={saved ? "Kaydedilenlerden kaldır" : undefined} disabled={pending || loading} onClick={toggle}>
      <span aria-hidden="true">{saved ? "✓" : "+"}</span> {pending ? "İşleniyor…" : saved ? "Kaydedildi" : "Kaydet"}
    </button>
    {error && <span className="form-error" role="alert">{error}</span>}
  </span>;
}

function reportKeys(userId: string, url: string) {
  return "firsatpusula:bookmark-report:" + userId + ":" + bookmarkKey(url);
}

export function rememberReport(userId: string, url: string, reportId: string, persisted = false) {
  try {
    const key = reportKeys(userId, url);
    const current = new URLSearchParams(location.search).get("islem");
    const privateReport = persisted || new URLSearchParams(location.search).get("rapor") === reportId;
    if (privateReport) localStorage.setItem(key, reportId);
    if (current) sessionStorage.setItem(key, current);
  } catch { /* Bookmarks remain available if browser storage is blocked. */ }
}

export function bookmarkReport(userId: string, url: string) {
  try {
    const key = reportKeys(userId, url);
    const privateId = localStorage.getItem(key);
    return {
      privateId: privateId && localStorage.getItem("firsatpusula:report:" + privateId) ? privateId : null,
      inspectionId: sessionStorage.getItem(key),
    };
  } catch {
    return { privateId: null, inspectionId: null };
  }
}
