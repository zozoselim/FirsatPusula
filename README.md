# FırsatPusula

**FırsatPusula helps students check scholarship and internship listings against the organizer's official pages, field by field with quoted evidence, before they apply.** The student can then seal the report's SHA-256 hash on Solana Devnet with their own wallet, so anyone can later prove the report was not changed.

![FırsatPusula banner](docs/gorseller/FirsatPusula-afis-3x1.png)

| | |
| --- | --- |
| Repository | https://github.com/zozoselim/FirsatPusula |
| Live demo | https://firsat-pusula.vercel.app (no login needed; try [the TEV demo backup](https://firsat-pusula.vercel.app/?ornek=tev) or paste a listing URL). Accounts, wide web search and the local model run only in the local setup, see [docs/DEPLOY.md](docs/DEPLOY.md) |
| Demo video | https://www.loom.com/share/458632b5af3a4508884e0a665cdadd62 (2:59) |
| Program ID (Devnet) | `8oDgCoUSnq4Uw7mJUFZowR2eiVbAYHYiVG6vAryC7ZmC` · [Explorer](https://explorer.solana.com/address/8oDgCoUSnq4Uw7mJUFZowR2eiVbAYHYiVG6vAryC7ZmC?cluster=devnet) · source in [programs/firsat-registry](programs/firsat-registry) |
| Example Devnet transactions | Phantom seal through the app: [2oZXQiiR…tko8n5o](https://explorer.solana.com/tx/2oZXQiiRjQVTZvRtmfkzmH556fYDaho3hcgR4UB1WuNrDvSxZrNbniNCnS1Gii5PteRVSUboDrMNPMYHHtko8n5o?cluster=devnet) · Script test seal: [ycKmQLYm…PeXtPc](https://explorer.solana.com/tx/ycKmQLYmC217R9FEkVZrXs6994rrStNtWbKw2CwWb9JVqt2h2WufryRhymqZET4Lt14MBf4yKbaXGJQfmPeXtPc?cluster=devnet) · Earlier Memo-only seal: [51Ta5Pcp…RJAgrw](https://explorer.solana.com/tx/51Ta5PcpqJfgJXBHG2W6AYwssxx6CU74PeuXQQ7xyaT4YX42wcnK84PyYHCbCVKet9anxUNmNUJihTghQ6RJAgrw?cluster=devnet) |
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
  W -->|signed tx: Memo + Seal| SOL[(Solana Devnet<br/>firsat-registry program<br/>+ SPL Memo)]
  U -->|signature + hash| V[/api/verify-memo/]
  V -->|getTransaction + getAccountInfo| SOL
  U <-->|auth, saved, profile| SB[(Supabase<br/>Auth + Postgres RLS)]
```

1. `lib/public-page.ts` fetches pages safely and normalizes their text.
2. `lib/page-scan.ts` and `lib/check.ts` extract fields. Every value must be found inside an exact quote of the page; model answers without a matching quote are discarded.
3. `lib/official-source.ts` and `lib/official-domains.ts` find candidate pages on the organizer's registered domain; `matchProgram` checks that program and period are the same.
4. `lib/report-summary.ts` turns field results into the summary, expiry notice and labels.
5. `lib/report-json.ts` builds canonical JSON (sorted keys) and its SHA-256 in the browser.

## Why Solana

A verification report is only useful later if nobody, including us, can quietly edit it. The student writes the report hash to a public ledger with their own wallet, so the proof does not depend on our server or database. Solana makes this cheap and fast enough for a student to do per report (the example transaction's fee was 0.000005 SOL), and a program-derived account lets us keep exactly one immutable record per report with a tiny, non-personal payload.

## Solana integration

### On-chain program: `firsat-registry`

- **Program ID (Devnet):** `8oDgCoUSnq4Uw7mJUFZowR2eiVbAYHYiVG6vAryC7ZmC`, a native Rust program (`solana-program` 2.2). Source: [programs/firsat-registry/src/lib.rs](programs/firsat-registry/src/lib.rs).
- **Instruction `Seal`** (51 bytes: tag, schema version, PDA bump, 16-byte report UUID, 32-byte SHA-256). Accounts: the student's wallet (signer, pays rent), the record PDA and the System Program.
- **Record PDA:** seeds `["report", report_uuid]`. The program checks the signer, the System Program and the PDA address, then creates a 106-byte account owned by the program: magic `FPSEAL01`, version, bump, report ID, SHA-256, signer, slot and Unix time.
- **Immutable, first seal wins:** if the record already exists the instruction fails, so nobody, including the original signer, can overwrite a sealed hash. A Memo alone cannot guarantee this, because several conflicting Memos can name the same report ID.
- **Unit tests:** `cargo test` in `programs/firsat-registry` checks instruction parsing and the record layout.

### How the app uses it

- **Sending** (`lib/devnet-memo.ts`, `app/memo-actions.tsx`): the app derives the record PDA, refuses if it already exists, then builds one legacy transaction with a compute unit limit, a compute unit price of 0, an SPL Memo instruction (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`, human-readable `{"v":1,"id":...,"sha256":...}` in Explorer) and the `Seal` instruction. Phantom signs it; the app compares the signed message with the one it built and aborts if the wallet changed anything, then submits it to `https://api.devnet.solana.com`.
- **Verifying** (`lib/verify-memo.ts`, `app/api/verify-memo/route.ts`): the server calls `getTransaction` (jsonParsed) and requires a successful transaction, exactly one Memo with a strict schema and the same report ID, version and hash. If the transaction contains a `Seal`, it also reads the record with `getAccountInfo` and requires the program as owner and the same version, report ID, hash and signer. Changing any field of the downloaded JSON changes the hash and gives a mismatch.
- **On-chain payload:** only the schema version, a random report UUID and a SHA-256. No URL, quote, name or e-mail is written on-chain.
- **What it proves:** the report bytes have not changed since sealing, and who sealed them when. It does not prove that a listing is genuine or that our comparison is correct.

### Real Devnet examples

- Program deployment: [3Gn8S48R…7mAdGr](https://explorer.solana.com/tx/3Gn8S48R6dLDskSU3w4xNnWfd6D7Mq73u9ZrUnBFGZqJzDwf3vtW7dKzpeWHFngevyohugsmqTzLM6mEVw7mAdGr?cluster=devnet) (28 Nov 2026, slot 527265624, 66,136-byte program).
- **Phantom seal through the app:** report `c0c7e456-8d1e-4184-b8bf-25fe9778b00c`, SHA-256 `83ec16e4c77c5005e9cec724cbfe7da1464da88d52a767c2b10671183a36838c`, [transaction](https://explorer.solana.com/tx/2oZXQiiRjQVTZvRtmfkzmH556fYDaho3hcgR4UB1WuNrDvSxZrNbniNCnS1Gii5PteRVSUboDrMNPMYHHtko8n5o?cluster=devnet) and [record account `8qkfxmrG…DRQ5qW`](https://explorer.solana.com/address/8qkfxmrGFxH1Vxn2qButurewK3WfrhGZ8YhKPZDRQ5qW?cluster=devnet), signed in Phantom on 28 Nov 2026 15:04:42 UTC. The app's verification reported that the Devnet record matches the report hash and that the immutable registry record was verified. The downloaded report file `firsatpusula-c0c7e456-….json` hashes to the same SHA-256 and verifies; a copy with the deadline value edited hashes to `0cbe4966…08fca9` and returns `mismatch`.
- Script test seal: report `2202a2f6-6a19-4a19-9836-789eaeefb465` (TÜBİTAK 2209-B), SHA-256 `a1d32b490b47885c21e6460d2d698fd16f82918a7cfe179b313bee6fe523b09e`, [transaction](https://explorer.solana.com/tx/ycKmQLYmC217R9FEkVZrXs6994rrStNtWbKw2CwWb9JVqt2h2WufryRhymqZET4Lt14MBf4yKbaXGJQfmPeXtPc?cluster=devnet) and [record account `9aSJrpiQ…SBiSj`](https://explorer.solana.com/address/9aSJrpiQvihbyjRgivMWyiE6vbGhQir9PVvhAqWkBiSj?cluster=devnet), sealed on 28 Nov 2026 15:01:33 UTC. This seal was sent by a test script with the deploy keypair (not Phantom) using the same instructions the app builds. A second seal for the same report was rejected on-chain with `Report already sealed`. `/api/verify-memo` returned `verified` with the record address for the original report and `mismatch` for a copy whose deadline field was edited.
- Earlier Memo-only seal (before the program was deployed): report `812c0a60-5330-4c96-b8b0-1de2eafc0165` (TÜBİTAK 2205 Undergraduate Scholarship), [transaction on Explorer](https://explorer.solana.com/tx/51Ta5PcpqJfgJXBHG2W6AYwssxx6CU74PeuXQQ7xyaT4YX42wcnK84PyYHCbCVKet9anxUNmNUJihTghQ6RJAgrw?cluster=devnet), signed with Phantom on 28 Nov 2026 11:47:06 UTC. It still verifies; `/api/verify-memo` returns `mismatch` when one character of the hash or the report ID is changed.

## Fixed data, demo content and limits

To be transparent about what is not computed live:

- **Registered official domains** (`lib/official-domains.ts`): six organizers (Türk Eğitim Vakfı, TÜBİTAK, ABAD, TUSAŞ, Baykar, T3 Vakfı) with their confirmed hostnames, plus a short list of their program pages used as search starting points. Only these domains are treated as official.
- **TÜBİTAK 2209-B** (`lib/official-program.ts`): a dedicated handler with the fixed paths of the program page and the 2026 call announcement. Both pages are still fetched live.
- **TEV demo backup** (`docs/demo-tev-kayit.json`, `/?ornek=tev`): a saved report from an earlier live scan, labeled "Kayıtlı canlı tarama · Demo yedeği" (saved live scan, demo backup) in the UI, used if live sites are down during a demo.
- **Synthetic example** (`lib/demo.ts`, `/incele?ornek=rehber`): a made-up scholarship used to explain the labels, clearly labeled as synthetic.
- **Known-phishing example** (`lib/historical-risk.ts`): one documented phishing domain from a public Cloudflare incident report is recognized by name.
- **Evaluation** (`scripts/evaluate.cjs`): 20 synthetic field cases, not real-world accuracy. Live samples are too few for an accuracy rate.
- Pages that need JavaScript, a login or a PDF are not read; the report says so and links to the source.
- Some organizer sites do not answer requests from cloud data centers. On the live demo (Vercel, Frankfurt) `liftup.tai.com.tr` times out, while it works from a local machine; the app shows the reason and the source link instead of a result.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Zod · Cheerio · Rust (native Solana program) · @solana/web3.js · Phantom · SPL Memo · Supabase (Auth, Postgres with row-level security) · optional SearXNG (web search), Ollama or OpenAI (structured outputs).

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

On-chain program (Linux, WSL or Docker with the [Solana CLI](https://docs.anza.xyz/cli/install)):

```bash
cd programs/firsat-registry
cargo test
cargo build-sbf
solana program deploy target/deploy/firsat_registry.so --program-id <program-keypair.json> --url devnet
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
programs/firsat-registry  On-chain Solana program (Rust)
scripts/evaluate.cjs Synthetic evaluation and integrity checks
docs/                Demo script, deployment, submission notes, screenshots
```

## Built during the hackathon

The Dev3pack Global Hackathon ran 27–29 November 2026. The research and MVP plan (`FirsatPusula_Arastirma_ve_MVP_Raporu.pdf`) was written on 27 November, and all application code was written on 27–28 November during the event. No code from an earlier project was reused. Open-source dependencies are listed in `package.json`. The logo and character artwork were provided by the team.

## Roadmap

- Deadline reminders three days before a saved listing's verified deadline (needs a scheduled job and an e-mail provider).
- More registered organizers, verified from each organizer's own channels.
- A per-student index of sealed reports in the registry program, and closing records the student no longer needs.
- Hosted deployment for judges and a pilot with a university career center.

## Team

| Member | Role |
| --- | --- |
| Zulfia Nazar Gul | Product and research (problem, user and MVP research report), Turkish UI and design (search, report screen, profile and settings), demo and pitch |
| Sarah Nazar Gul Saleem Gul | Verification pipeline (safe page fetching, field extraction, official-source comparison), Solana program and Devnet integration, Supabase accounts and data |
