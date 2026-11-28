import { redirect } from "next/navigation";
import { homeSearch, searchQuery } from "../../lib/account-path";

export default async function SearchPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  redirect(homeSearch(searchQuery(q)));
}
