import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { accountConfig, accountCookieOptions, authCookie } from "./lib/account";

export async function proxy(request: NextRequest) {
  const config = accountConfig();
  let response = NextResponse.next({ request });
  if (!config || !request.cookies.getAll().some(({ name }) => name === authCookie || name.startsWith(authCookie + "."))) return response;
  const client = createServerClient(config.url, config.key, {
    cookieOptions: accountCookieOptions((process.env.APP_ORIGIN || request.nextUrl.origin).startsWith("https:")),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (entries, headers) => {
        for (const { name, value } of entries) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of entries) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
        response.headers.set("Cache-Control", "private, no-store");
      },
    },
  });
  try { await client.auth.getClaims(); } catch { /* A provider outage must not interrupt public routes. */ }
  return response;
}

export const config = {
  matcher: ["/", "/incele", "/giris", "/kayit", "/kaydedilenler", "/profil", "/ayarlar", "/yeni-sifre", "/sifremi-unuttum", "/api/saved", "/api/profil/foto"],
};
