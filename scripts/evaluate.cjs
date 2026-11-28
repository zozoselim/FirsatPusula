const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const ts = require("typescript");

// Use the same TypeScript modules as the application, with page inputs controlled by each case.
require.extensions[".ts"] = (module, filename) => {
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  module._compile(outputText, filename);
};
const { scanListing } = require("../lib/page-scan");
const { officialDomains } = require("../lib/official-domains");
const { canonicalReportJson, reportHash } = require("../lib/report-json");
const { checkMemoTransaction, checkRegistryRecord } = require("../lib/verify-memo");
const { memoProgram, registryProgram } = require("../lib/solana-memo");
const { reportProof, hasReportProof, ownerFrom } = require("../lib/report-storage");

const publisher = officialDomains.find(({ publisher }) => publisher === "Türk Eğitim Vakfı");
const stamp = "2026-11-27T08:00:00.000Z";
const headline = "Sentetik Üniversite Beceri Bursu 2026";
const closing = "Son başvuru tarihi: ";
const cases = [
  ...Array.from({ length: 7 }, (_, index) => {
    const day = 10 + index;
    return { field: "deadline", left: closing + day + " Ekim 2026", right: closing + day + ".10.2026", status: "match" };
  }),
  { field: "compensation", left: "Burs tutarı: Aylık 8.000 TL", right: "Burs miktarı: 8000 TRY / ay", status: "match" },
  { field: "applicationFee", left: "Başvuru ücreti: Yok", right: "Katılım ücretsizdir", status: "match" },
  { field: "application", left: "Başvuru yeri: Üniversite başvuru portalı", right: "Başvuru yeri: Üniversite başvuru portalı", status: "match" },
  ...Array.from({ length: 3 }, (_, index) => ({
    field: "deadline", left: closing + (12 + index) + " Ekim 2026", right: closing + (17 + index) + " Ekim 2026", status: "conflict",
  })),
  { field: "compensation", left: "Burs tutarı: Aylık 8.000 TL", right: "Burs miktarı: Aylık 7000 TL", status: "conflict" },
  { field: "deadline", left: closing + "12 Ekim 2026",
    right: closing + "12 Ekim 2026\nBaşvuru süresi 18 Ekim 2026 tarihine kadar uzatılmıştır.", status: "conflict" },
  { field: "deadline", left: closing + "14 Ekim 2026", status: "no_source" },
  { field: "organization", left: "Kurum: Sentetik Öğrenci Vakfı", status: "no_source" },
  { field: "compensation", left: "Burs tutarı: Aylık 3000 TL\nBaşvuru için işlem ücreti ödeyin.\nŞimdi ödeme yapın.", status: "no_source", warnings: ["fee", "urgency"] },
  { field: "deadline", left: closing + "14 Ekim 2026 saat 15.00", right: closing + "14 Ekim 2026 saat 15.00", status: "insufficient" },
  { field: "deadline", left: closing + "14 Ekim 2026", right: closing + "15 Ekim 2025", old: true, status: "insufficient" },
];

function fixture(url, title, line, owner = "Türk Eğitim Vakfı") {
  return {
    source: { url, title, retrievedAt: stamp, publishedAt: null, truncated: false },
    text: [title, owner, line].filter(Boolean).join("\n"), headline: title, links: [], images: [],
    description: "", navigation: [],
  };
}

