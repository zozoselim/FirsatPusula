import { requireAccount } from "../../lib/account";
import SavedList from "../saved-list";
export const metadata = { title: "Kaydedilenler | FırsatPusula" };

export default async function Page() {
  await requireAccount("/kaydedilenler");
  return <main id="icerik" className="shell inner-page">
    <header className="page-heading"><h1>Kaydedilenler</h1></header>
    <SavedList />
  </main>;
}
