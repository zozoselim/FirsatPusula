import Link from "next/link";
import { notFound } from "next/navigation";
import { demoListing, demoOfficial } from "../../../lib/demo";

export default async function DemoSource({ params }: { params: Promise<{ sayfa: string }> }) {
  const { sayfa } = await params;
  if (sayfa !== "ilan" && sayfa !== "kaynak") notFound();
  return (
    <main className="shell">
      <header className="masthead"><Link href="/">FırsatPusula</Link></header>
      <section className="panel demo-source">
        <p className="eyebrow">Sentetik örnek</p>
        <h1>{sayfa === "ilan" ? "Örnek ilan" : "Örnek kurum duyurusu"}</h1>
        <p>Bu metin, sonuç ekranını göstermek için hazırlanmış kurmaca bir ilandır.</p>
        <pre>{sayfa === "ilan" ? demoListing : demoOfficial}</pre>
        <Link href="/">İlan kontrolüne dön</Link>
      </section>
    </main>
  );
}
