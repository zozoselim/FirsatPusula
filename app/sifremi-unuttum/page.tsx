import AuthView, { type AuthParams } from "../auth-view";
export const metadata = { title: "Parolanı sıfırla | FırsatPusula" };
export default function Page({ searchParams }: { searchParams: AuthParams }) {
  return <AuthView mode="forgot" searchParams={searchParams} />;
}
