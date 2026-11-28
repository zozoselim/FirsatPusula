import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { loginPath } from "./account-path";

export const authCookie = "firsatpusula-auth";

export function accountConfig() {
  const address = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY)?.trim();
  if (!address || !key || !URL.canParse(address)) return null;
  const url = new URL(address);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || (url.protocol !== "https:" && !(local && url.protocol === "http:"))) return null;
  return { url: url.origin, key };
}

export function accountCookieOptions(secure: boolean): CookieOptions & { name: string } {
  return { name: authCookie, path: "/", sameSite: "lax", httpOnly: true, secure };
}

export async function accountOrigin() {
  if (process.env.APP_ORIGIN) {
    const url = new URL(process.env.APP_ORIGIN);
    if (url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname))) return url.origin;
    throw new Error("Invalid APP_ORIGIN");
  }
  const host = (await headers()).get("host") ?? "";
  return /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host)
    ? "http://" + host : "http://127.0.0.1:3000";
}

export const accountClient = cache(async (writable = false) => {
  const jar = await cookies();
  const config = accountConfig();
  if (!config) return null;
  if (!writable && !jar.getAll().some(({ name }) => name === authCookie || name.startsWith(authCookie + "."))) return null;
  return createServerClient(config.url, config.key, {
    cookieOptions: accountCookieOptions((await accountOrigin()).startsWith("https:")),
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (entries) => {
        if (writable) entries.forEach(({ name, value, options }) => jar.set(name, value, options));
      },
    },
  });
});

export const accountUser = cache(async () => {
  const client = await accountClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getUser();
    return data.user;
  } catch {
    return null;
  }
});

export async function requireAccount(path: string) {
  const user = await accountUser();
  if (!user) redirect(loginPath(path));
  return user;
}
