import { normalizeInspectionAddress } from "./inspection-address";

export function searchQuery(value: unknown) {
  if (typeof value !== "string") return "";
  const query = value.trim();
  return query.length <= 180 && !normalizeInspectionAddress(query) &&
    !/^https?:\/\//i.test(query) && /[\p{L}\p{N}]/u.test(query) ? query : "";
}

export function homeSearch(query: string) {
  return query ? "/?" + new URLSearchParams({ q: query }) : "/";
}

export function accountReturn(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  const url = new URL(value, "https://local.invalid");
  if (url.pathname === "/") return homeSearch(searchQuery(url.searchParams.get("q")));
  if (["/kaydedilenler", "/profil", "/ayarlar"].includes(url.pathname)) return url.pathname;
  if (url.pathname === "/incele") {
    for (const key of ["islem", "rapor"]) {
      const id = url.searchParams.get(key);
      if (id && /^[a-f0-9-]{36}$/i.test(id)) return "/incele?" + new URLSearchParams({ [key]: id });
    }
    const demo = url.searchParams.get("ornek");
    if (demo === "tev" || demo === "rehber") return "/incele?ornek=" + demo;
  }
  return "/";
}

export function loginPath(destination: string) {
  return "/giris?" + new URLSearchParams({ don: accountReturn(destination) });
}
