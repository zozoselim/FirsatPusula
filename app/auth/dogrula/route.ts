import { NextResponse } from "next/server";
import { accountClient, accountOrigin } from "../../../lib/account";
import { accountReturn } from "../../../lib/account-path";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const origin = await accountOrigin();
  const client = await accountClient(true);
  const code = params.get("code");
  const token = params.get("token_hash");
  const type = params.get("type");
  const next = accountReturn(params.get("don"));
  const result = client && (code
    ? await client.auth.exchangeCodeForSession(code)
    : token && (type === "email" || type === "signup" || type === "recovery")
      ? await client.auth.verifyOtp({ token_hash: token, type }) : null);
  const destination = result && !result.error
    ? params.get("tur") === "sifre" || type === "recovery" ? "/yeni-sifre" : next
    : "/giris?" + new URLSearchParams({ hata: "baglanti", don: next });
  return NextResponse.redirect(new URL(destination, origin), { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
