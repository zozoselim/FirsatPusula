import type { Metadata } from "next";
import { makeDemoReport } from "../../lib/demo";
import archive from "../../docs/demo-tev-kayit.json";
import { reportIdentity } from "../../lib/solana-memo";
import type { Report } from "../../lib/report";
import OpportunityForm from "../opportunity-form";
import ReportView from "../report-view";
import Inspection from "./inspection";

export const metadata: Metadata = { title: "İlan inceleme | FırsatPusula" };

export default async function InspectionPage({ searchParams }: {
  searchParams: Promise<{ islem?: string; rapor?: string; ornek?: string }>;
}) {
  const params = await searchParams;
  const saved = reportIdentity.shape.id.safeParse(params.rapor);
  const inspection = reportIdentity.shape.id.safeParse(params.islem);
  return (
    <main id="icerik" className="shell inner-page report-page">
      {saved.success ? <Inspection key={saved.data} id={saved.data} privateReport />
        : inspection.success ? <Inspection key={inspection.data} id={inspection.data} />
        : params.ornek === "tev" ? <ReportView report={archive as Report} access={{ archived: true }} />
        : params.ornek === "rehber" ? <ReportView report={makeDemoReport()} access={{}} />
        : <section className="page-heading">
          <h1>İlan incele</h1>
          <OpportunityForm compact />
        </section>}
    </main>
  );
}