async function main() {
  let labels = 0, extracted = 0, sourceHits = 0, positiveSources = 0, grounded = 0, quotes = 0;
  const times = [];
  const rows = [];
  let sample;
  for (const [index, entry] of cases.entries()) {
    const listing = fixture("https://ilan.example/sentetik/" + (index + 1), headline, entry.left,
      entry.field === "organization" ? "" : undefined);
    const official = fixture("https://www.tev.org.tr/sentetik/" + (index + 1),
      entry.old ? headline.replace("2026", "2025") : headline, entry.right);
    const start = performance.now();
    const report = await scanListing(listing, {
      findCandidates: async () => ({ unavailable: false, candidates: entry.right ? [{ url: new URL(official.source.url), publisher }] : [] }),
      readPage: async () => official,
    });
    sample ??= report;
    const result = report.results.find(({ field }) => field === entry.field);
    times.push(performance.now() - start);
    labels += Number(result.status === entry.status);
    // A fixture always contains the original field text. Compare the extracted value and quote to that text.
    const wanted = entry.field === "deadline"
      ? entry.left.slice(closing.length).replace(/ saat (\d{2})\.(\d{2})$/, " · $1:$2")
      : entry.field === "organization" ? "Sentetik Öğrenci Vakfı" : entry.left.split("\n")[0];
    extracted += Number(result.listing?.value === wanted);
    if (entry.right && !entry.old) {
      positiveSources++;
      sourceHits += Number(report.officialSources.some(({ page }) => page.url === official.source.url));
    }
    const evidence = [result.listing?.evidence, ...result.official.map(({ evidence }) => evidence),
      ...report.officialSources.map(({ opportunityEvidence }) => opportunityEvidence),
      ...report.warnings.map(({ evidence }) => evidence)].filter(Boolean);
    for (const item of evidence) {
      const source = [listing, official].find((page) => page.source.url === item.source.url);
      quotes++;
      grounded += Number(source?.text.slice(item.start, item.end) === item.quote);
    }
    if (entry.warnings) assert.deepEqual(report.warnings.map(({ kind }) => kind), entry.warnings);
    rows.push({ case: index + 1, field: entry.field, listing: entry.left, source: entry.right ?? null,
      expected: entry.status, actual: result.status, extracted: result.listing?.value ?? null });
  }
  const sortedTimes = times.sort((a, b) => a - b);
  console.log(JSON.stringify({ dataset: "20 sentetik alan vakası", rows, labels, extracted, sourceHits, positiveSources,
    grounded, quotes, medianMs: sortedTimes[9], p95Ms: sortedTimes[18] }, null, 2));
  assert.equal(labels, cases.length);
  assert.equal(extracted, cases.length);
  assert.equal(sourceHits, positiveSources);
  assert.equal(grounded, quotes);

  const canonical = canonicalReportJson(sample);
  const digest = await reportHash(JSON.parse(canonical));
  assert.equal(digest, createHash("sha256").update(canonical).digest("hex"));
  const signature = "1".repeat(64);
  const payload = { v: 1, id: sample.id, sha256: digest };
  const wrongHash = await reportHash({ ...sample, title: "Değiştirilmiş rapor" });
  const transaction = {
    blockTime: 1_795_000_000, meta: { err: null }, transaction: { signatures: [signature], message: {
      instructions: [{ programId: memoProgram, parsed: JSON.stringify(payload) }],
      accountKeys: [{ pubkey: "test-wallet", signer: true }],
    } },
  };
  assert.equal(checkMemoTransaction(transaction, { ...payload, signature }).verdict, "verified");
  assert.equal(checkMemoTransaction(transaction, { ...payload, sha256: wrongHash, signature }).verdict, "mismatch");
  const wrongProgram = structuredClone(transaction);
  wrongProgram.transaction.message.instructions[0].programId = "different-program";
  assert.equal(checkMemoTransaction(wrongProgram, { ...payload, signature }).verdict, "mismatch");
  assert.equal(checkMemoTransaction({ ...transaction, meta: { err: "synthetic failure" } }, { ...payload, signature }).verdict, "mismatch");
  assert.equal(checkMemoTransaction(null, { ...payload, signature }).verdict, "pending");

  // Registry program: the transaction must point at one record account, and that record must match.
  const sealed = structuredClone(transaction);
  sealed.transaction.message.instructions.push({ programId: registryProgram, accounts: ["test-wallet", "record-pda", "11111111111111111111111111111111"] });
  assert.equal(checkMemoTransaction(sealed, { ...payload, signature }).registry, "record-pda");
  const otherPayer = structuredClone(sealed);
  otherPayer.transaction.message.instructions[1].accounts[0] = "someone-else";
  assert.equal(checkMemoTransaction(otherPayer, { ...payload, signature }).verdict, "mismatch");
  const hex = (value) => Uint8Array.from(value.match(/../g).map((byte) => parseInt(byte, 16)));
  const wallet = new Uint8Array(32).fill(5);
  const record = new Uint8Array(106);
  record.set(new TextEncoder().encode("FPSEAL01"), 0);
  record[8] = 1;
  record.set(hex(sample.id.replace(/-/g, "")), 10);
  record.set(hex(digest), 26);
  record.set(wallet, 58);
  const base58 = (bytes) => Buffer.from(bytes).toString("hex");
  const walletId = base58(wallet);
  const input = { ...payload, signature };
  assert.equal(checkRegistryRecord(record, registryProgram, input, walletId, base58), true);
  assert.equal(checkRegistryRecord(record, registryProgram, { ...input, sha256: wrongHash }, walletId, base58), false);
  assert.equal(checkRegistryRecord(record, "different-owner", input, walletId, base58), false);
  assert.equal(checkRegistryRecord(record, registryProgram, input, "other-wallet", base58), false);

  process.env.SUPABASE_URL = "http://127.0.0.1:54321";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "synthetic-key-for-local-evaluation";
  const proof = reportProof(sample);
  assert.equal(hasReportProof(sample, proof), true);
  assert.equal(hasReportProof({ ...sample, title: "Değiştirildi" }, proof), false);
  const bearer = "a".repeat(64);
  assert.equal(ownerFrom(new Request("http://localhost")), null);
  assert.notEqual(ownerFrom(new Request("http://localhost", { headers: { Authorization: "Bearer " + bearer } })), bearer);
  console.log("Kanonik JSON, değiştirilmiş dosya, sentetik Memo ve özel erişim kontrolleri geçti.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
