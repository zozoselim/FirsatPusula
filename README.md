# FırsatPusula

**FırsatPusula helps students check scholarship and internship listings against the organizer's official pages, field by field with quoted evidence, before they apply.** The student can then seal the report's SHA-256 hash on Solana Devnet with their own wallet, so anyone can later prove the report was not changed.

![FırsatPusula banner](docs/gorseller/FirsatPusula-afis-3x1.png)

| | |
| --- | --- |
| Repository | https://github.com/zozoselim/FirsatPusula |
| Live demo | Not deployed yet. Run locally with the commands below. Deployment guide: [docs/DEPLOY.md](docs/DEPLOY.md) |
| Demo video | Not published yet |
| Solana program used | SPL Memo `MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr` (Devnet). No custom program, see [Solana integration](#solana-integration) |
| Example Devnet transaction | [51Ta5Pcp…RJAgrw on Solana Explorer](https://explorer.solana.com/tx/51Ta5PcpqJfgJXBHG2W6AYwssxx6CU74PeuXQQ7xyaT4YX42wcnK84PyYHCbCVKet9anxUNmNUJihTghQ6RJAgrw?cluster=devnet) |
| Language of the app | Turkish UI (target users are students in Türkiye). Code, README and submission are in English. |

## Problem

A second-year university student in Türkiye finds a scholarship or internship post on Instagram, a WhatsApp group or a copy site. The post may be outdated, may give a different deadline or stipend than the organizer, or may ask for an "application fee". To check it, the student has to find the organizer's real page, find the same program and the same year, and compare every detail by hand. Most don't, and some lose time, personal data or money.

## What works today

- **Search by name** (for example `staj`, `TÜBİTAK bursu`, `game jam`). Results appear under the search box; each card links to its source. Irrelevant queries return no cards. "Search service unavailable" and "no results" are different messages.
- **Paste a listing URL** and the inspection starts automatically. The server fetches the page (HTTP(S) only, DNS/IP checks against private networks on every redirect, size and time limits), then extracts six fields: organization, deadline, stipend/prize, application fee, eligibility and application path.
- **Official-source comparison.** For organizers on a registered list of official domains, the app looks for the same program and period on the organizer's own site and labels each field: *Match*, *Conflict*, *No official source* or *Insufficient evidence*. Information read directly from an official page is labeled *Published on the official page*, not *Match*.
- **Evidence for every field:** source link, exact quote, character position in the normalized page text and the time it was checked. If the listing and the official page describe different periods, no comparison verdict is given.
- **Careful wording.** The app never says a listing is fake. A missing source or an expired deadline is reported as such; fee requests and urgency are shown only as caution signals. A deadline proven to have passed shows "Application period has ended".
- **Report integrity on Solana Devnet:** download canonical JSON, show its SHA-256, sign a Memo with Phantom, open it on Explorer and verify the original or a changed copy.
- **Accounts (optional, Supabase):** email sign-up with confirmation, login, logout, password reset and password change; saved listings (one record per listing, per account); a profile with photo, department, year, interests and followed opportunity types; search preferences (profile-based search shortcuts, hide expired listings, reduce background motion). Search and inspection never require an account.
- **Profile match:** when an eligibility quote contains one clear class-year list (for example "2nd and 3rd year students") that includes the student's year, the report shows "Class condition matches your profile" next to the quote. It never claims overall eligibility.

## How it works

```mermaid
flowchart LR
  U[Student browser<br/>Next.js UI] -->|name search| D[/api/discover/]
  U -->|listing URL| C[/api/check/]
  D --> S[(SearXNG<br/>optional)]
  D --> R[Registered official sources]
  C --> F[Safe page fetcher<br/>SSRF, size and time limits]
  F --> X[Field extraction<br/>rules, optional Ollama or OpenAI]
  X --> O[Official page discovery<br/>registered domains only]
  O --> P[Field-by-field comparison<br/>quotes and positions]
  P -->|report JSON| U
  U -->|canonical JSON SHA-256| W[Phantom wallet]
  W -->|signed Memo tx| SOL[(Solana Devnet<br/>SPL Memo)]
  U -->|signature + hash| V[/api/verify-memo/]
  V -->|getTransaction| SOL
  U <-->|auth, saved, profile| SB[(Supabase<br/>Auth + Postgres RLS)]
```

1. `lib/public-page.ts` fetches pages safely and normalizes their text.
2. `lib/page-scan.ts` and `lib/check.ts` extract fields. Every value must be found inside an exact quote of the page; model answers without a matching quote are discarded.
3. `lib/official-source.ts` and `lib/official-domains.ts` find candidate pages on the organizer's registered domain; `matchProgram` checks that program and period are the same.
4. `lib/report-summary.ts` turns field results into the summary, expiry notice and labels.
5. `lib/report-json.ts` builds canonical JSON (sorted keys) and its SHA-256 in the browser.

## Why Solana

A verification report is only useful later if nobody, including us, can quietly edit it. The student writes the report hash to a public ledger with their own wallet, so the proof does not depend on our server or database. Solana makes this cheap and fast enough for a student to do per report (the example transaction's fee was 0.000005 SOL), and the Memo program lets us store only a tiny, non-personal payload.

## Solana integration

- **Program:** existing SPL Memo program `MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr` on Devnet. We did not write or deploy a custom on-chain program.
- **Payload:** `{"v":1,"id":"<random report UUID>","sha256":"<hash of canonical report JSON>"}`. No URL, quote, name or e-mail is written on-chain.
- **Sending** (`lib/devnet-memo.ts`, `app/memo-actions.tsx`): the app builds a legacy transaction with a compute unit limit, a compute unit price of 0 and the Memo instruction, asks Phantom to sign it, compares the signed message with the one it built and aborts if the wallet changed anything, then submits it to `https://api.devnet.solana.com` and waits for confirmation.
- **Verifying** (`lib/verify-memo.ts`, `app/api/verify-memo/route.ts`): the server calls `getTransaction` (jsonParsed) and requires a successful transaction, exactly one Memo instruction, a strict payload schema and the same report ID, version and hash. It returns the signer and block time. Changing any field of the downloaded JSON changes the hash and gives a mismatch.
- **What it proves:** the report bytes have not changed since sealing. It does not prove that a listing is genuine or that our comparison is correct.
- **Real example:** report `812c0a60-5330-4c96-b8b0-1de2eafc0165` (TÜBİTAK 2205 Undergraduate Scholarship), [transaction on Explorer](https://explorer.solana.com/tx/51Ta5PcpqJfgJXBHG2W6AYwssxx6CU74PeuXQQ7xyaT4YX42wcnK84PyYHCbCVKet9anxUNmNUJihTghQ6RJAgrw?cluster=devnet), signed with Phantom on 28 Nov 2026 11:47:06 UTC. `/api/verify-memo` returns `verified` for the original hash and `mismatch` when one character of the hash or the report ID is changed.

## Fixed data, demo content and limits

To be transparent about what is not computed live:

- **Registered official domains** (`lib/official-domains.ts`): six organizers (Türk Eğitim Vakfı, TÜBİTAK, ABAD, TUSAŞ, Baykar, T3 Vakfı) with their confirmed hostnames, plus a short list of their program pages used as search starting points. Only these domains are treated as official.
- **TÜBİTAK 2209-B** (`lib/official-program.ts`): a dedicated handler with the fixed paths of the program page and the 2026 call announcement. Both pages are still fetched live.
- **TEV demo backup** (`docs/demo-tev-kayit.json`, `/?ornek=tev`): a saved report from an earlier live scan, labeled "Kayıtlı canlı tarama · Demo yedeği" (saved live scan, demo backup) in the UI, used if live sites are down during a demo.
- **Synthetic example** (`lib/demo.ts`, `/incele?ornek=rehber`): a made-up scholarship used to explain the labels, clearly labeled as synthetic.
- **Known-phishing example** (`lib/historical-risk.ts`): one documented phishing domain from a public Cloudflare incident report is recognized by name.
- **Evaluation** (`scripts/evaluate.cjs`): 20 synthetic field cases, not real-world accuracy. Live samples are too few for an accuracy rate.
- Pages that need JavaScript, a login or a PDF are not read; the report says so and links to the source.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Zod · Cheerio · @solana/web3.js · Phantom · SPL Memo · Supabase (Auth, Postgres with row-level security) · optional SearXNG (web search), Ollama or OpenAI (structured outputs).

## Run locally (Windows PowerShell)

Requires Node.js 22+.

```powershell
npm ci
```
```powershell
npm run dev
```

Open `http://127.0.0.1:3000`. URL inspection and the TEV demo work without any keys.

Optional services (Docker Desktop):

```powershell
docker compose -f compose.search.yaml up -d
```
```powershell
npx.cmd --yes supabase start --network-id firsatpusula-accounts --exclude realtime,storage-api,imgproxy,studio,edge-runtime,logflare,vector,supavisor,postgres-meta
```
```powershell
npx.cmd --yes supabase migration up
```

Copy `.env.example` to `.env.local` and fill only what you use: `SEARXNG_BASE_URL`, `OLLAMA_MODEL`, `OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_ORIGIN`. Without Supabase the account pages show a clear "not configured" message and everything else keeps working.

Checks:

```powershell
npm run evaluate
```
```powershell
npm run build
```

Detailed Turkish setup notes: [docs/README.tr.md](docs/README.tr.md). Demo script and measurements: [docs/DEMO.md](docs/DEMO.md).

## Project structure

```
app/                 Pages and route handlers (search, /incele report, profile, settings, API)
app/api/check        Listing inspection
app/api/discover     Name search (streamed results)
app/api/verify-memo  Devnet Memo verification
app/api/saved        Saved listings (Supabase)
app/api/profil/foto  Profile photo upload and download (Supabase)
lib/                 Fetching, extraction, comparison, report, Solana and account logic
supabase/migrations  Tables and row-level security policies
scripts/evaluate.cjs Synthetic evaluation and integrity checks
docs/                Demo script, deployment, submission notes, screenshots
```

## Built during the hackathon

The Dev3pack Global Hackathon ran 27–29 November 2026. The research and MVP plan (`FirsatPusula_Arastirma_ve_MVP_Raporu.pdf`) was written on 27 November, and all application code was written on 27–28 November during the event. No code from an earlier project was reused. Open-source dependencies are listed in `package.json`. The logo and character artwork were provided by the team.

## Roadmap

- Deadline reminders three days before a saved listing's verified deadline (needs a scheduled job and an e-mail provider).
- More registered organizers, verified from each organizer's own channels.
- A custom Solana program that keeps a per-student index of sealed report hashes, if the single-Memo approach proves too limited.
- Hosted deployment for judges and a pilot with a university career center.

## Team

_Add team member names and roles here before submission._
