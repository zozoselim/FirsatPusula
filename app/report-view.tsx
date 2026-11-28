"use client";

import { categoryLabels, fieldLabels, statusLabels, type Claim, type Evidence, type Report, type Status } from "../lib/report";
import { classifyOpportunity } from "../lib/opportunity";
import { confirmedApplicationDeadline, expiredApplication, officialListingPublisher, publishedOnListing, publishedOnOfficialPage, reportSummary } from "../lib/report-summary";
import { MemoActions } from "./memo-actions";
import OpportunityCards from "./opportunity-cards";
import { SaveButton } from "./favorites";
import { usePreferences } from "./preferences";
import { classConditionMatch, studyYears } from "../lib/profile";

const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul",
});

function EvidenceExcerpt({ evidence }: { evidence: Evidence }) {
  const { source, quote, start, end } = evidence;
  return (
    <>
      <blockquote>{quote}</blockquote>
      <div className="citation">
        <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
        <span>{dateFormat.format(new Date(source.retrievedAt))} · Metin konumu [{start}, {end})</span>
        {source.publishedAt && <span>Yayın {dateFormat.format(new Date(source.publishedAt))}</span>}
      </div>
    </>
  );
}

function ClaimText({ claim }: { claim: Claim }) {
  return <div className="claim"><strong>{claim.value}</strong><EvidenceExcerpt evidence={claim.evidence} /></div>;
}

export type ReportAccess = { proof?: string; restored?: boolean; storedSignature?: string | null; archived?: boolean };

