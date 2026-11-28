import { redirect } from "next/navigation";
import { reportIdentity } from "../lib/solana-memo";
import HomeSearch from "./home-search";

export default async function Home({ searchParams }: {
  searchParams: Promise<{ rapor?: string; ornek?: string }>;
}) {
  const params = await searchParams;
  const saved = reportIdentity.shape.id.safeParse(params.rapor);
  if (saved.success) redirect("/incele?rapor=" + saved.data);
  if (params.ornek === "tev") redirect("/incele?ornek=tev");

  return <HomeSearch />;
}