export default function ReportView({ report, access }: {
  report: Report; access: ReportAccess;
}) {
  const demo = report.method === "demo";
  const officialProgram = report.method === "official_program";
  const showComparison = report.pageKind !== "collection" &&
    (report.category !== "unknown" || report.results.some(({ listing, official }) => listing || official.length));
  const directOfficial = Boolean(officialListingPublisher(report));
  const publishedCount = directOfficial ? report.results.filter((row) => publishedOnListing(report, row)).length : 0;
  const missingCount = directOfficial ? report.results.filter((row) =>
    row.status === "insufficient" && !row.listing && !row.official.length).length : 0;
  const counts = Object.keys(statusLabels).map((key) => ({
    status: key as Status, count: report.results.filter((row) => row.status === key &&
      (!directOfficial || !publishedOnListing(report, row))).length - (key === "insufficient" ? missingCount : 0),
  }));
  const summary = reportSummary(report);
  const { signedIn, profile } = usePreferences();
  const classMatch = signedIn ? classConditionMatch(report, profile) : null;
  // Pages rendered by JavaScript, behind a login or in a PDF yield little server-readable text.
  const thinListing = !demo && report.pageKind !== "collection" &&
    report.results.filter(({ listing }) => listing?.evidence.source.url === report.listing.url).length <= 1 &&
    !report.results.some(({ official }) => official.length > 0);
  const expired = expiredApplication(report);
  const [headline, ...suffixes] = report.title.split(/\s+\|\s+/);
  const title = suffixes.length && classifyOpportunity(headline) !== "unknown" ? headline : report.title;
  return (
    <section className="report" aria-labelledby="report-title">
      <header className="report-head">
        <div>
          <p className="eyebrow">{access.archived ? "Kayıtlı canlı tarama · Demo yedeği" : demo ? "Sentetik örnek rapor" : report.pageKind === "collection" ? "Fırsat sayfası" :
            officialProgram ? "Resmî araştırma desteği" : categoryLabels[report.category]}</p>
          <h1 id="report-title" tabIndex={-1}>{title}</h1>
          <div className="report-head-actions">
            <a href={report.listing.url} target="_blank" rel="noreferrer">{directOfficial ? "Resmî sayfayı aç" : "İlan sayfasını aç"}</a>
            {!demo && <SaveButton reportId={report.id} item={{ url: report.listing.url, title: title.slice(0, 520),
              category: report.category, publisher: (officialListingPublisher(report) ??
                report.results.find(({ field }) => field === "organization")?.listing?.value)?.slice(0, 240),
              deadline: confirmedApplicationDeadline(report)?.day }} />}
          </div>
        </div>
        <p className="report-date">Kontrol zamanı <strong>{dateFormat.format(new Date(report.checkedAt))}</strong></p>
      </header>

      <div className={"panel source-summary verdict verdict-" + summary.kind}>
        <h2>{summary.title}</h2>
        <p>{summary.description}</p>
        {expired && <p className="expiry-note"><strong>Başvuru süresi geçti.</strong> Son başvuru {expired.date}.{" "}
          <a href={expired.source.url} target="_blank" rel="noreferrer">Tarih kaynağını aç</a>
        </p>}
        {thinListing && <p className="expiry-note">Bu sayfadan sunucu tarafında çok az metin okunabildi. İçerik tarayıcıda
          JavaScript ile yükleniyor, üyelik istiyor veya bilgiler görsel ya da PDF içinde olabilir. Tarih, ücret ve koşulları{" "}
          <a href={report.listing.url} target="_blank" rel="noreferrer">kaynak sayfada</a> kontrol et.</p>}
        {showComparison && <ul className="report-totals" aria-label="Alan sonuçları">
          {publishedCount > 0 && <li><span className="status match">{publishedCount} alan resmî sayfada yayımlanmış</span></li>}
          {missingCount > 0 && <li><span className="status insufficient">{missingCount} alan okunan metinde bulunamadı</span></li>}
          {counts.filter(({ count }) => count > 0).map(({ status, count }) =>
            <li key={status}><span className={"status " + status}>{count} {status === "match" && directOfficial
              ? "alan iki resmî kaynakta eşleşiyor" : statusLabels[status]}</span></li>)}
        </ul>}
        <details className="scan-details">
          <summary>Tarama ayrıntıları</summary>
          {report.method === "ai" && <p className="eyebrow">AI destekli tarama · {report.model}</p>}
          {report.aiReview && <p>Model, alıntısı bulunan {report.aiReview.extracted.length} alanı seçti ve {report.aiReview.compared.length} karşılaştırmada kurallarla aynı sonucu verdi.</p>}
          <p>{report.sourceNote}</p>
        </details>
        {demo && (
          <details>
            <summary>Sonuç etiketleri ne anlama geliyor?</summary>
            <dl className="status-guide">
              <div><dt>Eşleşiyor</dt><dd>İlan ve resmî kaynak aynı bilgiyi veriyor.</dd></div>
              <div><dt>Çelişiyor</dt><dd>Aynı fırsat ve dönem için iki kaynak farklı bilgi veriyor.</dd></div>
              <div><dt>Resmî kaynak bulunamadı</dt><dd>İlgili düzenleyiciye ait bir kaynak doğrulanamadı.</dd></div>
              <div><dt>Yetersiz kanıt</dt><dd>İki taraftan karşılaştırılabilir bilgi alınamadı.</dd></div>
            </dl>
          </details>
        )}
        {report.officialSources.length > 0 && (
          <details>
            <summary>{demo ? "Örnek kaynak kanıtı" : "Resmî kaynakların program kanıtı"}</summary>
            {report.officialSources.map(({ page, publisher, opportunityEvidence, reason }) => (
              <div className="claim" key={page.url}>
                <strong>{publisher}</strong>
                {reason && <p>{reason}</p>}
                <EvidenceExcerpt evidence={opportunityEvidence} />
              </div>
            ))}
          </details>
        )}
        {(report.listing.truncated || report.officialSources.some(({ page }) => page.truncated)) &&
          <p>En az bir sayfanın metni uzunluk sınırında kesildi. Rapor bu metin bölümüyle sınırlıdır.</p>}
      </div>

      {report.warnings.length > 0 && (
        <aside className="panel alerts" aria-label="Dikkat uyarıları">
          <h3>Dikkat uyarıları</h3>
          {report.warnings.map(({ kind, evidence }) => (
            <div className="claim" key={kind}>
              <strong>{kind === "fee" ? "Başvuru için ödeme talebi" : "Acele etme baskısı"}</strong>
              <EvidenceExcerpt evidence={evidence} />
            </div>
          ))}
        </aside>
      )}

      {report.pageKind === "collection" && report.related && <OpportunityCards cards={report.related} />}

      {showComparison && <section aria-labelledby="comparison-title">
        <h2 className="section-title" id="comparison-title">Alan karşılaştırması</h2>
        <div className="comparison">
          {report.results.map((row) => {
            const published = directOfficial && publishedOnListing(report, row);
            const missing = directOfficial && row.status === "insufficient" && !row.listing && !row.official.length;
            return (
            <details className="result" key={row.field}>
              <summary className="result-head">
                <span className="result-title">{row.field === "compensation" && officialProgram ? "Proje destek tutarı"
                  : row.field === "compensation" && report.category === "competition" ? "Yarışma ödülü" : fieldLabels[row.field]}
                  {row.field === "eligibility" && classMatch && <span className="profile-match-tag">Sınıf koşulu profilinle eşleşiyor</span>}</span>
                <span className={"status " + (published ? "match" : row.status)}>
                  {published ? "Resmî sayfada yayımlanmış" : missing ? "Okunan metinde bulunamadı"
                    : row.status === "match" && directOfficial ? "İki resmî kaynakta eşleşiyor" : statusLabels[row.status]}
                </span>
                <span className="result-toggle" aria-hidden="true">⌄</span>
              </summary>
              <div className="result-body">
                <p className="result-note">{published ? publishedOnOfficialPage(report, row)
                  ? "Bu bilgi kurumun kayıtlı alan adındaki ilgili program sayfasından alındı. Karşılaştırma yapılmadı."
                  : "Bu bilgi doğrudan kurumun sayfasından alındı. Karşılaştırma yapılmadı."
                  : missing ? "Bu alan için okunan sayfa metninde açık bir bilgi bulunamadı." : row.note}</p>
                {row.field === "eligibility" && classMatch && <div className="profile-match">
                  <strong>Sınıf koşulu profilinle eşleşiyor</strong>
                  <p>Profilindeki sınıf ({studyYears[profile.studyYear!]}) bu alıntıdaki sınıf listesinde yer alıyor.
                    Diğer başvuru koşullarını ayrıca kontrol et.</p>
                  <EvidenceExcerpt evidence={classMatch} />
                </div>}
                <div className="evidence-grid">
                  <div>
                    <h4>{directOfficial ? "Resmî sayfadaki bilgi" : "İlandaki bilgi"}</h4>
                    {row.listing ? <ClaimText claim={row.listing} /> : <p className="empty-field">Alıntı bulunamadı.</p>}
                  </div>
                  <div>
                    <h4>{demo ? "Örnek kurum duyurusu" : officialProgram ? "Ayrı çağrı duyurusu" : "Resmî kaynak bilgisi"}</h4>
                    {row.official.length ? row.official.map((claim) =>
                      <ClaimText key={claim.evidence.source.url} claim={claim} />)
                      : <p className="empty-field">Karşılaştırılabilir alıntı bulunamadı.</p>}
                  </div>
                </div>
              </div>
            </details>
            );
          })}
        </div>
      </section>}
      {report.pageKind !== "collection" && report.image && (
        <figure className="panel program-image">
          <img src={report.image.url} alt={report.image.alt} loading="lazy" referrerPolicy="no-referrer" />
          <figcaption><a href={report.image.source.url} target="_blank" rel="noreferrer">
            {report.image.fromListing ? "İlan sayfasındaki görsel" : "Görselin yayımlandığı resmî sayfa"}
          </a></figcaption>
        </figure>
      )}
      {report.details && report.details.length > 0 && (
        <section className="panel program-details">
          <h3>Diğer program bilgileri</h3>
          {report.details.map(({ label, evidence }) => (
            <div className="claim" key={label}><strong>{label}</strong><EvidenceExcerpt evidence={evidence} /></div>
          ))}
        </section>
      )}
      {!demo && showComparison && <MemoActions key={report.id} report={report}
        proof={access.proof} restored={access.restored} storedSignature={access.storedSignature} />}
    </section>
  );
}


